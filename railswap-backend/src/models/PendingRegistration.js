
import mongoose from "mongoose";

const pendingRegistrationSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
        },

        email: {
            type: String,
            required: true,
            lowercase: true,
            trim: true,
        },

        mobile: {
            type: String,
            required: true,
            trim: true,
        },

        // Only bcrypt-hashed password is stored.
        password: {
            type: String,
            required: true,
        },

        otp: {
            code: {
                type: String,
                default: null,
            },
            expiresAt: {
                type: Date,
                default: null,
            },
            sentAt: {
                type: Date,
                default: null,
            },
            attempts: {
                type: Number,
                default: 0,
            },
        },

        registrationExpiresAt: {
            type: Date,
            required: true,
            default: () => new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
    },
    { timestamps: true }
);

// Prevent duplicate pending registrations.
pendingRegistrationSchema.index(
    { email: 1 },
    { unique: true }
);

pendingRegistrationSchema.index(
    { mobile: 1 },
    { unique: true }
);

// Automatically clean expired pending registrations.
pendingRegistrationSchema.index(
    { registrationExpiresAt: 1 },
    { expireAfterSeconds: 0 }
);

export default mongoose.model(
    "PendingRegistration",
    pendingRegistrationSchema
);
