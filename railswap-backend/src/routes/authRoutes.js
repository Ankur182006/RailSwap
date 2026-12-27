import express from "express";

import {
    register,
    verifyOTP,
    sendOTP,
    login,
    sendLoginOTP,
    verifyLoginOTP,
    adminLogin,
    getMe,
    forgotPassword,
    resetPassword,
} from "../controllers/authController.js";

import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

// =====================================================
// USER AUTHENTICATION
// =====================================================

router.post(
    "/register",
    register
);

router.post(
    "/verify-otp",
    verifyOTP
);

router.post(
    "/send-otp",
    sendOTP
);

router.post("/login", login);
router.post("/login/send-otp", sendLoginOTP);
router.post("/login/verify-otp", verifyLoginOTP);


// =====================================================
// FORGOT PASSWORD
// =====================================================

// User email/mobile dega
// Backend MongoDB me user find karega
// OTP generate karke save karega

router.post(
    "/forgot-password",
    forgotPassword
);


// =====================================================
// RESET PASSWORD
// =====================================================

// OTP + new password ke through
// MongoDB me password update hoga

router.post(
    "/reset-password",
    resetPassword
);


// =====================================================
// ADMIN LOGIN
// =====================================================

// Admin login does NOT require authMiddleware
// because token login ke baad generate hoga.

router.post(
    "/admin-login",
    adminLogin
);


// =====================================================
// CURRENT USER
// =====================================================

router.get(
    "/me",
    authMiddleware,
    getMe
);

export default router;