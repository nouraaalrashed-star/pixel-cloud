import { sql } from "drizzle-orm";
import { pgTable, pgSequence, text, integer, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import type { z } from "zod/v4";
import type { StoreProduct } from "./store-products";

// A sequence prevents an old reviewed revision from matching a discarded/recreated draft.
export const storeDraftRevision = pgSequence("store_draft_revision");
export const storeProductDraftsTable = pgTable("store_product_drafts", {
  id: text("id").primaryKey(),
  product: jsonb("product").$type<Omit<StoreProduct, "id" | "revision">>().notNull(),
  revision: integer("revision").notNull().default(sql`nextval('store_draft_revision')`),
  baseRevision: integer("base_revision").notNull(),
});
export const insertStoreProductDraftSchema = createInsertSchema(storeProductDraftsTable);
export type InsertStoreProductDraft = z.infer<typeof insertStoreProductDraftSchema>;
export type StoreProductDraft = typeof storeProductDraftsTable.$inferSelect;
