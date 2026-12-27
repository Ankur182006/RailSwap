
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { HugeiconsIcon } from "@hugeicons/react";

import {
    Add01Icon,
    SearchIcon,
    Train01Icon,
    Ticket01Icon,
    Calendar01Icon,
    Location01Icon,
    Clock01Icon,
    CheckmarkCircle01Icon,
    ArrowRight01Icon,
    UserIcon
} from "@hugeicons/core-free-icons";

import "./Dashboard.css";

function Dashboard() {
    const [currentUser, setCurrentUser] = useState(null);
    const [journeys, setJourneys] = useState([]);
    const [requests, setRequests] = useState([]);

    useEffect(() => {
        loadDashboardData();
    }, []);

    const loadDashboardData = () => {
        try {
            const user = JSON.parse(
                localStorage.getItem("currentUser")
            );

            const allJourneys =
                JSON.parse(localStorage.getItem("journeys")) || [];

            const allRequests =
                JSON.parse(localStorage.getItem("exchangeRequests")) || [];

            setCurrentUser(user);

            if (!user) {
                setJourneys([]);
                setRequests([]);
                return;
            }

            const userJourneys = allJourneys.filter(
                (journey) =>
                    String(journey.userId) === String(user.id)
            );

            const userRequests = allRequests.filter(
                (request) =>
                    String(request.fromUserId) === String(user.id) ||
                    String(request.toUserId) === String(user.id)
            );

            setJourneys(userJourneys);
            setRequests(userRequests);

        } catch (error) {
            console.error("Dashboard data error:", error);
            setCurrentUser(null);
            setJourneys([]);
            setRequests([]);
        }
    };

    const totalJourneys = journeys.length;

    const activeJourneys = journeys.filter(
        (journey) => journey.status === "Active"
    ).length;

    const exchangedJourneys = journeys.filter(
        (journey) => journey.exchangeStatus === "Completed"
    ).length;

    const pendingRequests = requests.filter(
        (request) => request.status === "Pending"
    ).length;

    const acceptedRequests = requests.filter(
        (request) => request.status === "Accepted"
    ).length;

    const recentJourneys = [...journeys]
        .sort(
            (a, b) =>
                new Date(b.createdAt || 0) -
                new Date(a.createdAt || 0)
        )
        .slice(0, 3);

    const formatDate = (date) => {
        if (!date) return "-";

        const parsedDate = new Date(date);

        if (Number.isNaN(parsedDate.getTime())) return "-";

        return parsedDate.toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
        });
    };

    const getInitial = (name) => {
        return name?.trim()?.charAt(0)?.toUpperCase() || "U";
    };

    if (!currentUser) {
        return (
            <div className="dashboard-page">
                <div className="dashboard-login-card">
                    <div className="login-icon">
                        <HugeiconsIcon
                            icon={UserIcon}
                            size={34}
                        />
                    </div>

                    <span className="dashboard-eyebrow">
                        RAILSWAP ACCOUNT
                    </span>

                    <h2>Login Required</h2>

                    <p>
                        Please login to access your RailSwap dashboard
                        and manage your railway journeys.
                    </p>

                    <Link to="/login" className="dashboard-btn">
                        Login to Continue
                        <HugeiconsIcon
                            icon={ArrowRight01Icon}
                            size={18}
                        />
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className="dashboard-page">

            <div className="dashboard-container">

                {/* WELCOME HERO */}

                <section className="dashboard-hero">

                    <div className="dashboard-hero-content">

                        <div className="dashboard-eyebrow hero-eyebrow">
                            <span className="live-dot"></span>
                            YOUR RAILSWAP DASHBOARD
                        </div>

                        <h1>
                            Welcome back,
                            <span> {currentUser.name || "Passenger"}</span>
                        </h1>

                        <p>
                            Your journeys, seat exchanges and requests
                            are all in one place. Plan smarter journeys
                            with RailSwap.
                        </p>

                        <div className="hero-actions">

                            <Link
                                to="/add-journey"
                                className="hero-primary-btn"
                            >
                                <HugeiconsIcon
                                    icon={Add01Icon}
                                    size={19}
                                />
                                Add Journey
                            </Link>

                            <Link
                                to="/find-matches"
                                className="hero-secondary-btn"
                            >
                                Find Seat Matches
                                <HugeiconsIcon
                                    icon={ArrowRight01Icon}
                                    size={18}
                                />
                            </Link>

                        </div>

                        <div className="hero-user-info">
                            <div className="hero-avatar">
                                {getInitial(currentUser.name)}
                            </div>

                            <div>
                                <strong>
                                    {currentUser.name || "Passenger"}
                                </strong>

                                <span>
                                    {currentUser.email || "RailSwap Member"}
                                </span>
                            </div>
                        </div>

                    </div>

                    <div className="dashboard-hero-art">

                        <div className="hero-art-circle circle-one"></div>
                        <div className="hero-art-circle circle-two"></div>

                        <div className="hero-train-card">
                            <HugeiconsIcon
                                icon={Train01Icon}
                                size={105}
                                strokeWidth={1.4}
                            />
                        </div>

                        <div className="hero-art-label">
                            <span className="art-label-icon">
                                <HugeiconsIcon
                                    icon={Ticket01Icon}
                                    size={22}
                                />
                            </span>

                            <div>
                                <strong>Smart Seat Exchange</strong>
                                <small>Travel better together</small>
                            </div>
                        </div>

                    </div>

                    <div className="hero-decoration"></div>

                </section>

                {/* QUICK SERVICES */}

                <section className="dashboard-services">

                    <div className="dashboard-section-title">
                        <div>
                            <span className="section-eyebrow">
                                QUICK ACCESS
                            </span>

                            <h2>Railway Services</h2>

                            <p>
                                Everything you need for your next journey.
                            </p>
                        </div>

                    </div>

                    <div className="service-grid">

                        <Link
                            to="/add-journey"
                            className="service-item"
                        >
                            <div className="service-icon add-icon">
                                <HugeiconsIcon
                                    icon={Add01Icon}
                                    size={27}
                                />
                            </div>

                            <div className="service-content">
                                <strong>Add Journey</strong>
                                <span>Add your train details</span>
                            </div>

                            <HugeiconsIcon
                                icon={ArrowRight01Icon}
                                size={19}
                                className="service-arrow"
                            />
                        </Link>

                        <Link
                            to="/find-matches"
                            className="service-item"
                        >
                            <div className="service-icon search-icon">
                                <HugeiconsIcon
                                    icon={SearchIcon}
                                    size={27}
                                />
                            </div>

                            <div className="service-content">
                                <strong>Find Matches</strong>
                                <span>Discover available seats</span>
                            </div>

                            <HugeiconsIcon
                                icon={ArrowRight01Icon}
                                size={19}
                                className="service-arrow"
                            />
                        </Link>

                        <Link
                            to="/my-journeys"
                            className="service-item"
                        >
                            <div className="service-icon journey-icon">
                                <HugeiconsIcon
                                    icon={Train01Icon}
                                    size={27}
                                />
                            </div>

                            <div className="service-content">
                                <strong>My Journeys</strong>
                                <span>Manage your bookings</span>
                            </div>

                            <HugeiconsIcon
                                icon={ArrowRight01Icon}
                                size={19}
                                className="service-arrow"
                            />
                        </Link>

                        <Link
                            to="/exchange-requests"
                            className="service-item"
                        >
                            <div className="service-icon exchange-icon">
                                <HugeiconsIcon
                                    icon={Ticket01Icon}
                                    size={27}
                                />
                            </div>

                            <div className="service-content">
                                <strong>Seat Exchange</strong>
                                <span>Track exchange requests</span>
                            </div>

                            <HugeiconsIcon
                                icon={ArrowRight01Icon}
                                size={19}
                                className="service-arrow"
                            />
                        </Link>

                    </div>

                </section>

                {/* OVERVIEW */}

                <section className="dashboard-overview">

                    <div className="dashboard-section-title">
                        <div>
                            <span className="section-eyebrow">
                                YOUR ACTIVITY
                            </span>

                            <h2>Journey Overview</h2>

                            <p>
                                A quick summary of your RailSwap activity.
                            </p>
                        </div>
                    </div>

                    <div className="overview-grid">

                        <div className="overview-item">
                            <div className="overview-top">
                                <div className="overview-icon total">
                                    <HugeiconsIcon
                                        icon={Ticket01Icon}
                                        size={23}
                                    />
                                </div>

                                <span className="overview-label">
                                    TOTAL JOURNEYS
                                </span>
                            </div>

                            <strong>{totalJourneys}</strong>
                            <span className="overview-description">
                                All added journeys
                            </span>
                        </div>

                        <div className="overview-item">
                            <div className="overview-top">
                                <div className="overview-icon active">
                                    <HugeiconsIcon
                                        icon={Train01Icon}
                                        size={23}
                                    />
                                </div>

                                <span className="overview-label">
                                    ACTIVE JOURNEYS
                                </span>
                            </div>

                            <strong>{activeJourneys}</strong>
                            <span className="overview-description">
                                Currently active
                            </span>
                        </div>

                        <div className="overview-item">
                            <div className="overview-top">
                                <div className="overview-icon completed">
                                    <HugeiconsIcon
                                        icon={CheckmarkCircle01Icon}
                                        size={23}
                                    />
                                </div>

                                <span className="overview-label">
                                    COMPLETED EXCHANGES
                                </span>
                            </div>

                            <strong>{exchangedJourneys}</strong>
                            <span className="overview-description">
                                Successful exchanges
                            </span>
                        </div>

                        <div className="overview-item">
                            <div className="overview-top">
                                <div className="overview-icon pending">
                                    <HugeiconsIcon
                                        icon={Clock01Icon}
                                        size={23}
                                    />
                                </div>

                                <span className="overview-label">
                                    PENDING REQUESTS
                                </span>
                            </div>

                            <strong>{pendingRequests}</strong>
                            <span className="overview-description">
                                Awaiting response
                            </span>
                        </div>

                    </div>

                </section>

                {/* RECENT JOURNEYS */}

                <section className="dashboard-recent">

                    <div className="dashboard-section-heading">

                        <div>
                            <span className="section-eyebrow">
                                YOUR TRAVEL
                            </span>

                            <h2>Recent Journeys</h2>

                            <p>
                                Your latest added train journeys.
                            </p>
                        </div>

                        <Link
                            to="/my-journeys"
                            className="view-all-link"
                        >
                            View All
                            <HugeiconsIcon
                                icon={ArrowRight01Icon}
                                size={17}
                            />
                        </Link>

                    </div>

                    {recentJourneys.length === 0 ? (

                        <div className="dashboard-empty">

                            <div className="empty-icon">
                                <HugeiconsIcon
                                    icon={Train01Icon}
                                    size={42}
                                />
                            </div>

                            <h3>No journeys added yet</h3>

                            <p>
                                Add your confirmed train journey
                                to get started with RailSwap.
                            </p>

                            <Link
                                to="/add-journey"
                                className="dashboard-btn"
                            >
                                <HugeiconsIcon
                                    icon={Add01Icon}
                                    size={18}
                                />
                                Add Your First Journey
                            </Link>

                        </div>

                    ) : (

                        <div className="journey-list">

                            {recentJourneys.map((journey) => (

                                <div
                                    className="journey-row"
                                    key={journey.id}
                                >

                                    <div className="journey-main">

                                        <div className="journey-train-icon">
                                            <HugeiconsIcon
                                                icon={Train01Icon}
                                                size={25}
                                            />
                                        </div>

                                        <div className="journey-train-info">
                                            <strong>
                                                {journey.train || "Train N/A"}
                                            </strong>

                                            <span>
                                                {journey.trainName || "Indian Railways"}
                                            </span>
                                        </div>

                                    </div>

                                    <div className="journey-route">

                                        <div className="journey-station">
                                            <span>FROM</span>
                                            <strong>{journey.from || "N/A"}</strong>
                                        </div>

                                        <div className="journey-route-line">
                                            <span></span>
                                            <HugeiconsIcon
                                                icon={ArrowRight01Icon}
                                                size={17}
                                            />
                                            <span></span>
                                        </div>

                                        <div className="journey-station">
                                            <span>TO</span>
                                            <strong>{journey.to || "N/A"}</strong>
                                        </div>

                                    </div>

                                    <div className="journey-extra">

                                        <div>
                                            <HugeiconsIcon
                                                icon={Calendar01Icon}
                                                size={16}
                                            />

                                            <span>
                                                {formatDate(journey.date)}
                                            </span>
                                        </div>

                                        <div>
                                            <HugeiconsIcon
                                                icon={Location01Icon}
                                                size={16}
                                            />

                                            <span>
                                                {journey.travelClass || "N/A"}
                                                {" · "}
                                                {journey.coach || "-"}
                                                /
                                                {journey.seat || "-"}
                                            </span>
                                        </div>

                                    </div>

                                    <span
                                        className={`journey-status ${journey.exchangeStatus === "Completed"
                                                ? "status-completed"
                                                : journey.status === "Active"
                                                    ? "status-active"
                                                    : "status-default"
                                            }`}
                                    >
                                        {journey.exchangeStatus === "Completed"
                                            ? "Exchanged"
                                            : journey.status || "Pending"}
                                    </span>

                                </div>

                            ))}

                        </div>

                    )}

                </section>

                {/* EXCHANGE REQUESTS */}

                <section className="dashboard-request">

                    <div className="dashboard-section-heading">

                        <div>
                            <span className="section-eyebrow">
                                EXCHANGE ACTIVITY
                            </span>

                            <h2>Exchange Requests</h2>

                            <p>
                                Keep track of your seat exchange activity.
                            </p>
                        </div>

                        <Link
                            to="/exchange-requests"
                            className="view-all-link"
                        >
                            View All
                            <HugeiconsIcon
                                icon={ArrowRight01Icon}
                                size={17}
                            />
                        </Link>

                    </div>

                    <div className="request-grid">

                        <div className="request-item">
                            <div className="request-item-icon pending-request-icon">
                                <HugeiconsIcon
                                    icon={Clock01Icon}
                                    size={23}
                                />
                            </div>

                            <div>
                                <span>Pending Requests</span>
                                <strong>{pendingRequests}</strong>
                            </div>
                        </div>

                        <div className="request-item">
                            <div className="request-item-icon accepted-request-icon">
                                <HugeiconsIcon
                                    icon={CheckmarkCircle01Icon}
                                    size={23}
                                />
                            </div>

                            <div>
                                <span>Accepted Requests</span>
                                <strong>{acceptedRequests}</strong>
                            </div>
                        </div>

                    </div>

                </section>

                {/* FOOTER INFO */}

                <div className="dashboard-footer-info">

                    <div className="footer-shield">
                        <HugeiconsIcon
                            icon={CheckmarkCircle01Icon}
                            size={22}
                        />
                    </div>

                    <div>
                        <strong>Travel smarter with RailSwap</strong>

                        <p>
                            Keep your journey details updated and
                            review exchange information before accepting requests.
                        </p>
                    </div>

                </div>

            </div>

        </div>
    );
}

export default Dashboard;
