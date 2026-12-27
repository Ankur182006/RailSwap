
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { HugeiconsIcon } from "@hugeicons/react";

import {
    TrainFrontIcon,
    Ticket01Icon,
    Calendar01Icon,
    UserCircleIcon,
    Location01Icon,
    ArrowRight01Icon,
    ArrowLeftRightIcon,
    Search01Icon,
    Add01Icon,
    Shield01Icon,
    RefreshIcon,
    Cancel01Icon,
    CheckmarkCircle01Icon
} from "@hugeicons/core-free-icons";

import api from "../../services/api";
import "./MyJourneys.css";

function MyJourneys() {
    const navigate = useNavigate();

    const [journeys, setJourneys] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [disablingId, setDisablingId] = useState(null);
    const [error, setError] = useState("");
    const [supportRequests, setSupportRequests] = useState([]);
    const [requestForm, setRequestForm] = useState({ open: false, journeyId: "", type: "general_issue", subject: "", reason: "" });
    const [requestBusy, setRequestBusy] = useState(false);
    const [requestMessage, setRequestMessage] = useState("");

    const loadJourneys = async (showLoader = true) => {
        try {
            if (showLoader) {
                setLoading(true);
            } else {
                setRefreshing(true);
            }

            setError("");

            const [response, requestsResponse] = await Promise.all([
                api.getMyJourneys(),
                api.getMyJourneySupportRequests()
            ]);
            setJourneys(response?.journeys || []);
            setSupportRequests(requestsResponse?.requests || []);

        } catch (err) {
            console.error("My Journeys error:", err);
            setError(err.message || "Failed to load journeys.");
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        loadJourneys();
    }, []);

    const handleCancelExchange = async (journeyId) => {
        const confirmed = window.confirm(
            "Are you sure you want to disable seat exchange for this journey?"
        );

        if (!confirmed) return;

        try {
            setDisablingId(journeyId);

            await api.disableExchange(journeyId);

            await loadJourneys(false);

        } catch (err) {
            console.error("Disable exchange error:", err);
            alert(err.message || "Failed to update journey.");
        } finally {
            setDisablingId(null);
        }
    };


    const openRequestForm = (type = "general_issue", journeyId = "") => {
        setRequestMessage("");
        setRequestForm({ open: true, journeyId, type, subject: "", reason: "" });
    };

    const submitSupportRequest = async (event) => {
        event.preventDefault();
        if (!requestForm.reason.trim()) return;
        try {
            setRequestBusy(true);
            setRequestMessage("");
            await api.createJourneySupportRequest({
                journeyId: requestForm.journeyId || null,
                type: requestForm.type,
                subject: requestForm.subject,
                reason: requestForm.reason
            });
            setRequestMessage("Request submitted successfully.");
            setRequestForm({ open: false, journeyId: "", type: "general_issue", subject: "", reason: "" });
            await loadJourneys(false);
        } catch (err) {
            setRequestMessage(err.message || "Unable to submit request.");
        } finally {
            setRequestBusy(false);
        }
    };

    const withdrawSupportRequest = async (requestId) => {
        if (!window.confirm("Withdraw this pending request?")) return;
        try {
            setRequestBusy(true);
            await api.withdrawJourneySupportRequest(requestId);
            await loadJourneys(false);
        } catch (err) {
            setRequestMessage(err.message || "Unable to withdraw request.");
        } finally {
            setRequestBusy(false);
        }
    };

    const requestTypeLabel = (type) => ({
        cancellation: "Cancellation Request",
        general_issue: "General Issue",
        seat_details_correction: "Seat Details Correction",
        verification_problem: "Verification Problem",
        technical_issue: "Technical Issue",
        other: "Other"
    }[type] || type);

    const formatDate = (date) => {
        if (!date) return "N/A";

        const parsed = new Date(date);

        if (Number.isNaN(parsed.getTime())) return "N/A";

        return parsed.toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        });
    };

    const activeCount = journeys.filter(
        journey =>
            journey.exchangeAllowed === true &&
            journey.status === "active"
    ).length;

    const exchangedCount = journeys.filter(
        journey => journey.status === "exchanged"
    ).length;

    const completedCount = journeys.filter(
        journey => journey.status === "completed"
    ).length;

    const getStatus = (journey) => {
        if (journey.status === "exchanged") {
            return {
                label: "Seat Exchanged",
                className: "exchanged"
            };
        }

        if (journey.status === "completed") {
            return {
                label: "Completed",
                className: "completed"
            };
        }

        if (journey.status === "cancelled") {
            return {
                label: "Cancelled on RailSwap",
                className: "inactive"
            };
        }

        if (
            journey.exchangeAllowed === true &&
            journey.status === "active"
        ) {
            return {
                label: "Exchange Available",
                className: "active"
            };
        }

        return {
            label: "Exchange Disabled",
            className: "inactive"
        };
    };

    if (loading) {
        return (
            <div className="my-journeys-page">
                <div className="journeys-loading">
                    <div className="journeys-spinner"></div>
                    <h2>Loading your journeys</h2>
                    <p>Please wait while we prepare your dashboard.</p>
                </div>
            </div>
        );
    }

    return (
        <div className="my-journeys-page">

            <div className="journeys-container">

                {/* HERO */}
                <section className="journeys-hero">

                    <div className="journeys-hero-content">

                        <div className="journeys-eyebrow">
                            <span className="hero-live-dot"></span>
                            RAILSWAP DASHBOARD
                        </div>

                        <h1>
                            My <span>Journeys</span>
                        </h1>

                        <p>
                            All your train journeys in one place.
                            Manage your seats and discover exchange opportunities.
                        </p>

                        <div className="hero-journey-info">
                            <div className="hero-journey-icon">
                                <HugeiconsIcon
                                    icon={Ticket01Icon}
                                    size={22}
                                />
                            </div>

                            <div>
                                <strong>Your travel, simplified.</strong>
                                <span>Track every journey with RailSwap</span>
                            </div>
                        </div>

                    </div>

                    <div className="journeys-hero-visual">

                        <div className="journeys-orbit orbit-one"></div>
                        <div className="journeys-orbit orbit-two"></div>

                        <div className="journeys-train-art">
                            <HugeiconsIcon
                                icon={TrainFrontIcon}
                                size={82}
                                color="#ffffff"
                                strokeWidth={1.5}
                            />
                        </div>

                        <div className="hero-route-card">
                            <HugeiconsIcon
                                icon={ArrowLeftRightIcon}
                                size={21}
                            />

                            <div>
                                <strong>Smart Seat Exchange</strong>
                                <span>Travel better together</span>
                            </div>
                        </div>

                    </div>

                    <button
                        className="hero-add-journey"
                        onClick={() => navigate("/add-journey")}
                    >
                        <HugeiconsIcon icon={Add01Icon} size={19} />
                        Add Journey
                    </button>

                </section>

                {/* ERROR */}
                {error && (
                    <div className="journeys-error">
                        <span>{error}</span>

                        <button onClick={() => loadJourneys(false)}>
                            Retry
                        </button>
                    </div>
                )}

                {/* STATS */}
                <section className="journeys-stats">

                    <div className="journey-stat-card">
                        <div className="journey-stat-top">
                            <div className="journey-stat-icon total">
                                <HugeiconsIcon icon={TrainFrontIcon} size={22} />
                            </div>
                            <span>TOTAL JOURNEYS</span>
                        </div>

                        <strong>{journeys.length}</strong>
                        <small>All your registered journeys</small>
                    </div>

                    <div className="journey-stat-card">
                        <div className="journey-stat-top">
                            <div className="journey-stat-icon active">
                                <HugeiconsIcon icon={Search01Icon} size={22} />
                            </div>
                            <span>ACTIVE</span>
                        </div>

                        <strong>{activeCount}</strong>
                        <small>Available for seat exchange</small>
                    </div>

                    <div className="journey-stat-card">
                        <div className="journey-stat-top">
                            <div className="journey-stat-icon exchanged">
                                <HugeiconsIcon icon={ArrowLeftRightIcon} size={22} />
                            </div>
                            <span>EXCHANGED</span>
                        </div>

                        <strong>{exchangedCount}</strong>
                        <small>Successful seat exchanges</small>
                    </div>

                    <div className="journey-stat-card">
                        <div className="journey-stat-top">
                            <div className="journey-stat-icon completed">
                                <HugeiconsIcon icon={CheckmarkCircle01Icon} size={22} />
                            </div>
                            <span>COMPLETED</span>
                        </div>

                        <strong>{completedCount}</strong>
                        <small>Completed journeys</small>
                    </div>

                </section>

                {/* JOURNEYS HEADER */}
                <section className="journeys-section">

                    <div className="journeys-section-header">

                        <div>
                            <span className="journeys-section-eyebrow">
                                YOUR TRAVEL ACTIVITY
                            </span>

                            <h2>All Journeys</h2>

                            <p>
                                View your journey, passenger and seat details.
                            </p>
                        </div>

                        <button
                            className={`journeys-refresh-btn ${refreshing ? "is-refreshing" : ""}`}
                            onClick={() => loadJourneys(false)}
                            disabled={refreshing || disablingId !== null}
                        >
                            <HugeiconsIcon
                                icon={RefreshIcon}
                                size={18}
                                className="refresh-icon"
                            />

                            {refreshing ? "Updating..." : "Refresh"}
                        </button>

                    </div>

                    {/* EMPTY STATE */}
                    {!error && journeys.length === 0 && (
                        <div className="journeys-empty">

                            <div className="empty-ticket-icon">
                                <HugeiconsIcon
                                    icon={Ticket01Icon}
                                    size={43}
                                    strokeWidth={1.5}
                                />
                            </div>

                            <h2>No journeys found</h2>

                            <p>
                                You haven't added any train journeys yet.
                                Add your first journey to start looking for seat exchanges.
                            </p>

                            <button
                                onClick={() => navigate("/add-journey")}
                            >
                                <HugeiconsIcon icon={Add01Icon} size={18} />
                                Add Your First Journey
                            </button>

                        </div>
                    )}

                    {/* JOURNEYS LIST */}
                    <div className="journeys-list">

                        {journeys.map((journey) => {

                            const status = getStatus(journey);

                            const isExchangeAvailable =
                                journey.exchangeAllowed === true &&
                                journey.status === "active";

                            const isExchanged =
                                journey.status === "exchanged";

                            const isDisabling =
                                disablingId === journey._id;

                            return (
                                <article
                                    className="journey-card"
                                    key={journey._id}
                                >

                                    {/* CARD HEADER */}
                                    <div className="journey-card-header">

                                        <div className="journey-train-info">

                                            <div className="journey-train-icon">
                                                <HugeiconsIcon
                                                    icon={TrainFrontIcon}
                                                    size={25}
                                                />
                                            </div>

                                            <div>
                                                <h3>{journey.trainName || "Indian Railways"}</h3>

                                                <span>
                                                    TRAIN NO. {journey.trainNumber || "N/A"}
                                                </span>
                                            </div>

                                        </div>

                                        <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}>
                                            <span className={`journey-status ${status.className}`}>
                                                <span className="journey-status-dot"></span>
                                                {status.label}
                                            </span>
                                            <span style={{fontSize:11,fontWeight:700,padding:"5px 8px",borderRadius:20,background:journey.pnrVerified?"#e7f7ee":"#fff3d8",color:journey.pnrVerified?"#176b3a":"#805500"}}>
                                                {journey.pnrVerified ? "PNR VERIFIED" : "MANUAL · UNVERIFIED"}
                                            </span>
                                        </div>

                                    </div>

                                    {/* ROUTE */}
                                    <div className="journey-route">

                                        <div className="journey-station">

                                            <div className="station-heading">
                                                <HugeiconsIcon
                                                    icon={Location01Icon}
                                                    size={16}
                                                />
                                                <span>FROM</span>
                                            </div>

                                            <strong>{journey.fromStation || "N/A"}</strong>

                                        </div>

                                        <div className="journey-route-track">
                                            <span></span>

                                            <HugeiconsIcon
                                                icon={TrainFrontIcon}
                                                size={19}
                                            />

                                            <span></span>
                                        </div>

                                        <div className="journey-station destination">

                                            <div className="station-heading">
                                                <HugeiconsIcon
                                                    icon={Location01Icon}
                                                    size={16}
                                                />
                                                <span>TO</span>
                                            </div>

                                            <strong>{journey.toStation || "N/A"}</strong>

                                        </div>

                                    </div>

                                    {/* DETAILS */}
                                    <div className="journey-details">

                                        <div className="journey-detail-item">
                                            <div className="detail-icon">
                                                <HugeiconsIcon icon={Calendar01Icon} size={19} />
                                            </div>

                                            <div>
                                                <span>JOURNEY DATE</span>
                                                <strong>{formatDate(journey.journeyDate)}</strong>
                                            </div>
                                        </div>

                                        <div className="journey-detail-item">
                                            <div className="detail-icon">
                                                <HugeiconsIcon icon={UserCircleIcon} size={19} />
                                            </div>

                                            <div>
                                                <span>PASSENGER</span>
                                                <strong>{journey.passengerName || "N/A"}</strong>
                                            </div>
                                        </div>

                                        <div className="journey-detail-item">
                                            <div className="detail-icon">
                                                <HugeiconsIcon icon={Ticket01Icon} size={19} />
                                            </div>

                                            <div>
                                                <span>CLASS</span>
                                                <strong>{journey.seatClass || "N/A"}</strong>
                                            </div>
                                        </div>

                                        <div className="journey-detail-item">
                                            <div className="detail-icon">
                                                <HugeiconsIcon icon={Shield01Icon} size={19} />
                                            </div>

                                            <div>
                                                <span>{journey.pnrVerified ? "PNR" : "VERIFICATION"}</span>
                                                <strong>{journey.pnrVerified ? journey.pnr : "Not verified"}</strong>
                                            </div>
                                        </div>

                                    </div>

                                    {/* SEAT */}
                                    <div className="journey-seat-section">

                                        <div className="journey-seat-box">
                                            <span>CURRENT COACH</span>
                                            <strong>{journey.coach || "-"}</strong>
                                        </div>

                                        <div className="journey-seat-divider">
                                            <HugeiconsIcon
                                                icon={ArrowLeftRightIcon}
                                                size={20}
                                            />
                                        </div>

                                        <div className="journey-seat-box">
                                            <span>CURRENT SEAT</span>
                                            <strong>{journey.seatNumber || "-"}</strong>
                                        </div>

                                    </div>

                                    {/* EXCHANGE COMPLETED */}
                                    {isExchanged && (
                                        <div className="journey-exchange-info">

                                            <div className="exchange-success-icon">
                                                <HugeiconsIcon
                                                    icon={CheckmarkCircle01Icon}
                                                    size={21}
                                                />
                                            </div>

                                            <div>
                                                <strong>Seat exchange completed</strong>

                                                <p>
                                                    Your journey seat has been updated
                                                    after the exchange request was accepted.
                                                </p>

                                                <span>
                                                    Current seat: <b>{journey.coach || "-"} / {journey.seatNumber || "-"}</b>
                                                </span>
                                            </div>

                                        </div>
                                    )}

                                </article>
                            );
                        })}

                    </div>

                </section>

                {/* REQUEST MANAGEMENT */}
                <section className="journey-request-management">
                    <div className="journey-request-heading">
                        <div>
                            <span className="journeys-section-eyebrow">SUPPORT & CANCELLATIONS</span>
                            <h2>My Requests</h2>
                            <p>Track cancellation, correction and support requests submitted to RailSwap.</p>
                        </div>
                        <button type="button" className="journey-support-request-btn" onClick={() => openRequestForm("general_issue", "")}>Raise Request</button>
                    </div>
                    {requestMessage && <div className="journey-request-feedback" role="status">{requestMessage}</div>}

                    {requestForm.open && (
                        <form className="journey-request-form" onSubmit={submitSupportRequest}>
                            <div className="journey-request-form-head">
                                <h3>{requestForm.type === "cancellation" ? "Cancellation Request" : "Raise a Support Request"}</h3>
                                <button type="button" onClick={() => setRequestForm({ ...requestForm, open: false })} aria-label="Close request form">×</button>
                            </div>
                            <label>Request type</label>
                            <select value={requestForm.type} onChange={(e) => setRequestForm({ ...requestForm, type: e.target.value })}>
                                <option value="cancellation">Cancellation Request</option>
                                <option value="general_issue">General Issue</option>
                                <option value="seat_details_correction">Seat Details Correction</option>
                                <option value="verification_problem">Verification Problem</option>
                                <option value="technical_issue">Technical Issue</option>
                                <option value="other">Other</option>
                            </select>
                            <label>Related journey (optional for support)</label>
                            <select value={requestForm.journeyId} onChange={(e) => setRequestForm({ ...requestForm, journeyId: e.target.value })}>
                                <option value="">Select a journey</option>
                                {journeys.map((j) => <option key={j._id} value={j._id}>{j.fromStation} → {j.toStation} · {j.trainNumber}</option>)}
                            </select>
                            <label>Subject (optional)</label>
                            <input value={requestForm.subject} maxLength={120} onChange={(e) => setRequestForm({ ...requestForm, subject: e.target.value })} placeholder="Brief subject" />
                            <label>Reason / Details <span>*</span></label>
                            <textarea required minLength={5} maxLength={1500} rows={4} value={requestForm.reason} onChange={(e) => setRequestForm({ ...requestForm, reason: e.target.value })} placeholder="Explain your request clearly..." />
                            {requestForm.type === "cancellation" && <p className="journey-cancellation-note">This request only cancels your RailSwap listing after admin approval. It does not cancel or modify your official Indian Railways ticket.</p>}
                            <button type="submit" disabled={requestBusy}>{requestBusy ? "Submitting..." : "Submit Request"}</button>
                        </form>
                    )}

                    {supportRequests.length === 0 ? <div className="journey-requests-empty">You haven't submitted any requests yet.</div> : (
                        <div className="journey-requests-list">
                            {supportRequests.map((item) => (
                                <article className="journey-request-card" key={item._id}>
                                    <div className="journey-request-card-top">
                                        <div><strong>{requestTypeLabel(item.type)}</strong><small>{formatDate(item.createdAt)}{item.journey ? ` · ${item.journey.trainNumber} · ${item.journey.fromStation} → ${item.journey.toStation}` : " · General support"}</small></div>
                                        <span className={`journey-request-status ${item.status}`}>{item.status.replaceAll("_", " ")}</span>
                                    </div>
                                    {item.subject && <b>{item.subject}</b>}
                                    <p>{item.reason}</p>
                                    {item.adminNote && <div className="journey-request-admin-note"><b>Admin update:</b> {item.adminNote}</div>}
                                    {item.status === "pending" && <button type="button" className="journey-request-withdraw" disabled={requestBusy} onClick={() => withdrawSupportRequest(item._id)}>Withdraw Request</button>}
                                </article>
                            ))}
                        </div>
                    )}
                </section>

                {/* FOOTER INFO */}
                <div className="journeys-footer-info">

                    <div className="footer-shield-icon">
                        <HugeiconsIcon
                            icon={Shield01Icon}
                            size={22}
                        />
                    </div>

                    <div>
                        <strong>Your journey details are important.</strong>

                        <p>
                            Manually entered journey details are unverified. Always follow official railway rules and staff instructions.
                            before accepting an exchange request.
                        </p>
                    </div>

                </div>

            </div>
        </div>
    );
}

export default MyJourneys;
