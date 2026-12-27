import express from "express";

import authMiddleware from "../middleware/authMiddleware.js";
import adminMiddleware from "../middleware/adminMiddleware.js";
import requireAdminRole from "../middleware/requireAdminRole.js";
import { listPendingPnrReviews, reviewPnr } from "../controllers/pnrReviewController.js";
import { adminListJourneySupportRequests, adminReviewJourneySupportRequest } from "../controllers/journeySupportController.js";

import {
    getAdminProfile,
    getDashboardStats,
    getAdminOverview,

    getAllUsers,
    getUserById,
    getUserJourneys,
    updateUserStatus,

    getAllJourneys,

    getAllExchangeRequests,
    verifySwapByTC,
    getSeatSwapAudit,
    adminOverrideSwap,
    broadcastNotice,
    cancelExchangeRequestByAdmin,
    getSeatSwapReports,
    updateSeatSwapReportStatus,
} from "../controllers/adminController.js";

const router = express.Router();


// =====================================================
// ADMIN AUTHORIZATION
// =====================================================
//
// Every admin route requires:
//
// 1. Valid JWT
// 2. Admin / Support Admin / Super Admin role
// 3. Active account
//
// =====================================================

router.use(authMiddleware);
router.use(adminMiddleware);


// =====================================================
// ADMIN PROFILE
// =====================================================

router.get(
    "/profile",
    getAdminProfile
);


// =====================================================
// ADMIN DASHBOARD
// =====================================================

// Dashboard statistics
router.get(
    "/dashboard",
    getDashboardStats
);

// Dashboard overview
router.get(
    "/overview",
    getAdminOverview
);


// =====================================================
// USERS
// =====================================================

// Get all normal users
router.get(
    "/users",
    requireAdminRole("super_admin", "admin", "support_admin"),
    getAllUsers
);

// Get single user by ID
router.get(
    "/users/:id",
    requireAdminRole("super_admin", "admin", "support_admin"),
    getUserById
);

// Get all journeys belonging to a user
router.get(
    "/users/:id/journeys",
    requireAdminRole("super_admin", "admin", "support_admin", "verification_admin"),
    getUserJourneys
);

// Update user status
// Allowed:
// active
// suspended
// blocked
router.put(
    "/users/:id/status",
    requireAdminRole("super_admin", "admin", "support_admin"),
    updateUserStatus
);


// PNR verification is restricted to Super Admin and Verification Admin.
router.get("/pnr-reviews", requireAdminRole("super_admin", "verification_admin"), listPendingPnrReviews);
router.put("/journeys/:journeyId/pnr-review", requireAdminRole("super_admin", "verification_admin"), reviewPnr);

// =====================================================
// JOURNEYS
// =====================================================

// Get all RailSwap journeys
router.get(
    "/journeys",
    requireAdminRole("super_admin", "admin", "verification_admin", "operations_admin"),
    getAllJourneys
);


router.get("/journey-support-requests", requireAdminRole("super_admin", "admin", "support_admin"), adminListJourneySupportRequests);
router.put("/journey-support-requests/:id/review", requireAdminRole("super_admin", "admin", "support_admin"), adminReviewJourneySupportRequest);

// =====================================================
// EXCHANGE REQUESTS
// =====================================================

// Get all exchange requests
router.get("/exchange-requests", requireAdminRole("super_admin", "admin", "operations_admin"), getAllExchangeRequests);
router.put("/exchange-requests/:id/tc-verify", requireAdminRole("super_admin", "admin", "operations_admin"), verifySwapByTC);
router.get("/seat-swap-audit", requireAdminRole("super_admin", "admin", "operations_admin"), getSeatSwapAudit);
router.put("/exchange-requests/:id/override", requireAdminRole("super_admin", "admin"), adminOverrideSwap);
router.post("/broadcast", requireAdminRole("super_admin", "admin", "operations_admin"), broadcastNotice);
router.put("/exchange-requests/:id/cancel", requireAdminRole("super_admin", "admin", "operations_admin"), cancelExchangeRequestByAdmin);
router.get("/seat-swap-reports", requireAdminRole("super_admin", "admin", "support_admin"), getSeatSwapReports);
router.put("/seat-swap-reports/:id/status", requireAdminRole("super_admin", "admin", "support_admin"), updateSeatSwapReportStatus);


// =====================================================
// EXPORT
// =====================================================

export default router;