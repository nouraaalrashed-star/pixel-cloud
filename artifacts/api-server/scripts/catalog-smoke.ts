import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { clerkClient } from "@clerk/express";
import { db, storeProductsTable, storeProductDraftsTable, storeCartLinesTable, storeCartsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

// Real API + real Clerk sessions. Disposable development-only users/products.
// Never run against production, and never print session credentials.
if (process.env.NODE_ENV === "production" || !process.env.CLERK_SECRET_KEY?.startsWith("sk_test_")) {
  throw new Error("Development test only; a Clerk test instance is required");
}
const base = "http://localhost:80";
const id = `test-${randomUUID()}`;
const users: string[] = [];
let cartId: string | undefined;
async function request(path: string, { cookie = "", authorization = "", method = "GET", data, origin = base }: {
  cookie?: string; authorization?: string; method?: string; data?: unknown; origin?: string;
} = {}) {
  const response = await fetch(`${base}/api${path}`, {
    method, headers: { cookie, authorization, origin, "content-type": "application/json" },
    ...(data === undefined ? {} : { body: JSON.stringify(data) }),
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null, cookie: response.headers.get("set-cookie")?.split(";")[0] };
}
async function account(role?: string) {
  const user = await clerkClient.users.createUser({
    emailAddress: [`catalog-${randomUUID()}@example.com`], skipPasswordRequirement: true,
    publicMetadata: role ? { role } : {},
  });
  users.push(user.id);
  const session = await clerkClient.sessions.createSession({ userId: user.id });
  const token = await clerkClient.sessions.getToken(session.id);
  // CLI-only auth transport. Browser callers intentionally use Clerk cookies.
  return { authorization: `Bearer ${token.jwt}`, userId: user.id };
}
try {
  assert.equal((await request("/merchant/catalog")).status, 401);
  const ordinary = await account();
  const merchant = await account("merchant");
  assert.equal((await request("/merchant/catalog", ordinary)).status, 403);
  assert.equal((await request("/merchant/catalog", merchant)).status, 200);
  const product = { name: "Disposable catalog check", detail: "Test only", category: "Studio", priceFils: 12999, image: "/images/pixel-cloud-mic.webp", badge: "", position: 99999, retired: false };
  const path = `/merchant/products/${id}`;
  const draftData = { product, baseRevision: 0, expectedRevision: 0 };
  for (const endpoint of ["/draft", "/publish", "/discard"]) {
    const method = endpoint === "/draft" ? "PUT" : "POST";
    const data = endpoint === "/draft" ? draftData : { expectedRevision: 1 };
    assert.equal((await request(path + endpoint, { method, data })).status, 401);
    assert.equal((await request(path + endpoint, { ...ordinary, method, data })).status, 403);
    assert.equal((await request(path + endpoint, { ...merchant, method, data, origin: "https://untrusted.example" })).status, 403);
  }
  for (const invalid of [{ priceFils: 1.2 }, { priceFils: "12999" }, { name: " " }, { image: "javascript:alert(1)" }, { image: "http://example.com/x.jpg" }, { retired: "false" }]) {
    assert.equal((await request(path + "/draft", { ...merchant, method: "PUT", data: { ...draftData, product: { ...product, ...invalid } } })).status, 400);
  }
  const saved = await request(path + "/draft", { ...merchant, method: "PUT", data: draftData });
  assert.equal(saved.status, 200);
  assert.equal(saved.body.product.priceFils, 12999);
  assert.equal((await request("/store/products")).body.some((p: { id: string }) => p.id === id), false);
  const again = await request("/merchant/catalog", merchant);
  assert.ok(again.body.drafts.some((d: { id: string }) => d.id === id), "Draft survives reload");
  assert.equal((await request(path + "/draft", { ...merchant, method: "PUT", data: draftData })).status, 409);
  assert.equal((await request(path + "/publish", { ...merchant, method: "POST", data: { expectedRevision: saved.body.revision + 1 } })).status, 409);
  const published = await request(path + "/publish", { ...merchant, method: "POST", data: { expectedRevision: saved.body.revision } });
  assert.equal(published.status, 200);
  assert.equal((await request("/store/products")).body.find((p: { id: string }) => p.id === id).priceFils, 12999);
  const cart = await request("/store/cart");
  const bagCookie = cart.cookie!;
  cartId = bagCookie.split("=")[1];
  assert.equal((await request("/store/cart/lines", { cookie: bagCookie, method: "POST", data: { productId: id, delta: 2 } })).body.subtotalFils, 25998);
  const retired = await request(path + "/draft", { ...merchant, method: "PUT", data: { product: { ...product, retired: true, priceFils: 13500 }, baseRevision: 1, expectedRevision: 0 } });
  assert.equal(retired.status, 200);
  assert.equal((await request(path + "/publish", { ...merchant, method: "POST", data: { expectedRevision: retired.body.revision } })).status, 200);
  assert.equal((await request("/store/products")).body.some((p: { id: string }) => p.id === id), false);
  const preserved = await request("/store/cart", { cookie: bagCookie });
  assert.equal(preserved.body.lines[0].quantity, 2);
  assert.equal(preserved.body.lines[0].unavailable, true);
  assert.equal(preserved.body.lines[0].product.name, product.name);
  assert.equal(preserved.body.subtotalFils, 0);
  assert.equal(preserved.body.checkoutAvailable, false);
  assert.equal((await request("/store/cart/lines", { cookie: bagCookie, method: "POST", data: { productId: id, delta: 1 } })).status, 409);
  assert.equal((await request("/store/cart/lines", { cookie: bagCookie, method: "POST", data: { productId: id, delta: -1 } })).status, 200);
  const edit = await request(path + "/draft", { ...merchant, method: "PUT", data: { product, baseRevision: 2, expectedRevision: 0 } });
  const revision = edit.body.revision;
  assert.equal((await request(path + "/discard", { ...merchant, method: "POST", data: { expectedRevision: revision } })).status, 204);
  const recreated = await request(path + "/draft", { ...merchant, method: "PUT", data: { product, baseRevision: 2, expectedRevision: 0 } });
  assert.notEqual(recreated.body.revision, revision, "Discard/recreate cannot match a previously reviewed draft");
  assert.equal((await request(path + "/publish", { ...merchant, method: "POST", data: { expectedRevision: revision } })).status, 409);
  assert.equal((await request(path + "/publish", { ...merchant, method: "POST", data: { expectedRevision: recreated.body.revision } })).status, 200);
  const reactivated = await request("/store/cart", { cookie: bagCookie });
  assert.equal(reactivated.body.lines[0].unavailable, false);
  assert.equal(reactivated.body.subtotalFils, 12999);
  await clerkClient.users.updateUserMetadata(merchant.userId, { publicMetadata: { role: null } });
  assert.equal((await request("/merchant/catalog", merchant)).status, 403, "Revocation applies to existing sessions");
  await clerkClient.users.deleteUser(merchant.userId);
  users.splice(users.indexOf(merchant.userId), 1);
  assert.equal((await request("/merchant/catalog", merchant)).status, 401, "Deleted accounts lose access without a server error");
  process.stdout.write("PASS: merchant authorization, all write protections, validation, private drafts, publish, conflict protection, discard/recreate safety, retirement, preserved bags, reactivation, immediate role revocation and deleted-account handling.\n");
} finally {
  // Remove only this run's records, never merchant-owned catalog data.
  await db.delete(storeProductDraftsTable).where(eq(storeProductDraftsTable.id, id));
  await db.delete(storeCartLinesTable).where(eq(storeCartLinesTable.productId, id));
  await db.delete(storeProductsTable).where(eq(storeProductsTable.id, id));
  if (cartId) await db.delete(storeCartsTable).where(eq(storeCartsTable.id, cartId));
  await Promise.all(users.map((userId) => clerkClient.users.deleteUser(userId)));
}
process.exit(0);
