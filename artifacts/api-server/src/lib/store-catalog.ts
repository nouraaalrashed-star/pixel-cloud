import { db, storeProductsTable } from "@workspace/db";

// The approved collection is starter catalog data, not supplier stock.
// Never overwrite merchant edits when the service starts again.
export async function seedStoreCatalog() {
  await db.insert(storeProductsTable).values([
    { id: "halo-75", name: "Halo 75", detail: "Wireless mechanical keyboard", category: "Keyboards", priceFils: 42900, image: "/images/pixel-cloud-hero.webp", badge: "The signature", position: 0 },
    { id: "luna-audio", name: "Luna Audio", detail: "Studio-grade wireless headset", category: "Audio", priceFils: 35500, image: "/images/pixel-cloud-headset.webp", badge: "Just arrived", position: 1 },
    { id: "drift-mouse", name: "Drift", detail: "Ultra-light wireless mouse", category: "Mice", priceFils: 22750, image: "/images/pixel-cloud-mouse.webp", badge: "Light in motion", position: 2 },
    { id: "echo-mic", name: "Echo Studio", detail: "USB condenser microphone", category: "Studio", priceFils: 29900, image: "/images/pixel-cloud-mic.webp", badge: "Studio edit", position: 3 },
  ]).onConflictDoNothing();
}
