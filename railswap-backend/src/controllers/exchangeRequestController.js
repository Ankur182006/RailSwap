import mongoose from "mongoose";

import ExchangeRequest from "../models/ExchangeRequest.js";
import SeatSwapRequest from "../models/SeatSwapRequest.js";
import SwapProposal from "../models/SwapProposal.js";
import Journey from "../models/Journey.js";
import User from "../models/User.js";
import SeatSwapAudit from "../models/SeatSwapAudit.js";
import { createNotification } from "../services/notificationService.js";
import { validateSwapPair } from "../utils/swapRules.js";


// =====================================================
// HELPERS
// =====================================================

const normalizeObjectId = (value) => {
    if (!value) return null;

    try {
        return new mongoose.Types.ObjectId(value);
    } catch {
        return null;
    }
};

const normalizeDateOnly = (value) => {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return null;
    }

    date.setHours(0, 0, 0, 0);

    return date;
};


// =====================================================
// SEND EXCHANGE REQUEST
// =====================================================

export const sendExchangeRequest = async (req, res) => {
    try {
        const {
            requesterJourneyId,
            receiverJourneyId,
            message,
        } = req.body;

        console.log("");
        console.log("=================================");
        console.log("SEND EXCHANGE REQUEST");
        console.log("REQUESTER USER:", req.user?._id);
        console.log("REQUESTER EMAIL:", req.user?.email);
        console.log("REQUESTER JOURNEY:", requesterJourneyId);
        console.log("RECEIVER JOURNEY:", receiverJourneyId);
        console.log("=================================");

        // -------------------------------------------------
        // BASIC VALIDATION
        // -------------------------------------------------

        if (!requesterJourneyId || !receiverJourneyId) {
            return res.status(400).json({
                success: false,
                message:
                    "Requester journey and receiver journey are required.",
            });
        }

        const requesterJourneyObjectId =
            normalizeObjectId(requesterJourneyId);

        const receiverJourneyObjectId =
            normalizeObjectId(receiverJourneyId);

        if (
            !requesterJourneyObjectId ||
            !receiverJourneyObjectId
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid journey ID.",
            });
        }

        const currentUserId =
            normalizeObjectId(req.user?._id);

        if (!currentUserId) {
            return res.status(401).json({
                success: false,
                message: "Invalid authenticated user.",
            });
        }

        // -------------------------------------------------
        // GET REQUESTER JOURNEY
        // -------------------------------------------------

        const requesterJourney =
            await Journey.findOne({
                _id: requesterJourneyObjectId,
                user: currentUserId,
            });

        if (!requesterJourney) {
            return res.status(404).json({
                success: false,
                message: "Your journey was not found.",
            });
        }

        // -------------------------------------------------
        // GET RECEIVER JOURNEY
        // -------------------------------------------------

        const receiverJourney =
            await Journey.findById(
                receiverJourneyObjectId
            );

        if (!receiverJourney) {
            return res.status(404).json({
                success: false,
                message: "Matching journey was not found.",
            });
        }

        // -------------------------------------------------
        // RECEIVER JOURNEY MUST HAVE AN OWNER
        // -------------------------------------------------

        if (!receiverJourney.user) {
            console.error(
                "❌ RECEIVER JOURNEY HAS NO USER:",
                receiverJourney._id
            );

            return res.status(400).json({
                success: false,
                message:
                    "The matching journey has no valid owner.",
            });
        }

        const receiverUserId =
            normalizeObjectId(receiverJourney.user);

        if (!receiverUserId) {
            return res.status(400).json({
                success: false,
                message:
                    "The matching journey has an invalid owner.",
            });
        }

        console.log(
            "REQUESTER USER ID:",
            currentUserId.toString()
        );

        console.log(
            "RECEIVER USER ID:",
            receiverUserId.toString()
        );

        // -------------------------------------------------
        // VERIFY RECEIVER USER EXISTS
        // -------------------------------------------------

        const receiverUser =
            await User.findById(receiverUserId)
                .select("_id name email mobile");

        if (!receiverUser) {
            console.error(
                "❌ RECEIVER USER NOT FOUND:",
                receiverUserId.toString()
            );

            return res.status(400).json({
                success: false,
                message:
                    "The owner of the matching journey no longer exists.",
            });
        }

        console.log(
            "RECEIVER USER VERIFIED:",
            receiverUser.email
        );

        // -------------------------------------------------
        // CANNOT REQUEST OWN JOURNEY
        // -------------------------------------------------

        if (
            receiverUserId.toString() ===
            currentUserId.toString()
        ) {
            return res.status(400).json({
                success: false,
                message:
                    "You cannot send an exchange request to yourself.",
            });
        }

        // Prevent collisions with the dedicated SeatSwap workflow.
        if (requesterJourney.seatSwapMatched === true || receiverJourney.seatSwapMatched === true) {
            return res.status(409).json({ success:false, message:"One of these journeys is already matched in SeatSwap." });
        }
        const seatSwapRequestExists = await SeatSwapRequest.exists({ status:"active", $or:[{journey:requesterJourney._id},{journey:receiverJourney._id}] });
        if (seatSwapRequestExists) {
            return res.status(409).json({ success:false, message:"Cancel the active SeatSwap request before using the legacy exchange workflow." });
        }
        const pendingSeatSwapProposal = await SwapProposal.exists({ status:"pending", proposerJourney: { $in:[requesterJourney._id,receiverJourney._id] } });
        if (pendingSeatSwapProposal) {
            return res.status(409).json({success:false,message:"One of these journeys is part of a pending SeatSwap proposal."});
        }

        // -------------------------------------------------
        // BOTH JOURNEYS MUST ALLOW EXCHANGE
        // -------------------------------------------------

        if (
            requesterJourney.exchangeAllowed !== true ||
            receiverJourney.exchangeAllowed !== true
        ) {
            return res.status(400).json({
                success: false,
                message:
                    "Exchange is not allowed for one of these journeys.",
            });
        }

        // -------------------------------------------------
        // BOTH JOURNEYS MUST BE ACTIVE
        // -------------------------------------------------

        if (
            requesterJourney.status !== "active" ||
            receiverJourney.status !== "active"
        ) {
            return res.status(400).json({
                success: false,
                message:
                    "One of the journeys is no longer available.",
            });
        }

        // -------------------------------------------------
        // BOTH TICKETS MUST BE VERIFIED
        // -------------------------------------------------

        if (
            requesterJourney.pnrVerified !== true ||
            receiverJourney.pnrVerified !== true
        ) {
            return res.status(400).json({
                success: false,
                message:
                    "Both journeys must have verified PNRs.",
            });
        }

        // -------------------------------------------------
        // BOTH TICKETS MUST BE CONFIRMED
        // -------------------------------------------------

        const reservedStatuses = ["confirmed", "rac"];
        if (!reservedStatuses.includes(requesterJourney.bookingStatus) || !reservedStatuses.includes(receiverJourney.bookingStatus)) {
            return res.status(400).json({ success: false, message: "Only reserved confirmed or RAC tickets can be swapped; waitlisted/cancelled tickets are not eligible." });
        }
        if (String(requesterJourney.seatNumber).toLowerCase().includes("standing") || String(receiverJourney.seatNumber).toLowerCase().includes("standing")) {
            return res.status(400).json({ success: false, message: "Standing-seat swaps are not allowed." });
        }

        // -------------------------------------------------
        // SAME TRAIN
        // -------------------------------------------------

        if (
            String(requesterJourney.trainNumber).trim() !==
            String(receiverJourney.trainNumber).trim()
        ) {
            return res.status(400).json({
                success: false,
                message:
                    "Both journeys must be for the same train.",
            });
        }

        // -------------------------------------------------
        // SAME CLASS
        // -------------------------------------------------

        if (
            requesterJourney.seatClass !==
            receiverJourney.seatClass
        ) {
            return res.status(400).json({
                success: false,
                message:
                    "Both journeys must have the same seat class.",
            });
        }

        // -------------------------------------------------
        // SAME JOURNEY DATE
        // -------------------------------------------------

        const requesterDate =
            normalizeDateOnly(
                requesterJourney.journeyDate
            );

        const receiverDate =
            normalizeDateOnly(
                receiverJourney.journeyDate
            );

        if (!requesterDate || !receiverDate) {
            return res.status(400).json({
                success: false,
                message:
                    "Invalid journey date.",
            });
        }

        if (
            requesterDate.getTime() !==
            receiverDate.getTime()
        ) {
            return res.status(400).json({
                success: false,
                message:
                    "Both journeys must have the same journey date.",
            });
        }

        // -------------------------------------------------
        if ((requesterJourney.seatLockedUntil && requesterJourney.seatLockedUntil > new Date()) || (receiverJourney.seatLockedUntil && receiverJourney.seatLockedUntil > new Date())) {
            return res.status(409).json({ success: false, message: "One of these seats is temporarily locked by another swap request. Try again after the 30-minute lock." });
        }

        // Business validation rules
        if ((requesterJourney.swapAttempts || 0) >= 3 || (receiverJourney.swapAttempts || 0) >= 3) return res.status(429).json({ success: false, message: "Maximum 3 swap attempts allowed per PNR." });
        if ((requesterJourney.childUnderFive && !requesterJourney.accompaniedByAdult) || (receiverJourney.childUnderFive && !receiverJourney.accompaniedByAdult)) return res.status(400).json({ success: false, message: "A child under 5 must be accompanied by an adult." });
        if ((requesterJourney.compartmentType === "ladies" || receiverJourney.compartmentType === "ladies") && (requesterJourney.passengerGender !== "female" || receiverJourney.passengerGender !== "female")) return res.status(400).json({ success: false, message: "Ladies compartment swaps are allowed only between female passengers." });
        if (String(requesterJourney.bookingCategory || "general").toLowerCase().includes("tatkal") && String(requesterJourney.bookingCategory).toLowerCase() !== String(receiverJourney.bookingCategory || "general").toLowerCase()) return res.status(400).json({ success: false, message: "Tatkal seats require the same booking category." });
        if (requesterJourney.bookingStatus === "confirmed" && receiverJourney.bookingStatus === "rac" && !receiverJourney.chartPrepared) return res.status(400).json({ success: false, message: "A confirmed passenger cannot swap to RAC before chart preparation." });

        // CHECK EXISTING PENDING REQUEST
        // -------------------------------------------------

        const existingRequest =
            await ExchangeRequest.findOne({
                requester: currentUserId,
                receiver: receiverUserId,
                requesterJourney:
                    requesterJourneyObjectId,
                receiverJourney:
                    receiverJourneyObjectId,
                status: "pending",
            }) || await ExchangeRequest.findOne({
                requester: receiverUserId,
                receiver: currentUserId,
                requesterJourney: receiverJourneyObjectId,
                receiverJourney: requesterJourneyObjectId,
                status: "pending",
            });

        if (existingRequest) {
            return res.status(409).json({
                success: false,
                message:
                    "An exchange request is already pending.",
            });
        }

        // -------------------------------------------------
        // CREATE REQUEST
        // -------------------------------------------------

        const cleanMessage =
            typeof message === "string"
                ? message.trim().slice(0, 500)
                : "";

        const exchangeRequest =
            await ExchangeRequest.create({
                requester: currentUserId,

                receiver: receiverUserId,

                requesterJourney:
                    requesterJourneyObjectId,

                receiverJourney:
                    receiverJourneyObjectId,

                message: cleanMessage,
                status: "pending",
                expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
                lockExpiresAt: new Date(Date.now() + 30 * 60 * 1000),
            });

        requesterJourney.swapAttempts = (requesterJourney.swapAttempts || 0) + 1;
        receiverJourney.swapAttempts = (receiverJourney.swapAttempts || 0) + 1;
        requesterJourney.seatLockedUntil = exchangeRequest.lockExpiresAt;
        receiverJourney.seatLockedUntil = exchangeRequest.lockExpiresAt;
        await requesterJourney.save();
        await receiverJourney.save();
        await createNotification(req.app.get("io"), { userId: receiverUserId, title: "New seat swap request", message: `${req.user.name || "A passenger"} has sent you a seat swap request.`, type: "swap_request", requestId: exchangeRequest._id });
        req.app.get("io")?.to(`user:${receiverUserId}`).emit("swap:request", { requestId: exchangeRequest._id });

        console.log("");
        console.log("=================================");
        console.log("✅ EXCHANGE REQUEST CREATED");
        console.log("REQUEST ID:", exchangeRequest._id);
        console.log(
            "REQUESTER:",
            exchangeRequest.requester.toString()
        );
        console.log(
            "RECEIVER:",
            exchangeRequest.receiver.toString()
        );
        console.log(
            "REQUESTER JOURNEY:",
            exchangeRequest.requesterJourney.toString()
        );
        console.log(
            "RECEIVER JOURNEY:",
            exchangeRequest.receiverJourney.toString()
        );
        console.log(
            "STATUS:",
            exchangeRequest.status
        );
        console.log("=================================");
        console.log("");

        // -------------------------------------------------
        // POPULATE RESPONSE
        // -------------------------------------------------

        const populatedRequest =
            await ExchangeRequest.findById(
                exchangeRequest._id
            )
                .populate(
                    "requester",
                    "name email mobile"
                )
                .populate(
                    "receiver",
                    "name email mobile"
                )
                .populate(
                    "requesterJourney",
                    "trainNumber trainName journeyDate fromStation fromStationCode toStation toStationCode seatClass coach seatNumber berthType bookingStatus exchangeAllowed status"
                )
                .populate(
                    "receiverJourney",
                    "trainNumber trainName journeyDate fromStation fromStationCode toStation toStationCode seatClass coach seatNumber berthType bookingStatus exchangeAllowed status"
                );

        console.log(
            "POPULATED REQUEST RECEIVER:",
            populatedRequest?.receiver?._id
        );

        return res.status(201).json({
            success: true,
            message:
                "Exchange request sent successfully.",
            request: populatedRequest,
        });

    } catch (error) {
        console.error(
            "❌ Send exchange request error:",
            error
        );

        return res.status(500).json({
            success: false,
            message:
                "Server error while sending exchange request.",
        });
    }
};


