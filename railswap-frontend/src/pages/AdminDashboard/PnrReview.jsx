
import { useEffect, useState } from "react";
import api from "../../services/api";
import "./PnrReview.css";

export default function PnrReview() {
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState("");
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [notes, setNotes] = useState({});

    const load = async () => {
        setLoading(true);
        setError("");
        try {
            const r = await api.getPendingPnrReviews();
            setItems(r.journeys || []);
        } catch (e) {
            setError(e.message || "Could not load PNR reviews.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        load();
    }, []);

    const review = async (id, decision) => {
        const note = String(notes[id] || "").trim();

        if (decision === "reject" && !note) {
            setError("Please add a rejection reason.");
            return;
        }

        if (!window.confirm(
            `Are you sure you want to ${decision} this PNR?`
        )) return;

        setBusy(id);
        setError("");
        setSuccess("");

        try {
            await api.reviewJourneyPnr(id, decision, note);
            setItems(v => v.filter(x => x._id !== id));
            setNotes(v => {
                const next = { ...v };
                delete next[id];
                return next;
            });
            setSuccess(`PNR ${decision}d successfully.`);
        } catch (e) {
            setError(e.message || "Review failed.");
        } finally {
            setBusy("");
        }
    };

    return (
        <main className="pnr-page">
            <header className="pnr-header">
                <div>
                    <span className="pnr-eyebrow">ADMINISTRATION / VERIFICATION</span>
                    <h1>PNR Verification</h1>
                    <p>Review submitted journeys and verify ticket details.</p>
                </div>

                <button
                    className="pnr-refresh"
                    onClick={load}
                    disabled={loading || !!busy}
                >
                    ↻ Refresh
                </button>
            </header>

            <section className="pnr-summary">
                <div className="pnr-stat-card">
                    <span>Pending Reviews</span>
                    <strong>{items.length}</strong>
                    <small>Awaiting admin decision</small>
                </div>

                <div className="pnr-stat-card">
                    <span>Verification Queue</span>
                    <strong>{loading ? "—" : items.length}</strong>
                    <small>Current review workload</small>
                </div>
            </section>

            {error && <div className="pnr-alert error" role="alert">{error}</div>}
            {success && <div className="pnr-alert success" role="status">{success}</div>}

            <section className="pnr-content">
                <div className="pnr-section-heading">
                    <div>
                        <h2>Submitted Journeys</h2>
                        <p>Check the ticket evidence before approving.</p>
                    </div>
                    <span className="pnr-count">{items.length} Pending</span>
                </div>

                {loading ? (
                    <div className="pnr-empty">Loading verification queue...</div>
                ) : items.length === 0 ? (
                    <div className="pnr-empty">
                        <div className="pnr-empty-icon"><i className="fa-solid fa-circle-check" aria-hidden="true" /></div>
                        <h3>All caught up!</h3>
                        <p>There are no pending PNR reviews.</p>
                    </div>
                ) : (
                    <div className="pnr-list">
                        {items.map(j => (
                            <article className="pnr-card" key={j._id}>
                                <div className="pnr-card-top">
                                    <div>
                                        <span className="pnr-label">TRAIN DETAILS</span>
                                        <h3>{j.trainName}</h3>
                                        <p>Train No. {j.trainNumber}</p>
                                    </div>
                                    <span className="pnr-status">Pending Review</span>
                                </div>

                                <div className="pnr-route">
                                    <div>
                                        <span>FROM</span>
                                        <strong>{j.fromStation}</strong>
                                    </div>
                                    <div className="pnr-route-line">→</div>
                                    <div>
                                        <span>TO</span>
                                        <strong>{j.toStation}</strong>
                                    </div>
                                </div>

                                <div className="pnr-details">
                                    <div>
                                        <span>Passenger</span>
                                        <strong>{j.passengerName || "—"}</strong>
                                    </div>
                                    <div>
                                        <span>Account</span>
                                        <strong>{j.user?.name || "—"}</strong>
                                    </div>
                                    <div>
                                        <span>Email</span>
                                        <strong>{j.user?.email || "—"}</strong>
                                    </div>
                                    <div>
                                        <span>Journey Date</span>
                                        <strong>
                                            {j.journeyDate
                                                ? new Date(j.journeyDate).toLocaleDateString("en-IN")
                                                : "—"}
                                        </strong>
                                    </div>
                                    <div>
                                        <span>PNR Number</span>
                                        <strong className="pnr-number">{j.pnr || "—"}</strong>
                                    </div>
                                    <div>
                                        <span>Class / Seat</span>
                                        <strong>
                                            {[j.seatClass, j.coach, j.seatNumber]
                                                .filter(Boolean).join(" / ") || "—"}
                                        </strong>
                                    </div>
                                </div>

                                <div className="pnr-review-box">
                                    <label htmlFor={`note-${j._id}`}>
                                        Review note
                                    </label>
                                    <textarea
                                        id={`note-${j._id}`}
                                        value={notes[j._id] || ""}
                                        onChange={e =>
                                            setNotes(v => ({
                                                ...v,
                                                [j._id]: e.target.value
                                            }))
                                        }
                                        maxLength={500}
                                        placeholder="Add verification note or rejection reason..."
                                    />
                                    <small>{(notes[j._id] || "").length}/500 characters</small>
                                </div>

                                <div className="pnr-actions">
                                    <button
                                        className="pnr-reject"
                                        disabled={!!busy}
                                        onClick={() => review(j._id, "reject")}
                                    >
                                        {busy === j._id ? "Processing..." : "Reject"}
                                    </button>
                                    <button
                                        className="pnr-approve"
                                        disabled={!!busy}
                                        onClick={() => review(j._id, "approve")}
                                    >
                                        {busy === j._id ? "Processing..." : <><i className="fa-solid fa-check" aria-hidden="true" /> Approve PNR</>}
                                    </button>
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </section>
        </main>
    );
}
