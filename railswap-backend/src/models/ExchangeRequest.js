import mongoose from "mongoose";

const exchangeRequestSchema = new mongoose.Schema(
    {
        requester: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        receiver: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        requesterJourney: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Journey",
            required: true,
        },

        receiverJourney: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Journey",
            required: true,
        },

        message: {
            type: String,
            trim: true,
            maxlength: 500,
            default: "",
        },

        status: {
            type: String,
            enum: [
                "pending",
                "accepted",
                "rejected",
                "cancelled",
                "completed",
            ],
            default: "pending",
        },

        respondedAt: { type: Date, default: null },
        expiresAt: { type: Date, default: () => new Date(Date.now() + 24 * 60 * 60 * 1000) },
        lockExpiresAt: { type: Date, default: () => new Date(Date.now() + 30 * 60 * 1000) },
        tcVerified: { type: Boolean, default: false },
        tcVerifiedAt: { type: Date, default: null },
        cancellationReason: { type: String, default: null },
    },
    {
        timestamps: true,
    }
);

exchangeRequestSchema.index({ expiresAt: 1, status: 1 });
exchangeRequestSchema.index({ requesterJourney: 1, receiverJourney: 1, status: 1 });

const ExchangeRequest = mongoose.model(
    "ExchangeRequest",
    exchangeRequestSchema
);

export default ExchangeRequest;