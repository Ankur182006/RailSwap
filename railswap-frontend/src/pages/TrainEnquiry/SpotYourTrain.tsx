// @ts-nocheck
import { useState } from "react";
import { Link } from "react-router-dom";
import api from "../../services/api";
import "./TrainEnquiry.css";

function SpotYourTrain() {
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

        if (!/^\d{5}$/.test(cleanTrainNumber)) {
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
                        journeyDate ||
                        undefined,
                });

            if (!response?.success) {
                throw new Error(
                    response?.message ||
                    "Unable to locate train."
                );
            }

            setResult(response.data);

        } catch (error) {
            console.error(
                "Spot train error:",
                error
            );

            setError(
                error.message ||
                "Unable to locate train."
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

    const getValue = (...values) => {
        for (const value of values) {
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


    /*
    =====================================================
    TRAIN DETAILS
    =====================================================
    */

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

    const currentStation =
        getValue(
            result?.currentLocation?.stationName,
            result?.currentLocation?.station?.name,
            result?.currentLocation?.stationCode,
            result?.currentStation?.name,
            result?.currentStation?.code,
            result?.currentStation
        );

    const currentCode =
        getValue(
            result?.currentLocation?.stationCode,
            result?.currentLocation?.station?.code,
            result?.currentStation?.code
        );

    const nextStation =
        getValue(
            result?.nextHalt?.stationName,
            result?.nextHalt?.station?.name,
            result?.nextHalt?.stationCode,
            result?.nextStation?.name,
            result?.nextStation?.code,
            result?.nextStation
        );

    const nextCode =
        getValue(
            result?.nextHalt?.stationCode,
            result?.nextHalt?.station?.code,
            result?.nextStation?.code
        );

    const source =
        getValue(
            result?.train?.source?.name,
            result?.source?.name,
            result?.source
        );

    const destination =
        getValue(
            result?.train?.destination?.name,
            result?.destination?.name,
            result?.destination
        );

    const status =
        getValue(
            result?.status,
            result?.trainStatus
        );

    const delay =
        result?.delayMinutes ??
        result?.delay ??
        result?.delayInMinutes ??
        0;

    const speed =
        result?.speed ??
        result?.currentSpeed;

    const distance =
        getValue(
            result?.distance,
            result?.distanceCovered
        );

    const lastUpdated =
        getValue(
            result?.lastUpdatedAt,
            result?.updatedAt
        );


    /*
    =====================================================
    ROUTE / STATIONS
    =====================================================
    */

    const stations =
        Array.isArray(
            result?.route
        )
            ? result.route
            : Array.isArray(
                result?.stations
            )
                ? result.stations
                : Array.isArray(
                    result?.routeStations
                )
                    ? result.routeStations
                    : [];


    /*
    =====================================================
    FIND CURRENT STATION INDEX
    =====================================================
    */

    const currentIndex =
        stations.findIndex(
            (station) => {
                const code =
                    String(
                        station?.code ||
                        station?.stationCode ||
                        ""
                    )
                        .trim()
                        .toUpperCase();

                return (
                    currentCode !==
                    "Not available" &&
                    code ===
                    String(
                        currentCode
                    )
                        .trim()
                        .toUpperCase()
                );
            }
        );


    /*
    =====================================================
    PROGRESS
    =====================================================
    */

    let progress = 0;

    if (
        stations.length > 1 &&
        currentIndex >= 0
    ) {
        progress =
            Math.round(
                (currentIndex /
                    (stations.length - 1)) *
                100
            );
    }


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
                        📍 RAILWAY ENQUIRY
                    </span>

                    <h1>
                        Spot Your Train
                    </h1>

                    <p>
                        Find the latest available
                        location and running status
                        of your train.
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
                            ? "🔄 Locating..."
                            : "📍 Spot Train"}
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

                <div className="spot-train-card">

                    {/* =================================
                        HEADER
                    ================================= */}

                    <div className="spot-train-header">

                        <div>

                            <span className="train-number">
                                {trainNo}
                            </span>

                            <h2>
                                {trainName}
                            </h2>

                            <p>
                                {source}
                                {" → "}
                                {destination}
                            </p>

                        </div>


                        <div className="train-status">
                            {status}
                        </div>

                    </div>


                    {/* =================================
                        CURRENT LOCATION
                    ================================= */}

                    <div className="location-box">

                        <div className="location-icon">
                            📍
                        </div>

                        <div>

                            <span>
                                CURRENT LOCATION
                            </span>

                            <strong>
                                {currentStation}
                            </strong>

                            {currentCode !==
                                "Not available" && (
                                    <small>
                                        {currentCode}
                                    </small>
                                )}

                        </div>

                    </div>


                    {/* =================================
                        NEXT STATION
                    ================================= */}

                    <div className="location-box">

                        <div className="location-icon">
                            🚉
                        </div>

                        <div>

                            <span>
                                NEXT STATION
                            </span>

                            <strong>
                                {nextStation}
                            </strong>

                            {nextCode !==
                                "Not available" && (
                                    <small>
                                        {nextCode}
                                    </small>
                                )}

                        </div>

                    </div>


                    {/* =================================
                        PROGRESS
                    ================================= */}

                    {stations.length > 1 && (

                        <div className="train-progress">

                            <div className="progress-labels">

                                <span>
                                    {source}
                                </span>

                                <span>
                                    {progress}%
                                </span>

                                <span>
                                    {destination}
                                </span>

                            </div>


                            <div className="progress-bar">

                                <div
                                    style={{
                                        width:
                                            `${progress}%`,
                                    }}
                                />

                            </div>

                        </div>

                    )}


                    {/* =================================
                        LIVE INFO
                    ================================= */}

                    <div className="spot-train-info">

                        <div>

                            <span>
                                ⏱️ Delay
                            </span>

                            <strong>
                                {delay} minutes
                            </strong>

                        </div>


                        <div>

                            <span>
                                🚄 Speed
                            </span>

                            <strong>
                                {speed === undefined ||
                                    speed === null ||
                                    speed === ""
                                    ? "Not available"
                                    : `${speed} km/h`}
                            </strong>

                        </div>


                        <div>

                            <span>
                                📏 Distance
                            </span>

                            <strong>
                                {distance}
                            </strong>

                        </div>

                    </div>


                    {/* =================================
                        ROUTE
                    ================================= */}

                    {stations.length > 0 && (

                        <div className="train-route-list">

                            <h3>
                                🚉 Train Route
                            </h3>

                            <div>

                                {stations.map(
                                    (
                                        station,
                                        index
                                    ) => {

                                        const code =
                                            station?.code ||
                                            station?.stationCode ||
                                            "";

                                        const name =
                                            station?.name ||
                                            station?.stationName ||
                                            "Station";

                                        const isCurrent =
                                            currentCode !==
                                            "Not available" &&
                                            String(code)
                                                .toUpperCase() ===
                                            String(
                                                currentCode
                                            ).toUpperCase();

                                        return (
                                            <div
                                                key={`${code}-${index}`}
                                                className={
                                                    `route-station ${isCurrent
                                                        ? "current"
                                                        : ""
                                                    }`
                                                }
                                            >

                                                <span>
                                                    {index + 1}
                                                </span>

                                                <div>

                                                    <strong>
                                                        {name}
                                                    </strong>

                                                    {code && (
                                                        <small>
                                                            {code}
                                                        </small>
                                                    )}

                                                </div>

                                            </div>
                                        );
                                    }
                                )}

                            </div>

                        </div>

                    )}


                    {/* =================================
                        UPDATED
                    ================================= */}

                    {lastUpdated !==
                        "Not available" && (

                            <div className="train-last-updated">

                                Last updated:{" "}

                                {(() => {
                                    const parsed =
                                        new Date(
                                            lastUpdated
                                        );

                                    return Number.isNaN(
                                        parsed.getTime()
                                    )
                                        ? lastUpdated
                                        : parsed.toLocaleString();
                                })()}

                            </div>

                        )}

                </div>

            )}


            {/* =========================================
                EMPTY
            ========================================= */}

            {!result &&
                !loading &&
                !error && (

                    <div className="train-empty">

                        <div>
                            📍
                        </div>

                        <h2>
                            Spot Your Train
                        </h2>

                        <p>
                            Enter a train number to
                            check its latest available
                            running location.
                        </p>

                    </div>

                )}


            {/* =========================================
                TOOLS
            ========================================= */}

            <div className="train-tools">

                <Link to="/train-enquiry">
                    🔎 Train Enquiry
                </Link>

                <Link to="/train-enquiry/live-station">
                    🚉 Live Station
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
                    Train location and running status
                    are based on the connected railway
                    data provider and may have delays
                    or operational differences. Verify
                    important journey information through
                    official railway channels.
                </p>

            </div>

        </div>
    );
}

export default SpotYourTrain;