// =====================================================
// GET RECEIVED REQUESTS
// =====================================================

export const getReceivedRequests = async (
    req,
    res
) => {
    try {
        const currentUserId =
            normalizeObjectId(req.user?._id);

        if (!currentUserId) {
            return res.status(401).json({
                success: false,
                message: "Invalid authenticated user.",
            });
        }

        console.log("");
        console.log("=================================");
        console.log(
            "GET RECEIVED EXCHANGE REQUESTS"
        );
        console.log(
            "CURRENT USER:",
            currentUserId.toString()
        );
        console.log(
            "CURRENT EMAIL:",
            req.user?.email
        );
        console.log("=================================");

        const requests =
            await ExchangeRequest.find({
                receiver: currentUserId,
            })
                .populate(
                    "requester",
                    "name email mobile"
                )
                .populate(
                    "receiver",
                    "name email mobile"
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
                });

        console.log(
            "RECEIVED COUNT:",
            requests.length
        );

        requests.forEach((request, index) => {
            console.log("---------------------------------");
            console.log(
                `RECEIVED REQUEST ${index + 1}`
            );
            console.log(
                "REQUEST ID:",
                request._id.toString()
            );
            console.log(
                "REQUESTER ID:",
                request.requester?._id?.toString() || null
            );
            console.log(
                "RECEIVER ID:",
                request.receiver?._id?.toString() || null
            );
            console.log(
                "STATUS:",
                request.status
            );
        });

        console.log("=================================");
        console.log("");

        return res.status(200).json({
            success: true,
            count: requests.length,
            requests,
        });

    } catch (error) {
        console.error(
            "❌ Get received requests error:",
            error
        );

        return res.status(500).json({
            success: false,
            message:
                "Server error while fetching received requests.",
        });
    }
};


