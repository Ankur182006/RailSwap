
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../services/api";
import "./AddJourney.css";

const classes = ["SL", "3A", "2A", "1A", "CC", "EC", "2S", "3E"];

const classNames = {
  SL: "Sleeper Class",
  "3A": "AC 3 Tier",
  "2A": "AC 2 Tier",
  "1A": "First AC",
  CC: "AC Chair Car",
  EC: "Executive Chair Car",
  "2S": "Second Sitting",
  "3E": "AC 3 Economy"
};

const classInfo = {
  SL: { kind: "three-tier", rows: 18 },
  "3A": { kind: "three-tier", rows: 16 },
  "3E": { kind: "three-tier", rows: 18 },
  "2A": { kind: "two-tier", rows: 16 },
  "1A": { kind: "first-ac" },
  CC: { kind: "chair", rows: 12, left: 3, right: 2 },
  EC: { kind: "chair", rows: 12, left: 2, right: 2 },
  "2S": { kind: "chair", rows: 12, left: 3, right: 2 }
};

const berthColors = {
  LOWER: "lower",
  MIDDLE: "middle",
  UPPER: "upper",
  SIDE_LOWER: "side-lower",
  SIDE_UPPER: "side-upper"
};

const getPreferenceOptions = (seatClass) => {
  const options = {
    SL: ["ANY", "LOWER", "MIDDLE", "UPPER", "SIDE_LOWER", "SIDE_UPPER"],
    "3A": ["ANY", "LOWER", "MIDDLE", "UPPER", "SIDE_LOWER", "SIDE_UPPER"],
    "3E": ["ANY", "LOWER", "MIDDLE", "UPPER", "SIDE_LOWER", "SIDE_UPPER"],
    "2A": ["ANY", "LOWER", "UPPER", "SIDE_LOWER", "SIDE_UPPER"],
    "1A": ["ANY", "LOWER", "UPPER"],
    CC: ["ANY", "WINDOW", "MIDDLE", "AISLE"],
    EC: ["ANY", "WINDOW", "AISLE"],
    "2S": ["ANY", "WINDOW", "MIDDLE", "AISLE"]
  };
  return options[seatClass] || ["ANY"];
};

function buildBerthRows(seatClass) {
  const config = classInfo[seatClass];
  const rows = [];

  for (let i = 0; i < config.rows; i++) {
    const pair = Math.floor(i / 2);
    const even = i % 2 === 0;

    if (config.kind === "three-tier") {
      const base = pair * 8 + 1;

      rows.push({
        main: [
          { number: base + (even ? 0 : 3), type: "LOWER" },
          { number: base + (even ? 1 : 4), type: "MIDDLE" },
          { number: base + (even ? 2 : 5), type: "UPPER" }
        ],
        side: {
          number: base + (even ? 7 : 6),
          type: even ? "SIDE_UPPER" : "SIDE_LOWER"
        }
      });
    }

    if (config.kind === "two-tier") {
      const base = pair * 6 + 1;

      rows.push({
        main: [
          { number: base + (even ? 0 : 2), type: "LOWER" },
          { number: base + (even ? 1 : 3), type: "UPPER" }
        ],
        side: {
          number: base + (even ? 5 : 4),
          type: even ? "SIDE_UPPER" : "SIDE_LOWER"
        }
      });
    }
  }

  return rows;
}

function buildChairRows(seatClass) {
  const config = classInfo[seatClass];
  let number = 1;

  return Array.from({ length: config.rows }, () => {
    const left = Array.from({ length: config.left }, (_, index) => ({
      number: number++,
      type: config.left === 3
        ? ["WINDOW", "MIDDLE", "AISLE"][index]
        : ["WINDOW", "AISLE"][index]
    }));

    const right = Array.from({ length: config.right }, (_, index) => ({
      number: number++,
      type: config.right === 2
        ? ["AISLE", "WINDOW"][index]
        : ["WINDOW"][index]
    }));

    return { left, right };
  });
}

