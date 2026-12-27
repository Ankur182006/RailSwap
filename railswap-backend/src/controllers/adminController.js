import User from "../models/User.js";
import Journey from "../models/Journey.js";
import ExchangeRequest from "../models/ExchangeRequest.js";
import SeatSwapReport from "../models/SeatSwapReport.js";
import { createNotification, createBroadcast } from "../services/notificationService.js";

// =====================================================
// HELPERS
// =====================================================

const isValidObjectId = (id) => {
    return /^[0-9a-fA-F]{24}$/.test(
        String(id || "")
    );
};

// =====================================================
// ADMIN PROFILE
// =====================================================

export const getAdminProfile = async (req, res) => {
    try {
        const admin = await User.findById(req.user._id)
            .select(
                "_id name email mobile role status isEmailVerified isMobileVerified createdAt updatedAt"
            )
            .lean();

        if (!admin) {
            return res.status(404).json({
                success: false,
                message: "Admin account not found.",
            });
        }

        return res.status(200).json({
            success: true,
            admin,
        });
    } catch (error) {
        console.error(
            "Get admin profile error:",
            error
        );

        return res.status(500).json({
            success: false,
            message:
                "Server error while fetching admin profile.",
        });
    }
};

// =====================================================
// ADMIN DASHBOARD STATS
// =====================================================

export const getDashboardStats = async (req, res) => {
    try {
        const [
            totalUsers,
            activeUsers,
            suspendedUsers,
            blockedUsers,

            totalJourneys,
            activeJourneys,
            exchangedJourneys,
            cancelledJourneys,

            totalExchangeRequests,
            pendingExchangeRequests,
            acceptedExchangeRequests,
            rejectedExchangeRequests,
            cancelledExchangeRequests,
            completedExchangeRequests,
        ] = await Promise.all([
            // ==============================
            // USERS
            // ==============================

            User.countDocuments({
                role: "user",
            }),

            User.countDocuments({
                role: "user",
                status: "active",
            }),

            User.countDocuments({
                role: "user",
                status: "suspended",
            }),

            User.countDocuments({
                role: "user",
                status: "blocked",
            }),

            // ==============================
            // JOURNEYS
            // ==============================

            Journey.countDocuments(),

            Journey.countDocuments({
                status: "active",
                exchangeAllowed: true,
            }),

            Journey.countDocuments({
                status: "exchanged",
            }),

            Journey.countDocuments({
                status: "cancelled",
            }),

            // ==============================
            // EXCHANGE REQUESTS
            // ==============================

            ExchangeRequest.countDocuments(),

            ExchangeRequest.countDocuments({
                status: "pending",
            }),

            ExchangeRequest.countDocuments({
                status: "accepted",
            }),

            ExchangeRequest.countDocuments({
                status: "rejected",
            }),

            ExchangeRequest.countDocuments({
                status: "cancelled",
            }),

            ExchangeRequest.countDocuments({
                status: "completed",
            }),
        ]);

        return res.status(200).json({
            success: true,

            stats: {
                // ==================================
                // FLAT STRUCTURE
                // ==================================

                totalUsers,
                activeUsers,
                suspendedUsers,
                blockedUsers,

                totalJourneys,
                activeJourneys,
                exchangedJourneys,
                cancelledJourneys,

                totalExchangeRequests,
                pendingRequests:
                    pendingExchangeRequests,
                acceptedRequests:
                    acceptedExchangeRequests,
                rejectedRequests:
                    rejectedExchangeRequests,
                cancelledRequests:
                    cancelledExchangeRequests,
                completedRequests:
                    completedExchangeRequests,

                // ==================================
                // NESTED STRUCTURE
                // ==================================

                users: {
                    total: totalUsers,
                    active: activeUsers,
                    suspended: suspendedUsers,
                    blocked: blockedUsers,
                },

                journeys: {
                    total: totalJourneys,
                    active: activeJourneys,
                    exchanged: exchangedJourneys,
                    cancelled: cancelledJourneys,
                },

                exchangeRequests: {
                    total: totalExchangeRequests,
                    pending:
                        pendingExchangeRequests,
                    accepted:
                        acceptedExchangeRequests,
                    rejected:
                        rejectedExchangeRequests,
                    cancelled:
                        cancelledExchangeRequests,
                    completed:
                        completedExchangeRequests,
                },
            },
        });
    } catch (error) {
        console.error(
            "Get dashboard stats error:",
            error
        );

        return res.status(500).json({
            success: false,
            message:
                "Server error while fetching dashboard statistics.",
        });
    }
};