// =====================================================
// GET SENT REQUESTS
// =====================================================

export const getSentRequests = async (
    req,
    res
) => {
    try {
        const currentUserId =
            normalizeObjectId(req.user?._id);

        if (!currentUserId) {
            return res.status(401).json({
                success: false,
                message: "Invalid authenticated user.",
            });
        }

        console.log("");
        console.log("=================================");
        console.log(
            "GET SENT EXCHANGE REQUESTS"
        );
        console.log(
            "CURRENT USER:",
            currentUserId.toString()
        );
        console.log(
            "CURRENT EMAIL:",
            req.user?.email
        );
        console.log("=================================");

        const requests =
            await ExchangeRequest.find({
                requester: currentUserId,
            })
                .populate(
                    "requester",
                    "name email mobile"
                )
                .populate(
                    "receiver",
                    "name email mobile"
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
                });

        console.log(
            "SENT COUNT:",
            requests.length
        );

        requests.forEach((request, index) => {
            console.log("---------------------------------");
            console.log(
                `SENT REQUEST ${index + 1}`
            );
            console.log(
                "REQUEST ID:",
                request._id.toString()
            );
            console.log(
                "REQUESTER ID:",
                request.requester?._id?.toString() || null
            );
            console.log(
                "RECEIVER ID:",
                request.receiver?._id?.toString() || null
            );
            console.log(
                "STATUS:",
                request.status
            );
        });

        console.log("=================================");
        console.log("");

        return res.status(200).json({
            success: true,
            count: requests.length,
            requests,
        });

    } catch (error) {
        console.error(
            "❌ Get sent requests error:",
            error
        );

        return res.status(500).json({
            success: false,
            message:
                "Server error while fetching sent requests.",
        });
    }
};


