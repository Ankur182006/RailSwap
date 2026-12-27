import express from "express";

import {
    addJourney,
    getMyJourneys,
    getJourneyById,
    updateJourney,
    deleteJourney,
    findMatches,
    debugAllJourneys,
    disableExchange,
} from "../controllers/journeyController.js";

import authMiddleware from "../middleware/authMiddleware.js";
import { createJourneySupportRequest, getMyJourneySupportRequests, withdrawJourneySupportRequest } from "../controllers/journeySupportController.js";

const router = express.Router();

// =====================================
// TEMPORARY DEBUG ROUTE
// Public only for debugging
// =====================================

router.get("/debug/all", debugAllJourneys);

// =====================================
// PROTECTED ROUTES
// =====================================

router.use(authMiddleware);

// Add journey
router.post("/", addJourney);

// Journey cancellation and support requests
router.post("/support-requests", createJourneySupportRequest);
router.get("/support-requests/my", getMyJourneySupportRequests);
router.put("/support-requests/:id/withdraw", withdrawJourneySupportRequest);

// My journeys
router.get("/my", getMyJourneys);

// Find matching journeys
router.get("/matches", findMatches);

// Disable exchange
router.put("/:id/disable-exchange", disableExchange);

// Get single journey
router.get("/:id", getJourneyById);

// Update journey
router.put("/:id", updateJourney);

// Delete journey
router.delete("/:id", deleteJourney);

export default router;