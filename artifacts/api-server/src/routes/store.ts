import { randomUUID } from "node:crypto";
import { Router, type IRouter, type Request, type Response } from "express";
import { and, asc, eq, sql } from "drizzle-orm";
import { db, storeProductsTable, storeCartsTable, storeCartLinesTable } from "@workspace/db";
import { ChangeStoreCartBody, GetStoreCartResponse, ListStoreProductsResponse } from "@workspace/api-zod";

const router: IRouter = Router();
const cookieName = "pc_bag";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function cartIdentity(req: Request, res: Response) {
  const supplied: unknown = req.cookies?.[cookieName];
  if (typeof supplied === "string" && uuid.test(supplied)) {
    const [existing] = await db.select({ id: storeCartsTable.id }).from(storeCartsTable).where(eq(storeCartsTable.id, supplied));
    if (existing) return existing.id;
  }
  const id = randomUUID();
  await db.insert(storeCartsTable).values({ id });
  res.cookie(cookieName, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: req.secure || req.get("x-forwarded-proto") === "https",
    path: "/api/store",
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });
  return id;
}

async function readCart(id: string) {
  const rows = await db.select({
    productId: storeCartLinesTable.productId,
    quantity: storeCartLinesTable.quantity,
    product: storeProductsTable,
  }).from(storeCartLinesTable)
    .innerJoin(storeProductsTable, eq(storeCartLinesTable.productId, storeProductsTable.id))
    .where(eq(storeCartLinesTable.cartId, id)).orderBy(asc(storeProductsTable.position));
  return GetStoreCartResponse.parse({
    lines: rows.map(({ productId, quantity, product }) => ({ productId, quantity, product, unavailable: product.retired })),
    subtotalFils: rows.reduce((total, line) => total + (line.product.retired ? 0 : line.product.priceFils * line.quantity), 0),
    checkoutAvailable: false,
  });
}

router.use("/store", (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

router.get("/store/products", async (_req, res): Promise<void> => {
  res.json(ListStoreProductsResponse.parse(await db.select().from(storeProductsTable)
    .where(eq(storeProductsTable.retired, false)).orderBy(asc(storeProductsTable.position), asc(storeProductsTable.id))));
});

router.get("/store/cart", async (req, res): Promise<void> => {
  const id = await cartIdentity(req, res);
  res.json(await readCart(id));
});

router.post("/store/cart/lines", async (req, res): Promise<void> => {
  if (req.get("sec-fetch-site") === "cross-site" || !req.is("application/json")) {
    res.status(403).json({ error: "Only same-site JSON requests are accepted." });
    return;
  }
  const parsed = ChangeStoreCartBody.safeParse(req.body);
  // Check the raw numeric types as codegen may coerce strings to numbers.
  if (!parsed.success || typeof req.body.delta !== "number" || !Number.isInteger(req.body.delta) || parsed.data.delta === 0) {
    res.status(400).json({ error: "Provide a productId and a non-zero integer delta between -99 and 99." });
    return;
  }
  const { productId, delta } = parsed.data;
  const id = await cartIdentity(req, res);
  const accepted = await db.transaction(async (tx) => {
    // Share the merchant's per-product lock so retirement cannot race an add.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${productId}))`);
    const [product] = await tx.select().from(storeProductsTable).where(eq(storeProductsTable.id, productId));
    if (!product) return "missing";
    if (product.retired && delta > 0) return "retired";
    // Serialize changes to one bag, including changes from another tab.
    await tx.execute(sql`select id from store_carts where id = ${id} for update`);
    const condition = and(eq(storeCartLinesTable.cartId, id), eq(storeCartLinesTable.productId, productId));
    const [line] = await tx.select().from(storeCartLinesTable).where(condition);
    const quantity = Math.max(0, (line?.quantity ?? 0) + delta);
    if (quantity > 99) return "limit";
    if (quantity === 0) await tx.delete(storeCartLinesTable).where(condition);
    else await tx.insert(storeCartLinesTable).values({ cartId: id, productId, quantity })
      .onConflictDoUpdate({ target: [storeCartLinesTable.cartId, storeCartLinesTable.productId], set: { quantity } });
    return "ok";
  });
  if (accepted !== "ok") {
    res.status(accepted === "missing" ? 404 : 409).json({ error: accepted === "missing" ? "Product not found." : accepted === "retired" ? "This product is no longer available. It stays in your bag until you remove it." : "Your bag can hold up to 99 of each piece." });
    return;
  }
  res.json(await readCart(id));
});

export default router;