// =====================================================
// ACCEPT EXCHANGE REQUEST
// =====================================================

export const acceptExchangeRequest = async (
    req,
    res
) => {
    const session =
        await mongoose.startSession();

    try {
        session.startTransaction();

        const { id } = req.params;

        const currentUserId =
            normalizeObjectId(req.user?._id);

        const requestId =
            normalizeObjectId(id);

        if (!currentUserId || !requestId) {
            await session.abortTransaction();

            return res.status(400).json({
                success: false,
                message:
                    "Invalid user or request ID.",
            });
        }

        console.log("");
        console.log("=================================");
        console.log(
            "ACCEPT EXCHANGE REQUEST"
        );
        console.log(
            "REQUEST ID:",
            requestId.toString()
        );
        console.log(
            "CURRENT USER:",
            currentUserId.toString()
        );
        console.log("=================================");

        // -------------------------------------------------
        // GET PENDING REQUEST
        // RECEIVER ONLY
        // -------------------------------------------------

        const request =
            await ExchangeRequest.findOne({
                _id: requestId,
                receiver: currentUserId,
                status: "pending",
            }).session(session);

        if (!request) {
            await session.abortTransaction();

            return res.status(404).json({
                success: false,
                message:
                    "Pending exchange request not found.",
            });
        }

        if (request.expiresAt && request.expiresAt <= new Date()) {
            request.status = "cancelled";
            request.cancellationReason = "expired";
            await request.save({ session });
            await session.commitTransaction();
            return res.status(410).json({ success: false, message: "Swap request expired after 24 hours." });
        }
        if (request.lockExpiresAt && request.lockExpiresAt <= new Date()) {
            await session.abortTransaction();
            return res.status(409).json({ success: false, message: "The 30-minute seat lock expired. Send a new request." });
        }

        // -------------------------------------------------
        // GET REQUESTER JOURNEY
        // -------------------------------------------------

        const requesterJourney =
            await Journey.findOne({
                _id: request.requesterJourney,
                user: request.requester,
            }).session(session);

        // -------------------------------------------------
        // GET RECEIVER JOURNEY
        // -------------------------------------------------

        const receiverJourney =
            await Journey.findOne({
                _id: request.receiverJourney,
                user: request.receiver,
            }).session(session);

        if (
            !requesterJourney ||
            !receiverJourney
        ) {
            await session.abortTransaction();

            return res.status(404).json({
                success: false,
                message:
                    "One or both journeys no longer exist.",
            });
        }

        // -------------------------------------------------
        if (requesterJourney.seatSwapMatched === true || receiverJourney.seatSwapMatched === true) {
            await session.abortTransaction();
            return res.status(409).json({success:false,message:"One of these journeys is already matched in SeatSwap."});
        }
        const activeSeatSwap = await SeatSwapRequest.findOne({status:"active",journey:{$in:[requesterJourney._id,receiverJourney._id]}}).session(session);
        const pendingSeatSwapProposal = await SwapProposal.findOne({status:"pending",proposerJourney:{$in:[requesterJourney._id,receiverJourney._id]}}).session(session);
        if (pendingSeatSwapProposal) {
            await session.abortTransaction();
            return res.status(409).json({success:false,message:"One of these journeys is part of a pending SeatSwap proposal."});
        }
        if (activeSeatSwap) {
            await session.abortTransaction();
            return res.status(409).json({success:false,message:"An active SeatSwap request exists for one of these journeys. Cancel it before accepting this proposal."});
        }

        const premiumClasses = ["1A", "2A", "EC"];
        if ((premiumClasses.includes(requesterJourney.seatClass) || premiumClasses.includes(receiverJourney.seatClass) || requesterJourney.wheelchairSpace || receiverJourney.wheelchairSpace) && !request.tcVerified) {
            await session.abortTransaction();
            return res.status(403).json({ success: false, message: "TC verification is required for premium-class swaps." });
        }
        if (requesterJourney.tcCheckedAt || receiverJourney.tcCheckedAt) {
            await session.abortTransaction();
            return res.status(409).json({ success: false, message: "TC has already checked these seats; reservation-counter review is required." });
        }
        const eligibilityError = validateSwapPair(requesterJourney, receiverJourney, {
            tcVerified: request.tcVerified,
            skipSeatLock: true, // this request owns the active 30-minute lock
        });
        if (eligibilityError) {
            await session.abortTransaction();
            return res.status(400).json({ success: false, message: eligibilityError });
        }

        // PREVENT SELF EXCHANGE
        // -------------------------------------------------

        if (
            request.requester.toString() ===
            request.receiver.toString()
        ) {
            await session.abortTransaction();

            return res.status(400).json({
                success: false,
                message:
                    "Requester and receiver cannot be the same user.",
            });
        }

        // -------------------------------------------------
        // JOURNEYS ACTIVE
        // -------------------------------------------------

        if (
            requesterJourney.status !== "active" ||
            receiverJourney.status !== "active"
        ) {
            await session.abortTransaction();

            return res.status(400).json({
                success: false,
                message:
                    "One of the journeys is no longer available.",
            });
        }

        // -------------------------------------------------
        // EXCHANGE ALLOWED
        // -------------------------------------------------

        if (
            requesterJourney.exchangeAllowed !== true ||
            receiverJourney.exchangeAllowed !== true
        ) {
            await session.abortTransaction();

            return res.status(400).json({
                success: false,
                message:
                    "Exchange is no longer allowed for one of these journeys.",
            });
        }

        // -------------------------------------------------
        // PNR VERIFIED
        // -------------------------------------------------

        if (
            requesterJourney.pnrVerified !== true ||
            receiverJourney.pnrVerified !== true
        ) {
            await session.abortTransaction();

            return res.status(400).json({
                success: false,
                message:
                    "Both journeys must have verified PNRs.",
            });
        }

        // -------------------------------------------------
        // CONFIRMED TICKETS
        // -------------------------------------------------

        const reservedStatuses = ["confirmed", "rac"];
        if (!reservedStatuses.includes(requesterJourney.bookingStatus) || !reservedStatuses.includes(receiverJourney.bookingStatus)) {
            await session.abortTransaction();
            return res.status(400).json({ success: false, message: "Only confirmed or RAC tickets can be swapped; waitlisted/cancelled tickets are not eligible." });
        }
        if (String(requesterJourney.seatNumber).toLowerCase().includes("standing") || String(receiverJourney.seatNumber).toLowerCase().includes("standing")) {
            await session.abortTransaction();
            return res.status(400).json({ success: false, message: "Standing-seat swaps are not allowed." });
        }
        if ((requesterJourney.childUnderFive && !requesterJourney.accompaniedByAdult) || (receiverJourney.childUnderFive && !receiverJourney.accompaniedByAdult)) {
            await session.abortTransaction();
            return res.status(400).json({ success: false, message: "A child under 5 must be accompanied by an adult." });
        }
        if ((requesterJourney.compartmentType === "ladies" || receiverJourney.compartmentType === "ladies") && (requesterJourney.passengerGender !== "female" || receiverJourney.passengerGender !== "female")) {
            await session.abortTransaction();
            return res.status(400).json({ success: false, message: "Ladies compartment swaps are allowed only between female passengers." });
        }
        if (String(requesterJourney.bookingCategory || "general").toLowerCase().includes("tatkal") && String(requesterJourney.bookingCategory).toLowerCase() !== String(receiverJourney.bookingCategory || "general").toLowerCase()) {
            await session.abortTransaction();
            return res.status(400).json({ success: false, message: "Tatkal seats require the same booking category." });
        }
        if (requesterJourney.bookingStatus === "confirmed" && receiverJourney.bookingStatus === "rac" && !receiverJourney.chartPrepared) {
            await session.abortTransaction();
            return res.status(400).json({ success: false, message: "A confirmed passenger cannot swap to RAC before chart preparation." });
        }
        if (receiverJourney.bookingStatus === "confirmed" && requesterJourney.bookingStatus === "rac" && !requesterJourney.chartPrepared) {
            await session.abortTransaction();
            return res.status(400).json({ success: false, message: "A confirmed passenger cannot swap to RAC before chart preparation." });
        }

        // -------------------------------------------------
        // SAME TRAIN
        // -------------------------------------------------

        if (
            String(requesterJourney.trainNumber).trim() !==
            String(receiverJourney.trainNumber).trim()
        ) {
            await session.abortTransaction();

            return res.status(400).json({
                success: false,
                message:
                    "Both journeys must be for the same train.",
            });
        }

        // -------------------------------------------------
        // SAME CLASS
        // -------------------------------------------------

        if (
            requesterJourney.seatClass !==
            receiverJourney.seatClass
        ) {
            await session.abortTransaction();

            return res.status(400).json({
                success: false,
                message:
                    "Both journeys must have the same seat class.",
            });
        }

        // -------------------------------------------------
        // SAME DATE
        // -------------------------------------------------

        const requesterDate =
            normalizeDateOnly(
                requesterJourney.journeyDate
            );

        const receiverDate =
            normalizeDateOnly(
                receiverJourney.journeyDate
            );

        if (!requesterDate || !receiverDate) {
            await session.abortTransaction();

            return res.status(400).json({
                success: false,
                message:
                    "Invalid journey date.",
            });
        }

        if (
            requesterDate.getTime() !==
            receiverDate.getTime()
        ) {
            await session.abortTransaction();

            return res.status(400).json({
                success: false,
                message:
                    "Both journeys must have the same journey date.",
            });
        }

        // -------------------------------------------------
        // CHECK ACCEPTED CONFLICT
        // -------------------------------------------------

        const conflictingRequest =
            await ExchangeRequest.findOne({
                _id: {
                    $ne: request._id,
                },

                status: "accepted",

                $or: [
                    {
                        requesterJourney:
                            requesterJourney._id,
                    },
                    {
                        receiverJourney:
                            requesterJourney._id,
                    },
                    {
                        requesterJourney:
                            receiverJourney._id,
                    },
                    {
                        receiverJourney:
                            receiverJourney._id,
                    },
                ],
            }).session(session);

        if (conflictingRequest) {
            await session.abortTransaction();

            return res.status(409).json({
                success: false,
                message:
                    "One of these journeys has already been exchanged.",
            });
        }

        // -------------------------------------------------
        // SAVE ORIGINAL SEATS
        // -------------------------------------------------

        const requesterCoach =
            requesterJourney.coach;

        const requesterSeat =
            requesterJourney.seatNumber;

        const receiverCoach =
            receiverJourney.coach;

        const receiverSeat =
            receiverJourney.seatNumber;

        // -------------------------------------------------
        // SWAP INTERNAL RAILSWAP RECORDS
        // -------------------------------------------------

        requesterJourney.coach =
            receiverCoach;

        requesterJourney.seatNumber =
            receiverSeat;

        receiverJourney.coach =
            requesterCoach;

        receiverJourney.seatNumber =
            requesterSeat;

        // -------------------------------------------------
        // UPDATE JOURNEY STATUS
        // -------------------------------------------------

        requesterJourney.status =
            "exchanged";

        receiverJourney.status =
            "exchanged";
        requesterJourney.seatLockedUntil = null;
        receiverJourney.seatLockedUntil = null;

        requesterJourney.exchangeAllowed =
            false;

        receiverJourney.exchangeAllowed =
            false;

        // -------------------------------------------------
        // UPDATE REQUEST
        // -------------------------------------------------

        request.status =
            "accepted";

        request.respondedAt =
            new Date();

        // -------------------------------------------------
        // SAVE
        // -------------------------------------------------

        await requesterJourney.save({
            session,
        });

        await receiverJourney.save({
            session,
        });

        await request.save({
            session,
        });

        // -------------------------------------------------
        // COMMIT
        // -------------------------------------------------

        await session.commitTransaction();

        console.log("");
        console.log("=================================");
        console.log("✅ EXCHANGE COMPLETED");
        console.log(
            "REQUEST ID:",
            request._id.toString()
        );
        console.log(
            "REQUESTER:",
            request.requester.toString()
        );
        console.log(
            "RECEIVER:",
            request.receiver.toString()
        );
        console.log(
            "REQUESTER NEW SEAT:",
            requesterJourney.coach,
            requesterJourney.seatNumber
        );
        console.log(
            "RECEIVER NEW SEAT:",
            receiverJourney.coach,
            receiverJourney.seatNumber
        );
        console.log(
            "REQUEST STATUS:",
            request.status
        );
        console.log("=================================");
        console.log("");

        await SeatSwapAudit.create([
            { request: request._id, journey: requesterJourney._id, actor: currentUserId, action: "seat_swapped", oldCoach: requesterCoach, oldSeatNumber: requesterSeat, newCoach: requesterJourney.coach, newSeatNumber: requesterJourney.seatNumber },
            { request: request._id, journey: receiverJourney._id, actor: currentUserId, action: "seat_swapped", oldCoach: receiverCoach, oldSeatNumber: receiverSeat, newCoach: receiverJourney.coach, newSeatNumber: receiverJourney.seatNumber },
        ]);
        await createNotification(req.app.get("io"), { userId: request.requester, title: "Seat swap confirmed", message: "Your swap request was accepted. Your seats have been exchanged.", type: "swap_accepted", requestId: request._id });
        await createNotification(req.app.get("io"), { userId: request.receiver, title: "Seat swap confirmed", message: "You accepted the swap. Your seats have been exchanged.", type: "swap_accepted", requestId: request._id });
        req.app.get("io")?.to(`user:${request.requester}`).emit("swap:confirmed", { requestId: request._id });
        req.app.get("io")?.to(`user:${request.receiver}`).emit("swap:confirmed", { requestId: request._id });

        return res.status(200).json({
            success: true,

            message:
                "Exchange request accepted and seats exchanged successfully.",

            request: {
                id: request._id,
                status: request.status,
                respondedAt: request.respondedAt,
            },

            exchangedJourneys: {
                requesterJourney: {
                    id: requesterJourney._id,
                    coach:
                        requesterJourney.coach,
                    seatNumber:
                        requesterJourney.seatNumber,
                    status:
                        requesterJourney.status,
                },

                receiverJourney: {
                    id: receiverJourney._id,
                    coach:
                        receiverJourney.coach,
                    seatNumber:
                        receiverJourney.seatNumber,
                    status:
                        receiverJourney.status,
                },
            },
        });

    } catch (error) {
        try {
            await session.abortTransaction();
        } catch (abortError) {
            console.error(
                "Transaction abort error:",
                abortError
            );
        }

        console.error(
            "❌ Accept exchange request error:",
            error
        );

        return res.status(500).json({
            success: false,
            message:
                "Server error while accepting exchange request.",
            error:
                process.env.NODE_ENV === "development"
                    ? error.message
                    : undefined,
        });

    } finally {
        await session.endSession();
    }
};


