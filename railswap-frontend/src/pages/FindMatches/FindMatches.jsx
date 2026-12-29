import { useEffect, useState } from "react";
import api from "../../services/api";
import "./FindMatches.css";

const FindMatches = () => {
    const [journeys, setJourneys] = useState([]);
    const [matches, setMatches] = useState([]);

    const [selectedJourneyId, setSelectedJourneyId] =
        useState("");

    const [loadingJourneys, setLoadingJourneys] =
        useState(true);

    const [loadingMatches, setLoadingMatches] =
        useState(false);

    const [requestingId, setRequestingId] =
        useState(null);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    // ==================================================
    // LOAD MY JOURNEYS
    // ==================================================

    useEffect(() => {
        loadMyJourneys();
    }, []);

    const loadMyJourneys = async () => {
        try {
            setLoadingJourneys(true);
            setError("");

            const response =
                await api.getMyJourneys();

            const activeJourneys =
                (response.journeys || []).filter(
                    (journey) =>
                        journey.status === "active" &&
                        journey.exchangeAllowed === true &&
                        journey.bookingStatus === "confirmed" &&
                        journey.pnrVerified === true
                );

            setJourneys(activeJourneys);

            if (activeJourneys.length > 0) {
                setSelectedJourneyId(
                    activeJourneys[0]._id
                );
            }
        } catch (err) {
            console.error(
                "Load journeys error:",
                err
            );

            setError(
                err.message ||
                "Unable to load your journeys."
            );
        } finally {
            setLoadingJourneys(false);
        }
    };

    // ==================================================
    // FIND MATCHES
    // ==================================================

    const handleFindMatches = async () => {
        if (!selectedJourneyId) {
            setError(
                "Please select a journey first."
            );
            return;
        }

        try {
            setLoadingMatches(true);
            setError("");
            setSuccess("");
            setMatches([]);

            const response =
                await api.findMatches({
                    journeyId:
                        selectedJourneyId,
                });

            setMatches(
                response.matches || []
            );
        } catch (err) {
            console.error(
                "Find matches error:",
                err
            );

            setError(
                err.message ||
                "Unable to find matching journeys."
            );
        } finally {
            setLoadingMatches(false);
        }
    };

    // ==================================================
    // REQUEST EXCHANGE
    // ==================================================

    const handleRequestExchange = async (
        match
    ) => {
        if (!selectedJourneyId) {
            setError(
                "Please select your journey first."
            );
            return;
        }

        try {
            setRequestingId(match._id);

            setError("");
            setSuccess("");

            await api.sendExchangeRequest({
                requesterJourneyId:
                    selectedJourneyId,

                receiverJourneyId:
                    match._id,
            });

            setSuccess(
                "Exchange request sent successfully."
            );

            // Remove requested match from current
            // results so user cannot immediately
            // send the same request again.
            setMatches((currentMatches) =>
                currentMatches.filter(
                    (item) =>
                        item._id !== match._id
                )
            );
        } catch (err) {
            console.error(
                "Exchange request error:",
                err
            );

            setError(
                err.message ||
                "Unable to send exchange request."
            );
        } finally {
            setRequestingId(null);
        }
    };

    // ==================================================
    // FORMAT DATE
    // ==================================================

    const formatDate = (date) => {
        if (!date) {
            return "N/A";
        }

        const parsedDate =
            new Date(date);

        if (
            Number.isNaN(
                parsedDate.getTime()
            )
        ) {
            return "N/A";
        }

        return parsedDate.toLocaleDateString(
            "en-IN",
            {
                day: "2-digit",
                month: "short",
                year: "numeric",
            }
        );
    };

    // ==================================================
    // SELECTED JOURNEY
    // ==================================================

    const selectedJourney =
        journeys.find(
            (journey) =>
                journey._id ===
                selectedJourneyId
        );

    return (
        <div className="find-matches-page">

            <div className="find-matches-container">

                {/* ===================================== */}
                {/* HEADER */}
                {/* ===================================== */}

                <div className="page-header">

                    <h1>
                        Find Seat Matches
                    </h1>

                    <p>
                        Find passengers with compatible
                        journeys and seat preferences.
                    </p>

                </div>

                {/* ===================================== */}
                {/* ALERTS */}
                {/* ===================================== */}

                {error && (
                    <div className="error-message">
                        <i className="fa-solid fa-circle-xmark" aria-hidden="true" /> {error}
                    </div>
                )}

                {success && (
                    <div className="success-message">
                        <i className="fa-solid fa-circle-check" aria-hidden="true" /> {success}
                    </div>
                )}

                {/* ===================================== */}
                {/* NO JOURNEYS */}
                {/* ===================================== */}

                {!loadingJourneys &&
                    journeys.length === 0 && (
                        <div className="empty-state">

                            <h2>
                                No exchangeable journeys
                            </h2>

                            <p>
                                You need a verified,
                                confirmed and active
                                journey before finding
                                exchange matches.
                            </p>

                        </div>
                    )}

                {/* ===================================== */}
                {/* JOURNEY SELECTOR */}
                {/* ===================================== */}

                {journeys.length > 0 && (
                    <div className="journey-card">

                        <h2>
                            1. Select Your Journey
                        </h2>

                        <div className="form-group">

                            <label htmlFor="journey">
                                Journey
                            </label>

                            <select
                                id="journey"
                                value={
                                    selectedJourneyId
                                }
                                onChange={(e) => {
                                    setSelectedJourneyId(
                                        e.target.value
                                    );

                                    setMatches([]);
                                    setError("");
                                    setSuccess("");
                                }}
                                disabled={
                                    loadingMatches ||
                                    requestingId !== null
                                }
                            >

                                {journeys.map(
                                    (journey) => (
                                        <option
                                            key={
                                                journey._id
                                            }
                                            value={
                                                journey._id
                                            }
                                        >
                                            {
                                                journey.trainNumber
                                            }{" "}
                                            -{" "}
                                            {
                                                journey.trainName
                                            }{" "}
                                            |{" "}
                                            {
                                                journey.fromStation
                                            }{" "}
                                            →{" "}
                                            {
                                                journey.toStation
                                            }{" "}
                                            |{" "}
                                            {
                                                journey.seatClass
                                            }
                                        </option>
                                    )
                                )}

                            </select>

                        </div>

                        {/* ================================= */}
                        {/* SELECTED JOURNEY SUMMARY */}
                        {/* ================================= */}

                        {selectedJourney && (
                            <div className="selected-journey">

                                <div>
                                    <span>
                                        Train
                                    </span>

                                    <strong>
                                        {
                                            selectedJourney.trainNumber
                                        }{" "}
                                        -{" "}
                                        {
                                            selectedJourney.trainName
                                        }
                                    </strong>
                                </div>

                                <div>
                                    <span>
                                        Date
                                    </span>

                                    <strong>
                                        {formatDate(
                                            selectedJourney.journeyDate
                                        )}
                                    </strong>
                                </div>

                                <div>
                                    <span>
                                        Route
                                    </span>

                                    <strong>
                                        {
                                            selectedJourney.fromStation
                                        }{" "}
                                        →{" "}
                                        {
                                            selectedJourney.toStation
                                        }
                                    </strong>
                                </div>

                                <div>
                                    <span>
                                        Class
                                    </span>

                                    <strong>
                                        {
                                            selectedJourney.seatClass
                                        }
                                    </strong>
                                </div>

                                <div>
                                    <span>
                                        Current Berth
                                    </span>

                                    <strong>
                                        {
                                            selectedJourney.berthType ||
                                            "N/A"
                                        }
                                    </strong>
                                </div>

                                <div>
                                    <span>
                                        Desired Berth
                                    </span>

                                    <strong>
                                        {
                                            selectedJourney.seatPreference ||
                                            "ANY"
                                        }
                                    </strong>
                                </div>

                            </div>
                        )}

                        <button
                            type="button"
                            className="primary-btn"
                            onClick={
                                handleFindMatches
                            }
                            disabled={
                                loadingMatches ||
                                requestingId !== null
                            }
                        >
                            {loadingMatches
                                ? "Finding Matches..."
                                : "Find Matches"}
                        </button>

                    </div>
                )}

                {/* ===================================== */}
                {/* MATCH RESULTS */}
                {/* ===================================== */}

                {matches.length > 0 && (
                    <div className="matches-section">

                        <div className="matches-header">

                            <div>
                                <h2>
                                    2. Compatible Journeys
                                </h2>

                                <p>
                                    {matches.length}{" "}
                                    compatible{" "}
                                    {matches.length ===
                                        1
                                        ? "journey"
                                        : "journeys"}{" "}
                                    found.
                                </p>
                            </div>

                        </div>

                        <div className="matches-grid">

                            {matches.map(
                                (match) => (
                                    <div
                                        className="match-card"
                                        key={
                                            match._id
                                        }
                                    >

                                        {/* ======================= */}
                                        {/* MATCH HEADER */}
                                        {/* ======================= */}

                                        <div className="match-card-header">

                                            <div>

                                                <h3>
                                                    {
                                                        match.trainNumber
                                                    }
                                                </h3>

                                                <p>
                                                    {
                                                        match.trainName
                                                    }
                                                </p>

                                            </div>

                                            <span className="match-badge">
                                                Compatible
                                            </span>

                                        </div>

                                        {/* ======================= */}
                                        {/* PASSENGER */}
                                        {/* ======================= */}

                                        <div className="match-passenger">

                                            <span>
                                                Passenger
                                            </span>

                                            <strong>
                                                {
                                                    match
                                                        .user
                                                        ?.name ||
                                                    match.passengerName ||
                                                    "Passenger"
                                                }
                                            </strong>

                                        </div>

                                        {/* ======================= */}
                                        {/* JOURNEY INFO */}
                                        {/* ======================= */}

                                        <div className="match-details">

                                            <div>
                                                <span>
                                                    Date
                                                </span>

                                                <strong>
                                                    {formatDate(
                                                        match.journeyDate
                                                    )}
                                                </strong>
                                            </div>

                                            <div>
                                                <span>
                                                    Class
                                                </span>

                                                <strong>
                                                    {
                                                        match.seatClass
                                                    }
                                                </strong>
                                            </div>

                                            <div>
                                                <span>
                                                    From
                                                </span>

                                                <strong>
                                                    {
                                                        match.fromStation
                                                    }
                                                </strong>
                                            </div>

                                            <div>
                                                <span>
                                                    To
                                                </span>

                                                <strong>
                                                    {
                                                        match.toStation
                                                    }
                                                </strong>
                                            </div>

                                            <div>
                                                <span>
                                                    Current Berth
                                                </span>

                                                <strong>
                                                    {
                                                        match.berthType ||
                                                        "N/A"
                                                    }
                                                </strong>
                                            </div>

                                            <div>
                                                <span>
                                                    Wants
                                                </span>

                                                <strong>
                                                    {
                                                        match.seatPreference ||
                                                        "ANY"
                                                    }
                                                </strong>
                                            </div>

                                        </div>

                                        {/* ======================= */}
                                        {/* MESSAGE */}
                                        {/* ======================= */}

                                        {match.message && (
                                            <div className="match-message">

                                                <span>
                                                    Message
                                                </span>

                                                <p>
                                                    {
                                                        match.message
                                                    }
                                                </p>

                                            </div>
                                        )}

                                        {/* ======================= */}
                                        {/* ROUTE */}
                                        {/* ======================= */}

                                        {match.routeStations
                                            ?.length >
                                            0 && (
                                                <div className="match-route">

                                                    <span>
                                                        Route
                                                    </span>

                                                    <p>
                                                        {match.routeStations
                                                            .map(
                                                                (
                                                                    station
                                                                ) =>
                                                                    station.name
                                                            )
                                                            .join(
                                                                " → "
                                                            )}
                                                    </p>

                                                </div>
                                            )}

                                        {/* ======================= */}
                                        {/* REQUEST */}
                                        {/* ======================= */}

                                        <button
                                            type="button"
                                            className="request-btn"
                                            onClick={() =>
                                                handleRequestExchange(
                                                    match
                                                )
                                            }
                                            disabled={
                                                requestingId ===
                                                match._id ||
                                                loadingMatches
                                            }
                                        >
                                            {requestingId ===
                                                match._id
                                                ? "Sending..."
                                                : "Request Exchange"}
                                        </button>

                                    </div>
                                )
                            )}

                        </div>

                    </div>
                )}

                {/* ===================================== */}
                {/* NO MATCHES */}
                {/* ===================================== */}

                {!loadingMatches &&
                    selectedJourney &&
                    matches.length === 0 &&
                    success === "" && (
                        <div className="empty-state">

                            <h2>
                                No compatible matches found
                            </h2>

                            <p>
                                No other verified journey
                                currently matches your train,
                                date, class, route and
                                seat preferences.
                            </p>

                        </div>
                    )}

            </div>
        </div>
    );
};

export default FindMatches;