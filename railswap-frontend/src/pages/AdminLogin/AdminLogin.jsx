
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { HugeiconsIcon } from "@hugeicons/react";

import {
    ShieldKeyIcon,
    Mail01Icon,
    LockPasswordIcon,
    EyeIcon,
    EyeOffIcon,
    ArrowLeft01Icon,
    TrainFrontIcon,
} from "@hugeicons/core-free-icons";

import api from "../../services/api";
import "./AdminLogin.css";

function AdminLogin() {
    const navigate = useNavigate();

    const [step, setStep] = useState("login");

    const [formData, setFormData] = useState({
        email: "",
        password: "",
    });

    const [otp, setOtp] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const handleChange = (e) => {
        setFormData((prev) => ({
            ...prev,
            [e.target.name]: e.target.value,
        }));
        setError("");
    };

    // ADMIN LOGIN
    const handleSubmit = async (e) => {
        e.preventDefault();
        if (loading) return;

        setError("");
        setLoading(true);

        try {
            const response = await api.adminLogin({
                email: formData.email.trim().toLowerCase(),
                password: formData.password,
            });

            if (!response?.success || !response?.token) {
                throw new Error(response?.message || "Admin login failed.");
            }

            localStorage.setItem("token", response.token);

            if (response.user) {
                localStorage.setItem(
                    "currentUser",
                    JSON.stringify(response.user)
                );
            }

            localStorage.setItem("adminLoggedIn", "true");
            window.dispatchEvent(new Event("authChanged"));

            navigate("/admin/dashboard", { replace: true });
        } catch (err) {
            setError(err?.message || "Unable to login as admin.");
        } finally {
            setLoading(false);
        }
    };

    // SEND PASSWORD RESET OTP
    const handleForgotPassword = async (e) => {
        e.preventDefault();
        if (loading) return;

        const email = formData.email.trim().toLowerCase();

        if (!email) {
            setError("Please enter your registered admin email.");
            return;
        }

        setError("");
        setSuccess("");
        setLoading(true);

        try {
            const response = await api.forgotPassword({ email });

            if (!response?.success) {
                throw new Error(
                    response?.message || "Unable to send reset OTP."
                );
            }

            setStep("reset");
            setSuccess("Password reset OTP sent to your registered email.");
        } catch (err) {
            setError(err?.message || "Unable to send reset OTP.");
        } finally {
            setLoading(false);
        }
    };

    // RESET PASSWORD
    const handleResetPassword = async (e) => {
        e.preventDefault();
        if (loading) return;

        if (!/^\d{6}$/.test(otp.trim())) {
            setError("Enter the valid 6-digit OTP.");
            return;
        }

        if (newPassword.length < 8) {
            setError("Password must be at least 8 characters.");
            return;
        }

        if (newPassword !== confirmPassword) {
            setError("Passwords do not match.");
            return;
        }

        setError("");
        setSuccess("");
        setLoading(true);

        try {
            const response = await api.resetPassword({
                email: formData.email.trim().toLowerCase(),
                otp: otp.trim(),
                newPassword,
                confirmPassword,
            });

            if (!response?.success) {
                throw new Error(
                    response?.message || "Password reset failed."
                );
            }

            setStep("login");
            setFormData((prev) => ({
                ...prev,
                password: "",
            }));

            setOtp("");
            setNewPassword("");
            setConfirmPassword("");

            setSuccess(
                "Password reset successfully. Login using your new password."
            );
        } catch (err) {
            setError(err?.message || "Unable to reset password.");
        } finally {
            setLoading(false);
        }
    };

    const goBack = () => {
        setStep("login");
        setOtp("");
        setNewPassword("");
        setConfirmPassword("");
        setError("");
        setSuccess("");
    };

    return (
        <div className="admin-login-page">
            <div className="admin-login-background">
                <div className="admin-bg-circle admin-bg-circle-one" />
                <div className="admin-bg-circle admin-bg-circle-two" />
            </div>

            <div className="admin-login-wrapper">

                <div className="admin-login-brand">
                    <div className="admin-login-brand-icon">
                        <HugeiconsIcon
                            icon={TrainFrontIcon}
                            size={27}
                            color="currentColor"
                        />
                    </div>

                    <div>
                        <h2>RailSwap</h2>
                        <span>ADMINISTRATION</span>
                    </div>
                </div>

                <div className="admin-login-card">

                    <div className="admin-login-icon">
                        <HugeiconsIcon
                            icon={ShieldKeyIcon}
                            size={32}
                            color="currentColor"
                        />
                    </div>

                    <div className="admin-login-heading">
                        <span className="admin-login-eyebrow">
                            SECURE ACCESS
                        </span>

                        <h1>
                            {step === "login"
                                ? "Welcome Back"
                                : step === "forgot"
                                    ? "Forgot Password?"
                                    : "Reset Password"}
                        </h1>

                        <p>
                            {step === "login"
                                ? "Sign in to manage your RailSwap platform."
                                : step === "forgot"
                                    ? "Enter your registered admin email to receive a reset OTP."
                                    : "Enter your email OTP and choose a new password."}
                        </p>
                    </div>

                    {error && (
                        <div className="admin-login-error" role="alert">
                            <span>!</span>
                            {error}
                        </div>
                    )}

                    {success && (
                        <div
                            className="admin-login-success"
                            role="status"
                        >
                            <i className="fa-solid fa-circle-check" aria-hidden="true" /> {success}
                        </div>
                    )}

                    {/* LOGIN FORM */}
                    {step === "login" && (
                        <form onSubmit={handleSubmit}>

                            <div className="admin-login-form-group">
                                <label htmlFor="admin-email">
                                    Admin Email
                                </label>

                                <div className="admin-login-input-wrap">
                                    <HugeiconsIcon
                                        icon={Mail01Icon}
                                        size={19}
                                        color="currentColor"
                                    />

                                    <input
                                        id="admin-email"
                                        type="email"
                                        name="email"
                                        placeholder="admin@railswap.com"
                                        value={formData.email}
                                        onChange={handleChange}
                                        required
                                        disabled={loading}
                                        autoComplete="username"
                                    />
                                </div>
                            </div>

                            <div className="admin-login-form-group">
                                <label htmlFor="admin-password">
                                    Password
                                </label>

                                <div className="admin-login-input-wrap">
                                    <HugeiconsIcon
                                        icon={LockPasswordIcon}
                                        size={19}
                                        color="currentColor"
                                    />

                                    <input
                                        id="admin-password"
                                        type={showPassword ? "text" : "password"}
                                        name="password"
                                        placeholder="Enter your password"
                                        value={formData.password}
                                        onChange={handleChange}
                                        required
                                        disabled={loading}
                                        autoComplete="current-password"
                                    />

                                    <button
                                        type="button"
                                        className="admin-password-toggle"
                                        onClick={() =>
                                            setShowPassword((prev) => !prev)
                                        }
                                        aria-label={
                                            showPassword
                                                ? "Hide password"
                                                : "Show password"
                                        }
                                    >
                                        <HugeiconsIcon
                                            icon={
                                                showPassword
                                                    ? EyeOffIcon
                                                    : EyeIcon
                                            }
                                            size={19}
                                        />
                                    </button>
                                </div>
                            </div>

                            <div className="admin-forgot-row">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setStep("forgot");
                                        setError("");
                                        setSuccess("");
                                    }}
                                >
                                    Forgot Password?
                                </button>
                            </div>

                            <button
                                type="submit"
                                className="admin-login-submit"
                                disabled={loading}
                            >
                                {loading ? (
                                    <>
                                        <span className="admin-login-spinner" />
                                        Authenticating...
                                    </>
                                ) : (
                                    <>
                                        Login as Admin
                                        <HugeiconsIcon
                                            icon={ArrowLeft01Icon}
                                            size={19}
                                            className="admin-login-arrow"
                                        />
                                    </>
                                )}
                            </button>
                        </form>
                    )}

                    {/* FORGOT PASSWORD FORM */}
                    {step === "forgot" && (
                        <form onSubmit={handleForgotPassword}>
                            <div className="admin-login-form-group">
                                <label htmlFor="forgot-email">
                                    Registered Admin Email
                                </label>

                                <div className="admin-login-input-wrap">
                                    <HugeiconsIcon
                                        icon={Mail01Icon}
                                        size={19}
                                    />

                                    <input
                                        id="forgot-email"
                                        type="email"
                                        value={formData.email}
                                        onChange={(e) => {
                                            setFormData((prev) => ({
                                                ...prev,
                                                email: e.target.value,
                                            }));
                                            setError("");
                                        }}
                                        placeholder="Enter registered email"
                                        required
                                        disabled={loading}
                                    />
                                </div>
                            </div>

                            <button
                                type="submit"
                                className="admin-login-submit"
                                disabled={loading}
                            >
                                {loading ? "Sending OTP..." : "Send Reset OTP"}
                            </button>
                        </form>
                    )}

                    {/* RESET PASSWORD FORM */}
                    {step === "reset" && (
                        <form onSubmit={handleResetPassword}>

                            <div className="admin-login-form-group">
                                <label htmlFor="reset-otp">
                                    Email Verification OTP
                                </label>

                                <div className="admin-login-input-wrap">
                                    <HugeiconsIcon
                                        icon={ShieldKeyIcon}
                                        size={19}
                                    />

                                    <input
                                        id="reset-otp"
                                        type="text"
                                        inputMode="numeric"
                                        maxLength={6}
                                        placeholder="Enter 6-digit OTP"
                                        value={otp}
                                        onChange={(e) => {
                                            setOtp(
                                                e.target.value
                                                    .replace(/\D/g, "")
                                                    .slice(0, 6)
                                            );
                                            setError("");
                                        }}
                                        required
                                        disabled={loading}
                                    />
                                </div>
                            </div>

                            <div className="admin-login-form-group">
                                <label htmlFor="new-admin-password">
                                    New Password
                                </label>

                                <div className="admin-login-input-wrap">
                                    <HugeiconsIcon
                                        icon={LockPasswordIcon}
                                        size={19}
                                    />

                                    <input
                                        id="new-admin-password"
                                        type={
                                            showNewPassword ? "text" : "password"
                                        }
                                        value={newPassword}
                                        onChange={(e) => {
                                            setNewPassword(e.target.value);
                                            setError("");
                                        }}
                                        placeholder="Minimum 8 characters"
                                        autoComplete="new-password"
                                        required
                                        disabled={loading}
                                    />

                                    <button
                                        type="button"
                                        className="admin-password-toggle"
                                        onClick={() =>
                                            setShowNewPassword((prev) => !prev)
                                        }
                                        aria-label="Toggle new password visibility"
                                    >
                                        <HugeiconsIcon
                                            icon={
                                                showNewPassword
                                                    ? EyeOffIcon
                                                    : EyeIcon
                                            }
                                            size={19}
                                        />
                                    </button>
                                </div>
                            </div>

                            <div className="admin-login-form-group">
                                <label htmlFor="confirm-admin-password">
                                    Confirm New Password
                                </label>

                                <div className="admin-login-input-wrap">
                                    <HugeiconsIcon
                                        icon={LockPasswordIcon}
                                        size={19}
                                    />

                                    <input
                                        id="confirm-admin-password"
                                        type={
                                            showConfirmPassword
                                                ? "text"
                                                : "password"
                                        }
                                        value={confirmPassword}
                                        onChange={(e) => {
                                            setConfirmPassword(e.target.value);
                                            setError("");
                                        }}
                                        placeholder="Confirm new password"
                                        autoComplete="new-password"
                                        required
                                        disabled={loading}
                                    />

                                    <button
                                        type="button"
                                        className="admin-password-toggle"
                                        onClick={() =>
                                            setShowConfirmPassword(
                                                (prev) => !prev
                                            )
                                        }
                                        aria-label="Toggle confirm password visibility"
                                    >
                                        <HugeiconsIcon
                                            icon={
                                                showConfirmPassword
                                                    ? EyeOffIcon
                                                    : EyeIcon
                                            }
                                            size={19}
                                        />
                                    </button>
                                </div>
                            </div>

                            <button
                                type="submit"
                                className="admin-login-submit"
                                disabled={loading || otp.length !== 6}
                            >
                                {loading
                                    ? "Resetting Password..."
                                    : "Reset Admin Password"}
                            </button>
                        </form>
                    )}

                    <div className="admin-login-security">
                        <HugeiconsIcon
                            icon={ShieldKeyIcon}
                            size={17}
                        />

                        <span>
                            Protected administrator access
                        </span>
                    </div>

                    <div className="admin-login-divider">
                        <span />
                        <small>OR</small>
                        <span />
                    </div>

                    {step === "login" ? (
                        <Link
                            to="/login"
                            className="admin-back-link"
                        >
                            <HugeiconsIcon
                                icon={ArrowLeft01Icon}
                                size={18}
                            />
                            Back to User Login
                        </Link>
                    ) : (
                        <button
                            type="button"
                            className="admin-back-link"
                            onClick={goBack}
                            disabled={loading}
                        >
                            <HugeiconsIcon
                                icon={ArrowLeft01Icon}
                                size={18}
                            />
                            Back to Admin Login
                        </button>
                    )}
                </div>

                <div className="admin-login-footer">
                    © {new Date().getFullYear()} RailSwap.
                    All rights reserved.
                </div>

            </div>
        </div>
    );
}

export default AdminLogin;
