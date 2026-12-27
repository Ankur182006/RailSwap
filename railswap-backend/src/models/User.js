import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
        },

        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
        },

        mobile: {
            type: String,
            required: true,
            trim: true,
        },

        password: {
            type: String,
            required: true,
        },

        role: {
            type: String,
            enum: [
                "user",
                "admin",
                "support_admin",
                "super_admin",
            ],
            default: "user",
        },

        status: {
            type: String,
            enum: [
                "active",
                "suspended",
                "blocked",
            ],
            default: "active",
        },

        isEmailVerified: {
            type: Boolean,
            default: false,
        },

        isMobileVerified: {
            type: Boolean,
            default: false,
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

            channel: {
                type: String,
                enum: ["email", "mobile", null],
                default: null,
            },

            purpose: {
                type: String,
                enum: [
                    "registration",
                    "login",
                    "password_reset",
                    "mobile_verification",
                    "email_verification",
                    null,
                ],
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

        passwordReset: {
            requestedAt: {
                type: Date,
                default: null,
            },

            verifiedAt: {
                type: Date,
                default: null,
            },
        },
    },
    {
        timestamps: true,
    }
);

const User = mongoose.model(
    "User",
    userSchema
);

export default User;