import { pgTable, uuid, text, integer, timestamp, primaryKey, check } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import type { z } from "zod/v4";
import { storeProductsTable } from "./store-products";

export const storeCartsTable = pgTable("store_carts", {
  id: uuid("id").primaryKey(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export const storeCartLinesTable = pgTable("store_cart_lines", {
  cartId: uuid("cart_id").notNull().references(() => storeCartsTable.id, { onDelete: "cascade" }),
  productId: text("product_id").notNull().references(() => storeProductsTable.id),
  quantity: integer("quantity").notNull(),
}, (table) => [
  primaryKey({ columns: [table.cartId, table.productId] }),
  check("store_cart_quantity_range", sql`${table.quantity} between 1 and 99`),
]);
export const insertStoreCartSchema = createInsertSchema(storeCartsTable);
export const insertStoreCartLineSchema = createInsertSchema(storeCartLinesTable);
export type InsertStoreCart = z.infer<typeof insertStoreCartSchema>;
export type InsertStoreCartLine = z.infer<typeof insertStoreCartLineSchema>;
