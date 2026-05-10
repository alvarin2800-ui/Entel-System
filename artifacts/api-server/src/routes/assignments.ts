import { Router } from "express";
import {
  db,
  assignmentsTable,
  assignmentItemsTable,
  providersTable,
  warehousesTable,
  productsTable,
  warehouseStockTable,
  providerStockTable,
  serialUnitsTable,
  formTemplatesTable,
  formTemplateLinesTable,
} from "@workspace/db";
import { eq, and, inArray } from "drizzle-orm";
import {
  CreateAssignmentBody,
  GetAssignmentParams,
  ListAssignmentsQueryParams,
  CreateFormTemplateBody,
  UpdateFormTemplateParams,
  UpdateFormTemplateBody,
  DeleteFormTemplateParams,
} from "@workspace/api-zod";
import { requireAuth } from "./auth";

const router = Router();

async function buildAssignmentResponse(a: typeof assignmentsTable.$inferSelect) {
  const items = await db
    .select()
    .from(assignmentItemsTable)
    .where(eq(assignmentItemsTable.assignmentId, a.id));
  const [provider] = await db.select().from(providersTable).where(eq(providersTable.id, a.providerId));
  const [warehouse] = await db.select().from(warehousesTable).where(eq(warehousesTable.id, a.warehouseId));
  return {
    id: a.id,
    providerId: a.providerId,
    providerName: provider?.name ?? null,
    warehouseId: a.warehouseId,
    warehouseName: warehouse?.name ?? null,
    items: items.map((i) => ({
      productId: i.productId,
      quantity: parseFloat(i.quantity ?? "0"),
      serialUnitIds: [],
    })),
    notes: a.notes,
    assignedAt: a.assignedAt?.toISOString(),
    createdAt: a.createdAt?.toISOString(),
  };
}

// GET /assignments
router.get("/assignments", requireAuth, async (req, res): Promise<void> => {
  const query = ListAssignmentsQueryParams.safeParse(req.query);
  let assignments = await db.select().from(assignmentsTable).orderBy(assignmentsTable.assignedAt);

  if (query.success) {
    if (query.data.providerId) {
      assignments = assignments.filter((a) => a.providerId === query.data.providerId);
    }
    if (query.data.from) {
      const from = new Date(query.data.from);
      assignments = assignments.filter((a) => a.assignedAt && new Date(a.assignedAt) >= from);
    }
    if (query.data.to) {
      const to = new Date(query.data.to);
      assignments = assignments.filter((a) => a.assignedAt && new Date(a.assignedAt) <= to);
    }
  }

  const results = await Promise.all(assignments.map(buildAssignmentResponse));
  res.json(results);
});

// POST /assignments
router.post("/assignments", requireAuth, async (req, res): Promise<void> => {
  const parsed = CreateAssignmentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [assignment] = await db
    .insert(assignmentsTable)
    .values({
      providerId: parsed.data.providerId,
      warehouseId: parsed.data.warehouseId,
      notes: parsed.data.notes ?? null,
      assignedAt: new Date(),
    })
    .returning();

  // Insert items and update stock
  for (const item of parsed.data.items) {
    await db.insert(assignmentItemsTable).values({
      assignmentId: assignment.id,
      productId: item.productId,
      quantity: String(item.quantity),
    });

    // Deduct from warehouse stock
    const [ws] = await db
      .select()
      .from(warehouseStockTable)
      .where(
        and(
          eq(warehouseStockTable.warehouseId, parsed.data.warehouseId),
          eq(warehouseStockTable.productId, item.productId),
        ),
      );
    if (ws) {
      const newQty = parseFloat(ws.quantity ?? "0") - item.quantity;
      await db
        .update(warehouseStockTable)
        .set({ quantity: String(newQty) })
        .where(
          and(
            eq(warehouseStockTable.warehouseId, parsed.data.warehouseId),
            eq(warehouseStockTable.productId, item.productId),
          ),
        );
    }

    // Add to provider stock (mobile warehouse)
    const [ps] = await db
      .select()
      .from(providerStockTable)
      .where(
        and(
          eq(providerStockTable.providerId, parsed.data.providerId),
          eq(providerStockTable.productId, item.productId),
        ),
      );
    if (ps) {
      const newQty = parseFloat(ps.quantity ?? "0") + item.quantity;
      await db
        .update(providerStockTable)
        .set({ quantity: String(newQty) })
        .where(
          and(
            eq(providerStockTable.providerId, parsed.data.providerId),
            eq(providerStockTable.productId, item.productId),
          ),
        );
    } else {
      await db.insert(providerStockTable).values({
        providerId: parsed.data.providerId,
        productId: item.productId,
        quantity: String(item.quantity),
      });
    }

    // Update serial units if any
    if (item.serialUnitIds && item.serialUnitIds.length > 0) {
      await db
        .update(serialUnitsTable)
        .set({ status: "assigned", providerId: parsed.data.providerId })
        .where(inArray(serialUnitsTable.id, item.serialUnitIds));
    }
  }

  const result = await buildAssignmentResponse(assignment);
  res.status(201).json(result);
});

