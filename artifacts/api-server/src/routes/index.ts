import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import providersRouter from "./providers";
import warehousesRouter from "./warehouses";
import productsRouter from "./products";
import purchasesRouter from "./purchases";
import writeOffsRouter from "./write_offs";
import assignmentsRouter from "./assignments";
import boletasRouter from "./boletas";
import kpisRouter from "./kpis";
import dashboardRouter from "./dashboard";
import messagesRouter from "./messages";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(providersRouter);
router.use(warehousesRouter);
router.use(productsRouter);
router.use(purchasesRouter);
router.use(writeOffsRouter);
router.use(assignmentsRouter);
router.use(boletasRouter);
router.use(kpisRouter);
router.use(dashboardRouter);
router.use(messagesRouter);

export default router;