function buildFirstAC() {
  let number = 1;

  return Array.from({ length: 3 }, (_, group) => {
    const cabin = group !== 2;
    const count = cabin ? 4 : 2;

    return {
      title: cabin ? `CABIN ${group + 1}` : "COUPE",
      seats: Array.from({ length: count }, (_, index) => ({
        number: number++,
        type: index % 2 === 0 ? "LOWER" : "UPPER"
      }))
    };
  });
}


// Build a flat seat list from the selected class layout.
// This is an illustrative class layout; actual rake/coach numbering can vary.
function getSeatInventory(seatClass) {
  const config = classInfo[seatClass];

  if (config.kind === "three-tier" || config.kind === "two-tier") {
    return buildBerthRows(seatClass).flatMap(row => [...row.main, row.side]);
  }

  if (config.kind === "first-ac") {
    return buildFirstAC().flatMap(cabin => cabin.seats);
  }

  return buildChairRows(seatClass).flatMap(row => [...row.left, ...row.right]);
}

function getRecommendedSeats(seatClass, preference) {
  const inventory = getSeatInventory(seatClass);
  const kind = classInfo[seatClass].kind;

  // A useful default: window for chair cars, lower berth for sleeper/AC berths.
  const target = preference === "ANY"
    ? (kind === "chair" ? "WINDOW" : "LOWER")
    : preference;

  const matches = inventory.filter(seat => seat.type === target);
  const fallback = inventory.filter(seat =>
    kind === "chair"
      ? seat.type === "WINDOW" || seat.type === "AISLE"
      : seat.type === "LOWER" || seat.type === "SIDE_LOWER"
  );

  return (matches.length ? matches : fallback).slice(0, 6);
}

function Seat({ seat, selected, recommended = false, onClick, chair = false }) {
  return (
    <button
      type="button"
      title={`Seat ${seat.number} - ${seat.type.replaceAll("_", " ")}`}
      aria-pressed={selected}
      className={`aj-map-seat ${chair ? "chair-seat" : ""} ${berthColors[seat.type] || ""} ${chair ? `position-${seat.type.toLowerCase()}` : ""} ${recommended ? "recommended" : ""} ${selected ? "selected" : ""}`}
      onClick={() => onClick(seat)}
    >
      {chair && <span className="aj-chair-symbol">{seat.type === "WINDOW" ? "W" : seat.type === "AISLE" ? "A" : "M"}</span>}
      <strong>{seat.number}</strong>
      {!chair && <small>{seat.type.replaceAll("_", " ")}</small>}
    </button>
  );
}