// GET /assignments/:id
router.get("/assignments/:id", requireAuth, async (req, res): Promise<void> => {
  const params = GetAssignmentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const [a] = await db
    .select()
    .from(assignmentsTable)
    .where(eq(assignmentsTable.id, params.data.id));
  if (!a) {
    res.status(404).json({ error: "Assignment not found" });
    return;
  }
  res.json(await buildAssignmentResponse(a));
});

// GET /assignments/:id/delivery-form
router.get(
  "/assignments/:id/delivery-form",
  requireAuth,
  async (req, res): Promise<void> => {
    const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const id = parseInt(rawId, 10);
    if (isNaN(id)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    const [a] = await db.select().from(assignmentsTable).where(eq(assignmentsTable.id, id));
    if (!a) {
      res.status(404).json({ error: "Assignment not found" });
      return;
    }
    const [provider] = await db.select().from(providersTable).where(eq(providersTable.id, a.providerId));
    const [warehouse] = await db.select().from(warehousesTable).where(eq(warehousesTable.id, a.warehouseId));
    const items = await db.select().from(assignmentItemsTable).where(eq(assignmentItemsTable.assignmentId, id));

    const formItems = await Promise.all(
      items.map(async (item) => {
        const [product] = await db.select().from(productsTable).where(eq(productsTable.id, item.productId));
        const serials = await db.select().from(serialUnitsTable)
          .where(and(eq(serialUnitsTable.providerId, a.providerId), eq(serialUnitsTable.productId, item.productId)));
        return {
          productName: product?.name ?? "",
          productCode: product?.code ?? "",
          unit: product?.unit ?? "unidad",
          quantity: parseFloat(item.quantity ?? "0"),
          serialNumbers: serials.map((s) => s.serialNumber),
        };
      }),
    );

    res.json({
      assignmentId: a.id,
      providerName: provider?.name ?? "",
      providerRut: provider?.rut ?? "",
      warehouseName: warehouse?.name ?? "",
      assignedAt: a.assignedAt?.toISOString(),
      items: formItems,
      notes: a.notes,
    });
  },
);

// GET /form-templates
router.get("/form-templates", requireAuth, async (_req, res): Promise<void> => {
  const templates = await db.select().from(formTemplatesTable);
  const results = await Promise.all(
    templates.map(async (t) => {
      const lines = await db
        .select()
        .from(formTemplateLinesTable)
        .where(eq(formTemplateLinesTable.templateId, t.id));
      return {
        id: t.id,
        name: t.name,
        productLines: lines.map((l) => ({ productId: l.productId, order: l.order })),
        createdAt: t.createdAt?.toISOString(),
      };
    }),
  );
  res.json(results);
});

// POST /form-templates
router.post("/form-templates", requireAuth, async (req, res): Promise<void> => {
  const parsed = CreateFormTemplateBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [t] = await db.insert(formTemplatesTable).values({ name: parsed.data.name }).returning();
  for (const line of parsed.data.productLines) {
    await db.insert(formTemplateLinesTable).values({
      templateId: t.id,
      productId: line.productId,
      order: line.order,
    });
  }
  const lines = await db.select().from(formTemplateLinesTable).where(eq(formTemplateLinesTable.templateId, t.id));
  res.status(201).json({
    id: t.id,
    name: t.name,
    productLines: lines.map((l) => ({ productId: l.productId, order: l.order })),
    createdAt: t.createdAt?.toISOString(),
  });
});

// PATCH /form-templates/:id
router.patch("/form-templates/:id", requireAuth, async (req, res): Promise<void> => {
  const params = UpdateFormTemplateParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const parsed = UpdateFormTemplateBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [t] = await db
    .update(formTemplatesTable)
    .set({ ...(parsed.data.name ? { name: parsed.data.name } : {}) })
    .where(eq(formTemplatesTable.id, params.data.id))
    .returning();
  if (!t) {
    res.status(404).json({ error: "Template not found" });
    return;
  }
  if (parsed.data.productLines) {
    await db.delete(formTemplateLinesTable).where(eq(formTemplateLinesTable.templateId, t.id));
    for (const line of parsed.data.productLines) {
      await db.insert(formTemplateLinesTable).values({
        templateId: t.id,
        productId: line.productId,
        order: line.order,
      });
    }
  }
  const lines = await db.select().from(formTemplateLinesTable).where(eq(formTemplateLinesTable.templateId, t.id));
  res.json({
    id: t.id,
    name: t.name,
    productLines: lines.map((l) => ({ productId: l.productId, order: l.order })),
    createdAt: t.createdAt?.toISOString(),
  });
});

// DELETE /form-templates/:id
router.delete("/form-templates/:id", requireAuth, async (req, res): Promise<void> => {
  const params = DeleteFormTemplateParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  await db.delete(formTemplateLinesTable).where(eq(formTemplateLinesTable.templateId, params.data.id));
  await db.delete(formTemplatesTable).where(eq(formTemplatesTable.id, params.data.id));
  res.json({ success: true });
});

export default router;
