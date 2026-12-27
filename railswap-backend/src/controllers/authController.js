
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import {
    randomInt,
    createHash,
    timingSafeEqual,
} from "crypto";
import { deliverOtp } from "../services/otpDeliveryService.js";

// ======================================
// GENERATE SECURE OTP
// ======================================

const generateOTP = () => {
    return randomInt(100000, 1000000).toString();
};

const hashOTP = (value) => {
    return createHash("sha256")
        .update(String(value))
        .digest("hex");
};

const otpMatches = (storedHash, value) => {
    if (!storedHash || !value) return false;

    const expected = Buffer.from(String(storedHash), "hex");
    const actual = Buffer.from(hashOTP(value), "hex");

    return (
        expected.length === actual.length &&
        timingSafeEqual(expected, actual)
    );
};

// ======================================
// CREATE JWT TOKEN
// ======================================

const generateToken = (user) => {
    return jwt.sign(
        {
            userId: user._id,
            role: user.role,
        },
        process.env.JWT_SECRET,
        {
            expiresIn: "7d",
        }
    );
};

// ======================================
// USER RESPONSE
// ======================================

const getUserResponse = (user) => {
    return {
        id: user._id,
        name: user.name,
        email: user.email,
        mobile: user.mobile,
        role: user.role,
        status: user.status,
        isEmailVerified: user.isEmailVerified,
        isMobileVerified: user.isMobileVerified,
    };
};

// ======================================
// REGISTER
// ======================================

export const register = async (req, res) => {
    try {
        const { name, email, mobile, password } = req.body;

        // Required fields
        if (
            !name?.trim() ||
            !email?.trim() ||
            !mobile?.trim() ||
            !password
        ) {
            return res.status(400).json({
                success: false,
                message: "Please fill all required fields.",
            });
        }

        // Clean input values
        const cleanName = String(name).trim();
        const cleanEmail = String(email).trim().toLowerCase();
        const cleanMobile = String(mobile).replace(/\s+/g, "");

        // EMAIL VALIDATION
        if (
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)
        ) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid email address.",
            });
        }

        // MOBILE VALIDATION
        if (!/^\+?[0-9]{10,15}$/.test(cleanMobile)) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid mobile number.",
            });
        }

        // PASSWORD VALIDATION
        if (String(password).length < 8) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 8 characters.",
            });
        }

        // CHECK EXISTING USER
        const existingUser = await User.findOne({
            $or: [
                { email: cleanEmail },
                { mobile: cleanMobile },
            ],
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message:
                    existingUser.email === cleanEmail
                        ? "An account with this email already exists."
                        : "An account with this mobile number already exists.",
            });
        }

        // GENERATE EMAIL OTP
        const otpCode = generateOTP();

        // CREATE USER
        const user = await User.create({
            name: cleanName,
            email: cleanEmail,
            mobile: cleanMobile,
            password: await bcrypt.hash(password, 10),
            role: "user",
            status: "active",
            isEmailVerified: false,
            isMobileVerified: false,

            otp: {
                code: hashOTP(otpCode),
                expiresAt: new Date(Date.now() + 5 * 60 * 1000),
                purpose: "registration",
                channel: "email",
                sentAt: new Date(),
                attempts: 0,
            },
        });

        // SEND EMAIL OTP
        try {
            await deliverOtp({
                channel: "email",
                recipient: user.email,
                otp: otpCode,
                purpose: "registration",
            });
        } catch (deliveryError) {
            await User.deleteOne({ _id: user._id });

            console.error("Registration email error:", deliveryError);

            return res.status(502).json({
                success: false,
                message: `Email OTP delivery failed. ${deliveryError.message}`,
            });
        }

        return res.status(201).json({
            success: true,
            message: "Email OTP sent. Verify your email to activate your account.",
            userId: user._id,
            channel: "email",
        });

    } catch (error) {
        console.error("Register error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error during registration.",
        });
    }
};

// ======================================
// VERIFY REGISTRATION OTP
// ======================================

