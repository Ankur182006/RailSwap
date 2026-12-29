
import { useEffect, useRef, useState } from "react";
import {
    Link,
    NavLink,
    useLocation,
    useNavigate
} from "react-router-dom";

import { api } from "../../services/api";
import "./Navbar.css";

const readUser = () => {
    try {
        return JSON.parse(localStorage.getItem("currentUser"));
    } catch {
        return null;
    }
};

const getInitials = (name = "User") =>
    name
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0])
        .join("")
        .toUpperCase() || "U";

const getNotificationsFromResponse = (response) => {
    return (
        response?.notifications ||
        response?.data?.notifications ||
        []
    );
};

const getNotificationTarget = (item) => {
    const possiblePath = item?.actionUrl || item?.link;

    // Only allow internal application routes.
    if (
        typeof possiblePath === "string" &&
        possiblePath.startsWith("/") &&
        !possiblePath.startsWith("//")
    ) {
        return possiblePath;
    }

    // Swap and exchange notifications open the request page.
    return "/seat-swap";
};

const Navbar = ({ user, logout }) => {
    const location = useLocation();
    const navigate = useNavigate();

    const profileRef = useRef(null);
    const notificationRef = useRef(null);

    const [currentUser, setCurrentUser] = useState(() =>
        user === undefined ? readUser() : user
    );

    const [mobileOpen, setMobileOpen] = useState(false);
    const [profileOpen, setProfileOpen] = useState(false);
    const [notificationsOpen, setNotificationsOpen] = useState(false);

    const [pending, setPending] = useState(0);
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);

    // Sync logged-in user from parent.
    useEffect(() => {
        if (user !== undefined) {
            Promise.resolve().then(() => setCurrentUser(user));
        }
    }, [user]);

    // Sync login/logout across the application.
    useEffect(() => {
        const syncUser = () => {
            setCurrentUser(readUser());
            setProfileOpen(false);
            setNotificationsOpen(false);
        };

        window.addEventListener("authChanged", syncUser);
        window.addEventListener("storage", syncUser);

        return () => {
            window.removeEventListener("authChanged", syncUser);
            window.removeEventListener("storage", syncUser);
        };
    }, []);

    // Close menus after route changes.
    useEffect(() => {
        Promise.resolve().then(() => {
            setMobileOpen(false);
            setProfileOpen(false);
            setNotificationsOpen(false);
        });
    }, [location.pathname]);

    // Close dropdowns on outside click or Escape.
    useEffect(() => {
        const handleOutsideClick = (event) => {
            if (
                profileRef.current &&
                !profileRef.current.contains(event.target)
            ) {
                setProfileOpen(false);
            }

            if (
                notificationRef.current &&
                !notificationRef.current.contains(event.target)
            ) {
                setNotificationsOpen(false);
            }
        };

        const handleEscape = (event) => {
            if (event.key === "Escape") {
                setProfileOpen(false);
                setNotificationsOpen(false);
                setMobileOpen(false);
            }
        };

        document.addEventListener("mousedown", handleOutsideClick);
        document.addEventListener("keydown", handleEscape);

        return () => {
            document.removeEventListener("mousedown", handleOutsideClick);
            document.removeEventListener("keydown", handleEscape);
        };
    }, []);

    // Load pending exchange requests.
    useEffect(() => {
        if (!currentUser) {
            Promise.resolve().then(() => setPending(0));
            return undefined;
        }

        let cancelled = false;

        const loadPending = async () => {
            try {
                const response = await api.getReceivedRequests();

                const requests =
                    response?.data?.requests ||
                    response?.requests ||
                    (Array.isArray(response?.data)
                        ? response.data
                        : []);

                if (!cancelled && Array.isArray(requests)) {
                    setPending(
                        requests.filter(
                            (request) => request.status === "pending"
                        ).length
                    );
                }
            } catch (error) {
                if (!cancelled) {
                    console.error("Unable to load exchange requests:", error);
                }
            }
        };

        loadPending();

        return () => {
            cancelled = true;
        };
    }, [currentUser, location.pathname]);

    // Load notifications and listen for new live notifications.
    useEffect(() => {
        if (!currentUser || !localStorage.getItem("token")) {
            Promise.resolve().then(() => {
                setNotifications([]);
                setUnreadCount(0);
            });
            return undefined;
        }

        let cancelled = false;

        const loadNotifications = async () => {
            try {
                const response = await api.getNotifications();

                if (!cancelled) {
                    const items = getNotificationsFromResponse(response);

                    setNotifications(Array.isArray(items) ? items : []);

                    setUnreadCount(
                        response?.unreadCount ??
                        response?.data?.unreadCount ??
                        (Array.isArray(items)
                            ? items.filter((item) => !item.isRead).length
                            : 0)
                    );
                }
            } catch (error) {
                if (!cancelled) {
                    console.error("Unable to load notifications:", error);
                }
            }
        };

        const handleNewNotification = (event) => {
            const incoming = event.detail;

            if (incoming?._id) {
                setNotifications((items) => {
                    const alreadyExists = items.some(
                        (item) => item._id === incoming._id
                    );

                    if (alreadyExists) return items;

                    return [incoming, ...items].slice(0, 30);
                });

                if (!incoming.isRead) {
                    setUnreadCount((count) => count + 1);
                }
            }

            loadNotifications();
        };

        loadNotifications();

        const handleNotificationsCleared = () => {
            setNotifications([]);
            setUnreadCount(0);
        };

        window.addEventListener("notificationReceived", handleNewNotification);
        window.addEventListener("notificationsCleared", handleNotificationsCleared);

        return () => {
            cancelled = true;

            window.removeEventListener("notificationReceived", handleNewNotification);
            window.removeEventListener("notificationsCleared", handleNotificationsCleared);
        };
    }, [currentUser]);

    const openNotifications = () => {
        // Keep the mobile navigation open so its dropdown remains mounted/visible.
        setNotificationsOpen((open) => !open);
        setProfileOpen(false);
    };

    // Mark one notification as read.
    const markOneRead = async (notificationId) => {
        const selected = notifications.find(
            (item) => item._id === notificationId
        );

        if (!selected || selected.isRead) return;

        // Update UI immediately.
        setNotifications((items) =>
            items.map((item) =>
                item._id === notificationId
                    ? { ...item, isRead: true }
                    : item
            )
        );

        setUnreadCount((count) => Math.max(0, count - 1));

        try {
            await api.markNotificationRead(notificationId);
        } catch (error) {
            console.error("Unable to mark notification read:", error);
            // Keep local read state; server can be checked on next refresh.
        }
    };

    // IMPORTANT: Clicking a notification also navigates to its destination.
    const handleNotificationClick = async (item) => {
        if (!item) return;

        const targetPath = getNotificationTarget(item);

        setNotificationsOpen(false);
        setProfileOpen(false);

        if (!item.isRead && item._id) {
            await markOneRead(item._id);
        }

        navigate(targetPath);
    };

    // Mark all notifications as read.
    const markAllRead = async () => {
        if (unreadCount === 0) return;

        setNotifications((items) =>
            items.map((item) => ({ ...item, isRead: true }))
        );

        setUnreadCount(0);

        try {
            await api.markAllNotificationsRead();
        } catch (error) {
            console.error("Unable to mark all notifications read:", error);
        }
    };

    const clearNotifications = async () => {
        if (!notifications.length) return;
        try {
            await api.deleteAllNotifications();
            setNotifications([]);
            setUnreadCount(0);
            window.dispatchEvent(new Event("notificationsCleared"));
        } catch (error) {
            console.error("Unable to clear notifications:", error);
        }
    };

    const handleLogout = () => {
        setProfileOpen(false);
        setNotificationsOpen(false);
        setMobileOpen(false);

        setCurrentUser(null);
        setPending(0);
        setNotifications([]);
        setUnreadCount(0);

        if (typeof logout === "function") {
            logout();
        } else {
            localStorage.removeItem("currentUser");
            localStorage.removeItem("token");
            window.dispatchEvent(new Event("authChanged"));
            navigate("/login");
        }
    };

    const initials = getInitials(currentUser?.name);

    const formatNotificationDate = (date) => {
        if (!date) return "Just now";

        const parsedDate = new Date(date);

        if (Number.isNaN(parsedDate.getTime())) {
            return "Recently";
        }

        return parsedDate.toLocaleString("en-IN", {
            day: "2-digit",
            month: "short",
            hour: "2-digit",
            minute: "2-digit"
        });
    };

    return (
        <header className="rs-navbar">
            <div className="rs-nav-inner">

                {/* BRAND */}
                <Link
                    to="/"
                    className="rs-brand"
                    aria-label="RailSwap home"
                >
                    <span className="rs-brand-mark">
                        <span className="rs-brand-symbol">R</span>
                        <span className="rs-brand-mark-dot"></span>
                    </span>

                    <span className="rs-brand-copy">
                        <strong>
                            Rail<span>Swap</span>
                        </strong>
                        <small>Travel smarter, together</small>
                    </span>
                </Link>

                {/* MOBILE MENU BUTTON */}
                <button
                    type="button"
                    className={`rs-mobile-toggle ${mobileOpen ? "is-open" : ""}`}
                    onClick={() => {
                        setMobileOpen((value) => !value);
                        setProfileOpen(false);
                        setNotificationsOpen(false);
                    }}
                    aria-label="Toggle navigation"
                    aria-expanded={mobileOpen}
                >
                    <span></span>
                    <span></span>
                    <span></span>
                </button>

                {/* NAVIGATION */}
                <nav
                    className={`rs-nav-menu ${mobileOpen ? "is-open" : ""}`}
                    aria-label="Main navigation"
                >
                    <div className="rs-nav-links">
                        {/* Public links stay in the same position for every visitor. */}
                        <NavLink
                            to="/"
                            end
                            className={({ isActive }) =>
                                `rs-nav-link ${isActive ? "active" : ""}`
                            }
                        >
                            Home
                        </NavLink>

                        <NavLink
                            to="/train-enquiry"
                            className={({ isActive }) =>
                                `rs-nav-link ${isActive ? "active" : ""}`
                            }
                        >
                            Train Enquiry
                        </NavLink>

                        {/* Account-only links appear after login; nav container remains unchanged. */}
                        {currentUser && (
                            <NavLink
                                to="/dashboard"
                                className={({ isActive }) =>
                                    `rs-nav-link ${isActive ? "active" : ""}`
                                }
                            >
                                Dashboard
                            </NavLink>
                        )}

                        {currentUser && (
                            <NavLink
                                to="/seat-swap"
                                className={({ isActive }) =>
                                    `rs-nav-link ${isActive ? "active" : ""}`
                                }
                            >
                                SeatSwap
                            </NavLink>
                        )}

                        {currentUser && (
                            <NavLink
                                to="/messages"
                                className={({ isActive }) =>
                                    `rs-nav-link ${isActive ? "active" : ""}`
                                }
                                aria-label="Messages"
                                title="Messages"
                            >
                                <span className="rs-messages-nav-icon" aria-hidden="true"><i className="fa-solid fa-comments" aria-hidden="true" /></span>
                            </NavLink>
                        )}

                        {currentUser && (
                            <NavLink
                                to="/my-journeys"
                                className={({ isActive }) =>
                                    `rs-nav-link ${isActive ? "active" : ""}`
                                }
                            >
                                My Journeys
                            </NavLink>
                        )}
                    </div>

                    <div className="rs-nav-actions">
                        {currentUser ? (
                            <>
                                {/* NOTIFICATIONS */}
                                <div
                                    className="rs-notification-wrap"
                                    ref={notificationRef}
                                >
                                    <button
                                        type="button"
                                        className={`rs-notification-button ${notificationsOpen ? "selected" : ""
                                            }`}
                                        onClick={openNotifications}
                                        aria-label="Open notifications"
                                        aria-expanded={notificationsOpen}
                                    >
                                        <i className="fa-regular fa-bell" aria-hidden="true" />

                                        {unreadCount > 0 && (
                                            <span className="rs-notification-badge">
                                                {unreadCount > 9 ? "9+" : unreadCount}
                                            </span>
                                        )}
                                    </button>

                                    {notificationsOpen && (
                                        <div className="rs-notification-dropdown">
                                            <div className="rs-notification-heading">
                                                <div>
                                                    <span className="rs-dropdown-eyebrow">
                                                        YOUR UPDATES
                                                    </span>
                                                    <h3>Notifications</h3>
                                                </div>

                                                <div className="rs-notification-heading-actions">
                                                    <button
                                                        type="button"
                                                        className="rs-mark-all"
                                                        onClick={markAllRead}
                                                        disabled={!unreadCount}
                                                    >
                                                        Mark all read
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="rs-clear-notifications"
                                                        onClick={clearNotifications}
                                                        disabled={!notifications.length}
                                                    >
                                                        <i className="fa-solid fa-trash-can" aria-hidden="true" /> Clear
                                                    </button>
                                                </div>
                                            </div>

                                            <div className="rs-notification-summary">
                                                <span className="rs-summary-dot"></span>
                                                {unreadCount > 0
                                                    ? `${unreadCount} unread notification${unreadCount > 1 ? "s" : ""}`
                                                    : "You're all caught up"}
                                            </div>

                                            {notifications.length === 0 ? (
                                                <div className="rs-notification-empty">
                                                    <div className="rs-empty-bell"><i className="fa-regular fa-bell" aria-hidden="true" /></div>
                                                    <strong>No notifications yet</strong>
                                                    <p>
                                                        New swap requests and journey updates
                                                        will appear here.
                                                    </p>
                                                </div>
                                            ) : (
                                                <div className="rs-notification-list">
                                                    {notifications.map((item) => (
                                                        <button
                                                            type="button"
                                                            key={item._id}
                                                            className={`rs-notification-item ${item.isRead ? "" : "is-unread"
                                                                }`}
                                                            onClick={() =>
                                                                handleNotificationClick(item)
                                                            }
                                                        >
                                                            <span className="rs-notification-icon">
                                                                <i className="fa-solid fa-arrows-left-right" aria-hidden="true" />
                                                            </span>

                                                            <span className="rs-notification-content">
                                                                <strong>
                                                                    {item.title || "RailSwap update"}
                                                                </strong>

                                                                <span className="rs-notification-message">
                                                                    {item.message || "You have a new update."}
                                                                </span>

                                                                <span className="rs-notification-time">
                                                                    {formatNotificationDate(item.createdAt)}
                                                                </span>
                                                            </span>

                                                            {!item.isRead && (
                                                                <span className="rs-unread-indicator"></span>
                                                            )}
                                                        </button>
                                                    ))}
                                                </div>
                                            )}

                                            <button
                                                type="button"
                                                className="rs-view-all-notifications"
                                                onClick={() => {
                                                    setNotificationsOpen(false);
                                                    navigate("/exchange-requests");
                                                }}
                                            >
                                                View exchange requests
                                                <i className="fa-solid fa-arrow-right" aria-hidden="true" />
                                            </button>
                                        </div>
                                    )}
                                </div>

                                {/* PROFILE */}
                                <div
                                    className="rs-profile-wrap"
                                    ref={profileRef}
                                >
                                    <button
                                        type="button"
                                        className={`rs-avatar-button ${profileOpen ? "selected" : ""
                                            }`}
                                        onClick={() => {
                                            // Do not close the mobile nav: the profile menu is rendered inside it.
                                            setProfileOpen((value) => !value);
                                            setNotificationsOpen(false);
                                        }}
                                        aria-label="Open account profile"
                                        aria-expanded={profileOpen}
                                    >
                                        <span className="rs-avatar-initials">
                                            {initials}
                                        </span>
                                        <span className="rs-avatar-chevron"><i className="fa-solid fa-chevron-down" aria-hidden="true" /></span>
                                    </button>

                                    {profileOpen && (
                                        <div className="rs-profile-dropdown">
                                            <div className="rs-profile-top">
                                                <div className="rs-profile-avatar">
                                                    {initials}
                                                </div>

                                                <div className="rs-profile-identity">
                                                    <strong>
                                                        {currentUser?.name || "RailSwap User"}
                                                    </strong>
                                                    <span>
                                                        {currentUser?.email || "Account details"}
                                                    </span>
                                                    <small>
                                                        <i></i>
                                                        Account active
                                                    </small>
                                                </div>
                                            </div>

                                            <div className="rs-profile-divider"></div>

                                            <div className="rs-profile-links">
                                                <Link to="/dashboard">
                                                    <span><i className="fa-solid fa-house" aria-hidden="true" /></span>
                                                    Dashboard
                                                </Link>

                                                <Link to="/my-journeys">
                                                    <span><i className="fa-solid fa-route" aria-hidden="true" /></span>
                                                    My Journeys
                                                </Link>

                                                <Link to="/seat-swap">
                                                    <span><i className="fa-solid fa-arrows-left-right" aria-hidden="true" /></span>
                                                    SeatSwap Hub
                                                </Link>

                                                <Link to="/exchange-requests">
                                                    <span><i className="fa-solid fa-arrows-left-right" aria-hidden="true" /></span>
                                                    Exchange Requests
                                                    {pending > 0 && (
                                                        <em>{pending}</em>
                                                    )}
                                                </Link>

                                                <Link to="/messages"><span><i className="fa-solid fa-envelope" aria-hidden="true" /></span>Messages</Link>
                                                <Link to="/my-swaps"><span><i className="fa-solid fa-repeat" aria-hidden="true" /></span>My Swaps</Link>
                                                <Link to="/notifications"><span><i className="fa-regular fa-bell" aria-hidden="true" /></span>Notifications</Link>
                                                <Link to="/profile"><span><i className="fa-regular fa-user" aria-hidden="true" /></span>My Profile</Link>
                                                <Link to="/add-journey">
                                                    <span><i className="fa-solid fa-plus" aria-hidden="true" /></span>
                                                    Add Journey
                                                </Link>
                                            </div>

                                            <div className="rs-profile-divider"></div>

                                            <button
                                                type="button"
                                                className="rs-logout-button"
                                                onClick={handleLogout}
                                            >
                                                <span><i className="fa-solid fa-right-from-bracket" aria-hidden="true" /></span>
                                                Sign out
                                            </button>

                                            <div className="rs-profile-foot">
                                                RailSwap · Travel smarter, together
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </>
                        ) : (
                            <>
                                <Link to="/login" className="rs-login-link">
                                    Log in
                                </Link>

                                <Link to="/register" className="rs-register-link">
                                    Create account
                                    <span><i className="fa-solid fa-arrow-right" aria-hidden="true" /></span>
                                </Link>
                            </>
                        )}
                    </div>
                </nav>
            </div>
        </header>
    );
};

export default Navbar;
