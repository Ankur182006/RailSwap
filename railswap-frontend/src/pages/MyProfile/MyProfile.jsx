
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../services/api";
import "./MyProfile.css";

export default function MyProfile() {
    const [user, setUser] = useState(null);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);
    const navigate = useNavigate();

    useEffect(() => {
        let active = true;

        api.getMe()
            .then((res) => {
                if (active) setUser(res.user);
            })
            .catch((err) => {
                if (active) setError(err.message || "Unable to load profile.");
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, []);

    const getInitials = (name = "User") =>
        name
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((part) => part[0]?.toUpperCase())
            .join("");

    const logout = () => {
        localStorage.removeItem("token");
        localStorage.removeItem("currentUser");
        localStorage.removeItem("adminLoggedIn");

        window.dispatchEvent(new Event("authChanged"));
        navigate("/login", { replace: true });
    };

    if (loading) {
        return (
            <main className="profile-page">
                <div className="profile-loading">
                    <div className="loading-avatar" />
                    <div className="loading-line" />
                    <div className="loading-card" />
                    <div className="loading-card" />
                </div>
            </main>
        );
    }

    if (error || !user) {
        return (
            <main className="profile-page">
                <div className="profile-error" role="alert">
                    <h2>Unable to load profile</h2>
                    <p>{error || "Please log in again to continue."}</p>
                    <button onClick={() => navigate("/login")}>
                        Go to Login
                    </button>
                </div>
            </main>
        );
    }

    const emailVerified = Boolean(user.isEmailVerified);

    return (
        <main className="profile-page">
            <div className="profile-container">

                <div className="profile-breadcrumb">
                    <span>RAILSWAP</span>
                    <span>/</span>
                    <span>ACCOUNT</span>
                </div>

                <header className="profile-heading">
                    <div>
                        <span className="profile-eyebrow">ACCOUNT SETTINGS</span>
                        <h1>My Profile</h1>
                        <p>Manage your personal information and account security.</p>
                    </div>

                    <button className="profile-logout" onClick={logout}>
                        <span>↗</span> Log out
                    </button>
                </header>

                <section className="profile-hero">
                    <div className="profile-avatar">
                        {getInitials(user.name)}
                    </div>

                    <div className="profile-hero-info">
                        <h2>{user.name || "RailSwap User"}</h2>
                        <p>{user.email}</p>

                        <div className="profile-tags">
                            <span className="profile-tag">
                                {user.role || "Traveller"}
                            </span>

                            <span className={`profile-tag ${emailVerified ? "verified" : "pending"}`}>
                                <span className="status-dot" />
                                {emailVerified ? "Email Verified" : "Verification Pending"}
                            </span>
                        </div>
                    </div>

                    <div className="profile-member">
                        <span>ACCOUNT STATUS</span>
                        <strong>{user.status || "Active"}</strong>
                    </div>
                </section>

                <div className="profile-grid">

                    <section className="profile-card">
                        <div className="profile-card-heading">
                            <div>
                                <span className="profile-card-icon">01</span>
                                <h3>Personal Information</h3>
                            </div>
                            <span className="profile-card-subtitle">ACCOUNT DETAILS</span>
                        </div>

                        <div className="profile-info-list">
                            <div className="profile-info-row">
                                <span>Full Name</span>
                                <strong>{user.name || "Not provided"}</strong>
                            </div>

                            <div className="profile-info-row">
                                <span>Email Address</span>
                                <strong>{user.email || "Not provided"}</strong>
                            </div>

                            <div className="profile-info-row">
                                <span>Mobile Number</span>
                                <strong>{user.mobile || "Not provided"}</strong>
                            </div>

                            <div className="profile-info-row">
                                <span>Account Role</span>
                                <strong>{user.role || "Traveller"}</strong>
                            </div>
                        </div>
                    </section>

                    <section className="profile-card">
                        <div className="profile-card-heading">
                            <div>
                                <span className="profile-card-icon">02</span>
                                <h3>Account Security</h3>
                            </div>
                            <span className="profile-card-subtitle">SECURITY STATUS</span>
                        </div>

                        <div className="security-status">
                            <div className="security-symbol"><i className="fa-solid fa-envelope" aria-hidden="true" /></div>
                            <div>
                                <strong>Email Verification</strong>
                                <p>
                                    {emailVerified
                                        ? "Your email address has been verified."
                                        : "Your email address is awaiting verification."}
                                </p>
                            </div>
                            <span className={`security-badge ${emailVerified ? "verified" : "pending"}`}>
                                {emailVerified ? "Verified" : "Pending"}
                            </span>
                        </div>

                        <div className="security-note">
                            <strong>Protect your account</strong>
                            <p>
                                Never share your password or email verification code
                                with anyone.
                            </p>
                        </div>
                    </section>

                </div>

                <section className="profile-privacy">
                    <div className="privacy-icon"><i className="fa-solid fa-lock" aria-hidden="true" /></div>
                    <div>
                        <h3>Your privacy matters</h3>
                        <p>
                            Your personal contact details and reservation identifiers
                            should remain private. RailSwap agreements do not modify
                            official railway berth allocations.
                        </p>
                    </div>
                </section>

                <footer className="profile-footer">
                    <span>RailSwap · Travel smarter, together.</span>
                    <span>Account & Security</span>
                </footer>

            </div>
        </main>
    );
}
