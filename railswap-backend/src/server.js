import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { createServer } from "http";
import { Server } from "socket.io";
import jwt from "jsonwebtoken";

import User from "./models/User.js";
import { createNotification } from "./services/notificationService.js";
import connectDB from "./config/db.js";

import railwayRoutes from "./routes/railwayRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import journeyRoutes from "./routes/journeyRoutes.js";
import exchangeRequestRoutes from "./routes/exchangeRequestRoutes.js";
import pnrRoutes from "./routes/pnrRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import chatRoutes from "./routes/chatRoutes.js";
import seatSwapRoutes from "./routes/seatSwapRoutes.js";

import { expireSeatSwapRequests } from "./controllers/seatSwapController.js";

import ExchangeRequest from "./models/ExchangeRequest.js";
import SeatSwapRequest from "./models/SeatSwapRequest.js";
import SwapProposal from "./models/SwapProposal.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// =====================================================
// CORS CONFIGURATION
// =====================================================

// Permanent frontend URLs and local development URLs
const allowedOrigins = [
    "https://railswap.pages.dev",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
];

// Additional origins can be configured in Render environment variables.
// Example:
// CORS_ORIGINS=https://example.pages.dev,https://another.example.com
const extraOrigins = (process.env.CORS_ORIGINS || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

const allAllowedOrigins = [
    ...new Set([...allowedOrigins, ...extraOrigins]),
];

// Allow permanent domains and Cloudflare Pages preview deployments.
const isAllowedOrigin = (origin) => {
    if (!origin) {
        return true;
    }

    if (allAllowedOrigins.includes(origin)) {
        return true;
    }

    // Cloudflare Pages preview URL:
    // https://32b5c86a.railswap.pages.dev
    const cloudflarePreviewPattern =
        /^https:\/\/[a-f0-9]+\.railswap\.pages\.dev$/i;

    return cloudflarePreviewPattern.test(origin);
};

const corsOrigin = (origin, callback) => {
    if (isAllowedOrigin(origin)) {
        return callback(null, true);
    }

    console.error("CORS blocked origin:", origin);

    return callback(
        new Error(`CORS blocked origin: ${origin}`)
    );
};

const corsOptions = {
    origin: corsOrigin,
    credentials: true,
    methods: [
        "GET",
        "POST",
        "PUT",
        "PATCH",
        "DELETE",
        "OPTIONS",
    ],
    allowedHeaders: [
        "Content-Type",
        "Authorization",
    ],
};

app.use(cors(corsOptions));

// =====================================================
// HTTP SERVER + SOCKET.IO
// =====================================================

const httpServer = createServer(app);

const io = new Server(httpServer, {
    cors: {
        origin: corsOrigin,
        methods: ["GET", "POST"],
        credentials: true,
    },
});

// =====================================================
// SOCKET AUTHENTICATION
// =====================================================

io.use(async (socket, next) => {
    try {
        const token = socket.handshake.auth?.token;

        if (!token) {
            return next(
                new Error("Authentication required")
            );
        }

        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        const user = await User.findById(
            decoded.userId
        ).select("_id status");

        if (!user || user.status !== "active") {
            return next(
                new Error("Invalid user")
            );
        }

        socket.userId = user._id.toString();

        next();

    } catch (error) {
        next(
            new Error("Invalid or expired token")
        );
    }
});

// =====================================================
// SOCKET CONNECTION
// =====================================================

const activeUserSockets = new Map();

io.on("connection", (socket) => {

    console.log(
        "Socket connected:",
        socket.userId
    );

    socket.join(`user:${socket.userId}`);
    const socketSet = activeUserSockets.get(socket.userId) || new Set();
    socketSet.add(socket.id);
    activeUserSockets.set(socket.userId, socketSet);
    

    const getJoinedChatRoom = (room) => {
        if (!room || !socket.rooms.has(room)) return null;
        return room;
    };

    socket.on("chat:typing", ({ room } = {}) => {
        const validRoom = getJoinedChatRoom(room);
        if (validRoom) socket.to(validRoom).emit("chat:typing", { userId: socket.userId, room: validRoom });
    });
    socket.on("chat:stop-typing", ({ room } = {}) => {
        const validRoom = getJoinedChatRoom(room);
        if (validRoom) socket.to(validRoom).emit("chat:stop-typing", { userId: socket.userId, room: validRoom });
    });

    // WebRTC signaling is relayed only inside a conversation room the
    // authenticated socket has already joined through chat:join.
    for (const event of ["call:offer", "call:answer", "call:ice-candidate", "call:reject", "call:end"]) {
        socket.on(event, ({ room, ...payload } = {}) => {
            const validRoom = getJoinedChatRoom(room);
            if (!validRoom) return socket.emit("call:error", { message: "Join the conversation before calling." });
            socket.to(validRoom).emit(event, { ...payload, room: validRoom, from: socket.userId });
        });
    }

    // JOIN CHAT
    socket.on(
        "chat:join",
        async ({
            requestId,
            proposalId,
            conversationType
        } = {}) => {

            try {

                // SeatSwap chat
                if (
                    conversationType === "seatswap" &&
                    proposalId
                ) {

                    const proposal =
                        await SwapProposal.findById(proposalId)
                            .select(
                                "requester requestOwner status"
                            );

                    const participant =
                        proposal &&
                        [
                            String(proposal.requester),
                            String(proposal.requestOwner),
                        ].includes(socket.userId);

                    if (
                        participant &&
                        ["accepted", "completed"].includes(
                            proposal.status
                        )
                    ) {

                        const room = `chat:seatswap:${proposalId}`;
                        socket.join(room);
                        socket.to(room).emit("user:status", { userId: socket.userId, online: true });

                    } else {

                        socket.emit("chat:error", {
                            message: "Chat access denied.",
                        });

                    }

                    return;
                }

                // Existing exchange request chat
                if (!requestId) return;

                const request =
                    await ExchangeRequest.findById(requestId)
                        .select(
                            "requester receiver status"
                        );

                const participant =
                    request &&
                    [
                        String(request.requester),
                        String(request.receiver),
                    ].includes(socket.userId);

                if (
                    participant &&
                    request.status === "accepted"
                ) {

                    const room = `chat:${requestId}`;
                    socket.join(room);
                    socket.to(room).emit("user:status", { userId: socket.userId, online: true });

                } else {

                    socket.emit("chat:error", {
                        message: "Chat access denied.",
                    });

                }

            } catch (error) {

                socket.emit("chat:error", {
                    message: "Unable to join chat.",
                });

            }
        }
    );

    // LEAVE CHAT
    socket.on(
        "chat:leave",
        ({
            requestId,
            proposalId,
            conversationType
        } = {}) => {

            if (
                conversationType === "seatswap" &&
                proposalId
            ) {

                socket.leave(
                    `chat:seatswap:${proposalId}`
                );

            }

            if (requestId) {
                socket.leave(`chat:${requestId}`);
            }

        }
    );

    // DISCONNECT
    socket.on("disconnecting", () => {
        const sockets = activeUserSockets.get(socket.userId);
        if (sockets?.size > 1) return;
        for (const room of socket.rooms) {
            if (room.startsWith("chat:")) socket.to(room).emit("user:status", { userId: socket.userId, online: false, lastSeen: new Date() });
        }
    });

    socket.on("disconnect", () => {
        const sockets = activeUserSockets.get(socket.userId);
        if (sockets) {
            sockets.delete(socket.id);
            if (sockets.size === 0) {
                activeUserSockets.delete(socket.userId);
            }
        }
        console.log("Socket disconnected:", socket.userId);
    });

});

// Make Socket.IO available in controllers
app.set("io", io);

// =====================================================
// EXPIRED REQUEST CLEANUP
// =====================================================

const sweepExpiredSwaps = async () => {

    try {

        const Journey =
            (await import("./models/Journey.js")).default;

        const expired = await ExchangeRequest.find({
            status: "pending",
            expiresAt: {
                $lte: new Date(),
            },
        });

        for (const request of expired) {

            request.status = "cancelled";
            request.cancellationReason = "expired";

            await request.save();

            await Journey.updateMany(
                {
                    _id: {
                        $in: [
                            request.requesterJourney,
                            request.receiverJourney,
                        ],
                    },
                    seatLockedUntil: {
                        $ne: null,
                    },
                },
                {
                    $set: {
                        seatLockedUntil: null,
                    },
                }
            );

            // Notify requester
            await createNotification(io, {
                userId: request.requester,
                title: "Swap request expired",
                message:
                    "Your seat swap request expired because it was not answered within 24 hours.",
                type: "swap_expired",
                requestId: request._id,
            });

            // Notify receiver
            await createNotification(io, {
                userId: request.receiver,
                title: "Swap request expired",
                message:
                    "A seat swap request expired after 24 hours.",
                type: "swap_expired",
                requestId: request._id,
            });

            io.to(`user:${request.requester}`).emit(
                "swap:expired",
                {
                    requestId: request._id,
                }
            );

            io.to(`user:${request.receiver}`).emit(
                "swap:expired",
                {
                    requestId: request._id,
                }
            );

        }

        // Release all expired seat locks
        await Journey.updateMany(
            {
                seatLockedUntil: {
                    $lte: new Date(),
                },
            },
            {
                $set: {
                    seatLockedUntil: null,
                },
            }
        );

    } catch (error) {

        console.error(
            "Swap expiry sweep failed:",
            error.message
        );

    }

};

// Run cleanup every minute
setInterval(
    sweepExpiredSwaps,
    60 * 1000
);

// =====================================================
// MIDDLEWARE
// =====================================================

app.use(express.json());

app.use(
    express.urlencoded({
        extended: true,
    })
);

// =====================================================
// TEST ROUTE
// =====================================================

app.get("/", (req, res) => {

    res.json({
        success: true,
        message: "RailSwap Backend API is running.",
    });

});

// =====================================================
// EXISTING API ROUTES
// =====================================================

app.use("/api/auth", authRoutes);

app.use("/api/journeys", journeyRoutes);

app.use(
    "/api/exchange-requests",
    exchangeRequestRoutes
);

app.use("/api/pnr", pnrRoutes);

app.use("/api/admin", adminRoutes);

app.use(
    "/api/notifications",
    notificationRoutes
);

app.use("/api/chat", chatRoutes);

app.use("/api/seat-swap", seatSwapRoutes);

app.use("/api/railway", railwayRoutes);

// =====================================================
// 404 HANDLER
// =====================================================

app.use((req, res) => {

    res.status(404).json({
        success: false,
        message: `Route not found: ${req.method} ${req.originalUrl}`,
    });

});

// =====================================================
// ERROR HANDLER
// =====================================================

app.use((error, req, res, next) => {

    console.error(
        "Backend Error:",
        error.message
    );

    if (error.message?.startsWith("CORS blocked origin:")) {

        return res.status(403).json({
            success: false,
            message: "Origin not allowed by CORS policy.",
        });

    }

    return res.status(500).json({
        success: false,
        message: "Internal server error.",
    });

});

// =====================================================
// START SERVER AFTER DATABASE CONNECTION
// =====================================================

const startServer = async () => {

    try {

        console.log("⏳ Connecting to MongoDB...");

        await connectDB();

        console.log("✅ Database ready");

        // Create indexes
        await Promise.all([
            SeatSwapRequest.createIndexes(),
            SwapProposal.createIndexes(),
        ]);

        console.log("✅ Database indexes ready");

        // Run SeatSwap expiry cleanup
        const runSeatSwapExpiry = () => {

            expireSeatSwapRequests(io).catch(
                (error) => {
                    console.error(
                        "SeatSwap expiry sweep failed:",
                        error.message
                    );
                }
            );

        };

        runSeatSwapExpiry();

        // Run every hour
        setInterval(
            runSeatSwapExpiry,
            60 * 60 * 1000
        );

        // Run initial expired exchange request cleanup
        sweepExpiredSwaps();

        // Start HTTP server
        httpServer.listen(
            PORT,
            "0.0.0.0",
            () => {

                console.log(
                    `🚆 RailSwap Backend running on port ${PORT}`
                );

                console.log(
                    "✅ CORS configuration loaded"
                );

            }
        );

    } catch (error) {

        console.error(
            "❌ Server startup failed:",
            error.message
        );

        process.exit(1);

    }

};

startServer();