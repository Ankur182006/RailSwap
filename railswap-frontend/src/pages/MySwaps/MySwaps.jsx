
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../../services/api";
import "./MySwaps.css";

const dateLabel = (value) => {
    if (!value) return "Date not set";

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Date not set";

    return date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
};

const getStatus = (status = "") =>
    String(status).toLowerCase().replace(/[\s-]+/g, "_");

const statusLabel = (status = "") =>
    String(status)
        .replace(/_/g, " ")
        .replace(/\b\w/g, (letter) => letter.toUpperCase()) || "Pending";

const getStatusClass = (status) => {
    const value = getStatus(status);

    if (["accepted", "completed", "agreement_confirmed"].includes(value))
        return "success";

    if (["rejected", "cancelled", "expired", "disputed"].includes(value))
        return "danger";

    if (["pending", "verification_pending", "confirmation_pending"].includes(value))
        return "warning";

    return "neutral";
};

const getRequests = (data) => ({
    requests: data?.requests || [],
    received: data?.receivedProposals || [],
    sent: data?.sentProposals || [],
    completed: data?.completedSwaps || [],
});

export default function MySwaps() {
    const [searchParams, setSearchParams] = useSearchParams();
    const [data, setData] = useState(null);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState(() => ["all", "requests", "received", "sent", "completed"].includes(searchParams.get("tab")) ? searchParams.get("tab") : "all");
    const [savingProposalId, setSavingProposalId] = useState("");
    const [savingCompletionId, setSavingCompletionId] = useState("");

    useEffect(() => {
        const requestedTab = searchParams.get("tab");
        if (["all", "requests", "received", "sent", "completed"].includes(requestedTab)) {
            setActiveTab(requestedTab);
        }
    }, [searchParams]);

    useEffect(() => {
        let live = true;

        const loadSwaps = async () => {
            try {
                setLoading(true);
                setError("");

                const response = await api.getSeatSwapDashboard();

                if (live) setData(response);
            } catch (err) {
                if (live) {
                    setError(err?.message || "Unable to load swap activity.");
                }
            } finally {
                if (live) setLoading(false);
            }
        };

        loadSwaps();
        const refresh = () => {
            if (document.visibilityState === "visible") loadSwaps();
        };
        window.addEventListener("focus", refresh);
        document.addEventListener("visibilitychange", refresh);
        const timer = window.setInterval(() => {
            if (document.visibilityState === "visible") loadSwaps();
        }, 15000);

        return () => {
            live = false;
            window.removeEventListener("focus", refresh);
            document.removeEventListener("visibilitychange", refresh);
            window.clearInterval(timer);
        };
    }, []);

    const handleProposalResponse = async (proposalId, action) => {
        if (!proposalId || savingProposalId) return;
        const confirmed = window.confirm(
            action === "accept"
                ? "Accept this seat-swap proposal? Other pending proposals for this request will be closed."
                : "Reject this seat-swap proposal?"
        );
        if (!confirmed) return;

        try {
            setSavingProposalId(proposalId);
            setError("");
            await api.respondToSwapProposal(proposalId, action);
            const refreshed = await api.getSeatSwapDashboard();
            setData(refreshed);
        } catch (err) {
            setError(err?.message || `Unable to ${action} proposal.`);
        } finally {
            setSavingProposalId("");
        }
    };

    const handleCompletion = async (proposalId) => {
        if (!proposalId || savingCompletionId) return;
        const confirmed = window.confirm("Confirm that you and the other passenger have completed your coordination?");
        if (!confirmed) return;
        try {
            setSavingCompletionId(proposalId);
            setError("");
            await api.completeSeatSwap(proposalId);
            const refreshed = await api.getSeatSwapDashboard();
            setData(refreshed);
        } catch (err) {
            setError(err?.message || "Unable to confirm completion.");
        } finally {
            setSavingCompletionId("");
        }
    };

    const { requests, received, sent, completed } = getRequests(data);

    const proposals = useMemo(
        () => [
            ...received.map((item) => ({ ...item, direction: "Received" })),
            ...sent.map((item) => ({ ...item, direction: "Sent" })),
        ],
        [data]
    );

    const tabs = [
        { id: "all", label: "All activity", count: requests.length + proposals.length + completed.length },
        { id: "requests", label: "My requests", count: requests.length },
        { id: "received", label: "Received", count: received.length },
        { id: "sent", label: "Sent", count: sent.length },
        { id: "completed", label: "Completed", count: completed.length },
    ];

    const visibleItems = useMemo(() => {
        const requestItems = requests.map((item) => ({
            ...item,
            type: "request",
            date: item.updatedAt || item.createdAt,
        }));

        const proposalItems = proposals.map((item) => ({
            ...item,
            type: "proposal",
            date: item.updatedAt || item.createdAt,
        }));

        const completedItems = completed.map((item) => ({
            ...item,
            type: "completed",
            date: item.updatedAt || item.createdAt,
        }));

        const all = [...requestItems, ...proposalItems, ...completedItems];

        return all
            .filter((item) => {
                if (activeTab === "all") return true;
                if (activeTab === "requests") return item.type === "request";
                if (activeTab === "received")
                    return item.type === "proposal" && item.direction === "Received";
                if (activeTab === "sent")
                    return item.type === "proposal" && item.direction === "Sent";
                if (activeTab === "completed") return item.type === "completed";

                return true;
            })
            .sort(
                (a, b) =>
                    new Date(b.date || 0).getTime() -
                    new Date(a.date || 0).getTime()
            );
    }, [requests, proposals, completed, activeTab]);

    return (
        <main className="my-swaps-page">
            <div className="my-swaps-container">
                <header className="my-swaps-header">
                    <div>
                        <div className="my-swaps-breadcrumb">
                            RAILSWAP <span>/</span> ACTIVITY
                        </div>

                        <h1>My Swaps</h1>

                        <p>
                            Track your requests, proposals and swap agreements in one place.
                        </p>
                    </div>

                    <Link className="swaps-primary-button" to="/seat-swap">
                        <span>+</span> Explore SeatSwap
                    </Link>
                </header>

                {error && (
                    <div className="swaps-error" role="alert">
                        <span>!</span>
                        <div>
                            <strong>Unable to load swap activity</strong>
                            <p>{error}</p>
                        </div>
                    </div>
                )}

                {loading ? (
                    <div className="swaps-stats">
                        {[1, 2, 3, 4].map((item) => (
                            <div className="swaps-stat skeleton-stat" key={item} />
                        ))}
                    </div>
                ) : (
                    <>
                        <section className="swaps-stats">
                            {[
                                ["My requests", requests.length, "clipboard-list"],
                                ["Received proposals", received.length, "inbox"],
                                ["Sent proposals", sent.length, "send"],
                                ["Completed swaps", completed.length, "check"],
                            ].map(([label, number, icon]) => (
                                <article className="swaps-stat" key={label}>
                                    <div className="swaps-stat-top">
                                        <span>{label}</span>
                                        <span className="swaps-stat-icon"><i className={icon === "check" ? "fa-solid fa-circle-check" : icon === "send" ? "fa-solid fa-paper-plane" : icon === "inbox" ? "fa-solid fa-inbox" : "fa-solid fa-list"} aria-hidden="true" /></span>
                                    </div>
                                    <strong>{number}</strong>
                                </article>
                            ))}
                        </section>

                        <section className="swaps-workspace">
                            <div className="swaps-workspace-header">
                                <div>
                                    <h2>Swap activity</h2>
                                    <p>Review and track your SeatSwap activity.</p>
                                </div>
                                <span className="swaps-total">
                                    {visibleItems.length} records
                                </span>
                            </div>

                            <div className="swaps-tabs" role="tablist" aria-label="Swap activity filters">
                                {tabs.map((tab) => (
                                    <button
                                        key={tab.id}
                                        role="tab"
                                        aria-selected={activeTab === tab.id}
                                        className={activeTab === tab.id ? "active" : ""}
                                        onClick={() => { setActiveTab(tab.id); setSearchParams(tab.id === "all" ? {} : { tab: tab.id }); }}
                                    >
                                        {tab.label}
                                        <span>{tab.count}</span>
                                    </button>
                                ))}
                            </div>

                            <div className="swaps-record-list">
                                {visibleItems.length ? (
                                    visibleItems.map((item) => {
                                        const trainNumber =
                                            item.request?.trainNumber ||
                                            item.trainNumber ||
                                            "Train details";

                                        const journeyDate =
                                            item.request?.journeyDate || item.journeyDate;

                                        const status = item.status || "pending";

                                        return (
                                            <article className="swap-record" key={`${item.type}-${item._id}`}>
                                                <div className="swap-record-icon">
                                                    {item.type === "request"
                                                        ? <i className="fa-solid fa-train" aria-hidden="true" />
                                                        : item.type === "completed"
                                                            ? <i className="fa-solid fa-circle-check" aria-hidden="true" />
                                                            : <i className="fa-solid fa-arrows-left-right" aria-hidden="true" />}
                                                </div>

                                                <div className="swap-record-content">
                                                    <div className="swap-record-heading">
                                                        <div>
                                                            <h3>
                                                                {item.type === "request"
                                                                    ? "SeatSwap request"
                                                                    : item.type === "completed"
                                                                        ? "Completed swap"
                                                                        : `${item.direction} proposal`}
                                                            </h3>

                                                            <p>
                                                                Train {trainNumber} · {dateLabel(journeyDate)}
                                                            </p>
                                                        </div>

                                                        <span className={`swap-status ${getStatusClass(status)}`}>
                                                            {statusLabel(status)}
                                                        </span>
                                                    </div>

                                                    <div className="swap-record-meta">
                                                        <span>
                                                            {item.seatClass ||
                                                                item.request?.seatClass ||
                                                                "Class not specified"}
                                                        </span>

                                                        <span>
                                                            ID: {String(item._id || "").slice(-8).toUpperCase()}
                                                        </span>

                                                        <span>{dateLabel(item.date)}</span>
                                                    </div>

                                                    {item.type === "proposal" && (
                                                        <div className="swap-record-message">
                                                            <strong>Exchange:</strong>{" "}
                                                            {item.request?.coachNumber || "—"}/{item.request?.seatNumber || "—"}
                                                            {" ↔ "}
                                                            {item.proposerJourney?.coach || item.coachNumber || "—"}/{item.proposerJourney?.seatNumber || item.seatNumber || "—"}
                                                            {item.swapCode && <div><strong>Swap ID:</strong> {item.swapCode}</div>}
                                                        </div>
                                                    )}

                                                    {item.message && (
                                                        <p className="swap-record-message">
                                                            {item.message}
                                                        </p>
                                                    )}

                                                    {item.type === "proposal" && getStatus(item.status) === "accepted" && (
                                                        <div className="swap-record-actions">
                                                            <button
                                                                type="button"
                                                                className="swap-record-action accept"
                                                                disabled={Boolean(item.direction === "Received" ? item.requestOwnerCompletedAt : item.requesterCompletedAt) || savingCompletionId === item._id}
                                                                onClick={() => handleCompletion(item._id)}
                                                            >
                                                                {savingCompletionId === item._id ? "Please wait…" : (item.direction === "Received" ? item.requestOwnerCompletedAt : item.requesterCompletedAt) ? "Your confirmation recorded" : "Confirm coordination completed"}
                                                            </button>
                                                            <span className="swap-record-message">
                                                                Other passenger: {(item.direction === "Received" ? item.requesterCompletedAt : item.requestOwnerCompletedAt) ? "Confirmed" : "Pending"}
                                                            </span>
                                                        </div>
                                                    )}

                                                    {item.type === "proposal" && item.direction === "Received" && (
                                                        <div className="swap-record-actions">
                                                            {getStatus(item.status) === "pending" ? (
                                                                <>
                                                                    <button
                                                                        type="button"
                                                                        className="swap-record-action accept"
                                                                        disabled={savingProposalId === item._id}
                                                                        onClick={() => handleProposalResponse(item._id, "accept")}
                                                                    >
                                                                        {savingProposalId === item._id ? "Please wait…" : "Accept proposal"}
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        className="swap-record-action reject"
                                                                        disabled={savingProposalId === item._id}
                                                                        onClick={() => handleProposalResponse(item._id, "reject")}
                                                                    >
                                                                        Reject
                                                                    </button>
                                                                </>
                                                            ) : (
                                                                <Link className="swap-record-link" to="/seat-swap">
                                                                    View proposal →
                                                                </Link>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            </article>
                                        );
                                    })
                                ) : (
                                    <div className="swaps-empty">
                                        <div>↔</div>
                                        <h3>No activity found</h3>
                                        <p>
                                            There are no records in this section yet.
                                            Start by exploring available SeatSwap requests.
                                        </p>
                                        <Link to="/seat-swap" className="swaps-primary-button">
                                            Explore SeatSwap →
                                        </Link>
                                    </div>
                                )}
                            </div>
                        </section>

                        <div className="swaps-info">
                            <span>ℹ</span>
                            <p>
                                RailSwap records user-to-user coordination only. It does not
                                modify official railway reservations or berth allotments.
                            </p>
                        </div>
                    </>
                )}
            </div>
        </main>
    );
}