// =====================================================
// REJECT EXCHANGE REQUEST
// =====================================================

export const rejectExchangeRequest = async (
    req,
    res
) => {
    try {
        const { id } = req.params;

        const currentUserId =
            normalizeObjectId(req.user?._id);

        const requestId =
            normalizeObjectId(id);

        if (!currentUserId || !requestId) {
            return res.status(400).json({
                success: false,
                message:
                    "Invalid user or request ID.",
            });
        }

        console.log("");
        console.log("=================================");
        console.log(
            "REJECT EXCHANGE REQUEST"
        );
        console.log(
            "REQUEST ID:",
            requestId.toString()
        );
        console.log(
            "CURRENT USER:",
            currentUserId.toString()
        );
        console.log("=================================");

        const request =
            await ExchangeRequest.findOne({
                _id: requestId,
                receiver: currentUserId,
                status: "pending",
            });

        if (!request) {
            return res.status(404).json({
                success: false,
                message:
                    "Pending exchange request not found.",
            });
        }

        request.status =
            "rejected";

        request.respondedAt =
            new Date();

        await request.save();
        await Journey.updateMany({ _id: { $in: [request.requesterJourney, request.receiverJourney] }, seatLockedUntil: { $ne: null } }, { $set: { seatLockedUntil: null } });
        await createNotification(req.app.get("io"), { userId: request.requester, title: "Swap request declined", message: "The passenger declined your seat swap request.", type: "swap_rejected", requestId: request._id });
        req.app.get("io")?.to(`user:${request.requester}`).emit("swap:rejected", { requestId: request._id });

        console.log(
            "✅ REQUEST REJECTED:",
            request._id.toString()
        );

        return res.status(200).json({
            success: true,

            message:
                "Exchange request rejected successfully.",

            request: {
                id: request._id,
                status:
                    request.status,
                respondedAt:
                    request.respondedAt,
            },
        });

    } catch (error) {
        console.error(
            "❌ Reject exchange request error:",
            error
        );

        return res.status(500).json({
            success: false,
            message:
                "Server error while rejecting exchange request.",
        });
    }
};

export const cancelExchangeRequest = async (req, res) => {
    try {
        const request = await ExchangeRequest.findOne({
            _id: req.params.id,
            requester: req.user._id,
            status: "pending"
        });
        if (!request) {
            return res.status(404).json({ success: false, message: "Your pending request was not found." });
        }
        request.status = "cancelled";
        request.respondedAt = new Date();
        request.cancellationReason = "requester_cancelled";
        await request.save();
        await Journey.updateMany(
            { _id: { $in: [request.requesterJourney, request.receiverJourney] } },
            { $set: { seatLockedUntil: null } }
        );
        await createNotification(req.app.get("io"), {
            userId: request.receiver,
            title: "Swap request cancelled",
            message: "The passenger who sent the swap request has cancelled it.",
            type: "swap_cancelled",
            requestId: request._id,
            actionUrl: "/exchange-requests"
        });
        return res.json({ success: true, message: "Exchange request cancelled.", request });
    } catch (error) {
        console.error("Cancel exchange request error:", error);
        return res.status(500).json({ success: false, message: "Unable to cancel request." });
    }
};
