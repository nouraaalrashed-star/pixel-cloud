import { pgTable, text, integer, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import type { z } from "zod/v4";

export const storeProductsTable = pgTable("store_products", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  detail: text("detail").notNull(),
  category: text("category", { enum: ["Keyboards", "Audio", "Mice", "Studio"] }).notNull(),
  priceFils: integer("price_fils").notNull(),
  image: text("image").notNull(),
  badge: text("badge").notNull(),
  position: integer("position").notNull(),
  retired: boolean("retired").notNull().default(false),
  revision: integer("revision").notNull().default(1),
});
export const insertStoreProductSchema = createInsertSchema(storeProductsTable);
export type InsertStoreProduct = z.infer<typeof insertStoreProductSchema>;
export type StoreProduct = typeof storeProductsTable.$inferSelect;
