// @ts-nocheck
import { useState } from "react";
import { Link } from "react-router-dom";
import api from "../../services/api";
import "./TrainEnquiry.css";

function TrainEnquiry() {
    const [trainNumber, setTrainNumber] =
        useState("");

    const [journeyDate, setJourneyDate] =
        useState("");

    const [result, setResult] =
        useState(null);

    const [loading, setLoading] =
        useState(false);

    const [error, setError] =
        useState("");


    /*
    =====================================================
    SEARCH TRAIN
    =====================================================
    */

    const handleSearch = async (e) => {
        e.preventDefault();

        setError("");
        setResult(null);

        const cleanTrainNumber =
            trainNumber.trim();


        if (
            !/^\d{5}$/.test(
                cleanTrainNumber
            )
        ) {
            setError(
                "Please enter a valid 5-digit train number."
            );

            return;
        }


        setLoading(true);

        try {

            const response =
                await api.getLiveTrain({
                    trainNumber:
                        cleanTrainNumber,

                    journeyDate:
                        journeyDate || undefined,
                });


            if (!response?.success) {
                throw new Error(
                    response?.message ||
                    "Unable to fetch train information."
                );
            }


            setResult(
                response.data
            );

        } catch (error) {

            console.error(
                "Train enquiry error:",
                error
            );

            setError(
                error.message ||
                "Unable to fetch train information."
            );

        } finally {

            setLoading(false);
        }
    };


    /*
    =====================================================
    HELPERS
    =====================================================
    */

    const getValue = (
        ...values
    ) => {

        for (
            const value of values
        ) {

            if (
                value !== undefined &&
                value !== null &&
                value !== ""
            ) {
                return value;
            }
        }

        return "Not available";
    };


    const trainName =
        getValue(
            result?.trainName,
            result?.train?.name,
            result?.name
        );


    const trainNo =
        getValue(
            result?.trainNumber,
            result?.train?.number,
            trainNumber
        );


    const sourceName =
        getValue(
            result?.train?.source?.name,
            result?.source?.name,
            result?.source
        );


    const destinationName =
        getValue(
            result?.train?.destination?.name,
            result?.destination?.name,
            result?.destination
        );


    const currentStation =
        getValue(
            result?.currentLocation?.stationName,
            result?.currentLocation?.stationCode,
            result?.currentStation?.name,
            result?.currentStation?.code,
            result?.currentStation
        );


    const nextStation =
        getValue(
            result?.nextHalt?.stationName,
            result?.nextHalt?.stationCode,
            result?.nextStation?.name,
            result?.nextStation?.code,
            result?.nextStation
        );


    const status =
        getValue(
            result?.status,
            result?.trainStatus
        );


    const delayMinutes =
        result?.delayMinutes ??
        result?.delay ??
        result?.delayInMinutes ??
        0;


    const distance =
        getValue(
            result?.train?.distance,
            result?.distance
        );


    const duration =
        getValue(
            result?.train?.duration,
            result?.duration
        );


    const runDays =
        Array.isArray(
            result?.runDays
        )
            ? result.runDays
            : [];


    /*
    =====================================================
    RENDER
    =====================================================
    */

    return (
        <div className="train-enquiry-page">

            {/* =========================================
                HEADER
            ========================================= */}

            <div className="train-enquiry-header">

                <div>

                    <span className="train-header-badge">
                        🚆 RAILWAY ENQUIRY
                    </span>

                    <h1>
                        Train Enquiry
                    </h1>

                    <p>
                        Check live train status,
                        route and current running
                        information.
                    </p>

                </div>

            </div>


            {/* =========================================
                SEARCH
            ========================================= */}

            <div className="train-enquiry-search">

                <form
                    onSubmit={handleSearch}
                    className="train-search-row"
                >

                    <div className="train-search-field">

                        <label>
                            Train Number
                        </label>

                        <input
                            type="text"
                            placeholder="e.g. 12952"
                            value={trainNumber}
                            onChange={(e) =>
                                setTrainNumber(
                                    e.target.value
                                )
                            }
                            maxLength={5}
                            disabled={loading}
                        />

                    </div>


                    <div className="train-search-field">

                        <label>
                            Journey Date
                        </label>

                        <input
                            type="date"
                            value={journeyDate}
                            onChange={(e) =>
                                setJourneyDate(
                                    e.target.value
                                )
                            }
                            disabled={loading}
                        />

                    </div>


                    <button
                        type="submit"
                        className="train-search-btn"
                        disabled={loading}
                    >
                        {loading
                            ? "🔄 Searching..."
                            : "🔍 Search Train"}
                    </button>

                </form>

            </div>


            {/* =========================================
                ERROR
            ========================================= */}

            {error && (

                <div className="train-error">

                    ❌ {error}

                </div>

            )}


            {/* =========================================
                RESULT
            ========================================= */}

            {result && (

                <div className="train-result-card">

                    {/* =================================
                        TOP
                    ================================= */}

                    <div className="train-result-top">

                        <div>

                            <span className="train-number">
                                {trainNo}
                            </span>

                            <h2>
                                {trainName}
                            </h2>

                        </div>


                        <div className="train-status">

                            {status}

                        </div>

                    </div>


                    {/* =================================
                        ROUTE
                    ================================= */}

                    <div className="train-route">

                        <div>

                            <span>
                                FROM
                            </span>

                            <strong>
                                {sourceName}
                            </strong>

                        </div>


                        <div className="route-arrow">
                            →
                        </div>


                        <div>

                            <span>
                                TO
                            </span>

                            <strong>
                                {destinationName}
                            </strong>

                        </div>

                    </div>


                    {/* =================================
                        LIVE LOCATION
                    ================================= */}

                    <div className="train-info-grid">

                        <div className="train-info-item">

                            <span>
                                📍 Current Station
                            </span>

                            <strong>
                                {currentStation}
                            </strong>

                        </div>


                        <div className="train-info-item">

                            <span>
                                🚉 Next Station
                            </span>

                            <strong>
                                {nextStation}
                            </strong>

                        </div>


                        <div className="train-info-item">

                            <span>
                                ⏱️ Delay
                            </span>

                            <strong>
                                {delayMinutes} minutes
                            </strong>

                        </div>


                        <div className="train-info-item">

                            <span>
                                📏 Distance
                            </span>

                            <strong>
                                {distance}
                            </strong>

                        </div>


                        <div className="train-info-item">

                            <span>
                                🕐 Duration
                            </span>

                            <strong>
                                {duration}
                            </strong>

                        </div>

                    </div>


                    {/* =================================
                        RUNNING DAYS
                    ================================= */}

                    {runDays.length > 0 && (

                        <div className="train-running-days">

                            <h3>
                                Running Days
                            </h3>

                            <div>

                                {runDays.map(
                                    (
                                        day,
                                        index
                                    ) => (

                                        <span
                                            key={index}
                                        >
                                            {typeof day ===
                                                "string"
                                                ? day
                                                : day?.name ||
                                                day?.day ||
                                                "Day"}
                                        </span>

                                    )
                                )}

                            </div>

                        </div>

                    )}


                    {/* =================================
                        LAST UPDATED
                    ================================= */}

                    {result?.lastUpdatedAt && (

                        <div className="train-last-updated">

                            Last updated:{" "}

                            {new Date(
                                result.lastUpdatedAt
                            ).toLocaleString()}

                        </div>

                    )}

                </div>

            )}


            {/* =========================================
                EMPTY STATE
            ========================================= */}

            {!result &&
                !loading &&
                !error && (

                    <div className="train-empty">

                        <div>
                            🚆
                        </div>

                        <h2>
                            Search for a Train
                        </h2>

                        <p>
                            Enter a 5-digit train
                            number to view its
                            latest railway information.
                        </p>

                    </div>

                )}


            {/* =========================================
                OTHER TOOLS
            ========================================= */}

            <div className="train-tools">

                <Link to="/train-enquiry/live-station">
                    🚉 Live Station
                </Link>

                <Link to="/train-enquiry/spot-train">
                    📍 Spot Your Train
                </Link>

                <Link to="/train-enquiry/coach-position">
                    🚃 Coach Position
                </Link>

                <Link to="/train-enquiry/diverted">
                    🔄 Diverted Trains
                </Link>

            </div>


            {/* =========================================
                DISCLAIMER
            ========================================= */}

            <div className="te-disclaimer">

                <strong>
                    ℹ️ Important
                </strong>

                <p>
                    Railway running information
                    can change due to operational
                    conditions. Always verify
                    important journey information
                    through official railway
                    channels before travelling.
                </p>

            </div>

        </div>
    );
}

export default TrainEnquiry;