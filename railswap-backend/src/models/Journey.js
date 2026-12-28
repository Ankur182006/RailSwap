import mongoose from "mongoose";

const routeStationSchema = new mongoose.Schema(
    {
        code: {
            type: String,
            required: true,
            trim: true,
            uppercase: true,
        },

        name: {
            type: String,
            required: true,
            trim: true,
        },

        sequence: {
            type: Number,
            required: true,
        },
    },
    {
        _id: false,
    }
);

const journeySchema = new mongoose.Schema(
    {
        // =========================
        // OWNER
        // =========================

        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        // =========================
        // PNR
        // =========================

        pnr: {
            type: String,
            trim: true,
            default: null,
            match: [/^\d{10}$/, "PNR must contain 10 digits."],
        },

        verificationMethod: {
            type: String,
            enum: ["manual", "pnr"],
            default: "manual",
        },

        pnrVerified: {
            type: Boolean,
            required: true,
            default: false,
        },

        pnrVerifiedAt: { type: Date, default: null },
        pnrReviewStatus: { type: String, enum: ["not_submitted", "pending", "approved", "rejected"], default: "not_submitted", index: true },
        pnrReviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
        pnrReviewedAt: { type: Date, default: null },
        pnrReviewNote: { type: String, trim: true, maxlength: 500, default: "" },

        // =========================
        // PASSENGER
        // =========================

        passengerName: {
            type: String,
            required: true,
            trim: true,
        },

        // =========================
        // TRAIN
        // =========================

        trainNumber: {
            type: String,
            required: true,
            trim: true,
        },

        trainName: {
            type: String,
            required: true,
            trim: true,
        },

        // =========================
        // JOURNEY
        // =========================

        journeyDate: {
            type: Date,
            required: true,
        },

        fromStation: {
            type: String,
            required: true,
            trim: true,
        },

        fromStationCode: {
            type: String,
            trim: true,
            uppercase: true,
            default: null,
        },

        toStation: {
            type: String,
            required: true,
            trim: true,
        },

        toStationCode: {
            type: String,
            trim: true,
            uppercase: true,
            default: null,
        },

        // =========================
        // TRAIN ROUTE
        // =========================

        routeStations: {
            type: [routeStationSchema],
            default: [],
        },

        // =========================
        // TICKET
        // =========================

        seatClass: {
            type: String,
            required: true,
            enum: [
                "1A",
                "2A",
                "3A",
                "SL",
                "CC",
                "EC",
                "2S",
                "3E",
            ],
        },

        coach: {
            type: String,
            required: true,
            trim: true,
        },

        seatNumber: {
            type: String,
            required: true,
            trim: true,
        },

        berthType: {
            type: String,
            enum: [
                "LOWER",
                "MIDDLE",
                "UPPER",
                "SIDE_LOWER",
                "SIDE_UPPER",
                "WINDOW",
                "AISLE",
                "NONE",
                "UNKNOWN",
            ],
            default: "UNKNOWN",
        },

        bookingStatus: {
            type: String,
            enum: [
                "confirmed",
                "rac",
                "waitlisted",
                "cancelled",
                "unverified",
            ],
            default: "unverified",
        },

        // =========================
        // USER EXCHANGE PREFERENCE
        // =========================

        seatPreference: {
            type: String,
            enum: [
                "LOWER",
                "MIDDLE",
                "UPPER",
                "SIDE_LOWER",
                "SIDE_UPPER",
                "WINDOW",
                "AISLE",
                "ANY",
            ],
            default: "ANY",
        },

        message: {
            type: String,
            trim: true,
            maxlength: 500,
            default: "",
        },

        passengerGender: { type: String, enum: ["male", "female", "other", "unknown"], default: "unknown" },
        compartmentType: { type: String, enum: ["ladies", "general"], default: "general" },
        bookingCategory: { type: String, default: "general" },
        childUnderFive: { type: Boolean, default: false },
        accompaniedByAdult: { type: Boolean, default: false },
        wheelchairSpace: { type: Boolean, default: false },
        tcCheckedAt: { type: Date, default: null },
        chartPrepared: { type: Boolean, default: false },
        swapAttempts: { type: Number, default: 0 },
        seatLockedUntil: { type: Date, default: null },
        // RailSwap coordination state only; does not change an official railway reservation.
        seatSwapMatched: { type: Boolean, default: false, index: true },

        // =========================
        // EXCHANGE
        // =========================

        exchangeAllowed: {
            type: Boolean,
            default: true,
        },

        status: {
            type: String,
            enum: [
                "active",
                "exchange_requested",
                "exchanged",
                "completed",
                "cancelled",
            ],
            default: "active",
        },

        // =========================
        // ORIGINAL SEAT
        // =========================

        originalCoach: {
            type: String,
            trim: true,
            default: null,
        },

        originalSeatNumber: {
            type: String,
            trim: true,
            default: null,
        },
    },
    {
        timestamps: true,
    }
);

// =========================
// INDEXES
// =========================

journeySchema.index({
    user: 1,
    pnr: 1,
});

journeySchema.index({
    trainNumber: 1,
    journeyDate: 1,
    seatClass: 1,
    status: 1,
    exchangeAllowed: 1,
});

journeySchema.index({
    fromStationCode: 1,
    toStationCode: 1,
});

const Journey = mongoose.model("Journey", journeySchema);

export default Journey;
