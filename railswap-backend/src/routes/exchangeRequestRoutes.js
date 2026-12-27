import express from "express";

import {
    sendExchangeRequest,
    getReceivedRequests,
    getSentRequests,
    acceptExchangeRequest,
    rejectExchangeRequest,
    cancelExchangeRequest,
} from "../controllers/exchangeRequestController.js";

import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

// All exchange request routes require authentication
router.use(authMiddleware);

// Send exchange request
router.post("/", sendExchangeRequest);

// Get received requests
router.get("/received", getReceivedRequests);

// Get sent requests
router.get("/sent", getSentRequests);

// Accept request
router.put("/:id/accept", acceptExchangeRequest);

// Reject request
router.put("/:id/reject", rejectExchangeRequest);
router.put("/:id/cancel", cancelExchangeRequest);

export default router;