export const verifyOTP = async (req, res) => {
    try {
        const {
            userId,
            email,
            otp,
            channel = "email",
        } = req.body;

        if ((!userId && !email) || !otp || channel !== "email") {
            return res.status(400).json({
                success: false,
                message: "User, channel and OTP are required.",
            });
        }

        const user = userId
            ? await User.findById(userId)
            : await User.findOne({
                email: String(email).toLowerCase().trim(),
            });

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found.",
            });
        }

        if (
            user.otp?.purpose !== "registration" ||
            user.otp?.channel !== channel ||
            !user.otp?.code
        ) {
            return res.status(400).json({
                success: false,
                message: "No active OTP for this channel. Request a new OTP.",
            });
        }

        if (
            !user.otp.expiresAt ||
            user.otp.expiresAt < new Date()
        ) {
            user.otp.code = null;
            await user.save();

            return res.status(400).json({
                success: false,
                message: "OTP expired. Request a new one.",
            });
        }

        if ((user.otp.attempts || 0) >= 5) {
            user.otp.code = null;
            user.otp.expiresAt = null;
            await user.save();

            return res.status(429).json({
                success: false,
                message: "Too many attempts. Request a new OTP.",
            });
        }

        if (!otpMatches(user.otp.code, String(otp).trim())) {
            user.otp.attempts = (user.otp.attempts || 0) + 1;
            await user.save();

            return res.status(400).json({
                success: false,
                message: "Invalid OTP.",
            });
        }

        user.isEmailVerified = true;

        user.otp.code = null;
        user.otp.expiresAt = null;
        user.otp.purpose = null;
        user.otp.channel = null;
        user.otp.attempts = 0;

        await user.save();

        if (!user.isEmailVerified) {
            return res.status(200).json({
                success: true,
                emailVerified: false,
                mobileVerified: false,
                nextChannel: "email",
                message: "Email verification is required.",
            });
        }

        return res.status(200).json({
            success: true,
            emailVerified: true,
            mobileVerified: false,
            token: generateToken(user),
            user: getUserResponse(user),
            message: "Email verified successfully. Your RailSwap account is ready.",
        });

    } catch (error) {
        console.error("Verify registration OTP error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error while verifying OTP.",
        });
    }
};

// ======================================
// SEND REGISTRATION OTP
// ======================================

export const sendOTP = async (req, res) => {
    try {
        const {
            userId,
            email,
            channel = "email",
        } = req.body;

        if ((!userId && !email) || channel !== "email") {
            return res.status(400).json({
                success: false,
                message: "User and valid channel are required.",
            });
        }

        const user = userId
            ? await User.findById(userId)
            : await User.findOne({
                email: String(email).toLowerCase().trim(),
            });

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found.",
            });
        }

        if (channel === "email" && user.isEmailVerified) {
            return res.status(400).json({
                success: false,
                message: "Email already verified.",
            });
        }

        if (channel === "mobile" && user.isMobileVerified) {
            return res.status(400).json({
                success: false,
                message: "Mobile already verified.",
            });
        }

        if (channel === "mobile" && !user.isEmailVerified) {
            return res.status(403).json({
                success: false,
                message: "Verify email before requesting mobile OTP.",
            });
        }

        if (
            user.otp?.purpose === "registration" &&
            user.otp.channel === channel &&
            user.otp.sentAt &&
            Date.now() - new Date(user.otp.sentAt).getTime() < 30000
        ) {
            return res.status(429).json({
                success: false,
                message: "Please wait 30 seconds before requesting another OTP.",
            });
        }

        const code = generateOTP();

        user.otp = {
            code: hashOTP(code),
            expiresAt: new Date(Date.now() + 5 * 60 * 1000),
            purpose: "registration",
            channel,
            sentAt: new Date(),
            attempts: 0,
        };

        await user.save();

        try {
            await deliverOtp({
                channel,
                recipient: channel === "email" ? user.email : user.mobile,
                otp: code,
                purpose: "registration",
            });
        } catch (err) {
            user.otp.code = null;
            user.otp.expiresAt = null;
            await user.save();

            return res.status(502).json({
                success: false,
                message: `Unable to deliver ${channel} OTP. ${err.message}`,
            });
        }

        return res.status(200).json({
            success: true,
            channel,
            message: `OTP sent to your ${channel}.`,
        });

    } catch (error) {
        console.error("Send registration OTP error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error while sending OTP.",
        });
    }
};

// ======================================
// USER LOGIN - PASSWORD + OTP
// ======================================