function CoachMap({ seatClass, selectedSeat, recommendedSeatNumbers, onSelect }) {
  const config = classInfo[seatClass];

  const select = (seat) => {
    onSelect({
      number: String(seat.number),
      type: seat.type
    });
  };

  if (config.kind === "three-tier" || config.kind === "two-tier") {
    const rows = buildBerthRows(seatClass);

    return (
      <div className="aj-coach-map">
        <div className="aj-map-toilets">
          <div>TOILET</div>
          <div>TOILET</div>
        </div>

        <div className="aj-map-door">
          <span />
          <span />
        </div>

        <div className="aj-map-berths">
          {rows.map((row, index) => (
            <div
              className={`aj-map-row ${index % 2 === 0 ? "row-even" : "row-odd"}`}
              key={index}
            >
              <div className="aj-map-main-berths">
                {row.main.map(seat => (
                  <Seat
                    key={seat.number}
                    seat={seat}
                    selected={selectedSeat === String(seat.number)}
                    recommended={recommendedSeatNumbers.includes(String(seat.number))}
                    onClick={select}
                  />
                ))}
              </div>

              <div className="aj-map-side-berths">
                <Seat
                  seat={row.side}
                  selected={selectedSeat === String(row.side.number)}
                  recommended={recommendedSeatNumbers.includes(String(row.side.number))}
                  onClick={select}
                />
              </div>
            </div>
          ))}
        </div>

        <div className="aj-map-bottom-toilets">
          <div>TOILET</div>
          <div>TOILET</div>
        </div>
      </div>
    );
  }

  if (config.kind === "first-ac") {
    const cabins = buildFirstAC();

    return (
      <div className="aj-coach-map aj-first-ac-map">
        <div className="aj-map-toilets">
          <div>TOILET</div>
          <div>TOILET</div>
        </div>

        <div className="aj-first-ac-cabins">
          {cabins.map((cabin, index) => (
            <div className="aj-first-cabin" key={index}>
              <span className="aj-cabin-label">{cabin.title}</span>
              <div className="aj-cabin-seats">
                {cabin.seats.map(seat => (
                  <Seat
                    key={seat.number}
                    seat={seat}
                    selected={selectedSeat === String(seat.number)}
                    recommended={recommendedSeatNumbers.includes(String(seat.number))}
                    onClick={select}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="aj-map-bottom-toilets">
          <div>TOILET</div>
          <div>TOILET</div>
        </div>
      </div>
    );
  }

  const rows = buildChairRows(seatClass);

  return (
    <div className="aj-coach-map aj-chair-map">
      <div className="aj-map-toilets">
        <div>ENTRY</div>
        <div>ENTRY</div>
      </div>

      <div className="aj-chair-rows">
        {rows.map((row, index) => (
          <div className="aj-chair-row" key={index}>
            <div className="aj-chair-left">
              {row.left.map(seat => (
                <Seat
                  key={seat.number}
                  seat={seat}
                  chair
                  selected={selectedSeat === String(seat.number)}
                  recommended={recommendedSeatNumbers.includes(String(seat.number))}
                  onClick={select}
                />
              ))}
            </div>

            <span className="aj-chair-aisle" />

            <div className="aj-chair-right">
              {row.right.map(seat => (
                <Seat
                  key={seat.number}
                  seat={seat}
                  chair
                  selected={selectedSeat === String(seat.number)}
                  recommended={recommendedSeatNumbers.includes(String(seat.number))}
                  onClick={select}
                />
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="aj-map-bottom-toilets">
        <div>ENTRY</div>
        <div>ENTRY</div>
      </div>
    </div>
  );
}

export default function AddJourney() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    passengerName: "",
    pnr: "",
    trainNumber: "",
    trainName: "",
    journeyDate: "",
    fromStation: "",
    fromStationCode: "",
    toStation: "",
    toStationCode: "",
    seatClass: "3A",
    coach: "",
    seatNumber: "",
    berthType: "UNKNOWN",
    seatPreference: "ANY",
    message: ""
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const recommendedSeats = getRecommendedSeats(form.seatClass, form.seatPreference);
  const recommendedSeatNumbers = recommendedSeats.map(seat => String(seat.number));

  const update = (event) => {
    setForm(prev => ({
      ...prev,
      [event.target.name]: event.target.value
    }));
  };

  const chooseClass = (value) => {
    setForm(prev => ({
      ...prev,
      seatClass: value,
      seatNumber: "",
      berthType: "UNKNOWN",
      seatPreference: "ANY"
    }));
  };

  const chooseSeat = (seat) => {
    setForm(prev => ({
      ...prev,
      seatNumber: seat.number,
      berthType: seat.type
    }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!/^\d{10}$/.test(form.pnr)) {
      setError("Please enter a valid 10-digit PNR.");
      return;
    }

    if (!form.coach.trim()) {
      setError("Please enter your coach number.");
      return;
    }

    if (!form.seatNumber) {
      setError("Please select your seat from the coach layout.");
      return;
    }

    setLoading(true);

    try {
      const result = await api.addJourney({
        ...form,
        pnrVerified: false,
        verificationMethod: "pnr",
        bookingStatus: "unverified"
      });

      if (!result?.success) {
        throw new Error(result?.message || "Unable to save journey.");
      }

      setSuccess("Journey submitted. PNR is pending admin verification.");
      window.setTimeout(() => navigate("/my-journeys"), 900);
    } catch (err) {
      setError(err.message || "Unable to save journey.");
    } finally {
      setLoading(false);
    }
  };

  const field = (label, name, type = "text", required = true, extra = {}) => (
    <label className="aj-form-field" key={name}>
      <span>{label}</span>
      <input
        name={name}
        type={type}
        value={form[name]}
        onChange={update}
        required={required}
        {...extra}
      />
    </label>
  );

  return (
    <main className="add-journey-page">
      <div className="aj-container">
        <header className="aj-page-header">
          <div>
            <span className="aj-eyebrow">RAILSWAP JOURNEY MANAGEMENT</span>
            <h1>Add Your Journey</h1>
            <p>Enter your ticket details and select your berth.</p>
          </div>
          <div className="aj-header-icon"><i className="fa-solid fa-train" aria-hidden="true" /></div>
        </header>

        <div className="aj-notice">
          <strong>PNR verification required</strong>
          <p>
            Your journey remains pending until an authorized RailSwap admin
            reviews your PNR. RailSwap does not change official railway reservations.
          </p>
        </div>

        {error && <div className="aj-alert aj-error" role="alert">{error}</div>}
        {success && <div className="aj-alert aj-success" role="status">{success}</div>}

        <form className="aj-main-card" onSubmit={submit}>
          <section className="aj-section">
            <div className="aj-section-heading">
              <div className="aj-section-icon">1</div>
              <div>
                <h2>Passenger & Train Details</h2>
                <p>Enter the details printed on your ticket.</p>
              </div>
            </div>

            <div className="aj-form-grid">
              {field("Passenger name", "passengerName")}
              {field("10-digit PNR", "pnr", "text", true, {
                maxLength: 10,
                minLength: 10,
                pattern: "[0-9]{10}",
                inputMode: "numeric",
                placeholder: "Enter 10-digit PNR"
              })}
              {field("Train number", "trainNumber")}
              {field("Train name", "trainName")}
              {field("Journey date", "journeyDate", "date", true, {
                min: new Date().toISOString().slice(0, 10)
              })}
              {field("From station", "fromStation")}
              {field("From station code", "fromStationCode", "text", false)}
              {field("To station", "toStation")}
              {field("To station code", "toStationCode", "text", false)}
            </div>
          </section>

          <section className="aj-section">
            <div className="aj-section-heading">
              <div className="aj-section-icon">2</div>
              <div>
                <h2>Select Travel Class</h2>
                <p>Choose the class printed on your ticket.</p>
              </div>
            </div>

            <div className="aj-class-grid">
              {classes.map(item => (
                <button
                  type="button"
                  key={item}
                  className={`aj-class-option ${form.seatClass === item ? "active" : ""}`}
                  onClick={() => chooseClass(item)}
                >
                  <strong>{item}</strong>
                  <span>{classNames[item]}</span>
                  {form.seatClass === item && <span className="aj-class-check"><i className="fa-solid fa-check" aria-hidden="true" /></span>}
                </button>
              ))}
            </div>
          </section>

          <section className="aj-section">
            <div className="aj-section-heading">
              <div className="aj-section-icon">3</div>
              <div>
                <h2>Select Your Coach & Seat</h2>
                <p>Find the seat number printed on your ticket in the diagram.</p>
              </div>
            </div>

            <div className="aj-coach-info">
              <label className="aj-form-field">
                <span>Coach number</span>
                <input
                  name="coach"
                  value={form.coach}
                  onChange={update}
                  placeholder="Example: B2, S5, A1"
                  required
                />
              </label>

              <div className="aj-selected-info">
                <span>{classInfo[form.seatClass].kind === "chair" ? "YOUR SELECTED SEAT" : "YOUR SELECTED BERTH"}</span>
                <strong>
                  {form.seatNumber
                    ? `${form.coach || "Coach"} / ${form.seatNumber}`
                    : "No seat selected"}
                </strong>
                <small>
                  {form.berthType === "UNKNOWN" ? "Select a seat" : form.berthType.replaceAll("_", " ")}
                </small>
              </div>
            </div>

            <div className="aj-map-wrapper">
              <div className="aj-map-heading">
                <strong>COACH LAYOUT</strong>
                <span>{form.seatClass} · {classNames[form.seatClass]}</span>
              </div>

              <CoachMap
                seatClass={form.seatClass}
                selectedSeat={form.seatNumber}
                recommendedSeatNumbers={recommendedSeatNumbers}
                onSelect={chooseSeat}
              />

              <div className="aj-recommendation-panel">
                <div className="aj-recommendation-heading">
                  <div>
                    <strong>Recommended for your class</strong>
                    <p>
                      {form.seatPreference === "ANY"
                        ? (classInfo[form.seatClass].kind === "chair"
                            ? "Window seats are suggested as a starting preference."
                            : "Lower berths are suggested as a starting preference.")
                        : `${form.seatPreference.replaceAll("_", " ")} preference selected.`}
                    </p>
                  </div>
                  <span className="aj-recommendation-tag">SMART SUGGESTION</span>
                </div>
                <div className="aj-recommendation-seats">
                  {recommendedSeats.map(seat => (
                    <button
                      type="button"
                      key={seat.number}
                      className={`aj-recommendation-seat ${form.seatNumber === String(seat.number) ? "active" : ""}`}
                      onClick={() => chooseSeat({ number: String(seat.number), type: seat.type })}
                    >
                      <strong>{seat.number}</strong>
                      <span>{seat.type.replaceAll("_", " ")}</span>
                    </button>
                  ))}
                </div>
                <small className="aj-recommendation-note">
                  Suggestions only. Confirm the berth/seat printed on your ticket before submitting.
                </small>
              </div>

              <div className="aj-map-legend">
                {classInfo[form.seatClass].kind === "chair" ? (
                  <>
                    <span>
                      <i className="legend-seat" />
                      Seat
                    </span>

                    <span className="aj-position-key">
                      W Window · M Middle · A Aisle
                    </span>
                  </>
                ) : (
                  <>
                    <span>
                      <i className="legend-lower" />
                      Lower berth
                    </span>

                    {classInfo[form.seatClass].kind === "three-tier" && (
                      <span>
                        <i className="legend-middle" />
                        Middle berth
                      </span>
                    )}

                    <span>
                      <i className="legend-upper" />
                      Upper berth
                    </span>

                    {classInfo[form.seatClass].kind !== "first-ac" && (
                      <>
                        <span>
                          <i className="legend-side-upper" />
                          Side upper
                        </span>

                        <span>
                          <i className="legend-side-lower" />
                          Side lower
                        </span>
                      </>
                    )}
                  </>
                )}

                <span>
                  <i className="legend-selected" />
                  Selected
                </span>
              </div>

              <p className="aj-map-disclaimer">
                Illustrative seat-position guide only. Always confirm the seat number
                and position printed on your actual railway ticket.
              </p>
            </div>

            <label className="aj-form-field aj-preference">
              <span>{classInfo[form.seatClass].kind === "chair" ? "Preferred seat position" : "Preferred berth"}</span>
              <select
                name="seatPreference"
                value={form.seatPreference}
                onChange={update}
              >
                {getPreferenceOptions(form.seatClass).map(item => (
                  <option key={item} value={item}>
                    {item === "ANY" ? "No preference" : item.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </label>
          </section>

          <section className="aj-section">
            <div className="aj-section-heading">
              <div className="aj-section-icon">4</div>
              <div>
                <h2>Additional Message</h2>
                <p>Optional note for other travellers.</p>
              </div>
            </div>

            <label className="aj-form-field">
              <span>Message</span>
              <textarea
                name="message"
                value={form.message}
                onChange={update}
                maxLength={500}
                rows={3}
                placeholder="Add a short note..."
              />
            </label>
          </section>

          <div className="aj-submit-row">
            <button
              type="button"
              className="aj-cancel-btn"
              onClick={() => navigate("/my-journeys")}
              disabled={loading}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="aj-submit-btn"
              disabled={loading}
            >
              {loading ? "Submitting..." : "Submit for PNR Review →"}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