// =====================================================
// GET ALL USERS
// =====================================================

export const getAllUsers = async (req, res) => {
    try {
        const users = await User.find({
            role: "user",
        })
            .select(
                "_id name email mobile role status isEmailVerified isMobileVerified createdAt updatedAt"
            )
            .sort({
                createdAt: -1,
            })
            .lean();

        return res.status(200).json({
            success: true,
            count: users.length,
            users,
        });
    } catch (error) {
        console.error(
            "Get all users error:",
            error
        );

        return res.status(500).json({
            success: false,
            message:
                "Server error while fetching users.",
        });
    }
};

// =====================================================
// GET SINGLE USER
// =====================================================

export const getUserById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID.",
            });
        }

        const user = await User.findById(id)
            .select(
                "_id name email mobile role status isEmailVerified isMobileVerified createdAt updatedAt"
            )
            .lean();

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found.",
            });
        }

        return res.status(200).json({
            success: true,
            user,
        });
    } catch (error) {
        console.error(
            "Get user by ID error:",
            error
        );

        return res.status(500).json({
            success: false,
            message:
                "Server error while fetching user.",
        });
    }
};

// =====================================================
// GET USER JOURNEYS
// =====================================================

export const getUserJourneys = async (
    req,
    res
) => {
    try {
        const { id } = req.params;

        if (!isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID.",
            });
        }

        const user = await User.findById(id)
            .select(
                "_id name email mobile role status"
            )
            .lean();

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found.",
            });
        }

        const journeys = await Journey.find({
            user: id,
        })
            // PNR is never exposed in admin dashboard.
            .select("-pnr")
            .sort({
                journeyDate: -1,
                createdAt: -1,
            })
            .lean();

        return res.status(200).json({
            success: true,
            user,
            count: journeys.length,
            journeys,
        });
    } catch (error) {
        console.error(
            "Get user journeys error:",
            error
        );

        return res.status(500).json({
            success: false,
            message:
                "Server error while fetching user journeys.",
        });
    }
};

// =====================================================
// GET ALL JOURNEYS
// =====================================================

export const getAllJourneys = async (
    req,
    res
) => {
    try {
        const journeys = await Journey.find()
            // PNR is never exposed in admin dashboard.
            .select("-pnr")
            .populate(
                "user",
                "name email mobile status role"
            )
            .sort({
                journeyDate: -1,
                createdAt: -1,
            })
            .lean();

        return res.status(200).json({
            success: true,
            count: journeys.length,
            journeys,
        });
    } catch (error) {
        console.error(
            "Get all journeys error:",
            error
        );

        return res.status(500).json({
            success: false,
            message:
                "Server error while fetching journeys.",
        });
    }
};

// =====================================================
// GET ALL EXCHANGE REQUESTS
// =====================================================

export const getAllExchangeRequests = async (
    req,
    res
) => {
    try {
        const requests =
            await ExchangeRequest.find()
                .populate(
                    "requester",
                    "name email mobile role status"
                )
                .populate(
                    "receiver",
                    "name email mobile role status"
                )
                .populate(
                    "requesterJourney",
                    "trainNumber trainName journeyDate fromStation fromStationCode toStation toStationCode seatClass coach seatNumber berthType bookingStatus exchangeAllowed status"
                )
                .populate(
                    "receiverJourney",
                    "trainNumber trainName journeyDate fromStation fromStationCode toStation toStationCode seatClass coach seatNumber berthType bookingStatus exchangeAllowed status"
                )
                .sort({
                    createdAt: -1,
                })
                .lean();

        return res.status(200).json({
            success: true,

            count: requests.length,

            // Main field
            requests,

            // Frontend compatibility
            exchangeRequests: requests,
        });
    } catch (error) {
        console.error(
            "Get all exchange requests error:",
            error
        );

        return res.status(500).json({
            success: false,
            message:
                "Server error while fetching exchange requests.",
        });
    }
};

