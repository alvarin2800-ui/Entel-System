import { Router } from "express";
import { db, messageTemplatesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { UpdateMessageTemplateBody } from "@workspace/api-zod";
import { requireAuth } from "./auth";

const router = Router();

const DEFAULT_TEMPLATE =
  "Solicitud: {solicitud}\nCliente: {cliente}\nTipo de trabajo: {tipoTrabajo}\nNAP: {nap}\nOLT: {olt}\nPlan: {plan}\nProveedor: {proveedorNombre}\nMateriales utilizados: {materialUsado}";

const VARIABLES = ["{solicitud}", "{cliente}", "{tipoTrabajo}", "{nap}", "{olt}", "{plan}", "{proveedorNombre}", "{materialUsado}"];

// GET /messages/template
router.get("/messages/template", requireAuth, async (_req, res): Promise<void> => {
  const [template] = await db.select().from(messageTemplatesTable);
  if (!template) {
    // Create default
    const [created] = await db
      .insert(messageTemplatesTable)
      .values({ template: DEFAULT_TEMPLATE })
      .returning();
    res.json({
      id: created.id,
      template: created.template,
      variables: VARIABLES,
      updatedAt: created.updatedAt?.toISOString(),
    });
    return;
  }
  res.json({
    id: template.id,
    template: template.template,
    variables: VARIABLES,
    updatedAt: template.updatedAt?.toISOString(),
  });
});

// PATCH /messages/template
router.patch("/messages/template", requireAuth, async (req, res): Promise<void> => {
  const parsed = UpdateMessageTemplateBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [existing] = await db.select().from(messageTemplatesTable);
  let template;
  if (existing) {
    const [updated] = await db
      .update(messageTemplatesTable)
      .set({ template: parsed.data.template })
      .where(eq(messageTemplatesTable.id, existing.id))
      .returning();
    template = updated;
  } else {
    const [created] = await db
      .insert(messageTemplatesTable)
      .values({ template: parsed.data.template })
      .returning();
    template = created;
  }
  res.json({
    id: template.id,
    template: template.template,
    variables: VARIABLES,
    updatedAt: template.updatedAt?.toISOString(),
  });
});

export default router;
