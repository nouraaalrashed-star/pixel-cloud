import assert from "node:assert/strict";

// Run with the managed API workflow started. Isolated cookies avoid touching
// anyone else's bag. This checks real persistence, not mocked responses.
const base = process.env.STORE_TEST_URL || "http://localhost:80";
async function request(path, { cookie, body, headers = {} } = {}) {
  const response = await fetch(`${base}/api/store${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { ...(cookie ? { cookie } : {}), ...(body === undefined ? {} : { "content-type": "application/json" }), ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return { status: response.status, body: await response.json(), cookie: response.headers.get("set-cookie")?.split(";")[0] };
}

const catalog = await request("/products");
assert.equal(catalog.status, 200);
assert.ok(catalog.body.length > 0);
const product = catalog.body[0];
assert.ok(Number.isInteger(product.priceFils));
const start = await request("/cart");
assert.equal(start.status, 200);
assert.ok(start.cookie, "New bags must have a browser cookie");
const cookie = start.cookie;
const other = await request("/cart");

try {
  const change = (delta, extra = {}) => request("/cart/lines", { cookie, body: { productId: product.id, delta }, ...extra });
  const added = await change(1);
  assert.equal(added.status, 200);
  assert.equal(added.body.subtotalFils, product.priceFils);
  assert.equal(added.body.checkoutAvailable, false);

  const persisted = await request("/cart", { cookie });
  assert.equal(persisted.body.lines[0].quantity, 1);
  const independent = await request("/cart", { cookie: other.cookie });
  assert.deepEqual(independent.body.lines, []);

  await Promise.all(Array.from({ length: 5 }, async () => {
    const result = await change(1);
    assert.equal(result.status, 200);
  }));
  const concurrent = await request("/cart", { cookie });
  assert.equal(concurrent.body.lines[0].quantity, 6, "Concurrent additions must not be lost");
  assert.equal(concurrent.body.subtotalFils, 6 * product.priceFils);

  for (const delta of [0, 100, -100, 1.5, "1", null]) {
    assert.equal((await change(delta)).status, 400);
  }
  assert.equal((await request("/cart/lines", { cookie, body: { productId: "not-a-product", delta: 1 } })).status, 404);
  assert.equal((await change(1, { headers: { "sec-fetch-site": "cross-site" } })).status, 403);

  assert.equal((await change(93)).status, 200);
  assert.equal((await change(1)).status, 409);
  assert.equal((await request("/cart", { cookie })).body.lines[0].quantity, 99);
  assert.equal((await change(-99)).status, 200);
  assert.deepEqual((await request("/cart", { cookie })).body.lines, []);
  console.log("PASS: catalog, isolated saved bags, integer totals, concurrent edits, input validation, cross-site protection, limits, removal, and checkout disabled.");
} finally {
  await request("/cart/lines", { cookie, body: { productId: product.id, delta: -99 } });
}
