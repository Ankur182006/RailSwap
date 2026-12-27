import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import { getChatMessages, sendChatMessage } from "../controllers/chatController.js";
const router=express.Router(); router.use(authMiddleware);
router.get("/seatswap/:proposalId/messages",getChatMessages); router.post("/seatswap/:proposalId/messages",sendChatMessage);
router.get("/:requestId/messages",getChatMessages); router.post("/:requestId/messages",sendChatMessage);
export default router;
