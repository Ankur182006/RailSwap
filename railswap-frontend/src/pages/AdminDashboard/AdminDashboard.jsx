
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { HugeiconsIcon } from "@hugeicons/react";

import {
    TrainFrontIcon,
    UserCircleIcon,
    Ticket01Icon,
    Calendar01Icon,
    Location01Icon,
    ArrowRight01Icon,
    ArrowLeftRightIcon,
    Search01Icon,
    Shield01Icon,
    RefreshIcon,
    Cancel01Icon,
    CheckmarkCircle01Icon,
    Mail01Icon,
} from "@hugeicons/core-free-icons";

import api from "../../services/api";
import "./AdminDashboard.css";

// -----------------------------------------------------
// HELPERS
// -----------------------------------------------------

const getId = (item) => {
    if (!item) return "";
    if (typeof item === "string") return item;
    return String(item._id || item.id || "");
};

const safeArray = (value) => Array.isArray(value) ? value : [];

const formatDate = (value) => {
    if (!value) return "—";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
};

const formatDateTime = (value) => {
    if (!value) return "—";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
};

const normalizeNumber = (value) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
};

const getStat = (stats, flatKey, group, nestedKey) => {
    if (!stats) return 0;
    if (stats[flatKey] !== undefined) return normalizeNumber(stats[flatKey]);
    if (stats[group]?.[nestedKey] !== undefined) {
        return normalizeNumber(stats[group][nestedKey]);
    }
    return 0;
};

const normalizeStatus = (value) =>
    String(value || "unknown")
        .replaceAll("_", " ")
        .replaceAll("-", " ")
        .replace(/\b\w/g, (letter) => letter.toUpperCase());

const getErrorMessage = (err, fallback) =>
    err?.response?.data?.message || err?.message || fallback;

const Icon = ({ icon, size = 20, className = "" }) => (
    <HugeiconsIcon
        icon={icon}
        size={size}
        strokeWidth={1.8}
        className={className}
    />
);

// -----------------------------------------------------
// MAIN COMPONENT
// -----------------------------------------------------