export const login = async (req, res) => {
    try {
        const { email, mobile, identifier, password } = req.body;

        const value = identifier || email || mobile;

        if (
            !value || !password
        ) {
            return res.status(400).json({
                success: false,
                message: "Email/mobile, password and OTP channel are required.",
            });
        }

        const clean = String(value).trim();

        const user = clean.includes("@")
            ? await User.findOne({
                email: clean.toLowerCase(),
            })
            : await User.findOne({
                mobile: clean.replace(/\s+/g, ""),
            });

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Invalid email/mobile or password.",
            });
        }

        if (user.status !== "active") {
            return res.status(403).json({
                success: false,
                message: `Account is ${user.status}.`,
            });
        }

        if (!user.isEmailVerified) {
            return res.status(403).json({
                success: false,
                message: "Please verify your email before logging in.",
            });
        }

        if (!await bcrypt.compare(password, user.password)) {
            return res.status(401).json({
                success: false,
                message: "Invalid email/mobile or password.",
            });
        }

        const deliveryChannel = "email";

        const code = generateOTP();

        user.otp = {
            code: hashOTP(code),
            expiresAt: new Date(Date.now() + 5 * 60 * 1000),
            purpose: "login",
            channel: deliveryChannel,
            sentAt: new Date(),
            attempts: 0,
        };

        await user.save();

        try {
            await deliverOtp({
                channel: deliveryChannel,
                recipient:
                    deliveryChannel === "email"
                        ? user.email
                        : user.mobile,
                otp: code,
                purpose: "login",
            });
        } catch (err) {
            user.otp.code = null;
            user.otp.expiresAt = null;
            user.otp.purpose = null;
            await user.save();

            return res.status(502).json({
                success: false,
                message: `Unable to send login OTP. ${err.message}`,
            });
        }

        return res.status(200).json({
            success: true,
            message: `Login OTP sent to your ${deliveryChannel}.`,
            challengeId: user._id,
            channel: deliveryChannel,
            user: getUserResponse(user),
        });

    } catch (error) {
        console.error("Login error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error during login.",
        });
    }
};

// ======================================
// RESEND LOGIN OTP
// ======================================

export const sendLoginOTP = async (req, res) => {
    try {
        const { challengeId } = req.body;
        const channel = "email";

        if (!challengeId) {
            return res.status(400).json({
                success: false,
                message: "Challenge and valid channel are required.",
            });
        }

        const user = await User.findById(challengeId);

        if (
            !user ||
            user.status !== "active" ||
            !user.isEmailVerified ||
            user.otp?.purpose !== "login" ||
            !user.otp?.expiresAt ||
            user.otp.expiresAt < new Date()
        ) {
            return res.status(400).json({
                success: false,
                message: "Login challenge expired. Please login again.",
            });
        }

        if (
            user.otp.channel === channel &&
            user.otp.sentAt &&
            Date.now() - new Date(user.otp.sentAt).getTime() < 30000
        ) {
            return res.status(429).json({
                success: false,
                message: "Please wait 30 seconds before requesting another OTP.",
            });
        }

        const code = generateOTP();

        user.otp = {
            code: hashOTP(code),
            expiresAt: new Date(Date.now() + 5 * 60 * 1000),
            purpose: "login",
            channel,
            sentAt: new Date(),
            attempts: 0,
        };

        await user.save();

        try {
            await deliverOtp({
                channel,
                recipient: channel === "email" ? user.email : user.mobile,
                otp: code,
                purpose: "login",
            });
        } catch (err) {
            user.otp.code = null;
            user.otp.purpose = null;
            await user.save();

            return res.status(502).json({
                success: false,
                message: `Unable to send ${channel} OTP. ${err.message}`,
            });
        }

        return res.status(200).json({
            success: true,
            channel,
            message: `OTP sent to your ${channel}.`,
        });

    } catch (error) {
        console.error("Resend login OTP error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to resend OTP.",
        });
    }
};

// ======================================
// VERIFY LOGIN OTP
// ======================================

