import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import "../Register/Register.css";
import api from "../../services/api";

const OTP_SESSION_KEY = "railswap_registration_pending";

export default function VerifyOTP() {
  const navigate = useNavigate();
  const location = useLocation();
  const pending = useMemo(() => {
    try { const raw = sessionStorage.getItem(OTP_SESSION_KEY); return raw ? JSON.parse(raw) : null; }
    catch { return null; }
  }, [location.key]);
  const [otp, setOtp] = useState("");
  const [expiresIn, setExpiresIn] = useState(300);
  const [resendIn, setResendIn] = useState(30);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const userId = pending?.userId || "";
  const email = pending?.email || "";
  const maskedEmail = email ? `${email.slice(0, 2)}***${email.slice(email.indexOf("@"))}` : "";

  useEffect(() => {
    if (!userId) return;
    const timer = window.setInterval(() => {
      setExpiresIn(v => Math.max(0, v - 1));
      setResendIn(v => Math.max(0, v - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [userId]);

  const saveSession = (response) => {
    localStorage.setItem("token", response.token);
    localStorage.setItem("currentUser", JSON.stringify(response.user));
    localStorage.setItem("isLoggedIn", "true");
    window.dispatchEvent(new Event("authChanged"));
    sessionStorage.removeItem(OTP_SESSION_KEY);
  };

  const handleVerify = async (event) => {
    event.preventDefault(); setError(""); setSuccess("");
    if (!/^\d{6}$/.test(otp)) return setError("Please enter the 6-digit email OTP.");
    if (expiresIn <= 0) return setError("OTP expired. Please request a new OTP.");
    setLoading(true);
    try {
      const response = await api.verifyOTP({ userId, channel: "email", otp });
      if (!response?.success || !response?.token || !response?.user) throw new Error(response?.message || "Email verification failed.");
      saveSession(response);
      setSuccess("Email verified. Opening your dashboard...");
      navigate("/dashboard", { replace: true });
    } catch (err) { setError(err.message || "Unable to verify email OTP."); }
    finally { setLoading(false); }
  };

  const handleResend = async () => {
    if (!userId || resendIn > 0 || loading) return;
    setLoading(true); setError(""); setSuccess("");
    try {
      const response = await api.sendOTP({ userId, channel: "email" });
      if (!response?.success) throw new Error(response?.message || "Unable to resend email OTP.");
      setOtp(""); setExpiresIn(300); setResendIn(30);
      setSuccess("A new OTP has been sent to your email.");
      sessionStorage.setItem(OTP_SESSION_KEY, JSON.stringify({ ...pending, channel: "email" }));
    } catch (err) { setError(err.message || "Unable to resend OTP."); }
    finally { setLoading(false); }
  };

  const backToRegister = () => { sessionStorage.removeItem(OTP_SESSION_KEY); navigate("/register", { replace: true }); };
  if (!userId) return <div className="register-page"><div className="register-layout"><div className="register-form-panel"><div className="register-card"><h1>Verification session unavailable</h1><p>Please register again to receive an email OTP.</p><button className="register-btn" onClick={backToRegister}>Back to Registration</button></div></div></div></div>;

  return <div className="register-page"><div className="register-layout">
    <div className="register-image-panel"><img src="/images/login-train.jpg" alt="Indian railway train"/><div className="register-image-overlay"><div className="register-brand-badge"><i className="fa-solid fa-train" aria-hidden="true" /> <span>RailSwap</span></div><h2>Travel smarter,<br/>together.</h2><p>Verify your email to activate your RailSwap account.</p><div className="register-train-info"><span><i className="fa-solid fa-envelope" aria-hidden="true" /></span><div><strong>Email verification</strong><small>{maskedEmail}</small></div></div></div></div>
    <div className="register-form-panel"><div className="register-card otp-register-card"><div className="register-header"><div className="register-logo"><i className="fa-solid fa-envelope" aria-hidden="true" /></div><h1>Verify Your Email</h1><p>Enter the 6-digit code sent to {maskedEmail}.</p></div>
      {success && <div className="register-success" role="status"><i className="fa-solid fa-circle-check" aria-hidden="true" /> {success}</div>}{error && <div className="register-error" role="alert"><i className="fa-solid fa-triangle-exclamation" aria-hidden="true" /> {error}</div>}
      <div className="register-otp-title"><span>ACCOUNT SECURITY</span><strong>Email OTP verification</strong></div>
      <form onSubmit={handleVerify}><div className="register-otp-input"><label htmlFor="registrationOtp">6-digit email OTP</label><input id="registrationOtp" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={e => {setOtp(e.target.value.replace(/\D/g, "").slice(0,6));setError("");}} placeholder="••••••" required/></div>
      <div className="register-otp-resend">{expiresIn > 0 ? <p>OTP expires in <strong>{String(Math.floor(expiresIn/60)).padStart(2,"0")}:{String(expiresIn%60).padStart(2,"0")}</strong></p> : <p className="register-error">OTP expired. Request a new OTP.</p>}</div>
      <button type="submit" className="register-btn" disabled={loading || expiresIn <= 0}>{loading ? "Verifying..." : "Verify Email & Continue"}</button></form>
      <div className="register-otp-resend">{resendIn > 0 ? <p>Resend available in <strong>{String(Math.floor(resendIn/60)).padStart(2,"0")}:{String(resendIn%60).padStart(2,"0")}</strong></p> : <button type="button" onClick={handleResend} disabled={loading}>{loading ? "Sending..." : "Resend Email OTP"}</button>}</div>
      <button type="button" className="back-register-btn" onClick={backToRegister} disabled={loading}>← Back to Registration</button><div className="register-footer"><Link to="/login">Already verified? Login</Link></div>
    </div></div></div></div>;
}
