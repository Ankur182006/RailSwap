// @ts-nocheck
import { useState } from "react";
import { Link } from "react-router-dom";
import api from "../../services/api";
import "./TrainEnquiry.css";

function Diverted() {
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
                    "Unable to fetch train information."
                );
            }

            setResult(response.data);
        } catch (error) {
            console.error(
                "Diverted train error:",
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

    const status =
        getValue(
            result?.status,
            result?.trainStatus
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

    const delay =
        result?.delayMinutes ??
        result?.delay ??
        result?.delayInMinutes ??
        0;

    const exceptions =
        Array.isArray(result?.exceptions)
            ? result.exceptions
            : [];

    const diversionExceptions =
        exceptions.filter(
            (exception) =>
                String(
                    exception?.type || ""
                ).toUpperCase() ===
                "DIVERTED" ||
                exception?.diverted
        );

    const isDiverted =
        result?.currentLocation?.isDiverted ===
        true ||
        diversionExceptions.length > 0;

    const firstDiversion =
        diversionExceptions[0]?.diverted ||
        null;

    const divertedFrom =
        firstDiversion?.from;

    const divertedTo =
        firstDiversion?.to;

    const divertedStations =
        Array.isArray(
            firstDiversion?.divertedStations
        )
            ? firstDiversion.divertedStations
            : [];

    const skippedStations =
        Array.isArray(
            firstDiversion?.skippedStations
        )
            ? firstDiversion.skippedStations
            : [];

    return (
        <div className="train-enquiry-page">

            {/* HEADER */}

            <div className="train-enquiry-header">

                <div>

                    <span className="train-header-badge">
                        🔄 RAILWAY ENQUIRY
                    </span>

                    <h1>
                        Diverted Trains
                    </h1>

                    <p>
                        Check whether a train has
                        been diverted and view the
                        affected route.
                    </p>

                </div>

            </div>


            {/* SEARCH */}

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
                            ? "🔄 Checking..."
                            : "🔍 Check Diversion"}
                    </button>

                </form>

            </div>


            {/* ERROR */}

            {error && (
                <div className="train-error">
                    ❌ {error}
                </div>
            )}


            {/* RESULT */}

            {result && (

                <div className="train-result-card">

                    <div className="train-result-top">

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


                        <div
                            className={
                                `train-status ${isDiverted
                                    ? "diverted-status"
                                    : ""
                                }`
                            }
                        >
                            {isDiverted
                                ? "🔄 DIVERTED"
                                : status}
                        </div>

                    </div>


                    {/* NO DIVERSION */}

                    {!isDiverted && (

                        <div className="train-empty">

                            <div>
                                ✅
                            </div>

                            <h2>
                                No Diversion Reported
                            </h2>

                            <p>
                                The connected railway
                                data currently does not
                                report a diversion for
                                this train.
                            </p>

                        </div>

                    )}


                    {/* DIVERSION DETAILS */}

                    {isDiverted && (

                        <div>

                            {divertedFrom &&
                                divertedTo && (

                                    <div className="train-route">

                                        <div>

                                            <span>
                                                DIVERSION START
                                            </span>

                                            <strong>
                                                {
                                                    divertedFrom
                                                        .name ||
                                                    divertedFrom
                                                        .code
                                                }
                                            </strong>

                                            <small>
                                                {
                                                    divertedFrom
                                                        .code
                                                }
                                            </small>

                                        </div>


                                        <div className="route-arrow">
                                            →
                                        </div>


                                        <div>

                                            <span>
                                                DIVERSION END
                                            </span>

                                            <strong>
                                                {
                                                    divertedTo
                                                        .name ||
                                                    divertedTo
                                                        .code
                                                }
                                            </strong>

                                            <small>
                                                {
                                                    divertedTo
                                                        .code
                                                }
                                            </small>

                                        </div>

                                    </div>
                                )}


                            {/* SUMMARY */}

                            <div className="train-info-grid">

                                <div className="train-info-item">

                                    <span>
                                        ⏱️ Current Delay
                                    </span>

                                    <strong>
                                        {delay} minutes
                                    </strong>

                                </div>


                                <div className="train-info-item">

                                    <span>
                                        🚆 Train Status
                                    </span>

                                    <strong>
                                        {status}
                                    </strong>

                                </div>


                                <div className="train-info-item">

                                    <span>
                                        🚉 Diverted Stops
                                    </span>

                                    <strong>
                                        {
                                            divertedStations
                                                .length
                                        }
                                    </strong>

                                </div>


                                <div className="train-info-item">

                                    <span>
                                        ⛔ Skipped Stops
                                    </span>

                                    <strong>
                                        {
                                            skippedStations
                                                .length
                                        }
                                    </strong>

                                </div>

                            </div>


                            {/* DIVERTED ROUTE */}

                            {divertedStations.length >
                                0 && (

                                    <div className="train-running-days">

                                        <h3>
                                            🔄 Diverted Route
                                        </h3>

                                        <div>

                                            {divertedStations.map(
                                                (
                                                    station,
                                                    index
                                                ) => (

                                                    <span
                                                        key={
                                                            `${station?.stationCode ||
                                                            index
                                                            }-${index}`
                                                        }
                                                    >

                                                        {
                                                            station?.stationName ||
                                                            station?.stationCode ||
                                                            "Station"
                                                        }

                                                    </span>

                                                )
                                            )}

                                        </div>

                                    </div>
                                )}


                            {/* SKIPPED STATIONS */}

                            {skippedStations.length >
                                0 && (

                                    <div className="train-running-days">

                                        <h3>
                                            ⛔ Skipped Stations
                                        </h3>

                                        <div>

                                            {skippedStations.map(
                                                (
                                                    station,
                                                    index
                                                ) => (

                                                    <span
                                                        key={
                                                            `${station?.code ||
                                                            index
                                                            }-${index}`
                                                        }
                                                    >

                                                        {
                                                            station?.name ||
                                                            station?.code ||
                                                            "Station"
                                                        }

                                                    </span>

                                                )
                                            )}

                                        </div>

                                    </div>
                                )}


                            {/* EXCEPTION MESSAGE */}

                            {diversionExceptions
                                .map(
                                    (
                                        exception,
                                        index
                                    ) => (

                                        <div
                                            key={index}
                                            className="coach-tip"
                                        >

                                            <strong>
                                                Railway Update
                                            </strong>

                                            <p>
                                                {
                                                    exception?.message ||
                                                    "Train diversion has been reported."
                                                }
                                            </p>

                                        </div>
                                    )
                                )}

                        </div>
                    )}

                </div>
            )}


            {/* EMPTY STATE */}

            {!result &&
                !loading &&
                !error && (

                    <div className="train-empty">

                        <div>
                            🔄
                        </div>

                        <h2>
                            Check Train Diversion
                        </h2>

                        <p>
                            Enter a 5-digit train
                            number to check its
                            latest diversion status.
                        </p>

                    </div>
                )}


            {/* TOOLS */}

            <div className="train-tools">

                <Link to="/train-enquiry">
                    🔎 Train Enquiry
                </Link>

                <Link to="/train-enquiry/live-station">
                    🚉 Live Station
                </Link>

                <Link to="/train-enquiry/spot-train">
                    📍 Spot Your Train
                </Link>

                <Link to="/train-enquiry/coach-position">
                    🚃 Coach Position
                </Link>

            </div>


            {/* DISCLAIMER */}

            <div className="te-disclaimer">

                <strong>
                    ℹ️ Important
                </strong>

                <p>
                    Diversion information is based on
                    the connected railway data provider.
                    Operational conditions can change,
                    so passengers should verify the
                    latest information through official
                    railway channels.
                </p>

            </div>

        </div>
    );
}

export default Diverted;