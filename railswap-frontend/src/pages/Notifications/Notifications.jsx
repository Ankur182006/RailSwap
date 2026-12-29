
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../../services/api";
import "./Notifications.css";

const getIcon = (type = "") => {
    const value = String(type).toLowerCase();

    if (value.includes("message") || value.includes("chat")) {
        return "fa-solid fa-comments";
    }
    if (value.includes("proposal") || value.includes("request")) {
        return "fa-solid fa-handshake";
    }
    if (value.includes("accepted") || value.includes("success")) {
        return "fa-solid fa-circle-check";
    }
    if (value.includes("rejected") || value.includes("cancel")) {
        return "fa-solid fa-circle-xmark";
    }
    if (value.includes("swap")) {
        return "fa-solid fa-arrows-rotate";
    }

    return "fa-solid fa-bell";
};
const formatDate = (date) => {
    if (!date) return "Recently";

    const value = new Date(date);
    if (Number.isNaN(value.getTime())) return "Recently";

    return value.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
};

// Resolve the destination for a notification.
const getNotificationUrl = (notification) => {
    if (notification.actionUrl) return notification.actionUrl;

    const type = String(notification.type || "").toLowerCase();
    const id = notification.relatedId || notification.requestId ||
        notification.exchangeRequestId || notification.data?.requestId;

    if (type.includes("message") || type.includes("chat")) {
        if (notification.conversationType === "seatswap" && id) return `/chat/seatswap/${id}`;
        return id ? `/chat/${id}` : "/messages";
    }
    if (type.includes("proposal") || type === "swap_request") return "/seat-swap?tab=mine";
    if (type.includes("accepted") || type.includes("completed")) return "/my-swaps?tab=all";
    if (type.includes("rejected")) return "/my-swaps?tab=sent";
    if (type.includes("cancel") || type.includes("expired")) return "/seat-swap?tab=mine";

    return "/dashboard";
};