// =====================================================
// UPDATE USER STATUS
// =====================================================

export const updateUserStatus = async (
    req,
    res
) => {
    try {
        const { id } = req.params;
        const { status } = req.body;

        const allowedStatuses = [
            "active",
            "suspended",
            "blocked",
        ];

        // ------------------------------------------
        // Validate status
        // ------------------------------------------

        if (
            !allowedStatuses.includes(
                status
            )
        ) {
            return res.status(400).json({
                success: false,
                message:
                    "Invalid user status.",
            });
        }

        // ------------------------------------------
        // Validate ObjectId
        // ------------------------------------------

        if (!isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message:
                    "Invalid user ID.",
            });
        }

        // ------------------------------------------
        // Find user
        // ------------------------------------------

        const user =
            await User.findById(id);

        if (!user) {
            return res.status(404).json({
                success: false,
                message:
                    "User not found.",
            });
        }

        // ------------------------------------------
        // Never modify admin accounts
        // ------------------------------------------

        if (
            user.role !==
            "user"
        ) {
            return res.status(403).json({
                success: false,
                message:
                    "Admin accounts cannot be modified from this endpoint.",
            });
        }

        // ------------------------------------------
        // Update status
        // ------------------------------------------

        const previousStatus = user.status;
        user.status = status;
        await user.save();

        if (previousStatus !== status) {
            await createNotification(req.app.get("io"), {
                userId: user._id,
                title: "Account status updated",
                message: `An administrator changed your account status to ${status}.`,
                type: "admin_action",
                actionUrl: "/dashboard",
            });
        }

        return res.status(200).json({
            success: true,

            message:
                `User status updated to ${status}.`,

            user: {
                _id: user._id,
                name: user.name,
                email: user.email,
                mobile: user.mobile,
                role: user.role,
                status: user.status,
            },
        });
    } catch (error) {
        console.error(
            "Update user status error:",
            error
        );

        return res.status(500).json({
            success: false,
            message:
                "Server error while updating user status.",
        });
    }
};

// =====================================================
// ADMIN OVERVIEW
// =====================================================

export const getAdminOverview = async (
    req,
    res
) => {
    try {
        const [
            recentUsers,
            recentJourneys,
            recentRequests,
        ] = await Promise.all([
            // ==================================
            // RECENT USERS
            // ==================================

            User.find({
                role: "user",
            })
                .select(
                    "_id name email mobile role status isEmailVerified isMobileVerified createdAt"
                )
                .sort({
                    createdAt: -1,
                })
                .limit(5)
                .lean(),

            // ==================================
            // RECENT JOURNEYS
            // ==================================

            Journey.find()
                // Never expose PNR.
                .select("-pnr")
                .populate(
                    "user",
                    "name email mobile status role"
                )
                .sort({
                    createdAt: -1,
                })
                .limit(5)
                .lean(),

            // ==================================
            // RECENT EXCHANGE REQUESTS
            // ==================================

            ExchangeRequest.find()
                .populate(
                    "requester",
                    "name email mobile role status"
                )
                .populate(
                    "receiver",
                    "name email mobile role status"
                )
                .populate(
                    "requesterJourney",
                    "trainNumber trainName journeyDate fromStation fromStationCode toStation toStationCode seatClass coach seatNumber berthType bookingStatus exchangeAllowed status"
                )
                .populate(
                    "receiverJourney",
                    "trainNumber trainName journeyDate fromStation fromStationCode toStation toStationCode seatClass coach seatNumber berthType bookingStatus exchangeAllowed status"
                )
                .sort({
                    createdAt: -1,
                })
                .limit(5)
                .lean(),
        ]);

        return res.status(200).json({
            success: true,

            // ==================================
            // PRIMARY RESPONSE
            // ==================================

            recentUsers,
            recentJourneys,
            recentRequests,

            // ==================================
            // COMPATIBILITY ALIASES
            // ==================================

            users: recentUsers,
            journeys: recentJourneys,
            exchangeRequests:
                recentRequests,
        });
    } catch (error) {
        console.error(
            "Get admin overview error:",
            error
        );

        return res.status(500).json({
            success: false,
            message:
                "Server error while fetching admin overview.",
        });
    }
};
// TC verification for premium / special-needs seat swaps.
export const verifySwapByTC = async (req, res) => {
    try {
        const request = await ExchangeRequest.findOne({ _id: req.params.id, status: "pending" });
        if (!request) return res.status(404).json({ success: false, message: "Pending swap request not found." });
        request.tcVerified = true;
        request.tcVerifiedAt = new Date();
        await request.save();
        const io = req.app.get("io");
        await Promise.all([
            createNotification(io, { userId: request.requester, title: "TC verification completed", message: "The Ticket Collector verified your seat-swap request.", type: "admin_action", requestId: request._id, actionUrl: "/exchange-requests" }),
            createNotification(io, { userId: request.receiver, title: "TC verification completed", message: "The Ticket Collector verified your seat-swap request.", type: "admin_action", requestId: request._id, actionUrl: "/exchange-requests" })
        ]);
        return res.json({ success: true, message: "TC verification recorded.", request });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Unable to verify swap.", error: error.message });
    }
};