function AdminDashboard() {
    const navigate = useNavigate();

    const [admin, setAdmin] = useState(null);
    const [stats, setStats] = useState({});
    const [overview, setOverview] = useState({});
    const [users, setUsers] = useState([]);
    const [journeys, setJourneys] = useState([]);
    const [exchangeRequests, setExchangeRequests] = useState([]);
    const [reports, setReports] = useState([]);
    const [journeySupportRequests, setJourneySupportRequests] = useState([]);

    const [activeSection, setActiveSection] = useState("overview");
    const [loading, setLoading] = useState(true);
    const [sectionLoading, setSectionLoading] = useState(false);
    const [error, setError] = useState("");
    const [toast, setToast] = useState("");

    const [selectedUser, setSelectedUser] = useState(null);
    const [selectedJourney, setSelectedJourney] = useState(null);
    const [selectedRequest, setSelectedRequest] = useState(null);

    const [userSearch, setUserSearch] = useState("");
    const [userStatusFilter, setUserStatusFilter] = useState("all");

    const [journeySearch, setJourneySearch] = useState("");
    const [journeyStatusFilter, setJourneyStatusFilter] = useState("all");

    const [requestSearch, setRequestSearch] = useState("");
    const [requestStatusFilter, setRequestStatusFilter] = useState("all");

    const logout = useCallback(() => {
        localStorage.removeItem("token");
        localStorage.removeItem("currentUser");
        localStorage.removeItem("adminLoggedIn");
        navigate("/admin-login", { replace: true });
    }, [navigate]);

    const loadDashboard = useCallback(async (showLoader = true) => {
        try {
            if (showLoader) setLoading(true);
            setError("");

            const [profileResponse, statsResponse, overviewResponse] =
                await Promise.all([
                    api.getAdminProfile(),
                    api.getAdminDashboard(),
                    api.getAdminOverview(),
                ]);

            if (profileResponse?.success) {
                setAdmin(profileResponse.admin || null);
            }

            if (statsResponse?.success) {
                setStats(statsResponse.stats || {});
            }

            if (overviewResponse?.success) {
                setOverview(overviewResponse);
            }
        } catch (err) {
            console.error("Admin dashboard load error:", err);

            const message = getErrorMessage(
                err,
                "Unable to load admin dashboard."
            );

            setError(message);

            if (
                /authentication|token|admin access/i.test(message)
            ) {
                logout();
            }
        } finally {
            if (showLoader) setLoading(false);
        }
    }, [logout]);

    const loadUsers = useCallback(async () => {
        try {
            setSectionLoading(true);
            const response = await api.getAdminUsers();

            if (response?.success) {
                setUsers(safeArray(response.users));
            }
        } catch (err) {
            setToast(getErrorMessage(err, "Unable to load users."));
        } finally {
            setSectionLoading(false);
        }
    }, []);

    const loadJourneys = useCallback(async () => {
        try {
            setSectionLoading(true);
            const response = await api.getAdminJourneys();

            if (response?.success) {
                setJourneys(safeArray(response.journeys));
            }
        } catch (err) {
            setToast(getErrorMessage(err, "Unable to load journeys."));
        } finally {
            setSectionLoading(false);
        }
    }, []);

    const loadExchangeRequests = useCallback(async () => {
        try {
            setSectionLoading(true);
            const response = await api.getAdminExchangeRequests();

            if (response?.success) {
                setExchangeRequests(
                    safeArray(response.exchangeRequests || response.requests)
                );
            }
        } catch (err) {
            setToast(getErrorMessage(err, "Unable to load exchange requests."));
        } finally {
            setSectionLoading(false);
        }
    }, []);

    useEffect(() => {
        loadDashboard();
    }, [loadDashboard]);

    useEffect(() => {
        if (!toast) return undefined;
        const timer = setTimeout(() => setToast(""), 3500);
        return () => clearTimeout(timer);
    }, [toast]);

    const handleSectionChange = async (section) => {
        setActiveSection(section);
        setError("");

        if (section === "users") await loadUsers();
        if (section === "journeys") await loadJourneys();
        if (section === "requests") await loadExchangeRequests();
        if (section === "disputes") await loadReports();
        if (section === "journey-support") await loadJourneySupportRequests();
    };

    const handleRefresh = async () => {
        if (activeSection === "overview") return loadDashboard(false);
        if (activeSection === "users") return loadUsers();
        if (activeSection === "journeys") return loadJourneys();
        if (activeSection === "requests") return loadExchangeRequests();
        if (activeSection === "disputes") return loadReports();
        if (activeSection === "journey-support") return loadJourneySupportRequests();
    };

    const loadJourneySupportRequests = useCallback(async () => {
        try {
            setSectionLoading(true);
            const response = await api.getAdminJourneySupportRequests();
            setJourneySupportRequests(safeArray(response.requests));
        } catch (err) {
            setToast(getErrorMessage(err, "Unable to load journey support requests."));
        } finally {
            setSectionLoading(false);
        }
    }, []);

    const reviewJourneySupportRequest = async (request, status) => {
        if (!request?._id) return;
        const adminNote = window.prompt(`Optional note for user (${status.replaceAll("_", " ")}):`, request.adminNote || "");
        if (adminNote === null) return;
        try {
            await api.reviewAdminJourneySupportRequest(request._id, status, adminNote);
            setToast(`Request updated: ${status.replaceAll("_", " ")}.`);
            await loadJourneySupportRequests();
        } catch (err) {
            setToast(getErrorMessage(err, "Unable to update journey request."));
        }
    };

    const loadReports = useCallback(async () => {
        try {
            setSectionLoading(true);
            const response = await api.getAdminSeatSwapReports("open");
            setReports(safeArray(response.reports));
        } catch (err) {
            setToast(getErrorMessage(err, "Unable to load disputes."));
        } finally {
            setSectionLoading(false);
        }
    }, []);

    const handleReportStatus = async (report, status) => {
        if (!report?._id) return;
        try {
            await api.updateAdminSeatSwapReportStatus(report._id, status);
            setToast(`Report marked ${status}.`);
            await loadReports();
        } catch (err) {
            setToast(getErrorMessage(err, "Unable to update report."));
        }
    };

    const handleAdminCancelRequest = async (request) => {
        if (!request?._id || !window.confirm("Admin: cancel this exchange request for both users?")) return;
        try {
            await api.cancelAdminExchangeRequest(request._id);
            setToast("Exchange request cancelled. Both users were notified.");
            const response = await api.getAdminExchangeRequests();
            setExchangeRequests(response.exchangeRequests || response.requests || []);
        } catch (err) {
            setToast(err.message || "Unable to cancel exchange request.");
        }
    };

    const handleUserStatus = async (user, status) => {
        const userId = getId(user);
        if (!userId) return;

        try {
            const response = await api.updateAdminUserStatus(userId, status);

            if (response?.success) {
                setUsers((current) =>
                    current.map((item) =>
                        getId(item) === userId ? { ...item, status } : item
                    )
                );

                setSelectedUser((current) =>
                    current && getId(current) === userId
                        ? { ...current, status }
                        : current
                );

                setToast(response.message || "User status updated successfully.");
                await loadDashboard(false);
            }
        } catch (err) {
            setToast(getErrorMessage(err, "Unable to update user status."));
        }
    };

    // -------------------------------------------------
    // FILTERED DATA
    // -------------------------------------------------

    const filteredUsers = useMemo(() => {
        const search = userSearch.trim().toLowerCase();

        return users.filter((user) => {
            const matchesSearch =
                !search ||
                [user.name, user.email, user.mobile]
                    .filter(Boolean)
                    .some((value) => String(value).toLowerCase().includes(search));

            const matchesStatus =
                userStatusFilter === "all" || user.status === userStatusFilter;

            return matchesSearch && matchesStatus;
        });
    }, [users, userSearch, userStatusFilter]);

    const filteredJourneys = useMemo(() => {
        const search = journeySearch.trim().toLowerCase();

        return journeys.filter((journey) => {
            const searchable = [
                journey.passengerName,
                journey.user?.name,
                journey.user?.email,
                journey.trainNumber,
                journey.trainName,
                journey.fromStation,
                journey.fromStationCode,
                journey.toStation,
                journey.toStationCode,
                journey.seatClass,
                journey.coach,
                journey.seatNumber,
            ].filter(Boolean).join(" ").toLowerCase();

            const matchesSearch = !search || searchable.includes(search);
            const matchesStatus =
                journeyStatusFilter === "all" ||
                journey.status === journeyStatusFilter;

            return matchesSearch && matchesStatus;
        });
    }, [journeys, journeySearch, journeyStatusFilter]);

    const filteredRequests = useMemo(() => {
        const search = requestSearch.trim().toLowerCase();

        return exchangeRequests.filter((request) => {
            const searchable = [
                request.requester?.name,
                request.requester?.email,
                request.receiver?.name,
                request.receiver?.email,
                request.requesterJourney?.trainNumber,
                request.receiverJourney?.trainNumber,
            ].filter(Boolean).join(" ").toLowerCase();

            const matchesSearch = !search || searchable.includes(search);
            const matchesStatus =
                requestStatusFilter === "all" ||
                request.status === requestStatusFilter;

            return matchesSearch && matchesStatus;
        });
    }, [exchangeRequests, requestSearch, requestStatusFilter]);

    // -------------------------------------------------
    // DASHBOARD STATS
    // -------------------------------------------------

    const totalUsers = getStat(stats, "totalUsers", "users", "total");
    const activeUsers = getStat(stats, "activeUsers", "users", "active");
    const suspendedUsers = getStat(stats, "suspendedUsers", "users", "suspended");

    const totalJourneys = getStat(stats, "totalJourneys", "journeys", "total");
    const activeJourneys = getStat(stats, "activeJourneys", "journeys", "active");
    const exchangedJourneys = getStat(stats, "exchangedJourneys", "journeys", "exchanged");

    const totalRequests = getStat(
        stats, "totalExchangeRequests", "exchangeRequests", "total"
    );
    const pendingRequests = getStat(
        stats, "pendingRequests", "exchangeRequests", "pending"
    );
    const acceptedRequests = getStat(
        stats, "acceptedRequests", "exchangeRequests", "accepted"
    );

    const recentUsers = safeArray(overview.recentUsers || overview.users);
    const recentJourneys = safeArray(overview.recentJourneys || overview.journeys);
    const recentRequests = safeArray(
        overview.recentRequests || overview.exchangeRequests
    );

    if (loading) {
        return (
            <div className="admin-dashboard-page">
                <div className="admin-full-loader">
                    <div className="admin-loader-spinner" />
                    <h3>Loading RailSwap Admin</h3>
                    <p>Please wait while we prepare your dashboard.</p>
                </div>
            </div>
        );
    }

    return (
        <div className="admin-dashboard-page">
            <aside className="admin-sidebar">
                <div className="admin-brand">
                    <div className="admin-brand-icon">
                        <Icon icon={TrainFrontIcon} size={27} />
                    </div>
                    <div>
                        <h2>RailSwap</h2>
                        <span>Admin Console</span>
                    </div>
                </div>

                <div className="admin-profile-mini">
                    <div className="admin-avatar">
                        {(admin?.name || "A").charAt(0).toUpperCase()}
                    </div>
                    <div className="admin-profile-info">
                        <strong>{admin?.name || "Administrator"}</strong>
                        <span>{admin?.role || "Admin"}</span>
                    </div>
                </div>

                <button type="button" className="admin-nav-button" onClick={() => navigate("/admin/pnr-reviews")} style={{margin:"12px 14px",width:"calc(100% - 28px)"}}>PNR Verification Queue</button>
                <div className="admin-nav-label">MAIN MENU</div>

                <nav className="admin-sidebar-nav">
                    <AdminNavButton
                        active={activeSection === "overview"}
                        onClick={() => handleSectionChange("overview")}
                        icon={Calendar01Icon}
                        label="Overview"
                    />
                    <AdminNavButton
                        active={activeSection === "users"}
                        onClick={() => handleSectionChange("users")}
                        icon={UserCircleIcon}
                        label="Users"
                    />
                    <AdminNavButton
                        active={activeSection === "journeys"}
                        onClick={() => handleSectionChange("journeys")}
                        icon={TrainFrontIcon}
                        label="Journeys"
                    />
                    <AdminNavButton
                        active={activeSection === "requests"}
                        onClick={() => handleSectionChange("requests")}
                        icon={ArrowLeftRightIcon}
                        label="Exchange Requests"
                    />
                    <AdminNavButton
                        active={activeSection === "journey-support"}
                        onClick={() => handleSectionChange("journey-support")}
                        icon={Ticket01Icon}
                        label="Journey Support"
                    />
                    <AdminNavButton
                        active={activeSection === "disputes"}
                        onClick={() => handleSectionChange("disputes")}
                        icon={Shield01Icon}
                        label="Disputes & Reports"
                    />
                    <AdminNavButton
                        active={activeSection === "broadcast"}
                        onClick={() => handleSectionChange("broadcast")}
                        icon={Mail01Icon}
                        label="Broadcast Notice"
                    />
                </nav>

                <div className="admin-sidebar-bottom">
                    <div className="admin-security-note">
                        <Icon icon={Shield01Icon} size={20} />
                        <div>
                            <strong>Secure Admin</strong>
                            <span>Protected workspace</span>
                        </div>
                    </div>

                    <button className="admin-logout-button" onClick={logout}>
                        <Icon icon={Cancel01Icon} size={19} />
                        <span>Logout</span>
                    </button>
                </div>
            </aside>

            <main className="admin-main">
                <header className="admin-topbar">
                    <div>
                        <div className="admin-eyebrow">RAILSWAP / ADMIN</div>
                        <h1>
                            {activeSection === "overview" && "Dashboard Overview"}
                            {activeSection === "users" && "User Management"}
                            {activeSection === "journeys" && "Journey Management"}
                            {activeSection === "requests" && "Exchange Requests"}
                            {activeSection === "journey-support" && "Journey Support Requests"}
                            {activeSection === "disputes" && "Disputes & Reports"}
                            {activeSection === "broadcast" && "Broadcast Notice"}
                        </h1>
                        <p>Monitor and manage your RailSwap platform.</p>
                    </div>

                    <button
                        className="admin-refresh-button"
                        onClick={handleRefresh}
                        disabled={sectionLoading}
                    >
                        <Icon icon={RefreshIcon} size={18} />
                        Refresh
                    </button>
                </header>

                {error && (
                    <div className="admin-error-banner">
                        <span>{error}</span>
                        <button onClick={() => setError("")}>×</button>
                    </div>
                )}

                {activeSection === "overview" && (
                    <Overview
                        totalUsers={totalUsers}
                        activeUsers={activeUsers}
                        suspendedUsers={suspendedUsers}
                        totalJourneys={totalJourneys}
                        activeJourneys={activeJourneys}
                        exchangedJourneys={exchangedJourneys}
                        totalRequests={totalRequests}
                        pendingRequests={pendingRequests}
                        acceptedRequests={acceptedRequests}
                        recentUsers={recentUsers}
                        recentJourneys={recentJourneys}
                        recentRequests={recentRequests}
                        onUsers={() => handleSectionChange("users")}
                        onJourneys={() => handleSectionChange("journeys")}
                        onRequests={() => handleSectionChange("requests")}
                    />
                )}

                {activeSection === "users" && (
                    <UsersSection
                        users={filteredUsers}
                        loading={sectionLoading}
                        search={userSearch}
                        setSearch={setUserSearch}
                        statusFilter={userStatusFilter}
                        setStatusFilter={setUserStatusFilter}
                        onView={setSelectedUser}
                        onStatusChange={handleUserStatus}
                    />
                )}

                {activeSection === "journeys" && (
                    <JourneysSection
                        journeys={filteredJourneys}
                        loading={sectionLoading}
                        search={journeySearch}
                        setSearch={setJourneySearch}
                        statusFilter={journeyStatusFilter}
                        setStatusFilter={setJourneyStatusFilter}
                        onView={setSelectedJourney}
                    />
                )}

                {activeSection === "requests" && (
                    <ExchangeRequestsSection
                        requests={filteredRequests}
                        loading={sectionLoading}
                        search={requestSearch}
                        setSearch={setRequestSearch}
                        statusFilter={requestStatusFilter}
                        setStatusFilter={setRequestStatusFilter}
                        onView={setSelectedRequest}
                        onCancel={handleAdminCancelRequest}
                    />
                )}

                {activeSection === "journey-support" && (
                    <section className="admin-section-card journey-support-admin">
                        <div className="admin-section-heading"><div><h2>Journey Request Management</h2><p>Review cancellation, correction, verification and technical support requests.</p></div></div>
                        {sectionLoading ? <p>Loading requests…</p> : journeySupportRequests.length === 0 ? <p>No journey support requests found.</p> : journeySupportRequests.map((request) => (
                            <article key={request._id} className="journey-support-admin-card">
                                <div className="journey-support-admin-top"><div><strong>{String(request.type || "request").replaceAll("_", " ").replace(/^\w/, c => c.toUpperCase())}</strong><small>{request.user?.name || "User"} · {request.user?.email || ""} · {formatDateTime(request.createdAt)}</small></div><span className={`journey-request-status ${request.status}`}>{normalizeStatus(request.status)}</span></div>
                                {request.journey && <p><b>Journey:</b> {request.journey.trainName} ({request.journey.trainNumber}) · {formatDate(request.journey.journeyDate)} · {request.journey.fromStation} → {request.journey.toStation}</p>}
                                {request.subject && <p><b>Subject:</b> {request.subject}</p>}
                                <p>{request.reason}</p>
                                {request.adminNote && <p className="journey-request-admin-note"><b>Previous admin note:</b> {request.adminNote}</p>}
                                {!['resolved','rejected','withdrawn'].includes(request.status) && <div className="journey-support-admin-actions"><button onClick={() => reviewJourneySupportRequest(request, "in_review")}>Mark In Review</button><button onClick={() => reviewJourneySupportRequest(request, "resolved")}>Resolve</button><button onClick={() => reviewJourneySupportRequest(request, "rejected")}>Reject</button></div>}
                            </article>
                        ))}
                    </section>
                )}

                {activeSection === "disputes" && (
                    <section className="admin-section-card">
                        <div className="admin-section-heading"><div><h2>SeatSwap Reports</h2><p>Review user-submitted reports and close resolved cases.</p></div></div>
                        {sectionLoading ? <p>Loading reports…</p> : reports.length === 0 ? <p>No open reports. All clear.</p> : reports.map((report) => (
                            <article key={report._id} style={{ border: "1px solid #e2e8f0", borderRadius: 12, padding: 16, margin: "12px 0", background: "#fff" }}>
                                <strong>{report.reason || "User report"}</strong>
                                <p>{report.description || report.message || "No additional description provided."}</p>
                                <p><small>Reporter: {report.reporter?.name || "Unknown"} · Reported user: {report.reportedUser?.name || "Unknown"} · {formatDateTime(report.createdAt)}</small></p>
                                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                                    <button onClick={() => handleReportStatus(report, "reviewed")}>Mark reviewed</button>
                                    <button onClick={() => handleReportStatus(report, "closed")}>Close report</button>
                                </div>
                            </article>
                        ))}
                    </section>
                )}
                {activeSection === "broadcast" && <BroadcastSection />}
            </main>

            {selectedUser && (
                <UserDetailsModal
                    user={selectedUser}
                    onClose={() => setSelectedUser(null)}
                    onStatusChange={handleUserStatus}
                />
            )}

            {selectedJourney && (
                <JourneyDetailsModal
                    journey={selectedJourney}
                    onClose={() => setSelectedJourney(null)}
                />
            )}

            {selectedRequest && (
                <ExchangeRequestDetailsModal
                    request={selectedRequest}
                    onClose={() => setSelectedRequest(null)}
                />
            )}

            {toast && (
                <div className="admin-toast">
                    <Icon icon={CheckmarkCircle01Icon} size={19} />
                    {toast}
                </div>
            )}
        </div>
    );
}