export const verifyLoginOTP = async (req, res) => {
    try {
        const { challengeId, otp } = req.body;

        if (!challengeId || !otp) {
            return res.status(400).json({
                success: false,
                message: "Challenge and OTP are required.",
            });
        }

        const user = await User.findById(challengeId);

        if (!user || user.status !== "active") {
            return res.status(404).json({
                success: false,
                message: "Login challenge not found.",
            });
        }

        if (
            user.otp?.purpose !== "login" ||
            !user.otp?.code
        ) {
            return res.status(400).json({
                success: false,
                message: "No active login OTP. Please login again.",
            });
        }

        if (
            !user.otp.expiresAt ||
            user.otp.expiresAt < new Date()
        ) {
            return res.status(400).json({
                success: false,
                message: "Login OTP expired. Please login again.",
            });
        }

        if ((user.otp.attempts || 0) >= 5) {
            user.otp.code = null;
            user.otp.purpose = null;
            await user.save();

            return res.status(429).json({
                success: false,
                message: "Too many attempts. Login again.",
            });
        }

        if (!otpMatches(user.otp.code, String(otp).trim())) {
            user.otp.attempts = (user.otp.attempts || 0) + 1;
            await user.save();

            return res.status(400).json({
                success: false,
                message: "Invalid OTP.",
            });
        }

        if (user.otp.channel === "email") {
            user.isEmailVerified = true;
        }

        if (user.otp.channel === "mobile") {
            user.isMobileVerified = true;
        }

        user.otp.code = null;
        user.otp.expiresAt = null;
        user.otp.purpose = null;
        user.otp.channel = null;
        user.otp.attempts = 0;

        await user.save();

        if (!user.isEmailVerified) {
            return res.status(403).json({ success: false, message: "Please verify your email before logging in." });
        }

        return res.status(200).json({
            success: true,
            message: "Login verified successfully.",
            token: generateToken(user),
            user: getUserResponse(user),
        });

    } catch (error) {
        console.error("Verify login OTP error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to verify login OTP.",
        });
    }
};

// ======================================
// ADMIN LOGIN
// ======================================

export const adminLogin = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Admin email and password are required.",
            });
        }

        const cleanEmail = email.toLowerCase().trim();

        const user = await User.findOne({
            email: cleanEmail,
        });

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Invalid admin credentials.",
            });
        }

        const allowedAdminRoles = [
            "admin",
            "support_admin",
            "operations_admin",
            "verification_admin",
            "super_admin",
        ];

        if (!allowedAdminRoles.includes(user.role)) {
            return res.status(403).json({
                success: false,
                message: "Admin access is not allowed for this account.",
            });
        }

        if (user.status !== "active") {
            return res.status(403).json({
                success: false,
                message: `Admin account is ${user.status}.`,
            });
        }

        if (!user.isEmailVerified) {
            return res.status(403).json({
                success: false,
                message: "Admin email is not verified.",
            });
        }

        const isPasswordValid = await bcrypt.compare(
            password,
            user.password
        );

        if (!isPasswordValid) {
            return res.status(401).json({
                success: false,
                message: "Invalid admin credentials.",
            });
        }

        const token = generateToken(user);

        return res.status(200).json({
            success: true,
            message: "Admin login successful.",
            token,
            user: getUserResponse(user),
        });

    } catch (error) {
        console.error("Admin login error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error during admin login.",
        });
    }
};

// ======================================
// GET CURRENT USER
// ======================================

export const getMe = async (req, res) => {
    try {
        return res.status(200).json({
            success: true,
            user: {
                id: req.user._id,
                name: req.user.name,
                email: req.user.email,
                mobile: req.user.mobile,
                role: req.user.role,
                status: req.user.status,
                isEmailVerified: req.user.isEmailVerified,
                isMobileVerified: req.user.isMobileVerified,
            },
        });

    } catch (error) {
        console.error("Get Me error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error while fetching user.",
        });
    }
};

// ======================================
// FORGOT PASSWORD - SEND OTP
// ======================================

