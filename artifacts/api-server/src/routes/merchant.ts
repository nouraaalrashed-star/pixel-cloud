import { Router, type IRouter } from "express";
import { asc, eq, sql } from "drizzle-orm";
import { db, storeProductsTable, storeProductDraftsTable } from "@workspace/db";
import {
  GetMerchantCatalogResponse,
  SaveProductDraftBody, SaveProductDraftParams, SaveProductDraftResponse,
  PublishProductDraftBody, PublishProductDraftParams, PublishProductDraftResponse,
  DiscardProductDraftBody, DiscardProductDraftParams,
} from "@workspace/api-zod";
import { requireMerchant } from "../middlewares/merchant";
import { getAuth } from "@clerk/express";

const router: IRouter = Router();
router.use("/merchant", requireMerchant);
const conflict = { error: "This product or draft changed in another session. Reload the catalog and review it again." };

function validImage(image: string): boolean {
  if (/^\/images\/[a-zA-Z0-9/_-]+\.(webp|png|jpe?g|avif)$/i.test(image)) return true;
  try {
    const url = new URL(image);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch { return false; }
}

router.get("/merchant/catalog", async (_req, res): Promise<void> => {
  const result = await db.transaction(async (tx) => {
    // A consistent snapshot, including when another merchant publishes during this read.
    await tx.execute(sql`set transaction isolation level repeatable read`);
    return {
      products: await tx.select().from(storeProductsTable).orderBy(asc(storeProductsTable.position), asc(storeProductsTable.id)),
      drafts: await tx.select().from(storeProductDraftsTable).orderBy(asc(storeProductDraftsTable.id)),
    };
  });
  res.json(GetMerchantCatalogResponse.parse(result));
});

router.put("/merchant/products/:id/draft", async (req, res): Promise<void> => {
  const params = SaveProductDraftParams.safeParse(req.params);
  const body = SaveProductDraftBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: "Provide all product fields, valid whole-number fils and revision numbers." }); return;
  }
  const { product, expectedRevision, baseRevision } = body.data;
  if (
    !product.name.trim() || !product.detail.trim() || !validImage(product.image) ||
    typeof req.body.product?.priceFils !== "number" ||
    typeof req.body.product?.position !== "number" ||
    typeof req.body.product?.retired !== "boolean" ||
    typeof req.body.expectedRevision !== "number" || typeof req.body.baseRevision !== "number"
  ) {
    res.status(400).json({ error: "Use a name, description, integer fils price, position and an HTTPS image URL or existing /images/ image path." }); return;
  }
  const id = params.data.id;
  const draft = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${id}))`);
    const [published] = await tx.select().from(storeProductsTable).where(eq(storeProductsTable.id, id));
    const [existing] = await tx.select().from(storeProductDraftsTable).where(eq(storeProductDraftsTable.id, id));
    if ((existing?.revision ?? 0) !== expectedRevision || (published?.revision ?? 0) !== baseRevision) return null;
    const [saved] = await tx.insert(storeProductDraftsTable).values({
      id, product: { ...product, name: product.name.trim(), detail: product.detail.trim(), badge: product.badge.trim() }, baseRevision,
    }).onConflictDoUpdate({
      target: storeProductDraftsTable.id,
      set: { product: { ...product, name: product.name.trim(), detail: product.detail.trim(), badge: product.badge.trim() }, baseRevision, revision: sql`nextval('store_draft_revision')` },
    }).returning();
    return saved;
  });
  if (!draft) { res.status(409).json(conflict); return; }
  res.json(SaveProductDraftResponse.parse(draft));
});

router.post("/merchant/products/:id/publish", async (req, res): Promise<void> => {
  const params = PublishProductDraftParams.safeParse(req.params);
  const body = PublishProductDraftBody.safeParse(req.body);
  if (!params.success || !body.success || typeof req.body.expectedRevision !== "number") {
    res.status(400).json({ error: "Provide the reviewed draft revision." }); return;
  }
  const id = params.data.id;
  const product = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${id}))`);
    const [draft] = await tx.select().from(storeProductDraftsTable).where(eq(storeProductDraftsTable.id, id));
    const [published] = await tx.select().from(storeProductsTable).where(eq(storeProductsTable.id, id));
    if (!draft || draft.revision !== body.data.expectedRevision || (published?.revision ?? 0) !== draft.baseRevision) return null;
    const values = { id, ...draft.product, revision: (published?.revision ?? 0) + 1 };
    const [saved] = await tx.insert(storeProductsTable).values(values).onConflictDoUpdate({
      target: storeProductsTable.id, set: values,
    }).returning();
    await tx.delete(storeProductDraftsTable).where(eq(storeProductDraftsTable.id, id));
    return saved;
  });
  if (!product) { res.status(409).json(conflict); return; }
  req.log.info({ productId: id, actor: getAuth(req).userId }, "Merchant published a reviewed product draft");
  res.json(PublishProductDraftResponse.parse(product));
});

router.post("/merchant/products/:id/discard", async (req, res): Promise<void> => {
  const params = DiscardProductDraftParams.safeParse(req.params);
  const body = DiscardProductDraftBody.safeParse(req.body);
  if (!params.success || !body.success || typeof req.body.expectedRevision !== "number") {
    res.status(400).json({ error: "Provide the draft revision to discard." }); return;
  }
  const discarded = await db.transaction(async (tx) => {
    const id = params.data.id;
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${id}))`);
    const [draft] = await tx.select().from(storeProductDraftsTable).where(eq(storeProductDraftsTable.id, id));
    if (!draft || draft.revision !== body.data.expectedRevision) return false;
    await tx.delete(storeProductDraftsTable).where(eq(storeProductDraftsTable.id, id));
    return true;
  });
  if (!discarded) { res.status(409).json(conflict); return; }
  res.sendStatus(204);
});

export default router;
