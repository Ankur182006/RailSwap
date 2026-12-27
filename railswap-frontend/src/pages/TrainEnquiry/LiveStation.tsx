// @ts-nocheck
import { useState } from "react";
import { Link } from "react-router-dom";
import api from "../../services/api";
import "./TrainEnquiry.css";

function LiveStation() {
  const [stationCode, setStationCode] = useState("");
  const [hours, setHours] = useState("4");

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSearch = async (e) => {
    e.preventDefault();

    setError("");
    setResult(null);

    const cleanCode = stationCode.trim().toUpperCase();

    if (!/^[A-Z0-9]{1,10}$/.test(cleanCode)) {
      setError("Please enter a valid station code.");
      return;
    }

    setLoading(true);

    try {
      const response = await api.getLiveStation({
        stationCode: cleanCode,
        hours: Number(hours),
      });

      if (!response?.success) {
        throw new Error(
          response?.message || "Unable to fetch station information.",
        );
      }

      setResult(response.data);
    } catch (error) {
      console.error("Live station error:", error);

      setError(error.message || "Unable to fetch station information.");
    } finally {
      setLoading(false);
    }
  };

  /* =====================================================
       HELPERS
    ===================================================== */

  const formatLiveTime = (dateTime) => {
    if (!dateTime) {
      return null;
    }

    try {
      const date = new Date(dateTime);

      if (Number.isNaN(date.getTime())) {
        return null;
      }

      return date.toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZone: "Asia/Kolkata",
      });
    } catch {
      return null;
    }
  };

  const getStatusLabel = (type) => {
    switch (type) {
      case "at-station":
        return "At Station";

      case "upcoming":
        return "Upcoming";

      case "departed":
        return "Departed";

      case "not-started":
        return "Not Started";

      default:
        return "Live";
    }
  };

  const getStatusClass = (type) => {
    switch (type) {
      case "at-station":
        return "status-at-station";

      case "upcoming":
        return "status-upcoming";

      case "departed":
        return "status-departed";

      case "not-started":
        return "status-not-started";

      default:
        return "status-default";
    }
  };

  const getDelayClass = (delay) => {
    const value = Number(delay) || 0;

    if (value === 0) {
      return "delay-on-time";
    }

    if (value <= 15) {
      return "delay-low";
    }

    if (value <= 30) {
      return "delay-medium";
    }

    return "delay-high";
  };

  const getDelayText = (delay) => {
    const value = Number(delay) || 0;

    if (value === 0) {
      return "On Time";
    }

    return `${value} min late`;
  };

  /* =====================================================
       API DATA
    ===================================================== */

  const trains = Array.isArray(result?.trains) ? result.trains : [];

  const station = result?.station || {};

  const window = result?.window || {};

  return (
    <div className="train-enquiry-page live-station-page">
      {/* =================================================
                HEADER
            ================================================= */}

      <div className="train-enquiry-header">
        <div>
          <span className="train-header-badge">🚉 RAILWAY ENQUIRY</span>

          <h1>Live Station</h1>

          <p>
            Check live arrival and departure information for a railway station.
          </p>
        </div>

        <div className="live-header-indicator">
          <span className="live-dot"></span>
          LIVE DATA
        </div>
      </div>

      {/* =================================================
                SEARCH
            ================================================= */}

      <div className="train-enquiry-search">
        <form onSubmit={handleSearch} className="train-search-row">
          <div className="train-search-field">
            <label>Station Code</label>

            <div className="input-with-icon">
              <span>🚉</span>

              <input
                type="text"
                placeholder="e.g. BRC"
                value={stationCode}
                onChange={(e) => setStationCode(e.target.value.toUpperCase())}
                maxLength={10}
                disabled={loading}
              />
            </div>
          </div>

          <div className="train-search-field">
            <label>Time Window</label>

            <select
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              disabled={loading}
            >
              <option value="2">Next 2 Hours</option>

              <option value="4">Next 4 Hours</option>

              <option value="6">Next 6 Hours</option>

              <option value="8">Next 8 Hours</option>
            </select>
          </div>

          <button type="submit" className="train-search-btn" disabled={loading}>
            {loading ? "🔄 Loading..." : "🔍 Search Station"}
          </button>
        </form>
      </div>

      {/* =================================================
                ERROR
            ================================================= */}

      {error && (
        <div className="train-error">
          <span>⚠️</span>

          <div>
            <strong>Unable to load station data</strong>

            <p>{error}</p>
          </div>
        </div>
      )}

      {/* =================================================
                LOADING
            ================================================= */}

      {loading && (
        <div className="live-loading-card">
          <div className="loading-spinner"></div>

          <div>
            <strong>Fetching live railway data...</strong>

            <p>Checking latest train movements.</p>
          </div>
        </div>
      )}

      {/* =================================================
                RESULTS
            ================================================= */}

      {result && !loading && (
        <div className="live-station-results">
          {/* =================================================
                        STATION HEADER
                    ================================================= */}

          <div className="station-result-heading">
            <div className="station-title-area">
              <div className="station-icon">🚉</div>

              <div>
                <div className="live-badge">
                  <span className="live-dot"></span>
                  LIVE STATION
                </div>

                <h2>{station.name || "Unknown Station"}</h2>

                <p>
                  Station Code:
                  <strong>{station.code || stationCode}</strong>
                  {station.city && <> • {station.city}</>}
                </p>
              </div>
            </div>

            <div className="station-hours">
              <span>TIME WINDOW</span>

              <strong>Next {hours} Hours</strong>
            </div>
          </div>

          {/* =================================================
                        STATS
                    ================================================= */}

          <div className="station-summary-grid">
            <div className="station-stat">
              <span className="stat-icon">🚆</span>

              <div>
                <small>TRAINS</small>

                <strong>{result.count ?? trains.length}</strong>
              </div>
            </div>

            <div className="station-stat">
              <span className="stat-icon">🟢</span>

              <div>
                <small>LIVE STATUS</small>

                <strong>Active</strong>
              </div>
            </div>

            <div className="station-stat">
              <span className="stat-icon">⏱️</span>

              <div>
                <small>WINDOW</small>

                <strong>
                  {window.from || "--:--"}
                  {" - "}
                  {window.to || "--:--"}
                </strong>
              </div>
            </div>
          </div>

          {/* =================================================
                        LIVE BOARD
                    ================================================= */}

          {trains.length > 0 ? (
            <div className="live-board">
              <div className="live-board-header">
                <div>
                  <span>TRAIN MOVEMENTS</span>

                  <h3>Arrivals & Departures</h3>
                </div>

                <div className="board-live">
                  <span className="live-dot"></span>
                  LIVE
                </div>
              </div>

              <div className="live-train-list">
                {trains.map((item, index) => {
                  const train = item?.train || {};

                  const stop = item?.stop || {};

                  const live = item?.live || {};

                  const trainNumber = train.number || "N/A";

                  const trainName = train.name || "Unknown Train";

                  const source = train.source || "N/A";

                  const destination = train.destination || "N/A";

                  const scheduledArrival = stop.arrival;

                  const scheduledDeparture = stop.departure;

                  const liveArrival = formatLiveTime(live.expectedArrivalTime);

                  const liveDeparture = formatLiveTime(
                    live.expectedDepartureTime,
                  );

                  const platform = stop.platform;

                  const delay = live.delayMinutes ?? 0;

                  const liveType = live.type || "upcoming";

                  return (
                    <div
                      key={`${trainNumber}-${index}`}
                      className="live-train-card"
                    >
                      {/* =====================================
                                                    TRAIN HEADER
                                                ===================================== */}

                      <div className="live-train-top">
                        <div className="live-train-identity">
                          <div className="train-number-badge">
                            {trainNumber}
                          </div>

                          <div>
                            <h3>{trainName}</h3>

                            <p className="train-route-mini">
                              {source}

                              <span>→</span>

                              {destination}
                            </p>
                          </div>
                        </div>

                        <span
                          className={`train-status-badge ${getStatusClass(
                            liveType,
                          )}`}
                        >
                          {getStatusLabel(liveType)}
                        </span>
                      </div>

                      {/* =====================================
                                                    JOURNEY INFO
                                                ===================================== */}

                      <div className="live-train-details">
                        {/* ARRIVAL */}

                        <div className="live-time-block">
                          <span>🕐 ARRIVAL</span>

                          <strong>
                            {liveArrival || scheduledArrival || "—"}
                          </strong>

                          {liveArrival &&
                            scheduledArrival &&
                            liveArrival !== scheduledArrival && (
                              <small>Scheduled {scheduledArrival}</small>
                            )}

                          {!liveArrival && <small>Scheduled</small>}
                        </div>

                        {/* CONNECTOR */}

                        <div className="time-line">
                          <span className="time-dot"></span>

                          <span className="time-line-bar"></span>

                          <span className="time-dot"></span>
                        </div>

                        {/* DEPARTURE */}

                        <div className="live-time-block">
                          <span>🚆 DEPARTURE</span>

                          <strong>
                            {liveDeparture || scheduledDeparture || "—"}
                          </strong>

                          {liveDeparture &&
                            scheduledDeparture &&
                            liveDeparture !== scheduledDeparture && (
                              <small>Scheduled {scheduledDeparture}</small>
                            )}

                          {!liveDeparture && <small>Scheduled</small>}
                        </div>

                        {/* PLATFORM */}

                        <div className="platform-block">
                          <span>🚉 PLATFORM</span>

                          <strong>{platform || "TBA"}</strong>

                          <small>Station platform</small>
                        </div>

                        {/* DELAY */}

                        <div className="delay-block">
                          <span>⏱️ DELAY</span>

                          <strong className={getDelayClass(delay)}>
                            {getDelayText(delay)}
                          </strong>

                          <small>Current running status</small>
                        </div>
                      </div>

                      {/* =====================================
                                                    EXTRA INFO
                                                ===================================== */}

                      <div className="live-train-extra">
                        <span>🚆 {train.type || "Train"}</span>

                        <span>📍 Stop #{stop.sequence || "-"}</span>

                        <span>📏 {stop.distance ?? "-"} km</span>

                        <span>🛤️ Halt: {stop.isHalt ? "Yes" : "No"}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="train-empty">
              <div>🚉</div>

              <h2>No Trains Found</h2>

              <p>
                No train movement was returned for this station and selected
                time window.
              </p>
            </div>
          )}
        </div>
      )}

      {/* =================================================
                INITIAL STATE
            ================================================= */}

      {!result && !loading && !error && (
        <div className="train-empty">
          <div>🚉</div>

          <h2>Search a Station</h2>

          <p>
            Enter a station code such as BRC, NDLS or MMCT to view live train
            movements.
          </p>

          <div className="popular-stations">
            <span>Try:</span>

            <button type="button" onClick={() => setStationCode("BRC")}>
              BRC
            </button>

            <button type="button" onClick={() => setStationCode("NDLS")}>
              NDLS
            </button>

            <button type="button" onClick={() => setStationCode("MMCT")}>
              MMCT
            </button>
          </div>
        </div>
      )}

      {/* =================================================
                OTHER TOOLS
            ================================================= */}

      <div className="train-tools">
        <Link to="/train-enquiry">🔎 Train Enquiry</Link>

        <Link to="/train-enquiry/spot-train">📍 Spot Your Train</Link>

        <Link to="/train-enquiry/coach-position">🚃 Coach Position</Link>

        <Link to="/train-enquiry/diverted">🔄 Diverted Trains</Link>
      </div>

      {/* =================================================
                DISCLAIMER
            ================================================= */}

      <div className="te-disclaimer">
        <strong>ℹ️ Important</strong>

        <p>
          Live station information may change because of railway operational
          conditions. Always verify platform and train information at the
          station before boarding.
        </p>
      </div>
    </div>
  );
}

export default LiveStation;