export const getSeatSwapAudit = async (req, res) => {
    try {
        const SeatSwapAudit = (await import("../models/SeatSwapAudit.js")).default;
        const logs = await SeatSwapAudit.find().sort({ createdAt: -1 }).limit(500)
            .populate("actor", "name email").populate("journey", "pnr trainNumber coach seatNumber");
        return res.json({ success: true, logs });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Unable to load audit log." });
    }
};

// Reservation-counter / helpdesk override. Requires an auditable reason.
export const adminOverrideSwap = async (req, res) => {
    try {
        const { reason } = req.body;
        if (!reason || !String(reason).trim()) return res.status(400).json({ success: false, message: "Override reason is required." });
        const request = await ExchangeRequest.findById(req.params.id);
        if (!request || !["pending", "cancelled"].includes(request.status)) return res.status(404).json({ success: false, message: "Swap request not found or not eligible for override." });
        const [a, b] = await Promise.all([
            Journey.findOne({ _id: request.requesterJourney, user: request.requester }),
            Journey.findOne({ _id: request.receiverJourney, user: request.receiver }),
        ]);
        if (!a || !b) return res.status(404).json({ success: false, message: "Journey records missing." });
        if (a.trainNumber !== b.trainNumber || a.seatClass !== b.seatClass || new Date(a.journeyDate).toDateString() !== new Date(b.journeyDate).toDateString()) return res.status(400).json({ success: false, message: "Override cannot bypass train, date or class validation." });
        const oldA = { coach: a.coach, seat: a.seatNumber }, oldB = { coach: b.coach, seat: b.seatNumber };
        [a.coach, b.coach] = [b.coach, a.coach];
        [a.seatNumber, b.seatNumber] = [b.seatNumber, a.seatNumber];
        a.status = b.status = "exchanged"; a.exchangeAllowed = b.exchangeAllowed = false;
        a.seatLockedUntil = b.seatLockedUntil = null;
        await Promise.all([a.save(), b.save()]);
        request.status = "completed"; request.respondedAt = new Date(); request.cancellationReason = `Administrative override: ${String(reason).trim()}`;
        await request.save();
        const SeatSwapAudit = (await import("../models/SeatSwapAudit.js")).default;
        await SeatSwapAudit.create([
            { request: request._id, journey: a._id, actor: req.user._id, action: "admin_override", oldCoach: oldA.coach, oldSeatNumber: oldA.seat, newCoach: a.coach, newSeatNumber: a.seatNumber, details: { reason } },
            { request: request._id, journey: b._id, actor: req.user._id, action: "admin_override", oldCoach: oldB.coach, oldSeatNumber: oldB.seat, newCoach: b.coach, newSeatNumber: b.seatNumber, details: { reason } },
        ]);
        const io = req.app.get("io");
        await Promise.all([
            createNotification(io, { userId: request.requester, title: "Seat swap completed by admin", message: `An administrator completed your seat swap. Reason: ${String(reason).trim()}`, type: "admin_action", requestId: request._id, actionUrl: "/my-journeys" }),
            createNotification(io, { userId: request.receiver, title: "Seat swap completed by admin", message: `An administrator completed your seat swap. Reason: ${String(reason).trim()}`, type: "admin_action", requestId: request._id, actionUrl: "/my-journeys" })
        ]);
        io?.to(`user:${request.requester}`).emit("swap:confirmed", { requestId: request._id, administrativeOverride: true });
        io?.to(`user:${request.receiver}`).emit("swap:confirmed", { requestId: request._id, administrativeOverride: true });
        return res.json({ success: true, message: "Administrative seat swap completed and audited." });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Administrative override failed.", error: error.message });
    }
};