export const forgotPassword = async (req, res) => {
    try {
        const { email, mobile } = req.body;

        if (!email && !mobile) {
            return res.status(400).json({
                success: false,
                message: "Email or mobile number is required.",
            });
        }

        let user;

        if (email) {
            const cleanEmail = email.toLowerCase().trim();

            user = await User.findOne({
                email: cleanEmail,
            });
        }

        if (!user && mobile) {
            const cleanMobile = String(mobile).trim();

            user = await User.findOne({
                mobile: cleanMobile,
            });
        }

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "No account found with this email or mobile number.",
            });
        }

        if (user.status !== "active") {
            return res.status(403).json({
                success: false,
                message: `Account is ${user.status}.`,
            });
        }

        const otpCode = generateOTP();

        const otpExpiresAt = new Date(
            Date.now() + 10 * 60 * 1000
        );

        user.otp = {
            code: hashOTP(otpCode),
            expiresAt: otpExpiresAt,
            purpose: "password_reset",
            channel: "email",
            sentAt: new Date(),
            attempts: 0,
        };

        user.passwordReset = {
            requestedAt: new Date(),
            verifiedAt: null,
        };

        await user.save();

        const deliveryChannel = "email";

        const recipient =
            deliveryChannel === "email"
                ? user.email
                : user.mobile;

        try {
            await deliverOtp({
                channel: deliveryChannel,
                recipient,
                otp: otpCode,
                purpose: "password_reset",
            });
        } catch (deliveryError) {
            user.otp.code = null;
            user.otp.expiresAt = null;
            user.otp.purpose = null;

            await user.save();

            return res.status(502).json({
                success: false,
                message: `Unable to deliver password reset OTP. ${deliveryError.message}`,
            });
        }

        return res.status(200).json({
            success: true,
            message: "Password reset OTP sent successfully.",
        });

    } catch (error) {
        console.error("Forgot password error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error while sending password reset OTP.",
        });
    }
};

// ======================================
// RESET PASSWORD
// ======================================

export const resetPassword = async (req, res) => {
    try {
        const {
            email,
            mobile,
            otp,
            newPassword,
            confirmPassword,
        } = req.body;

        if (
            (!email && !mobile) ||
            !otp ||
            !newPassword ||
            !confirmPassword
        ) {
            return res.status(400).json({
                success: false,
                message: "Email/mobile, OTP, new password and confirm password are required.",
            });
        }

        if (newPassword !== confirmPassword) {
            return res.status(400).json({
                success: false,
                message: "Passwords do not match.",
            });
        }

        if (newPassword.length < 6) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 6 characters long.",
            });
        }

        let user;

        if (email) {
            user = await User.findOne({
                email: email.toLowerCase().trim(),
            });
        }

        if (!user && mobile) {
            user = await User.findOne({
                mobile: String(mobile).trim(),
            });
        }

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User account not found.",
            });
        }

        if (!user.otp?.code) {
            return res.status(400).json({
                success: false,
                message: "No password reset OTP found. Please request a new OTP.",
            });
        }

        if (user.otp.purpose !== "password_reset" || user.otp.channel !== "email") {
            return res.status(400).json({
                success: false,
                message: "Invalid password reset request. Please request a new OTP.",
            });
        }

        if (
            !user.otp.expiresAt ||
            user.otp.expiresAt < new Date()
        ) {
            user.otp.code = null;
            user.otp.expiresAt = null;
            user.otp.purpose = null;
            user.otp.attempts = 0;

            await user.save();

            return res.status(400).json({
                success: false,
                message: "OTP has expired. Please request a new OTP.",
            });
        }

        if ((user.otp.attempts || 0) >= 5) {
            user.otp.code = null;
            user.otp.expiresAt = null;
            user.otp.purpose = null;
            user.otp.attempts = 0;

            await user.save();

            return res.status(429).json({
                success: false,
                message: "Too many incorrect OTP attempts. Please request a new OTP.",
            });
        }

        if (!otpMatches(user.otp.code, String(otp).trim())) {
            user.otp.attempts = (user.otp.attempts || 0) + 1;

            await user.save();

            return res.status(400).json({
                success: false,
                message: "Invalid OTP.",
            });
        }

        const hashedPassword = await bcrypt.hash(
            newPassword,
            10
        );

        user.password = hashedPassword;

        user.passwordReset = {
            requestedAt:
                user.passwordReset?.requestedAt || new Date(),
            verifiedAt: new Date(),
        };

        user.otp.code = null;
        user.otp.expiresAt = null;
        user.otp.purpose = null;
        user.otp.attempts = 0;

        await user.save();

        console.log("=================================");
        console.log("RailSwap Password Reset Successful");
        console.log("Email:", user.email);
        console.log("=================================");

        return res.status(200).json({
            success: true,
            message: "Password reset successfully. You can now login with your new password.",
        });

    } catch (error) {
        console.error("Reset password error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error while resetting password.",
        });
    }
};
