// @ts-nocheck
import { useState } from "react";
import { Link } from "react-router-dom";
import api from "../../services/api";
import "./TrainEnquiry.css";

function CoachPosition() {
    const [trainNumber, setTrainNumber] =
        useState("");

    const [stationCode, setStationCode] =
        useState("");

    const [result, setResult] =
        useState(null);

    const [loading, setLoading] =
        useState(false);

    const [error, setError] =
        useState("");


    /*
    =====================================================
    SEARCH
    =====================================================
    */

    const handleSearch = async (e) => {
        e.preventDefault();

        setError("");
        setResult(null);

        const cleanTrainNumber =
            trainNumber.trim();

        const cleanStationCode =
            stationCode
                .trim()
                .toUpperCase();


        /*
        -------------------------------------------------
        VALIDATION
        -------------------------------------------------
        */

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


        if (
            !/^[A-Z0-9]{1,10}$/.test(
                cleanStationCode
            )
        ) {
            setError(
                "Please enter a valid station code."
            );

            return;
        }


        /*
        -------------------------------------------------
        API CALL
        -------------------------------------------------
        */

        setLoading(true);

        try {

            const response =
                await api.getCoachPosition({
                    trainNumber:
                        cleanTrainNumber,

                    stationCode:
                        cleanStationCode,
                });


            if (!response?.success) {
                throw new Error(
                    response?.message ||
                    "Unable to fetch coach position."
                );
            }


            setResult(
                response.data
            );

        } catch (error) {

            console.error(
                "Coach position error:",
                error
            );

            setError(
                error.message ||
                "Unable to fetch coach position."
            );

        } finally {

            setLoading(false);
        }
    };


    /*
    =====================================================
    COACH DATA
    =====================================================
    */

    const coaches =
        result?.rake || [];


    /*
    =====================================================
    CLASS HELPERS
    =====================================================
    */

    const getClassLabel = (
        classType
    ) => {

        const labels = {
            "1A": "First AC",
            "2A": "AC 2-Tier",
            "3A": "AC 3-Tier",
            "CC": "Chair Car",
            "EC": "Executive Chair Car",
            "SL": "Sleeper",
            "2S": "Second Sitting",
            "EOG": "Generator",
            "PC": "Pantry",
            "LOCO": "Locomotive",
            "SLRD": "Guard & Luggage",
        };

        return (
            labels[classType] ||
            classType ||
            "Unknown"
        );
    };


    /*
    =====================================================
    CLASS CSS
    =====================================================
    */

    const getCoachClassName = (
        coach
    ) => {

        if (
            coach.category === "loco"
        ) {
            return "engine";
        }

        if (
            coach.classType === "EOG" ||
            coach.classType === "SLRD"
        ) {
            return "service";
        }

        return "";
    };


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
                        Coach Position
                    </h1>

                    <p>
                        Check the coach formation
                        and position of your train
                        at a station.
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
                            value={
                                trainNumber
                            }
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
                            Station Code
                        </label>

                        <input
                            type="text"
                            placeholder="e.g. BRC"
                            value={
                                stationCode
                            }
                            onChange={(e) =>
                                setStationCode(
                                    e.target.value
                                        .toUpperCase()
                                )
                            }
                            maxLength={10}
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
                            : "🔍 Check Position"}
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

                <div className="coach-position-card">

                    {/* =================================
                        HEADER
                    ================================= */}

                    <div className="coach-header">

                        <div>

                            <span className="train-number">
                                {result.trainNumber}
                            </span>

                            <h2>
                                {result.trainName}
                            </h2>

                            <p>
                                📍{" "}
                                {result.station?.name ||
                                    "Station"}
                                {" "}
                                (
                                {result.station?.code ||
                                    stationCode}
                                )
                            </p>

                        </div>


                        <div className="platform-badge">

                            Platform{" "}

                            <strong>
                                {result.station
                                    ?.platform ||
                                    "N/A"}
                            </strong>

                        </div>

                    </div>


                    {/* =================================
                        TRAIN SUMMARY
                    ================================= */}

                    <div className="train-info-grid">

                        <div className="train-info-item">

                            <span>
                                Total Coaches
                            </span>

                            <strong>
                                {result.totalCoaches ??
                                    coaches.length}
                            </strong>

                        </div>


                        <div className="train-info-item">

                            <span>
                                Formation
                            </span>

                            <strong>
                                {result.formation ||
                                    "Not available"}
                            </strong>

                        </div>


                        <div className="train-info-item">

                            <span>
                                Reversal
                            </span>

                            <strong>
                                {result.reversal
                                    ? "Yes"
                                    : "No"}
                            </strong>

                        </div>

                    </div>


                    {/* =================================
                        COACH FORMATION
                    ================================= */}

                    <div className="coach-list">

                        {coaches.map(
                            (
                                coach,
                                index
                            ) => (

                                <div
                                    key={`${coach.code}-${index}`}
                                    className={`coach-box ${getCoachClassName(
                                        coach
                                    )}`}
                                >

                                    <div className="coach-position-number">
                                        {coach.position}
                                    </div>


                                    <div className="coach-code">
                                        {coach.code}
                                    </div>


                                    <div className="coach-class">

                                        {getClassLabel(
                                            coach.classType
                                        )}

                                    </div>


                                    {coach.totalBerths >
                                        0 && (

                                            <div className="coach-berths">

                                                🛏️{" "}

                                                {
                                                    coach.totalBerths
                                                }{" "}
                                                berths

                                            </div>

                                        )}


                                    {coach.isExtra && (

                                        <span className="coach-extra-badge">
                                            Extra
                                        </span>

                                    )}

                                </div>

                            )
                        )}

                    </div>


                    {/* =================================
                        FORMATION VISUAL
                    ================================= */}

                    <div className="coach-tip">

                        <strong>
                            Coach Formation
                        </strong>

                        <p>
                            The coach numbers are
                            displayed in the same order
                            as the railway rake formation.
                            Position 1 is the locomotive
                            and subsequent positions show
                            the coaches.
                        </p>

                    </div>


                    {/* =================================
                        BLUEPRINT
                    ================================= */}

                    {result.blueprints && (

                        <div className="coach-blueprints">

                            <h3>
                                🛏️ Berth Layout
                            </h3>

                            <p>
                                Available berth layouts
                                for this train formation.
                            </p>


                            <div className="blueprint-grid">

                                {Object.entries(
                                    result.blueprints
                                ).map(
                                    ([
                                        classCode,
                                        blueprint,
                                    ]) => (

                                        <div
                                            key={classCode}
                                            className="blueprint-card"
                                        >

                                            <div className="blueprint-header">

                                                <strong>
                                                    {
                                                        blueprint.className
                                                    }
                                                </strong>

                                                <span>
                                                    {
                                                        blueprint.totalBerths
                                                    }{" "}
                                                    berths
                                                </span>

                                            </div>


                                            <div className="blueprint-cabins">

                                                {(
                                                    blueprint.cabins ||
                                                    []
                                                )
                                                    .slice(
                                                        0,
                                                        3
                                                    )
                                                    .map(
                                                        (
                                                            cabin
                                                        ) => (

                                                            <div
                                                                key={
                                                                    cabin.cabinNumber
                                                                }
                                                                className="blueprint-cabin"
                                                            >

                                                                <span>
                                                                    Cabin{" "}
                                                                    {
                                                                        cabin.cabinNumber
                                                                    }
                                                                </span>

                                                                <div className="berth-row">

                                                                    {(
                                                                        cabin.main ||
                                                                        []
                                                                    ).map(
                                                                        (
                                                                            berth
                                                                        ) => (

                                                                            <span
                                                                                key={
                                                                                    berth.number
                                                                                }
                                                                                title={
                                                                                    berth.name
                                                                                }
                                                                            >
                                                                                {
                                                                                    berth.number
                                                                                }
                                                                                -
                                                                                {
                                                                                    berth.type
                                                                                }
                                                                            </span>

                                                                        )
                                                                    )}

                                                                </div>

                                                            </div>

                                                        )
                                                    )}

                                            </div>

                                        </div>

                                    )
                                )}

                            </div>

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
                            Check Coach Position
                        </h2>

                        <p>
                            Enter a train number and
                            station code to see the
                            live coach formation.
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

                <Link to="/train-enquiry/spot-train">
                    📍 Spot Your Train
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
                    Coach position information is
                    provided through the connected
                    railway data provider and may
                    change based on operational
                    conditions. Always verify the
                    platform and coach position at
                    the station.
                </p>

            </div>

        </div>
    );
}

export default CoachPosition;