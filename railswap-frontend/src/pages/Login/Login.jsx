import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "./Login.css";

import api from "../../services/api";

const Login = () => {
    const navigate = useNavigate();

    // =====================================================
    // LOGIN STATE
    // =====================================================

    const [loginValue, setLoginValue] = useState("");
    const [password, setPassword] = useState("");

    const [step, setStep] = useState("login");

    const [otpMethod, setOtpMethod] = useState("");
    const [otp, setOtp] = useState("");
    const [timer, setTimer] = useState(60);
    const [otpAttempts, setOtpAttempts] = useState(0);
    const [challengeId, setChallengeId] = useState(null);

    const [user, setUser] = useState(null);
    // =====================================================
    // FORGOT PASSWORD STATE
    // =====================================================

    const [forgotValue, setForgotValue] = useState("");
    const [resetOtp, setResetOtp] = useState("");

    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] =
        useState("");

    const [forgotOtpSent, setForgotOtpSent] =
        useState(false);

    const [forgotTimer, setForgotTimer] =
        useState(600);

    const [resetAttempts, setResetAttempts] =
        useState(0);

    // =====================================================
    // COMMON STATE
    // =====================================================

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [loading, setLoading] = useState(false);

    // =====================================================
    // LOGIN OTP TIMER
    // =====================================================

    useEffect(() => {
        if (step !== "otp" || timer <= 0) {
            return;
        }

        const interval = setInterval(() => {
            setTimer((prev) => prev - 1);
        }, 1000);

        return () => clearInterval(interval);
    }, [step, timer]);

    // =====================================================
    // FORGOT PASSWORD TIMER
    // =====================================================

    useEffect(() => {
        if (
            step !== "forgot-reset" ||
            !forgotOtpSent ||
            forgotTimer <= 0
        ) {
            return;
        }

        const interval = setInterval(() => {
            setForgotTimer((prev) => prev - 1);
        }, 1000);

        return () => clearInterval(interval);
    }, [
        step,
        forgotOtpSent,
        forgotTimer,
    ]);

    // =====================================================
    // DEVELOPMENT OTP
    // =====================================================

    const handleLogin = async (e) => {
        e.preventDefault();
        setError("");
        setSuccess("");
        if (!loginValue.trim() || !password) {
            setError("Please enter your email/mobile and password.");
            return;
        }
        setLoading(true);
        try {
            const response = await api.login({ identifier: loginValue.trim(), password, channel: "email" });
            if (!response?.challengeId) {
                throw new Error(response?.message || "Login started, but the OTP challenge ID was not returned by the server.");
            }
            setChallengeId(response.challengeId);
            setUser(response.user);
            setOtpMethod(response.channel || "email");
            setOtp("");
            setTimer(300);
            setOtpAttempts(0);
            setSuccess(response.message || "Login OTP sent to your email.");
            setStep("otp");
        } catch (error) {
            setError(error.message || "Unable to start login.");
        } finally {
            setLoading(false);
        }
    };

    const verifyOtp = async (e) => {
        e.preventDefault();
        setError("");
        setSuccess("");
        if (!/^\d{6}$/.test(otp)) return setError("Please enter the 6-digit OTP.");
        if (timer <= 0) return setError("OTP expired. Please request a new OTP.");
        if (otpAttempts >= 5) return setError("Too many incorrect attempts. Please login again.");
        if (!challengeId) return setError("Login session expired. Please login again.");
        setLoading(true);
        try {
            const response = await api.verifyLoginOTP({ challengeId, otp });
            if (response.nextChannel) {
                const next = await api.sendLoginOTP({ challengeId, channel: response.nextChannel });
                setOtpMethod(response.nextChannel);
                setOtp("");
                setTimer(300);
                setOtpAttempts(0);
                setSuccess(next.message || "Next verification code sent.");
                return;
            }
            if (!response.token || !response.user) throw new Error("Invalid authentication response.");
            localStorage.setItem("token", response.token);
            const currentUser = {
                id: response.user.id || response.user._id,
                name: response.user.name,
                email: response.user.email,
                mobile: response.user.mobile,
                role: response.user.role || "user",
                status: response.user.status || "active",
                isEmailVerified: response.user.isEmailVerified,
                isMobileVerified: response.user.isMobileVerified,
            };
            localStorage.setItem("currentUser", JSON.stringify(currentUser));
            localStorage.setItem("isLoggedIn", "true");
            window.dispatchEvent(new Event("authChanged"));
            navigate("/dashboard", { replace: true });
        } catch (error) {
            setOtpAttempts((prev) => prev + 1);
            setError(error.message || "OTP verification failed.");
        } finally {
            setLoading(false);
        }
    };

    const resendOtp = async () => {
        if (!challengeId || timer > 0 || loading) return;
        setLoading(true);
        setError("");
        try {
            const response = await api.sendLoginOTP({ challengeId, channel: otpMethod || "email" });
            setOtp("");
            setTimer(300);
            setOtpAttempts(0);
            setSuccess(response.message || "A new OTP has been sent.");
        } catch (error) {
            setError(error.message || "Unable to resend OTP.");
        } finally {
            setLoading(false);
        }
    };

    const backToLogin = () => {
        setStep("login");
        setOtp("");
        setOtpMethod("");
        setChallengeId(null);
        setError("");
        setSuccess("");
        setTimer(300);
        setOtpAttempts(0);
        setUser(null);
        setPassword("");
    };

    const getMaskedEmail = () => {
        if (!user?.email) {
            return "";
        }

        const [
            name,
            domain,
        ] = user.email.split("@");

        if (!domain) {
            return user.email;
        }

        if (name.length <= 2) {
            return `${name[0]}***@${domain}`;
        }

        return `${name.slice(
            0,
            2
        )}***@${domain}`;
    };

    // =====================================================
    // MASKED MOBILE
    // =====================================================

    const getMaskedMobile = () => {
        if (!user?.mobile) {
            return "";
        }

        const mobile =
            user.mobile.toString();

        if (mobile.length < 4) {
            return "******";
        }

        return `******${mobile.slice(-4)}`;
    };

    // =====================================================
    // OPEN FORGOT PASSWORD
    // =====================================================

    const openForgotPassword = () => {
        setStep("forgot");

        setForgotValue("");
        setResetOtp("");

        setNewPassword("");
        setConfirmPassword("");

        setForgotOtpSent(false);

        setForgotTimer(600);
        setResetAttempts(0);

        setError("");
        setSuccess("");
    };

    // =====================================================
    // SEND PASSWORD RESET OTP
    // =====================================================

    const handleForgotPassword = async (e) => {
        e.preventDefault();

        setError("");
        setSuccess("");

        const value =
            forgotValue.trim();

        if (!value) {
            setError(
                "Please enter your registered email or mobile number."
            );
            return;
        }

        setLoading(true);

        try {
            const isEmail =
                value.includes("@");

            const payload = isEmail
                ? {
                    email: value
                        .toLowerCase(),
                }
                : {
                    mobile: value,
                };

            const response =
                await api.forgotPassword(
                    payload
                );

            if (!response.success) {
                throw new Error(
                    response.message ||
                    "Unable to send reset OTP."
                );
            }

            setForgotOtpSent(true);
            setForgotTimer(600);
            setResetOtp("");
            setSuccess(
                "Password reset OTP sent successfully."
            );
            /*
                         * Move to OTP + new password screen.
                         */
            setStep("forgot-reset");
        } catch (error) {
            console.error(
                "Forgot password error:",
                error
            );

            setError(
                error.message ||
                "Unable to send password reset OTP."
            );
        } finally {
            setLoading(false);
        }
    };

    // =====================================================
    // RESET PASSWORD
    // =====================================================

    const handleResetPassword = async (e) => {
        e.preventDefault();

        setError("");
        setSuccess("");

        if (!forgotValue.trim()) {
            setError(
                "Email or mobile number is required."
            );
            return;
        }

        if (
            !resetOtp ||
            resetOtp.length !== 6
        ) {
            setError(
                "Please enter the 6-digit OTP."
            );
            return;
        }

        if (forgotTimer <= 0) {
            setError(
                "OTP expired. Please request a new OTP."
            );
            return;
        }

        if (newPassword.length < 6) {
            setError(
                "New password must be at least 6 characters."
            );
            return;
        }

        if (
            newPassword !==
            confirmPassword
        ) {
            setError(
                "New password and confirm password do not match."
            );
            return;
        }

        if (resetAttempts >= 5) {
            setError(
                "Too many incorrect OTP attempts. Please request a new OTP."
            );
            return;
        }

        setLoading(true);

        try {
            const value =
                forgotValue.trim();

            const isEmail =
                value.includes("@");

            const payload = {
                ...(isEmail
                    ? {
                        email: value.toLowerCase(),
                    }
                    : {
                        mobile: value,
                    }),

                otp: resetOtp,

                newPassword,

                confirmPassword,
            };

            const response =
                await api.resetPassword(
                    payload
                );

            if (!response.success) {
                throw new Error(
                    response.message ||
                    "Password reset failed."
                );
            }

            setSuccess(
                "Password reset successfully. Redirecting to login..."
            );

            setForgotOtpSent(false);

            setTimeout(() => {
                setStep("login");

                setLoginValue(
                    value
                );

                setPassword("");

                setForgotValue("");
                setResetOtp("");

                setNewPassword("");
                setConfirmPassword("");

                setError("");

                setSuccess(
                    "Password reset successfully. Please login with your new password."
                );
            }, 1200);
        } catch (error) {
            console.error(
                "Reset password error:",
                error
            );

            const message =
                error.message ||
                "Unable to reset password.";

            if (
                message
                    .toLowerCase()
                    .includes("invalid otp")
            ) {
                setResetAttempts(
                    (prev) => prev + 1
                );
            }

            setError(message);
        } finally {
            setLoading(false);
        }
    };

    // =====================================================
    // RESEND PASSWORD RESET OTP
    // =====================================================

    const resendPasswordOtp =
        async () => {
            if (
                forgotTimer > 0 ||
                !forgotValue.trim()
            ) {
                return;
            }

            setError("");
            setSuccess("");

            setLoading(true);

            try {
                const value =
                    forgotValue.trim();

                const isEmail =
                    value.includes("@");

                const payload =
                    isEmail
                        ? {
                            email: value
                                .toLowerCase(),
                        }
                        : {
                            mobile: value,
                        };

                const response =
                    await api.forgotPassword(
                        payload
                    );

                if (
                    !response.success
                ) {
                    throw new Error(
                        response.message ||
                        "Unable to resend OTP."
                    );
                }

                setForgotTimer(600);

                setResetOtp("");

                setResetAttempts(0);
                setSuccess(
                    "New password reset OTP sent successfully."
                );
            } catch (error) {
                setError(
                    error.message ||
                    "Unable to resend OTP."
                );
            } finally {
                setLoading(false);
            }
        };

    // =====================================================
    // BACK FROM FORGOT PASSWORD
    // =====================================================

    const backFromForgot = () => {
        setStep("login");

        setForgotValue("");
        setResetOtp("");

        setNewPassword("");
        setConfirmPassword("");

        setForgotOtpSent(false);


        setForgotTimer(600);
        setResetAttempts(0);

        setError("");
        setSuccess("");
    };

    // =====================================================
    // LEFT IMAGE PANEL
    // =====================================================

    const LoginImagePanel = () => (
        <div className="login-image-panel">
            <img
                src="/images/login-train.jpg"
                alt="Indian Railway train"
            />

            <div className="login-image-overlay">
                <div className="login-brand-badge">
                    <i className="fa-solid fa-train" aria-hidden="true" /> RailSwap
                </div>

                <h2>
                    Exchange Seats.
                    <br />
                    Travel Together.
                </h2>

                <p>
                    Find compatible railway
                    journeys and make your
                    travel more convenient.
                </p>

                <div className="login-train-info">
                    <span><i className="fa-solid fa-train" aria-hidden="true" /></span>

                    <div>
                        <strong>
                            Smart Seat Exchange
                        </strong>

                        <small>
                            Verified journeys •
                            Secure requests
                        </small>
                    </div>
                </div>
            </div>
        </div>
    );

    // =====================================================
    // FORGOT PASSWORD SCREEN
    // =====================================================

    if (
        step === "forgot" ||
        step === "forgot-reset"
    ) {
        return (
            <div className="login-page">

                <div className="login-layout">

                    <LoginImagePanel />

                    <div className="login-form-panel">

                        <div className="login-card forgot-card">

                            {/* HEADER */}

                            <div className="login-header">

                                <div className="login-logo">
                                    <i className="fa-solid fa-shield-halved" aria-hidden="true" />
                                </div>

                                <h1>
                                    Reset Password
                                </h1>

                                <p>
                                    Recover your
                                    RailSwap account
                                    securely.
                                </p>

                            </div>

                            {/* ERROR */}

                            {error && (
                                <div className="login-error">
                                    <i className="fa-solid fa-triangle-exclamation" aria-hidden="true" /> {error}
                                </div>
                            )}

                            {/* SUCCESS */}

                            {success && (
                                <div className="login-success">
                                    <i className="fa-solid fa-circle-check" aria-hidden="true" /> {success}
                                </div>
                            )}

                            {/* STEP 1 */}

                            {step === "forgot" && (
                                <form
                                    onSubmit={
                                        handleForgotPassword
                                    }
                                >

                                    <div className="forgot-info-box">

                                        <span>
                                            <i className="fa-solid fa-key" aria-hidden="true" />
                                        </span>

                                        <div>
                                            <strong>
                                                Forgot your
                                                password?
                                            </strong>

                                            <p>
                                                Enter the
                                                email or
                                                mobile number
                                                registered
                                                with your
                                                RailSwap
                                                account.
                                            </p>
                                        </div>

                                    </div>

                                    <div className="form-group">

                                        <label htmlFor="forgotValue">
                                            Registered Email
                                            or Mobile
                                        </label>

                                        <input
                                            id="forgotValue"
                                            type="text"
                                            value={
                                                forgotValue
                                            }
                                            onChange={(e) => {
                                                setForgotValue(
                                                    e.target.value
                                                );

                                                setError("");
                                            }}
                                            placeholder="Enter email or mobile number"
                                            autoComplete="username"
                                        />

                                    </div>

                                    <button
                                        type="submit"
                                        className="login-btn"
                                        disabled={
                                            loading
                                        }
                                    >
                                        {loading
                                            ? "Sending OTP..."
                                            : "Send Reset OTP"}
                                    </button>

                                </form>
                            )}

                            {/* STEP 2 */}

                            {step ===
                                "forgot-reset" && (
                                    <form
                                        onSubmit={
                                            handleResetPassword
                                        }
                                    >

                                        <div className="reset-account-box">

                                            <span>
                                                <i className="fa-solid fa-envelope" aria-hidden="true" />
                                            </span>

                                            <div>
                                                <strong>
                                                    OTP sent
                                                </strong>

                                                <p>
                                                    Enter the
                                                    OTP sent to
                                                    your
                                                    registered
                                                    account.
                                                </p>
                                            </div>

                                        </div>

                                        <div className="form-group">

                                            <label htmlFor="resetOtp">
                                                6-Digit OTP
                                            </label>

                                            <input
                                                id="resetOtp"
                                                type="text"
                                                inputMode="numeric"
                                                maxLength="6"
                                                autoComplete="one-time-code"
                                                value={
                                                    resetOtp
                                                }
                                                onChange={(e) => {
                                                    const value =
                                                        e.target.value.replace(
                                                            /\D/g,
                                                            ""
                                                        );

                                                    setResetOtp(
                                                        value
                                                    );

                                                    setError("");
                                                }}
                                                placeholder="Enter OTP"
                                            />

                                        </div>

                                        <div className="reset-timer">

                                            {forgotTimer >
                                                0 ? (
                                                <>
                                                    OTP expires
                                                    in{" "}

                                                    <strong>
                                                        {Math.floor(
                                                            forgotTimer /
                                                            60
                                                        )
                                                            .toString()
                                                            .padStart(
                                                                2,
                                                                "0"
                                                            )}

                                                        :

                                                        {(
                                                            forgotTimer %
                                                            60
                                                        )
                                                            .toString()
                                                            .padStart(
                                                                2,
                                                                "0"
                                                            )}
                                                    </strong>
                                                </>
                                            ) : (
                                                <span>
                                                    OTP expired
                                                </span>
                                            )}

                                        </div>

                                        <div className="form-group">

                                            <label htmlFor="newPassword">
                                                New Password
                                            </label>

                                            <input
                                                id="newPassword"
                                                type="password"
                                                value={
                                                    newPassword
                                                }
                                                onChange={(e) => {
                                                    setNewPassword(
                                                        e.target.value
                                                    );

                                                    setError("");
                                                }}
                                                placeholder="Minimum 6 characters"
                                                autoComplete="new-password"
                                            />

                                        </div>

                                        <div className="form-group">

                                            <label htmlFor="confirmPassword">
                                                Confirm New
                                                Password
                                            </label>

                                            <input
                                                id="confirmPassword"
                                                type="password"
                                                value={
                                                    confirmPassword
                                                }
                                                onChange={(e) => {
                                                    setConfirmPassword(
                                                        e.target.value
                                                    );

                                                    setError("");
                                                }}
                                                placeholder="Re-enter new password"
                                                autoComplete="new-password"
                                            />

                                        </div>

                                        <button
                                            type="submit"
                                            className="login-btn"
                                            disabled={
                                                loading ||
                                                forgotTimer <=
                                                0
                                            }
                                        >
                                            {loading
                                                ? "Resetting Password..."
                                                : "Reset Password"}
                                        </button>

                                        <div className="forgot-resend">

                                            {forgotTimer <=
                                                0 ? (
                                                <button
                                                    type="button"
                                                    onClick={
                                                        resendPasswordOtp
                                                    }
                                                    disabled={
                                                        loading
                                                    }
                                                >
                                                    Resend OTP
                                                </button>
                                            ) : (
                                                <span>
                                                    Didn't receive
                                                    OTP?
                                                </span>
                                            )}

                                        </div>

                                    </form>
                                )}

                            <button
                                type="button"
                                className="back-login-btn"
                                onClick={
                                    backFromForgot
                                }
                            >
                                ← Back to Login
                            </button>

                        </div>

                    </div>

                </div>

            </div>
        );
    }

    // =====================================================
    // LOGIN OTP SCREEN
    // =====================================================

    if (step === "otp") {
        return (
            <div className="login-page">

                <div className="login-layout">

                    <LoginImagePanel />

                    <div className="login-form-panel">

                        <div className="login-card otp-card">

                            <div className="login-header">

                                <div className="login-logo">
                                    <i className="fa-solid fa-shield-halved" aria-hidden="true" />
                                </div>

                                <h1>
                                    Verify Your Login
                                </h1>

                                <p>
                                    Choose where you
                                    want to receive
                                    your verification
                                    OTP.
                                </p>

                            </div>

                            {success && (
                                <div className="login-success">
                                    <i className="fa-solid fa-circle-check" aria-hidden="true" /> {success}
                                </div>
                            )}

                            {error && (
                                <div className="login-error">
                                    <i className="fa-solid fa-triangle-exclamation" aria-hidden="true" /> {error}
                                </div>
                            )}

                            <div className="otp-method-title">
                                <span>VERIFICATION METHOD</span>
                                <strong>Email OTP</strong>
                                <small>Code sent to {getMaskedEmail()}</small>
                            </div>

                            <form
                                onSubmit={
                                    verifyOtp
                                }
                            >

                                <div className="otp-input-group">

                                    <label htmlFor="loginOtp">
                                        Enter 6-digit OTP
                                    </label>

                                    <input
                                        id="loginOtp"
                                        type="text"
                                        inputMode="numeric"
                                        maxLength="6"
                                        autoComplete="one-time-code"
                                        value={otp}
                                        onChange={(e) => {
                                            const value =
                                                e.target.value.replace(
                                                    /\D/g,
                                                    ""
                                                );

                                            setOtp(
                                                value
                                            );

                                            setError("");
                                        }}
                                        placeholder="••••••"
                                    />

                                </div>

                                <button
                                    type="submit"
                                    className="login-btn"
                                    disabled={loading}
                                >
                                    {loading ? "Verifying..." : "Verify & Login"}
                                </button>

                            </form>

                            <div className="otp-resend">

                                {timer > 0 ? (
                                    <p>
                                        Resend OTP in{" "}

                                        <strong>
                                            {String(Math.floor(timer / 60)).padStart(2, "0")}:
                                            {String(timer % 60).padStart(2, "0")}
                                        </strong>
                                    </p>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={
                                            resendOtp
                                        }
                                    >
                                        Resend OTP
                                    </button>
                                )}

                            </div>



                            <button
                                type="button"
                                className="back-login-btn"
                                onClick={
                                    backToLogin
                                }
                            >
                                ← Back to Login
                            </button>

                        </div>

                    </div>

                </div>

            </div>
        );
    }

    // =====================================================
    // LOGIN SCREEN
    // =====================================================

    return (
        <div className="login-page">

            <div className="login-layout">

                {/* =================================================
                    LEFT TRAIN IMAGE
                   ================================================= */}

                <LoginImagePanel />

                {/* =================================================
                    RIGHT LOGIN FORM
                   ================================================= */}

                <div className="login-form-panel">

                    <div className="login-card">

                        <div className="login-header">

                            <div className="login-logo">
                                <i className="fa-solid fa-train" aria-hidden="true" />
                            </div>

                            <h1>
                                Welcome Back
                            </h1>

                            <p>
                                Login to continue
                                using RailSwap.
                            </p>

                        </div>

                        {error && (
                            <div className="login-error">
                                <i className="fa-solid fa-triangle-exclamation" aria-hidden="true" /> {error}
                            </div>
                        )}

                        {success && (
                            <div className="login-success">
                                <i className="fa-solid fa-circle-check" aria-hidden="true" /> {success}
                            </div>
                        )}

                        <form
                            onSubmit={
                                handleLogin
                            }
                        >

                            <div className="form-group">

                                <label htmlFor="loginValue">
                                    Email or Mobile
                                    Number
                                </label>

                                <input
                                    type="text"
                                    id="loginValue"
                                    value={
                                        loginValue
                                    }
                                    onChange={(e) => {
                                        setLoginValue(
                                            e.target.value
                                        );

                                        setError("");
                                    }}
                                    placeholder="Email or 10-digit mobile"
                                    autoComplete="username"
                                />

                            </div>

                            <div className="form-group">

                                <label htmlFor="password">
                                    Password
                                </label>

                                <input
                                    type="password"
                                    id="password"
                                    value={
                                        password
                                    }
                                    onChange={(e) => {
                                        setPassword(
                                            e.target.value
                                        );

                                        setError("");
                                    }}
                                    placeholder="Enter your password"
                                    autoComplete="current-password"
                                />

                            </div>

                            <div className="forgot-row">

                                <button
                                    type="button"
                                    className="forgot-password"
                                    onClick={
                                        openForgotPassword
                                    }
                                >
                                    Forgot Password?
                                </button>

                            </div>

                            <button
                                type="submit"
                                className="login-btn"
                                disabled={
                                    loading
                                }
                            >
                                {loading
                                    ? "Checking..."
                                    : "Continue with OTP"}
                            </button>

                        </form>

                        <div className="login-security-note">
                            <i className="fa-solid fa-lock" aria-hidden="true" /> Password + OTP
                            verification protects
                            your RailSwap account.
                        </div>

                        <div className="admin-login-link">

                            <Link to="/admin-login">
                                Admin Login
                            </Link>

                        </div>

                        <div className="login-footer">

                            <p>
                                Don't have an
                                account?
                            </p>

                            <Link to="/register">
                                Create Account
                            </Link>

                        </div>

                    </div>

                </div>

            </div>

        </div>
    );
};

export default Login;