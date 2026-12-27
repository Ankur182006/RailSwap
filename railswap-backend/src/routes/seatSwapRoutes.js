import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import {
  createSeatSwapRequest, pushSeatSwapRequest, searchSeatSwapRequests, getMySeatSwapData,
  createSwapProposal, respondToSwapProposal, completeSeatSwap, cancelSeatSwapRequest, reportSeatSwapUser
} from "../controllers/seatSwapController.js";
const router = express.Router();
router.use(authMiddleware);
router.get("/search", searchSeatSwapRequests);
router.get("/dashboard", getMySeatSwapData);
router.post("/requests", createSeatSwapRequest);
router.put("/requests/:requestId/push", pushSeatSwapRequest);
router.put("/requests/:requestId/cancel", cancelSeatSwapRequest);
router.post("/proposals", createSwapProposal);
router.put("/proposals/:proposalId/respond", respondToSwapProposal);
router.put("/proposals/:proposalId/complete", completeSeatSwap);
router.post("/reports", reportSeatSwapUser);
export default router;
