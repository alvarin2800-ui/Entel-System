import {
  pgTable,
  serial,
  integer,
  numeric,
  boolean,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const providerStockTable = pgTable(
  "provider_stock",
  {
    id: serial("id").primaryKey(),
    providerId: integer("provider_id").notNull(),
    productId: integer("product_id").notNull(),
    quantity: numeric("quantity", { precision: 12, scale: 3 })
      .notNull()
      .default("0"),
    hasNegativeBalance: boolean("has_negative_balance")
      .notNull()
      .default(false),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [unique("provider_product_unique").on(t.providerId, t.productId)],
);

export const insertProviderStockSchema = createInsertSchema(
  providerStockTable,
).omit({
  id: true,
  updatedAt: true,
});

export type InsertProviderStock = z.infer<typeof insertProviderStockSchema>;
export type ProviderStock = typeof providerStockTable.$inferSelect;
