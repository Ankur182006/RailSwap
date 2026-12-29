import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import { getNotifications, markNotificationRead, markAllNotificationsRead, deleteAllNotifications } from "../controllers/notificationController.js";

const router = express.Router();
router.use(authMiddleware);
router.get("/", getNotifications);
router.patch("/read-all", markAllNotificationsRead);
router.delete("/clear-all", deleteAllNotifications);
router.patch("/:id/read", markNotificationRead);
export default router;
