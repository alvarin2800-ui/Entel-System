import {
  pgTable,
  serial,
  text,
  integer,
  timestamp,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const messageTemplatesTable = pgTable("message_templates", {
  id: serial("id").primaryKey(),
  template: text("template").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const formTemplatesTable = pgTable("form_templates", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const formTemplateLinesTable = pgTable("form_template_lines", {
  id: serial("id").primaryKey(),
  templateId: integer("template_id").notNull(),
  productId: integer("product_id").notNull(),
  order: integer("order").notNull().default(0),
});

export const insertMessageTemplateSchema = createInsertSchema(
  messageTemplatesTable,
).omit({ id: true, updatedAt: true });

export const insertFormTemplateSchema = createInsertSchema(
  formTemplatesTable,
).omit({ id: true, createdAt: true, updatedAt: true });

export type InsertMessageTemplate = z.infer<typeof insertMessageTemplateSchema>;
export type MessageTemplate = typeof messageTemplatesTable.$inferSelect;
export type FormTemplate = typeof formTemplatesTable.$inferSelect;
