import { Router, type IRouter } from "express";
import healthRouter from "./health";
import storeRouter from "./store";
import merchantRouter from "./merchant";

const router: IRouter = Router();

router.use(healthRouter);
router.use(storeRouter);
router.use(merchantRouter);

export default router;
