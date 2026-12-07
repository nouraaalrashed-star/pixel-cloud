import { Router, type IRouter } from "express";
import healthRouter from "./health";
import storeRouter from "./store";
import merchantRouter from "./merchant";
import supabaseConfigRouter from "./supabase-config";

const router: IRouter = Router();

router.use(healthRouter);
router.use(storeRouter);
router.use(merchantRouter);
router.use(supabaseConfigRouter);

export default router;
