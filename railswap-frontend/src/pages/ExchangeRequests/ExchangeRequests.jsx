
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { HugeiconsIcon } from "@hugeicons/react";

import {
    TrainFrontIcon,
    Ticket01Icon,
    Calendar01Icon,
    Clock01Icon,
    Location01Icon,
    RefreshIcon,
    CheckmarkCircle01Icon,
    CancelCircleIcon,
    Mail01Icon,
    Shield01Icon,
    UserCircleIcon,
    ArrowLeftRightIcon,
    Search01Icon
} from "@hugeicons/core-free-icons";

import api from "../../services/api";
import "./ExchangeRequests.css";

const ExchangeRequests = () => {
    const [requests, setRequests] = useState([]);
    const [currentUser, setCurrentUser] = useState(null);
    const [activeTab, setActiveTab] = useState("All");
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [actionLoading, setActionLoading] = useState(null);
    const [error, setError] = useState("");

    const getId = (value) => {
        if (!value) return null;
        if (typeof value === "string") return value;
        return value._id || value.id || null;
    };

    const normalizeStatus = (status) => {
        if (!status) return "Pending";

        const value = String(status).toLowerCase();

        const statuses = {
            pending: "Pending",
            accepted: "Accepted",
            rejected: "Rejected",
            cancelled: "Cancelled",
            completed: "Completed"
        };

        return statuses[value] ||
            value.charAt(0).toUpperCase() + value.slice(1);
    };

    const loadRequests = async (showLoader = true) => {
        try {
            if (showLoader) {
                setLoading(true);
            } else {
                setRefreshing(true);
            }

            setError("");

            const [
                meResponse,
                receivedResponse,
                sentResponse
            ] = await Promise.all([
                api.getMe(),
                api.getReceivedRequests(),
                api.getSentRequests()
            ]);

            const loggedInUser = meResponse?.user || meResponse;

            setCurrentUser(loggedInUser);

            const currentUserId = getId(loggedInUser);

            const received = receivedResponse?.requests || [];
            const sent = sentResponse?.requests || [];

            const combined = [
                ...received.map(request => ({
                    ...request,
                    requestType: "received"
                })),
                ...sent.map(request => ({
                    ...request,
                    requestType: "sent"
                }))
            ];

            const uniqueMap = new Map();

            combined.forEach(request => {
                if (!request?._id) return;

                const id = String(request._id);
                const existing = uniqueMap.get(id);

                if (!existing || request.requestType === "received") {
                    uniqueMap.set(id, request);
                }
            });

            const uniqueRequests = Array.from(
                uniqueMap.values()
            ).map(request => {
                const requesterId = getId(request.requester);
                const receiverId = getId(request.receiver);

                const isReceived =
                    currentUserId &&
                    receiverId &&
                    String(receiverId) === String(currentUserId);

                const isSent =
                    currentUserId &&
                    requesterId &&
                    String(requesterId) === String(currentUserId) &&
                    !isReceived;

                return {
                    ...request,
                    status: normalizeStatus(request.status),
                    isReceived: Boolean(isReceived),
                    isSent: Boolean(isSent),
                    requestType: isReceived ? "received" : "sent"
                };
            });

            setRequests(uniqueRequests);

        } catch (err) {
            console.error("Load requests error:", err);

            setError(
                err.message || "Unable to load exchange requests."
            );

        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        loadRequests(true);
    }, []);

    const handleAccept = async (request) => {
        const requestId = request?._id;

        if (!requestId) {
            alert("Request ID not found.");
            return;
        }

        if (!window.confirm(
            "Are you sure you want to accept this seat exchange request?"
        )) {
            return;
        }

        try {
            setActionLoading(requestId);
            setError("");

            const response =
                await api.acceptExchangeRequest(requestId);

            alert(
                response?.message ||
                "Exchange accepted successfully!"
            );

            await loadRequests(false);

        } catch (err) {
            console.error("Accept error:", err);

            setError(
                err.message || "Unable to accept request."
            );

            alert(err.message || "Unable to accept request.");

        } finally {
            setActionLoading(null);
        }
    };

    const handleReject = async (request) => {
        const requestId = request?._id;

        if (!requestId) {
            alert("Request ID not found.");
            return;
        }

        if (!window.confirm("Reject this exchange request?")) {
            return;
        }

        try {
            setActionLoading(requestId);
            setError("");

            const response =
                await api.rejectExchangeRequest(requestId);

            alert(
                response?.message ||
                "Exchange request rejected."
            );

            await loadRequests(false);

        } catch (err) {
            console.error("Reject error:", err);

            setError(
                err.message || "Unable to reject request."
            );

            alert(err.message || "Unable to reject request.");

        } finally {
            setActionLoading(null);
        }
    };

    const handleCancel = async (request) => {
        if (!request?._id || !window.confirm("Cancel this pending exchange request?")) return;
        try {
            setActionLoading(request._id);
            await api.cancelExchangeRequest(request._id);
            await loadRequests(false);
        } catch (err) {
            setError(err.message || "Unable to cancel request.");
        } finally {
            setActionLoading(null);
        }
    };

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

    const formatTime = (date) => {
        if (!date) return "";

        const parsed = new Date(date);

        if (Number.isNaN(parsed.getTime())) return "";

        return parsed.toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit"
        });
    };

    const pendingCount = requests.filter(
        item => item.status === "Pending"
    ).length;

    const acceptedCount = requests.filter(
        item => item.status === "Accepted"
    ).length;

    const rejectedCount = requests.filter(
        item => item.status === "Rejected"
    ).length;

    const tabs = [
        { name: "All", count: requests.length },
        { name: "Pending", count: pendingCount },
        { name: "Accepted", count: acceptedCount },
        { name: "Rejected", count: rejectedCount }
    ];

    const filteredRequests = requests.filter(request => {
        return activeTab === "All" ||
            request.status === activeTab;
    });

    if (loading) {
        return (
            <div className="exchange-page">
                <div className="exchange-loading">
                    <div className="loading-spinner"></div>
                    <h2>Loading your requests</h2>
                    <p>Preparing your exchange dashboard...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="exchange-page">
            <div className="exchange-container">

                {/* HERO */}
                <section className="exchange-hero">

                    <div className="hero-content">

                        <div className="hero-eyebrow">
                            <span className="eyebrow-dot"></span>
                            RAILSWAP DASHBOARD
                        </div>

                        <h1>
                            Exchange <span>Requests</span>
                        </h1>

                        <p>
                            Manage your seat exchange requests,
                            track responses and stay updated
                            on your journey.
                        </p>

                        <div className="hero-user">

                            <div className="hero-user-avatar">
                                <HugeiconsIcon
                                    icon={UserCircleIcon}
                                    size={24}
                                    strokeWidth={1.7}
                                />
                            </div>

                            <div>
                                <strong>
                                    Welcome back, {currentUser?.name || "Passenger"}
                                </strong>

                                <span>
                                    Your exchange activity at a glance
                                </span>
                            </div>

                        </div>
                    </div>

                    <div className="hero-visual">
                        <div className="hero-circle hero-circle-one"></div>
                        <div className="hero-circle hero-circle-two"></div>

                        <div className="hero-train-icon">
                            <HugeiconsIcon
                                icon={TrainFrontIcon}
                                size={76}
                                strokeWidth={1.3}
                            />
                        </div>

                        <div className="hero-floating-card">

                            <span className="floating-icon">
                                <HugeiconsIcon
                                    icon={ArrowLeftRightIcon}
                                    size={22}
                                />
                            </span>

                            <div>
                                <strong>Smart Exchange</strong>
                                <small>Better journeys together</small>
                            </div>

                        </div>
                    </div>

                    <Link
                        to="/find-matches"
                        className="hero-find-button"
                    >
                        <HugeiconsIcon
                            icon={Search01Icon}
                            size={18}
                        />
                        Find Matches
                        <span className="button-arrow">↗</span>
                    </Link>

                </section>

                {/* ERROR */}
                {error && (
                    <div className="exchange-error">
                        <span>!</span>
                        {error}

                        <button onClick={() => loadRequests(false)}>
                            Retry
                        </button>
                    </div>
                )}

                {/* STATS */}
                <section className="request-stats">

                    <div className="request-stat-card">
                        <div className="stat-top">
                            <div className="stat-icon total-icon">
                                <HugeiconsIcon
                                    icon={Ticket01Icon}
                                    size={23}
                                />
                            </div>
                            <span className="stat-label">ALL REQUESTS</span>
                        </div>

                        <div className="stat-bottom">
                            <strong>{requests.length}</strong>
                            <span className="stat-description">Total activity</span>
                        </div>
                    </div>

                    <div className="request-stat-card">
                        <div className="stat-top">
                            <div className="stat-icon pending-icon">
                                <HugeiconsIcon
                                    icon={Clock01Icon}
                                    size={23}
                                />
                            </div>
                            <span className="stat-label">PENDING</span>
                        </div>

                        <div className="stat-bottom">
                            <strong>{pendingCount}</strong>
                            <span className="stat-description">Awaiting response</span>
                        </div>
                    </div>

                    <div className="request-stat-card">
                        <div className="stat-top">
                            <div className="stat-icon accepted-icon">
                                <HugeiconsIcon
                                    icon={CheckmarkCircle01Icon}
                                    size={23}
                                />
                            </div>
                            <span className="stat-label">ACCEPTED</span>
                        </div>

                        <div className="stat-bottom">
                            <strong>{acceptedCount}</strong>
                            <span className="stat-description">Successful exchanges</span>
                        </div>
                    </div>

                    <div className="request-stat-card">
                        <div className="stat-top">
                            <div className="stat-icon rejected-icon">
                                <HugeiconsIcon
                                    icon={CancelCircleIcon}
                                    size={23}
                                />
                            </div>
                            <span className="stat-label">REJECTED</span>
                        </div>

                        <div className="stat-bottom">
                            <strong>{rejectedCount}</strong>
                            <span className="stat-description">Declined requests</span>
                        </div>
                    </div>

                </section>

                {/* REQUEST SECTION */}
                <section className="requests-section">

                    <div className="requests-section-header">

                        <div>
                            <span className="section-eyebrow">
                                YOUR ACTIVITY
                            </span>

                            <h2>Manage Requests</h2>

                            <p>
                                View and manage all your seat exchanges.
                            </p>
                        </div>

                        <button
                            className={`refresh-button ${refreshing ? "refreshing" : ""}`}
                            onClick={() => loadRequests(false)}
                            disabled={refreshing || actionLoading !== null}
                        >
                            <HugeiconsIcon
                                icon={RefreshIcon}
                                size={18}
                                className="refresh-icon"
                            />

                            <span>
                                {refreshing ? "Updating..." : "Refresh"}
                            </span>
                        </button>

                    </div>

                    {/* FILTER TABS */}
                    <div className="request-tabs">

                        {tabs.map(tab => (
                            <button
                                key={tab.name}
                                className={
                                    activeTab === tab.name ? "active" : ""
                                }
                                onClick={() => setActiveTab(tab.name)}
                            >
                                {tab.name}

                                <span className="tab-count">
                                    {tab.count}
                                </span>
                            </button>
                        ))}

                    </div>

                    {/* EMPTY STATE */}
                    {filteredRequests.length === 0 ? (

                        <div className="empty-requests">

                            <div className="empty-illustration">
                                <div className="empty-icon-circle">
                                    <HugeiconsIcon
                                        icon={Ticket01Icon}
                                        size={45}
                                        strokeWidth={1.4}
                                    />
                                </div>
                            </div>

                            <h2>
                                {activeTab === "All"
                                    ? "No exchange requests yet"
                                    : `No ${activeTab.toLowerCase()} requests`}
                            </h2>

                            <p>
                                Your seat exchange requests will appear here.
                                Find passengers and start exchanging seats.
                            </p>

                            <Link
                                to="/find-matches"
                                className="empty-find-btn"
                            >
                                <HugeiconsIcon
                                    icon={Search01Icon}
                                    size={17}
                                />
                                Find Passengers
                            </Link>

                        </div>

                    ) : (

                        <div className="requests-list">

                            {filteredRequests.map(request => {

                                const requester = request.requester || {};
                                const receiver = request.receiver || {};

                                const requesterJourney =
                                    request.requesterJourney || {};

                                const receiverJourney =
                                    request.receiverJourney || {};

                                const isReceived = request.isReceived;
                                const isSent = request.isSent;

                                const otherUser = isReceived
                                    ? requester
                                    : receiver;

                                const otherUserName =
                                    otherUser?.name || "Passenger";

                                const requesterCoach =
                                    requesterJourney.coach || "N/A";

                                const requesterSeat =
                                    requesterJourney.seatNumber || "N/A";

                                const receiverCoach =
                                    receiverJourney.coach || "N/A";

                                const receiverSeat =
                                    receiverJourney.seatNumber || "N/A";

                                const trainNumber =
                                    requesterJourney.trainNumber ||
                                    receiverJourney.trainNumber ||
                                    "N/A";

                                const trainName =
                                    requesterJourney.trainName ||
                                    receiverJourney.trainName ||
                                    "Indian Railways";

                                const journeyDate =
                                    requesterJourney.journeyDate ||
                                    receiverJourney.journeyDate;

                                const fromStation =
                                    requesterJourney.fromStation ||
                                    receiverJourney.fromStation ||
                                    "N/A";

                                const toStation =
                                    requesterJourney.toStation ||
                                    receiverJourney.toStation ||
                                    "N/A";

                                const travelClass =
                                    requesterJourney.seatClass ||
                                    receiverJourney.seatClass ||
                                    "N/A";

                                const requestId = request._id;

                                const isActionLoading =
                                    actionLoading === requestId;

                                const statusClass =
                                    request.status.toLowerCase();

                                return (
                                    <article
                                        className="request-card"
                                        key={requestId}
                                    >

                                        {/* CARD HEADER */}
                                        <div className="request-card-header">

                                            <div className="request-person">

                                                <div className="person-avatar">
                                                    <HugeiconsIcon
                                                        icon={UserCircleIcon}
                                                        size={25}
                                                    />
                                                </div>

                                                <div className="person-info">
                                                    <h3>{otherUserName}</h3>

                                                    <p>
                                                        {isReceived
                                                            ? "Sent you an exchange request"
                                                            : "You sent an exchange request"}
                                                    </p>
                                                </div>

                                            </div>

                                            <div className="card-header-right">

                                                <span className={`request-type ${isReceived ? "received" : "sent"}`}>
                                                    {isReceived ? "↓ Received" : "↑ Sent"}
                                                </span>

                                                <span className={`request-status ${statusClass}`}>
                                                    <span className="status-dot"></span>
                                                    {request.status}
                                                </span>

                                            </div>

                                        </div>

                                        {/* TRAIN DETAILS */}
                                        <div className="request-train">

                                            <div className="train-info">

                                                <div className="train-icon">
                                                    <HugeiconsIcon
                                                        icon={TrainFrontIcon}
                                                        size={24}
                                                    />
                                                </div>

                                                <div>
                                                    <span className="train-number">
                                                        TRAIN NO. {trainNumber}
                                                    </span>

                                                    <strong>{trainName}</strong>
                                                </div>

                                            </div>

                                            <div className="train-date">

                                                <span>JOURNEY DATE</span>

                                                <strong>
                                                    <HugeiconsIcon
                                                        icon={Calendar01Icon}
                                                        size={14}
                                                    />
                                                    {formatDate(journeyDate)}
                                                </strong>

                                            </div>

                                        </div>

                                        {/* ROUTE */}
                                        <div className="request-route">

                                            <div className="route-location">

                                                <div className="route-heading">
                                                    <HugeiconsIcon
                                                        icon={Location01Icon}
                                                        size={15}
                                                    />
                                                    <small>FROM</small>
                                                </div>

                                                <strong>{fromStation}</strong>

                                            </div>

                                            <div className="route-track">
                                                <span></span>

                                                <HugeiconsIcon
                                                    icon={TrainFrontIcon}
                                                    size={19}
                                                />

                                                <span></span>
                                            </div>

                                            <div className="route-location route-destination">

                                                <div className="route-heading">
                                                    <HugeiconsIcon
                                                        icon={Location01Icon}
                                                        size={15}
                                                    />
                                                    <small>TO</small>
                                                </div>

                                                <strong>{toStation}</strong>

                                            </div>

                                        </div>

                                        {/* SEAT DETAILS */}
                                        <div className="seat-exchange-wrapper">

                                            <div className="seat-request-box">

                                                <div className="seat-box-title">

                                                    <span className="seat-title-icon">
                                                        <HugeiconsIcon
                                                            icon={Ticket01Icon}
                                                            size={18}
                                                        />
                                                    </span>

                                                    <div>
                                                        <strong>Requester's Seat</strong>
                                                        <small>Original seat details</small>
                                                    </div>

                                                </div>

                                                <div className="seat-box-details">

                                                    <div>
                                                        <span>CLASS</span>
                                                        <strong>
                                                            {requesterJourney.seatClass || "N/A"}
                                                        </strong>
                                                    </div>

                                                    <div>
                                                        <span>COACH</span>
                                                        <strong>{requesterCoach}</strong>
                                                    </div>

                                                    <div>
                                                        <span>SEAT</span>
                                                        <strong>{requesterSeat}</strong>
                                                    </div>

                                                    <div>
                                                        <span>PASSENGER</span>
                                                        <strong>
                                                            {requester.name || "Passenger"}
                                                        </strong>
                                                    </div>

                                                </div>

                                            </div>

                                            <div className="exchange-arrow">
                                                <HugeiconsIcon
                                                    icon={ArrowLeftRightIcon}
                                                    size={23}
                                                />
                                            </div>

                                            <div className="seat-request-box requested-seat-box">

                                                <div className="seat-box-title">

                                                    <span className="seat-title-icon">
                                                        <HugeiconsIcon
                                                            icon={Ticket01Icon}
                                                            size={18}
                                                        />
                                                    </span>

                                                    <div>
                                                        <strong>Requested Seat</strong>
                                                        <small>Target seat details</small>
                                                    </div>

                                                </div>

                                                <div className="seat-box-details">

                                                    <div>
                                                        <span>CLASS</span>
                                                        <strong>
                                                            {receiverJourney.seatClass || "N/A"}
                                                        </strong>
                                                    </div>

                                                    <div>
                                                        <span>COACH</span>
                                                        <strong>{receiverCoach}</strong>
                                                    </div>

                                                    <div>
                                                        <span>SEAT</span>
                                                        <strong>{receiverSeat}</strong>
                                                    </div>

                                                    <div>
                                                        <span>PASSENGER</span>
                                                        <strong>
                                                            {receiver.name || "Passenger"}
                                                        </strong>
                                                    </div>

                                                </div>

                                            </div>

                                        </div>

                                        {/* MESSAGE */}
                                        {request.message && (
                                            <div className="request-message">

                                                <span className="message-icon">
                                                    <HugeiconsIcon
                                                        icon={Mail01Icon}
                                                        size={19}
                                                    />
                                                </span>

                                                <div>
                                                    <strong>Passenger's message</strong>
                                                    <p>{request.message}</p>
                                                </div>

                                            </div>
                                        )}

                                        {/* META */}
                                        <div className="request-meta">

                                            <span>
                                                <HugeiconsIcon
                                                    icon={Clock01Icon}
                                                    size={14}
                                                />

                                                Requested {formatDate(request.createdAt)}
                                                {formatTime(request.createdAt) &&
                                                    ` · ${formatTime(request.createdAt)}`}
                                            </span>

                                            {request.status === "Pending" &&
                                                request.expiresAt && (
                                                    <span>
                                                        <HugeiconsIcon
                                                            icon={Calendar01Icon}
                                                            size={14}
                                                        />

                                                        Expires {formatDate(request.expiresAt)}
                                                        {" "}{formatTime(request.expiresAt)}
                                                    </span>
                                                )}

                                            {request.lockExpiresAt &&
                                                request.status === "Pending" && (
                                                    <span>
                                                        Seat lock until {formatTime(request.lockExpiresAt)}
                                                    </span>
                                                )}

                                            <span className="class-label">
                                                {travelClass}
                                            </span>

                                        </div>

                                        {/* ACTIONS */}
                                        <div className="request-actions">

                                            {isReceived &&
                                                request.status === "Pending" && (
                                                    <>
                                                        <button
                                                            type="button"
                                                            className="accept-btn"
                                                            disabled={isActionLoading}
                                                            onClick={() => handleAccept(request)}
                                                        >
                                                            <HugeiconsIcon
                                                                icon={CheckmarkCircle01Icon}
                                                                size={17}
                                                            />

                                                            {isActionLoading
                                                                ? "Processing..."
                                                                : "Accept & Exchange"}
                                                        </button>

                                                        <button
                                                            type="button"
                                                            className="reject-btn"
                                                            disabled={isActionLoading}
                                                            onClick={() => handleReject(request)}
                                                        >
                                                            <HugeiconsIcon
                                                                icon={CancelCircleIcon}
                                                                size={17}
                                                            />

                                                            Reject Request
                                                        </button>
                                                    </>
                                                )}

                                            {isSent &&
                                                request.status === "Pending" && (
                                                    <div className="waiting-message">
                                                        <HugeiconsIcon icon={Clock01Icon} size={17} />
                                                        Waiting for passenger response
                                                        <button type="button" className="reject-btn" disabled={isActionLoading} onClick={() => handleCancel(request)}>
                                                            Cancel Request
                                                        </button>
                                                    </div>
                                                )}

                                            {request.status === "Accepted" && (
                                                <Link className="accept-btn" to={`/chat/${request._id}`}>
                                                    <HugeiconsIcon icon={Mail01Icon} size={17} />
                                                    Open Private Chat
                                                </Link>
                                            )}

                                            {!isReceived &&
                                                !isSent &&
                                                request.status === "Pending" && (
                                                    <div className="waiting-message">
                                                        Unable to determine request ownership.
                                                    </div>
                                                )}

                                            {request.status === "Accepted" && (
                                                <div className="accepted-message">
                                                    <HugeiconsIcon
                                                        icon={CheckmarkCircle01Icon}
                                                        size={18}
                                                    />
                                                    Seat exchange completed successfully
                                                </div>
                                            )}

                                            {request.status === "Rejected" && (
                                                <div className="rejected-message">
                                                    <HugeiconsIcon
                                                        icon={CancelCircleIcon}
                                                        size={18}
                                                    />
                                                    This exchange request was rejected
                                                </div>
                                            )}

                                            {request.status === "Cancelled" && (
                                                <div className="cancelled-message">
                                                    This request was cancelled
                                                </div>
                                            )}

                                        </div>

                                    </article>
                                );
                            })}

                        </div>
                    )}

                </section>

                {/* SECURITY FOOTER */}
                <div className="exchange-bottom-info">

                    <div className="bottom-info-icon">
                        <HugeiconsIcon
                            icon={Shield01Icon}
                            size={24}
                        />
                    </div>

                    <div>
                        <strong>Your journey, your control.</strong>

                        <p>
                            Always verify passenger and journey details
                            before accepting an exchange request.
                        </p>
                    </div>

                </div>

            </div>
        </div>
    );
};

export default ExchangeRequests;