export default function Notifications() {
    const navigate = useNavigate();

    const [items, setItems] = useState([]);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [activeId, setActiveId] = useState(null);
    const [filter, setFilter] = useState("all");

    const load = useCallback(async () => {
        try {
            setError("");
            const response = await api.getNotifications();
            setItems(response?.notifications || []);
        } catch (e) {
            setError(e.message || "Unable to load notifications.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    const unreadCount = useMemo(
        () => items.filter((n) => !n.isRead).length,
        [items]
    );

    const filteredItems = useMemo(() => {
        if (filter === "unread") {
            return items.filter((n) => !n.isRead);
        }

        if (filter === "read") {
            return items.filter((n) => n.isRead);
        }

        return items;
    }, [items, filter]);

    const markOne = async (id) => {
        try {
            await api.markNotificationRead(id);

            setItems((prev) =>
                prev.map((n) =>
                    String(n._id) === String(id)
                        ? { ...n, isRead: true }
                        : n
                )
            );

            return true;
        } catch (e) {
            setError(e.message || "Unable to update notification.");
            return false;
        }
    };

    const openNotification = async (notification) => {
        const url = getNotificationUrl(notification);

        if (!url) {
            setError("This notification does not have a destination link.");
            return;
        }

        setActiveId(notification._id);
        setError("");

        try {
            if (!notification.isRead) {
                const success = await markOne(notification._id);
                if (!success) return;
            }

            navigate(url);
        } finally {
            setActiveId(null);
        }
    };

    const clearAll = async () => {
        if (!items.length || busy) return;
        if (!window.confirm("Permanently delete all notifications? This cannot be undone.")) return;
        setBusy(true);
        setError("");
        try {
            await api.deleteAllNotifications();
            setItems([]);
            setFilter("all");
            window.dispatchEvent(new Event("notificationsCleared"));
        } catch (e) {
            setError(e.message || "Unable to clear notifications.");
        } finally {
            setBusy(false);
        }
    };

    const markAll = async () => {
        setBusy(true);
        setError("");

        try {
            await api.markAllNotificationsRead();

            setItems((prev) =>
                prev.map((n) => ({ ...n, isRead: true }))
            );
        } catch (e) {
            setError(e.message || "Unable to update notifications.");
        } finally {
            setBusy(false);
        }
    };

    const handleCardKeyDown = (event, notification) => {
        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            openNotification(notification);
        }
    };

    return (
        <main className="notifications-page">
            <div className="notifications-container">

                <header className="notifications-header">
                    <div>
                        <div className="notifications-breadcrumb">
                            RAILSWAP <span>/</span> NOTIFICATIONS
                        </div>

                        <h1>Notifications</h1>

                        <p>
                            Stay updated with your seat swap requests, proposals and messages.
                        </p>
                    </div>

                    <div className="notification-summary">
                        <div className="notification-summary-icon"><i className="fa-solid fa-bell" aria-hidden="true" /></div>
                        <div>
                            <strong>{unreadCount}</strong>
                            <span>Unread updates</span>
                        </div>
                    </div>
                </header>

                {error && (
                    <div className="notification-error" role="alert">
                        {error}
                    </div>
                )}

                <section className="notifications-panel">

                    <div className="notifications-toolbar">
                        <div className="notification-tabs">
                            {[
                                ["all", "All"],
                                ["unread", "Unread"],
                                ["read", "Read"],
                            ].map(([value, label]) => (
                                <button
                                    key={value}
                                    className={`notification-tab ${filter === value ? "active" : ""
                                        }`}
                                    onClick={() => setFilter(value)}
                                >
                                    {label}

                                    {value === "unread" && unreadCount > 0 && (
                                        <span className="tab-count">
                                            {unreadCount}
                                        </span>
                                    )}
                                </button>
                            ))}
                        </div>

                        <div className="notification-toolbar-actions">
                            <button
                                className="mark-all-btn"
                                onClick={markAll}
                                disabled={busy || unreadCount === 0}
                            >
                                {busy ? "Updating..." : <><i className="fa-solid fa-check-double" aria-hidden="true" /> Mark all as read</>}
                            </button>
                            <button
                                className="clear-all-btn"
                                onClick={clearAll}
                                disabled={busy || items.length === 0}
                                title="Permanently delete all notifications"
                            >
                                {busy ? "Please waitâ€¦" : "Clear all"}
                            </button>
                        </div>
                    </div>

                    {loading ? (
                        <div className="notification-loading">
                            <div className="notification-skeleton" />
                            <div className="notification-skeleton" />
                            <div className="notification-skeleton" />
                        </div>
                    ) : filteredItems.length > 0 ? (
                        <div className="notification-list">
                            {filteredItems.map((n) => (
                                <article
                                    key={n._id}
                                    className={`notification-item ${!n.isRead ? "unread" : ""
                                        }`}
                                    role="link"
                                    tabIndex={0}
                                    aria-label={`Open notification: ${n.title || "RailSwap update"
                                        }`}
                                    onClick={() => openNotification(n)}
                                    onKeyDown={(event) =>
                                        handleCardKeyDown(event, n)
                                    }
                                    style={{
                                        cursor: "pointer",
                                        opacity:
                                            activeId === n._id ? 0.65 : 1,
                                    }}
                                >
                                    <div className="notification-icon">
                                        <i className={getIcon(n.type)} aria-hidden="true" />
                                    </div>

                                    <div className="notification-content">
                                        <div className="notification-title-row">
                                            <h3>
                                                {n.title || "RailSwap update"}
                                            </h3>

                                            {!n.isRead && (
                                                <span className="unread-label">
                                                    NEW
                                                </span>
                                            )}
                                        </div>

                                        <p>
                                            {n.message ||
                                                "You have a new update."}
                                        </p>

                                        <span className="notification-date">
                                            {formatDate(n.createdAt)}
                                        </span>

                                        <div className="notification-actions">
                                            {getNotificationUrl(n) && (
                                                <span className="view-notification-link">
                                                    View details â†’
                                                </span>
                                            )}

                                            {!n.isRead && (
                                                <button
                                                    className="mark-read-btn"
                                                    disabled={activeId === n._id}
                                                    onClick={async (event) => {
                                                        event.stopPropagation();
                                                        await markOne(n._id);
                                                    }}
                                                >
                                                    Mark as read
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    {!n.isRead && (
                                        <span className="unread-dot" />
                                    )}
                                </article>
                            ))}
                        </div>
                    ) : (
                        <div className="notification-empty">
                            <div className="empty-bell"><i className="fa-solid fa-bell" aria-hidden="true" /></div>

                            <h3>
                                {filter === "unread"
                                    ? "No unread notifications"
                                    : filter === "read"
                                        ? "No read notifications"
                                        : "You're all caught up"}
                            </h3>

                            <p>
                                {filter === "all"
                                    ? "Your important RailSwap updates will appear here."
                                    : "There are no notifications in this category."}
                            </p>
                        </div>
                    )}
                </section>

                <div className="notifications-footer">
                    <span>RailSwap Notification Centre</span>
                    <Link to="/dashboard">
                        Back to Dashboard â†’
                    </Link>
                </div>

            </div>
        </main>
    );
}

