import express from "express";

import { verifyPNRController } from "../controllers/pnrController.js";

import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(authMiddleware);

router.post("/verify", verifyPNRController);

export default router;