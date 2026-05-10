import {
  pgTable,
  serial,
  integer,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const serialUnitsTable = pgTable("serial_units", {
  id: serial("id").primaryKey(),
  productId: integer("product_id").notNull(),
  serialNumber: text("serial_number").notNull().unique(),
  macAddress: text("mac_address"),
  status: text("status", {
    enum: ["in_stock", "assigned", "installed", "returned", "written_off"],
  })
    .notNull()
    .default("in_stock"),
  providerId: integer("provider_id"),
  warehouseId: integer("warehouse_id"),
  boletaId: integer("boleta_id"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const insertSerialUnitSchema = createInsertSchema(serialUnitsTable).omit(
  {
    id: true,
    createdAt: true,
    updatedAt: true,
  },
);

export type InsertSerialUnit = z.infer<typeof insertSerialUnitSchema>;
export type SerialUnit = typeof serialUnitsTable.$inferSelect;