// -----------------------------------------------------
// NAVIGATION
// -----------------------------------------------------

function AdminNavButton({ active, onClick, icon, label }) {
    return (
        <button
            type="button"
            className={`admin-nav-button ${active ? "active" : ""}`}
            onClick={onClick}
        >
            <Icon icon={icon} size={20} />
            <span>{label}</span>
            {active && <span className="admin-nav-active-dot" />}
        </button>
    );
}

// -----------------------------------------------------
// OVERVIEW
// -----------------------------------------------------

function Overview({
    totalUsers,
    activeUsers,
    suspendedUsers,
    totalJourneys,
    activeJourneys,
    exchangedJourneys,
    totalRequests,
    pendingRequests,
    acceptedRequests,
    recentUsers,
    recentJourneys,
    recentRequests,
    onUsers,
    onJourneys,
    onRequests,
}) {
    return (
        <div className="admin-content">
            <div className="admin-welcome-card">
                <div>
                    <span className="admin-welcome-tag">PLATFORM OVERVIEW</span>
                    <h2>Welcome to RailSwap Admin</h2>
                    <p>Here is what's happening across your platform.</p>
                </div>
                <div className="admin-welcome-icon">
                    <Icon icon={TrainFrontIcon} size={54} />
                </div>
            </div>

            <div className="admin-stats-grid">
                <StatCard icon={UserCircleIcon} label="Total Users" value={totalUsers} detail={`${activeUsers} active`} />
                <StatCard icon={CheckmarkCircle01Icon} label="Active Users" value={activeUsers} detail={`${suspendedUsers} suspended`} />
                <StatCard icon={TrainFrontIcon} label="Total Journeys" value={totalJourneys} detail={`${activeJourneys} active`} />
                <StatCard icon={Ticket01Icon} label="Exchanged Journeys" value={exchangedJourneys} detail="Successful exchanges" />
                <StatCard icon={ArrowLeftRightIcon} label="Total Requests" value={totalRequests} detail={`${pendingRequests} pending`} />
                <StatCard icon={CheckmarkCircle01Icon} label="Accepted Requests" value={acceptedRequests} detail="Accepted requests" />
            </div>

            <div className="admin-overview-grid">
                <SectionPanel
                    title="Recent Users"
                    subtitle="Latest registered accounts"
                    action={<ViewAllButton onClick={onUsers} />}
                >
                    {recentUsers.length === 0 ? (
                        <EmptyState title="No users yet" message="Registered users will appear here." />
                    ) : (
                        <div className="admin-recent-list">
                            {recentUsers.map((user, index) => (
                                <div className="admin-recent-item" key={getId(user) || index}>
                                    <div className="admin-recent-avatar">
                                        {(user.name || "U").charAt(0).toUpperCase()}
                                    </div>
                                    <div className="admin-recent-info">
                                        <strong>{user.name || "Unknown User"}</strong>
                                        <span>{user.email || "—"}</span>
                                    </div>
                                    <StatusBadge status={user.status} />
                                </div>
                            ))}
                        </div>
                    )}
                </SectionPanel>

                <SectionPanel
                    title="Recent Journeys"
                    subtitle="Latest published journeys"
                    action={<ViewAllButton onClick={onJourneys} />}
                >
                    {recentJourneys.length === 0 ? (
                        <EmptyState title="No journeys yet" message="Published journeys will appear here." />
                    ) : (
                        <div className="admin-recent-list">
                            {recentJourneys.map((journey, index) => (
                                <div className="admin-recent-item" key={getId(journey) || index}>
                                    <div className="admin-recent-icon">
                                        <Icon icon={TrainFrontIcon} size={20} />
                                    </div>
                                    <div className="admin-recent-info">
                                        <strong>{journey.trainNumber || "Train"}</strong>
                                        <span>{journey.fromStation || "—"} → {journey.toStation || "—"}</span>
                                    </div>
                                    <span className="admin-date-text">{formatDate(journey.journeyDate)}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </SectionPanel>
            </div>

            <SectionPanel
                title="Recent Exchange Requests"
                subtitle="Latest exchange activity"
                action={<ViewAllButton onClick={onRequests} />}
            >
                {recentRequests.length === 0 ? (
                    <EmptyState title="No requests yet" message="Exchange requests will appear here." />
                ) : (
                    <div className="admin-table-wrapper">
                        <table className="admin-table">
                            <thead>
                                <tr>
                                    <th>Requester</th>
                                    <th>Receiver</th>
                                    <th>Train</th>
                                    <th>Status</th>
                                    <th>Created</th>
                                </tr>
                            </thead>
                            <tbody>
                                {recentRequests.map((request, index) => (
                                    <tr key={getId(request) || index}>
                                        <td>{request.requester?.name || "—"}</td>
                                        <td>{request.receiver?.name || "—"}</td>
                                        <td>{request.requesterJourney?.trainNumber || "—"}</td>
                                        <td><StatusBadge status={request.status} /></td>
                                        <td>{formatDate(request.createdAt)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </SectionPanel>
        </div>
    );
}

// -----------------------------------------------------
// USERS
// -----------------------------------------------------

function UsersSection({
    users,
    loading,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    onView,
    onStatusChange,
}) {
    return (
        <div className="admin-content">
            <SectionPanel title="All Users" subtitle={`${users.length} users found`}>
                <div className="admin-filters">
                    <SearchBox value={search} onChange={setSearch} placeholder="Search name, email or mobile..." />
                    <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                        <option value="all">All Status</option>
                        <option value="active">Active</option>
                        <option value="suspended">Suspended</option>
                        <option value="blocked">Blocked</option>
                    </select>
                </div>

                {loading ? <LoadingText text="Loading users..." /> :
                    users.length === 0 ? <EmptyState title="No users found" message="Try another search or status filter." /> : (
                        <div className="admin-table-wrapper">
                            <table className="admin-table">
                                <thead>
                                    <tr>
                                        <th>User</th>
                                        <th>Mobile</th>
                                        <th>Status</th>
                                        <th>Email Verification</th>
                                        <th>Joined</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {users.map((user) => (
                                        <tr key={getId(user)}>
                                            <td>
                                                <div className="admin-user-cell">
                                                    <div className="admin-table-avatar">
                                                        {(user.name || "U").charAt(0).toUpperCase()}
                                                    </div>
                                                    <div>
                                                        <strong>{user.name || "—"}</strong>
                                                        <span>{user.email || "—"}</span>
                                                    </div>
                                                </div>
                                            </td>
                                            <td>{user.mobile || "—"}</td>
                                            <td><StatusBadge status={user.status} /></td>
                                            <td>
                                                <span className={user.isEmailVerified ? "admin-verified" : "admin-unverified"}>
                                                    {user.isEmailVerified ? "Verified" : "Not verified"}
                                                </span>
                                            </td>
                                            <td>{formatDate(user.createdAt)}</td>
                                            <td>
                                                <div className="admin-action-group">
                                                    <button className="admin-btn admin-btn-secondary admin-btn-small" onClick={() => onView(user)}>View</button>
                                                    {user.status !== "active" && (
                                                        <button className="admin-btn admin-btn-success admin-btn-small" onClick={() => onStatusChange(user, "active")}>Activate</button>
                                                    )}
                                                    {user.status !== "suspended" && (
                                                        <button className="admin-btn admin-btn-warning admin-btn-small" onClick={() => onStatusChange(user, "suspended")}>Suspend</button>
                                                    )}
                                                    {user.status !== "blocked" && (
                                                        <button className="admin-btn admin-btn-danger admin-btn-small" onClick={() => onStatusChange(user, "blocked")}>Block</button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
            </SectionPanel>
        </div>
    );
}

// -----------------------------------------------------
// JOURNEYS
// -----------------------------------------------------

function JourneysSection({
    journeys,
    loading,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    onView,
}) {
    return (
        <div className="admin-content">
            <SectionPanel title="All Journeys" subtitle={`${journeys.length} journeys found`}>
                <div className="admin-filters">
                    <SearchBox value={search} onChange={setSearch} placeholder="Search train, passenger, route or seat..." />
                    <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                        <option value="all">All Journey Status</option>
                        <option value="active">Active</option>
                        <option value="exchange_requested">Exchange Requested</option>
                        <option value="exchanged">Exchanged</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                    </select>
                </div>

                {loading ? <LoadingText text="Loading journeys..." /> :
                    journeys.length === 0 ? <EmptyState title="No journeys found" message="Try another search or status filter." /> : (
                        <div className="admin-table-wrapper">
                            <table className="admin-table">
                                <thead>
                                    <tr>
                                        <th>Passenger</th>
                                        <th>Train</th>
                                        <th>Date</th>
                                        <th>Route</th>
                                        <th>Class</th>
                                        <th>Seat</th>
                                        <th>Booking</th>
                                        <th>Exchange</th>
                                        <th>Action</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {journeys.map((journey) => (
                                        <tr key={getId(journey)}>
                                            <td>
                                                <strong>{journey.passengerName || journey.user?.name || "—"}</strong>
                                                <span className="admin-table-subtext">{journey.user?.email || ""}</span>
                                            </td>
                                            <td>
                                                <strong>{journey.trainNumber || "—"}</strong>
                                                <span className="admin-table-subtext">{journey.trainName || "—"}</span>
                                            </td>
                                            <td>{formatDate(journey.journeyDate)}</td>
                                            <td>
                                                <div className="admin-route">
                                                    {journey.fromStation || journey.fromStationCode || "—"}
                                                    <span>→</span>
                                                    {journey.toStation || journey.toStationCode || "—"}
                                                </div>
                                            </td>
                                            <td><span className="admin-class-badge">{journey.seatClass || "—"}</span></td>
                                            <td>
                                                <strong>{journey.coach || "—"} / {journey.seatNumber || "—"}</strong>
                                                <span className="admin-table-subtext">{journey.berthType || ""}</span>
                                            </td>
                                            <td><StatusBadge status={journey.bookingStatus} /></td>
                                            <td>
                                                <StatusBadge status={journey.status} />
                                                <span className="admin-table-subtext">
                                                    {journey.exchangeAllowed ? "Exchange enabled" : "Exchange disabled"}
                                                </span>
                                            </td>
                                            <td>
                                                <button className="admin-btn admin-btn-secondary admin-btn-small" onClick={() => onView(journey)}>View</button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
            </SectionPanel>
        </div>
    );
}

// -----------------------------------------------------
// EXCHANGE REQUESTS
// -----------------------------------------------------

function ExchangeRequestsSection({
    requests,
    loading,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    onView,
    onCancel,
}) {
    return (
        <div className="admin-content">
            <SectionPanel title="Exchange Requests" subtitle={`${requests.length} requests found`}>
                <div className="admin-filters">
                    <SearchBox value={search} onChange={setSearch} placeholder="Search requester, receiver or train..." />
                    <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                        <option value="all">All Request Status</option>
                        <option value="pending">Pending</option>
                        <option value="accepted">Accepted</option>
                        <option value="rejected">Rejected</option>
                        <option value="cancelled">Cancelled</option>
                        <option value="completed">Completed</option>
                        <option value="expired">Expired</option>
                    </select>
                </div>

                {loading ? <LoadingText text="Loading exchange requests..." /> :
                    requests.length === 0 ? <EmptyState title="No exchange requests" message="Exchange requests will appear here." /> : (
                        <div className="admin-table-wrapper">
                            <table className="admin-table">
                                <thead>
                                    <tr>
                                        <th>Requester</th>
                                        <th>Receiver</th>
                                        <th>Train</th>
                                        <th>Journey</th>
                                        <th>Status</th>
                                        <th>Created</th>
                                        <th>Action</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {requests.map((request) => (
                                        <tr key={getId(request)}>
                                            <td>
                                                <strong>{request.requester?.name || "—"}</strong>
                                                <span className="admin-table-subtext">{request.requester?.email || ""}</span>
                                            </td>
                                            <td>
                                                <strong>{request.receiver?.name || "—"}</strong>
                                                <span className="admin-table-subtext">{request.receiver?.email || ""}</span>
                                            </td>
                                            <td>{request.requesterJourney?.trainNumber || "—"}</td>
                                            <td>
                                                {request.requesterJourney?.fromStation || "—"}
                                                <span className="admin-table-subtext">
                                                    → {request.requesterJourney?.toStation || "—"}
                                                </span>
                                            </td>
                                            <td><StatusBadge status={request.status} /></td>
                                            <td>{formatDate(request.createdAt)}</td>
                                            <td>
                                                <div className="admin-action-group">
                                                    <button className="admin-btn admin-btn-secondary admin-btn-small" onClick={() => onView(request)}>View</button>
                                                    {request.status === "pending" && (
                                                        <button className="admin-btn admin-btn-danger admin-btn-small" onClick={() => onCancel(request)}>Cancel</button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
            </SectionPanel>
        </div>
    );
}

// -----------------------------------------------------
// MODALS
// -----------------------------------------------------

function UserDetailsModal({ user, onClose, onStatusChange }) {
    return (
        <Modal title="User Details" subtitle="Account information" onClose={onClose}>
            <div className="admin-modal-profile">
                <div className="admin-large-avatar">{(user.name || "U").charAt(0).toUpperCase()}</div>
                <div>
                    <h3>{user.name || "Unknown User"}</h3>
                    <p>{user.email || "—"}</p>
                    <StatusBadge status={user.status} />
                </div>
            </div>

            <div className="admin-detail-grid">
                <DetailItem label="Full Name" value={user.name} />
                <DetailItem label="Email" value={user.email} />
                <DetailItem label="Mobile" value={user.mobile} />
                <DetailItem label="Role" value={user.role} />
                <DetailItem label="Account Status" value={<StatusBadge status={user.status} />} />
                <DetailItem label="Email Verification" value={user.isEmailVerified ? "Verified" : "Not verified"} />
                <DetailItem label="Mobile Verification" value={user.isMobileVerified ? "Verified" : "Not verified"} />
                <DetailItem label="Joined" value={formatDateTime(user.createdAt)} />
            </div>

            <div className="admin-modal-footer">
                {user.status !== "active" && <button className="admin-btn admin-btn-success" onClick={() => onStatusChange(user, "active")}>Activate</button>}
                {user.status !== "suspended" && <button className="admin-btn admin-btn-warning" onClick={() => onStatusChange(user, "suspended")}>Suspend</button>}
                {user.status !== "blocked" && <button className="admin-btn admin-btn-danger" onClick={() => onStatusChange(user, "blocked")}>Block</button>}
                <button className="admin-btn admin-btn-secondary" onClick={onClose}>Close</button>
            </div>
        </Modal>
    );
}

function JourneyDetailsModal({ journey, onClose }) {
    const routeStations = safeArray(journey.routeStations).slice().sort(
        (a, b) => Number(a.sequence || 0) - Number(b.sequence || 0)
    );

    return (
        <Modal title="Journey Details" subtitle={`${journey.trainNumber || "Train"} · ${journey.trainName || "—"}`} onClose={onClose} wide>
            <div className="admin-detail-grid">
                <DetailItem label="Passenger" value={journey.passengerName || journey.user?.name} />
                <DetailItem label="Passenger Email" value={journey.user?.email} />
                <DetailItem label="Train Number" value={journey.trainNumber} />
                <DetailItem label="Train Name" value={journey.trainName} />
                <DetailItem label="Journey Date" value={formatDate(journey.journeyDate)} />
                <DetailItem label="From" value={journey.fromStation || journey.fromStationCode} />
                <DetailItem label="To" value={journey.toStation || journey.toStationCode} />
                <DetailItem label="Class" value={journey.seatClass} />
                <DetailItem label="Coach" value={journey.coach} />
                <DetailItem label="Seat Number" value={journey.seatNumber} />
                <DetailItem label="Berth Type" value={journey.berthType} />
                <DetailItem label="Booking Status" value={<StatusBadge status={journey.bookingStatus} />} />
                <DetailItem label="Journey Status" value={<StatusBadge status={journey.status} />} />
                <DetailItem label="Seat Preference" value={journey.seatPreference || "ANY"} />
                <DetailItem label="Exchange Allowed" value={journey.exchangeAllowed ? "Yes" : "No"} />
                <DetailItem label="PNR Verification" value={journey.pnrVerified ? "Verified" : "Not verified"} />
                <DetailItem label="Published" value={formatDateTime(journey.createdAt)} />
            </div>

            {routeStations.length > 0 && (
                <div className="admin-detail-section">
                    <h3>Route Stations</h3>
                    <div className="admin-route-list">
                        {routeStations.map((station, index) => (
                            <div className="admin-route-station" key={`${station.code || "station"}-${index}`}>
                                <span className="admin-route-number">{station.sequence || index + 1}</span>
                                <div>
                                    <strong>{station.name || "—"}</strong>
                                    <span>{station.code || ""}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {journey.message && (
                <div className="admin-detail-section">
                    <h3>Passenger Message</h3>
                    <div className="admin-message-box">{journey.message}</div>
                </div>
            )}

            <div className="admin-modal-footer">
                <button className="admin-btn admin-btn-secondary" onClick={onClose}>Close</button>
            </div>
        </Modal>
    );
}

function ExchangeRequestDetailsModal({ request, onClose }) {
    return (
        <Modal title="Exchange Request" subtitle={`Request ID: ${getId(request)}`} onClose={onClose} wide>
            <div className="admin-request-status-header">
                <span>Request Status</span>
                <StatusBadge status={request.status} />
            </div>

            <div className="admin-exchange-grid">
                <ExchangeJourneyCard title="Requester" user={request.requester} journey={request.requesterJourney} />
                <div className="admin-exchange-arrow">
                    <Icon icon={ArrowLeftRightIcon} size={28} />
                </div>
                <ExchangeJourneyCard title="Receiver" user={request.receiver} journey={request.receiverJourney} />
            </div>

            {request.message && (
                <div className="admin-detail-section">
                    <h3>Request Message</h3>
                    <div className="admin-message-box">{request.message}</div>
                </div>
            )}

            <div className="admin-detail-grid">
                <DetailItem label="Created" value={formatDateTime(request.createdAt)} />
                <DetailItem label="Responded" value={request.respondedAt ? formatDateTime(request.respondedAt) : "Not responded"} />
                <DetailItem label="Expires At" value={request.expiresAt ? formatDateTime(request.expiresAt) : "—"} />
            </div>

            <div className="admin-modal-footer">
                <button className="admin-btn admin-btn-secondary" onClick={onClose}>Close</button>
            </div>
        </Modal>
    );
}

function ExchangeJourneyCard({ title, user, journey }) {
    return (
        <div className="admin-exchange-card">
            <div className="admin-exchange-card-title">
                <span>{title}</span>
                <strong>{user?.name || "Unknown User"}</strong>
            </div>
            <div className="admin-exchange-user-email">{user?.email || "—"}</div>
            <div className="admin-exchange-train">
                <strong>{journey?.trainNumber || "—"}</strong>
                <span>{journey?.trainName || "—"}</span>
            </div>
            <div className="admin-exchange-route">
                {journey?.fromStation || journey?.fromStationCode || "—"}
                <span>→</span>
                {journey?.toStation || journey?.toStationCode || "—"}
            </div>
            <div className="admin-exchange-details">
                <span>Date<strong>{formatDate(journey?.journeyDate)}</strong></span>
                <span>Class<strong>{journey?.seatClass || "—"}</strong></span>
                <span>Seat<strong>{journey?.coach || "—"} / {journey?.seatNumber || "—"}</strong></span>
            </div>
            <StatusBadge status={journey?.status} />
        </div>
    );
}

function Modal({ title, subtitle, onClose, wide = false, children }) {
    return (
        <div className="admin-modal-overlay" onMouseDown={onClose}>
            <div
                className={`admin-modal ${wide ? "admin-modal-wide" : ""}`}
                onMouseDown={(event) => event.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-label={title}
            >
                <div className="admin-modal-header">
                    <div>
                        <h2>{title}</h2>
                        <p>{subtitle}</p>
                    </div>
                    <button className="admin-modal-close" onClick={onClose} aria-label="Close">×</button>
                </div>
                <div className="admin-modal-body">{children}</div>
            </div>
        </div>
    );
}

// -----------------------------------------------------
// SHARED UI COMPONENTS
// -----------------------------------------------------

function StatCard({ icon, label, value, detail }) {
    return (
        <div className="admin-stat-card">
            <div className="admin-stat-icon"><Icon icon={icon} size={23} /></div>
            <div className="admin-stat-content">
                <span>{label}</span>
                <strong>{normalizeNumber(value).toLocaleString("en-IN")}</strong>
                <small>{detail}</small>
            </div>
        </div>
    );
}

function SectionPanel({ title, subtitle, action, children }) {
    return (
        <section className="admin-section-panel">
            <div className="admin-section-header">
                <div>
                    <h2>{title}</h2>
                    {subtitle && <p>{subtitle}</p>}
                </div>
                {action}
            </div>
            <div className="admin-section-body">{children}</div>
        </section>
    );
}

function SearchBox({ value, onChange, placeholder }) {
    return (
        <div className="admin-search">
            <Icon icon={Search01Icon} size={19} />
            <input
                type="search"
                value={value}
                onChange={(event) => onChange(event.target.value)}
                placeholder={placeholder}
            />
        </div>
    );
}

function ViewAllButton({ onClick }) {
    return (
        <button className="admin-link-button" onClick={onClick}>
            View all <Icon icon={ArrowRight01Icon} size={16} />
        </button>
    );
}

function StatusBadge({ status }) {
    const value = String(status || "unknown").toLowerCase().replaceAll(" ", "_");
    return (
        <span className={`admin-status-badge admin-status-${value}`}>
            {normalizeStatus(status)}
        </span>
    );
}

function DetailItem({ label, value }) {
    return (
        <div className="admin-detail-item">
            <span>{label}</span>
            <strong>{value ?? "—"}</strong>
        </div>
    );
}

function EmptyState({ title, message }) {
    return (
        <div className="admin-empty-state">
            <div className="admin-empty-icon">
                <Icon icon={Ticket01Icon} size={27} />
            </div>
            <h3>{title}</h3>
            <p>{message}</p>
        </div>
    );
}

function LoadingText({ text }) {
    return (
        <div className="admin-loading">
            <span className="admin-inline-spinner" />
            {text}
        </div>
    );
}


function BroadcastSection() {
    const [title, setTitle] = useState("");
    const [message, setMessage] = useState("");
    const [actionUrl, setActionUrl] = useState("");
    const [sending, setSending] = useState(false);
    const [result, setResult] = useState("");

    const submit = async (event) => {
        event.preventDefault();
        if (!title.trim() || !message.trim() || sending) return;
        if (!window.confirm("Send this notice to ALL active RailSwap users?")) return;
        setSending(true);
        setResult("");
        try {
            const response = await api.sendAdminBroadcast({
                title: title.trim(), message: message.trim(), actionUrl: actionUrl.trim()
            });
            setResult(`${response.message} Delivered to ${response.count || 0} users.`);
            setTitle("");
            setMessage("");
            setActionUrl("");
        } catch (error) {
            setResult(error.message || "Unable to send notice.");
        } finally {
            setSending(false);
        }
    };

    return (
        <section className="admin-content">
            <div className="admin-section-panel admin-broadcast-panel">
                <div className="admin-section-header">
                    <div>
                        <h2>Send notice to all users</h2>
                        <p>One click sends an in-app and real-time notification to every passenger.</p>
                    </div>
                </div>
                <form className="admin-broadcast-form" onSubmit={submit}>
                    <label>Notice title</label>
                    <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} placeholder="e.g. Important RailSwap update" required />
                    <label>Message</label>
                    <textarea value={message} onChange={(e) => setMessage(e.target.value)} maxLength={2000} rows={5} placeholder="Write the announcement for all users..." required />
                    <label>Optional internal link</label>
                    <input value={actionUrl} onChange={(e) => setActionUrl(e.target.value)} placeholder="/my-journeys" />
                    <button className="admin-btn admin-btn-primary" type="submit" disabled={sending || !title.trim() || !message.trim()}>
                        {sending ? "Sending..." : "Send to all users"}
                    </button>
                    {result && <p className="admin-broadcast-result">{result}</p>}
                </form>
            </div>
        </section>
    );
}

export default AdminDashboard;
