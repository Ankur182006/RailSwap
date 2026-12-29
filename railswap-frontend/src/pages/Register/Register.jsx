import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "./Register.css";
import api from "../../services/api";

const OTP_SESSION_KEY = "railswap_registration_pending";

const Register = () => {
    const navigate = useNavigate();
    const [formData, setFormData] = useState({
        name: "", email: "", mobile: "", password: "", confirmPassword: "",
    });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const handleChange = (event) => {
        const { name, value } = event.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
        setError("");
        setSuccess("");
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setError("");
        setSuccess("");

        const name = formData.name.trim();
        const email = formData.email.trim().toLowerCase();
        const mobile = formData.mobile.trim();
        const { password, confirmPassword } = formData;

        if (!name || !email || !mobile || !password || !confirmPassword) {
            setError("Please fill all fields.");
            return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            setError("Please enter a valid email address.");
            return;
        }
        if (!/^\d{10}$/.test(mobile)) {
            setError("Please enter a valid 10-digit mobile number.");
            return;
        }
        if (password.length < 8) {
            setError("Password must be at least 8 characters.");
            return;
        }
        if (password !== confirmPassword) {
            setError("Passwords do not match.");
            return;
        }

        setLoading(true);
        try {
            const response = await api.register({ name, email, mobile, password });
            if (!response?.success || !response?.userId) {
                throw new Error(response?.message || "Registration response did not include a user ID.");
            }

            // Keep only the pending verification context; never store the password.
            sessionStorage.setItem(OTP_SESSION_KEY, JSON.stringify({
                userId: response.userId,
                name,
                email,
                mobile,
                channel: "email",
            }));

            setSuccess(response.message || "Registration successful. Email OTP sent.");
            navigate("/verify-otp", { replace: true });
        } catch (err) {
            console.error("RailSwap registration error:", err);
            setError(err.message || "Registration failed. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="register-page">
            <div className="register-layout">
                <div className="register-image-panel">
                    <img src="/images/login-train.jpg" alt="Indian railway train" />
                    <div className="register-image-overlay">
                        <div className="register-brand-badge"><i className="fa-solid fa-train" aria-hidden="true" /> <span>RailSwap</span></div>
                        <h2>Exchange Seats.<br />Travel Together.</h2>
                        <p>Create your RailSwap account and find compatible railway journeys with verified passengers.</p>
                        <div className="register-train-info">
                            <span><i className="fa-solid fa-train" aria-hidden="true" /></span>
                            <div><strong>Smart Seat Exchange</strong><small>Verified journeys • Secure requests</small></div>
                        </div>
                    </div>
                </div>

                <div className="register-form-panel">
                    <div className="register-card">
                        <div className="register-header">
                            <div className="register-logo"><i className="fa-solid fa-train" aria-hidden="true" /></div>
                            <h1>Create Account</h1>
                            <p>Join RailSwap and exchange railway seats with other passengers.</p>
                        </div>

                        {error && <div className="register-error" role="alert"><i className="fa-solid fa-triangle-exclamation" aria-hidden="true" /> {error}</div>}
                        {success && <div className="register-success" role="status"><i className="fa-solid fa-circle-check" aria-hidden="true" /> {success}</div>}

                        <form onSubmit={handleSubmit}>
                            <div className="form-group">
                                <label htmlFor="name">Full Name</label>
                                <input id="name" name="name" type="text" value={formData.name}
                                    onChange={handleChange} placeholder="Enter your full name"
                                    autoComplete="name" required />
                            </div>

                            <div className="form-group">
                                <label htmlFor="email">Email Address</label>
                                <input id="email" name="email" type="email" value={formData.email}
                                    onChange={handleChange} placeholder="Enter your email"
                                    autoComplete="email" required />
                            </div>

                            <div className="form-group">
                                <label htmlFor="mobile">Mobile Number</label>
                                <input id="mobile" name="mobile" type="tel" value={formData.mobile}
                                    onChange={(event) => {
                                        setFormData((prev) => ({ ...prev, mobile: event.target.value.replace(/\D/g, "").slice(0, 10) }));
                                        setError("");
                                    }}
                                    placeholder="Enter 10-digit mobile number" maxLength={10}
                                    inputMode="numeric" autoComplete="tel" required />
                            </div>

                            <div className="form-group">
                                <label htmlFor="password">Password</label>
                                <input id="password" name="password" type="password" value={formData.password}
                                    onChange={handleChange} placeholder="Create password"
                                    autoComplete="new-password" minLength={8} required />
                            </div>

                            <div className="form-group">
                                <label htmlFor="confirmPassword">Confirm Password</label>
                                <input id="confirmPassword" name="confirmPassword" type="password"
                                    value={formData.confirmPassword} onChange={handleChange}
                                    placeholder="Confirm password" autoComplete="new-password" required />
                            </div>

                            <div className="password-note"><i className="fa-solid fa-lock" aria-hidden="true" /> Password must contain at least 8 characters.</div>

                            <button type="submit" className="register-btn" disabled={loading}>
                                {loading ? "Creating Account..." : "Create Account"}
                            </button>
                        </form>

                        <div className="register-footer">
                            <p>Already have an account?</p>
                            <Link to="/login">Login</Link>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Register;