/**
 * Admin sends one announcement to every active passenger.
 */
export const broadcastNotice = async (req, res) => {
    try {
        const title = String(req.body.title || "").trim().slice(0, 100);
        const message = String(req.body.message || "").trim().slice(0, 2000);
        const actionUrl = String(req.body.actionUrl || "").trim().slice(0, 200);
        if (!title || !message) {
            return res.status(400).json({ success: false, message: "Notice title and message are required." });
        }
        if (actionUrl && (!actionUrl.startsWith("/") || actionUrl.startsWith("//"))) {
            return res.status(400).json({ success: false, message: "Only an internal application link is allowed." });
        }
        const result = await createBroadcast(req.app.get("io"), { title, message, actionUrl });
        return res.status(201).json({ success: true, message: "Notice sent to all active users.", ...result });
    } catch (error) {
        console.error("Broadcast notice error:", error);
        return res.status(500).json({ success: false, message: "Unable to send notice." });
    }
};

export const cancelExchangeRequestByAdmin = async (req, res) => {
    try {
        const request = await ExchangeRequest.findById(req.params.id);
        if (!request) return res.status(404).json({ success: false, message: "Exchange request not found." });
        if (request.status !== "pending") {
            return res.status(409).json({ success: false, message: "Only pending requests can be cancelled." });
        }
        request.status = "cancelled";
        request.respondedAt = new Date();
        request.cancellationReason = "admin_cancelled";
        await request.save();
        await Journey.updateMany(
            { _id: { $in: [request.requesterJourney, request.receiverJourney] } },
            { $set: { seatLockedUntil: null } }
        );
        const io = req.app.get("io");
        const text = "An administrator cancelled this exchange request.";
        await Promise.all([
            createNotification(io, { userId: request.requester, title: "Exchange request cancelled", message: text, type: "swap_cancelled", requestId: request._id, actionUrl: "/exchange-requests" }),
            createNotification(io, { userId: request.receiver, title: "Exchange request cancelled", message: text, type: "swap_cancelled", requestId: request._id, actionUrl: "/exchange-requests" })
        ]);
        return res.json({ success: true, message: "Exchange request cancelled.", request });
    } catch (error) {
        console.error("Admin cancel request error:", error);
        return res.status(500).json({ success: false, message: "Unable to cancel exchange request." });
    }
};


// =====================================================
// SEATSWAP USER REPORT MODERATION
// =====================================================

export const getSeatSwapReports = async (req, res) => {
    try {
        const allowed = ["open", "reviewed", "closed"];
        const status = req.query.status;
        const filter = status && allowed.includes(status) ? { status } : {};
        const reports = await SeatSwapReport.find(filter)
            .populate("reporter", "name email")
            .populate("reportedUser", "name email status")
            .populate("request", "requestCode trainNumber trainName journeyDate status")
            .sort({ createdAt: -1 })
            .limit(200)
            .lean();
        return res.json({ success: true, count: reports.length, reports });
    } catch (error) {
        console.error("Get SeatSwap reports:", error);
        return res.status(500).json({ success: false, message: "Unable to load SeatSwap reports." });
    }
};

export const updateSeatSwapReportStatus = async (req, res) => {
    try {
        const { status } = req.body;
        if (!["reviewed", "closed"].includes(status)) {
            return res.status(400).json({ success: false, message: "Status must be reviewed or closed." });
        }
        const report = await SeatSwapReport.findByIdAndUpdate(
            req.params.id,
            { $set: { status } },
            { new: true, runValidators: true }
        );
        if (!report) return res.status(404).json({ success: false, message: "SeatSwap report not found." });
        return res.json({ success: true, message: "Report status updated.", report });
    } catch (error) {
        console.error("Update SeatSwap report:", error);
        return res.status(500).json({ success: false, message: "Unable to update SeatSwap report." });
    }
};
