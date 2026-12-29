import { useEffect, useState } from "react";
import { createAuthenticatedSocket } from "./services/socket";
import { api } from "./services/api";
import "./App.css";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
  useNavigate,
} from "react-router-dom";

// Components
import Navbar from "./components/Navbar/Navbar";
import Footer from "./components/Footer/Footer";
import VerifyOTP from "./pages/VerifyOTP/VerifyOTP";

// User Pages
import Home from "./pages/Home/Home";
import Login from "./pages/Login/Login";
import Register from "./pages/Register/Register";
import Dashboard from "./pages/Dashboard/Dashboard";
import AddJourney from "./pages/AddJourney/AddJourney";
import MyJourneys from "./pages/MyJourneys/MyJourneys";
import SeatSwap from "./pages/SeatSwap/SeatSwap";
import Chat from "./pages/Chat/Chat";
import Messages from "./pages/Messages/Messages";
import MySwaps from "./pages/MySwaps/MySwaps";
import Notifications from "./pages/Notifications/Notifications";
import MyProfile from "./pages/MyProfile/MyProfile";

// Train Enquiry
import TrainEnquiry from "./pages/TrainEnquiry/TrainEnquiry";
import LiveStation from "./pages/TrainEnquiry/LiveStation";
import SpotYourTrain from "./pages/TrainEnquiry/SpotYourTrain";
import CoachPosition from "./pages/TrainEnquiry/CoachPosition";
import Diverted from "./pages/TrainEnquiry/Diverted";

// Admin
import AdminLogin from "./pages/AdminLogin/AdminLogin";
import AdminDashboard from "./pages/AdminDashboard/AdminDashboard";
import PnrReview from "./pages/AdminDashboard/PnrReview";


function ProtectedRoute({ children }) {
  const location = useLocation();
  const token = localStorage.getItem("token");
  if (!token) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search, message: "Please log in to access this feature." }} />;
  }
  return children;
}

function AdminRoute({ children }) {
  const [state, setState] = useState("checking");
  useEffect(() => {
    let active = true;
    const token = localStorage.getItem("token");
    if (!token) { setState("denied"); return () => { active = false; }; }
    fetch(`${import.meta.env.VITE_API_BASE_URL || "/api"}/admin/profile`, {
      headers: { Authorization: `Bearer ${token}` },
    }).then(async (response) => {
      const data = await response.json().catch(() => ({}));
      if (response.status === 401) throw Object.assign(new Error("Session expired"), { unauthenticated: true });
      if (response.status === 403 || !response.ok || !data?.success || !["admin", "support_admin", "operations_admin", "verification_admin", "super_admin"].includes(data?.admin?.role)) {
        if (active) setState("not-admin");
        return;
      }
      if (active) setState("allowed");
    }).catch((error) => {
      if (error?.unauthenticated) {
        localStorage.removeItem("token");
        localStorage.removeItem("currentUser");
        localStorage.removeItem("adminLoggedIn");
      }
      if (active) setState(error?.unauthenticated ? "denied" : "unavailable");
    });
    return () => { active = false; };
  }, []);
  if (state === "checking") return <div style={{ minHeight: "60vh", display: "grid", placeItems: "center", color: "#334155" }}>Verifying administrator access…</div>;
  if (state === "denied") return <Navigate to="/admin-login" replace state={{ from: "/admin/dashboard" }} />;
  if (state === "not-admin") return <Navigate to="/dashboard" replace />;
  if (state === "unavailable") return <div role="alert" style={{ minHeight: "60vh", display: "grid", placeItems: "center", color: "#334155" }}>Admin access could not be verified. Please check the backend connection and try again.</div>;
  return children;
}

function AppLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const [notificationToast, setNotificationToast] = useState(null);

  // Inactivity timeout: automatically end an authenticated session after 10 minutes.
  useEffect(() => {
    const IDLE_LIMIT_MS = 10 * 60 * 1000;
    let idleTimer;
    const clearSession = (reason = "idle") => {
      localStorage.removeItem("token");
      localStorage.removeItem("currentUser");
      localStorage.removeItem("adminLoggedIn");
      window.dispatchEvent(new Event("authChanged"));
      if (reason === "idle") {
        window.dispatchEvent(new CustomEvent("sessionExpired", { detail: { reason: "idle" } }));
      }
      if (window.location.pathname !== "/" && window.location.pathname !== "/login" && window.location.pathname !== "/register") {
        navigate("/login", { replace: true, state: { sessionExpired: true } });
      }
    };
    const resetTimer = () => {
      window.clearTimeout(idleTimer);
      if (localStorage.getItem("token")) idleTimer = window.setTimeout(() => clearSession("idle"), IDLE_LIMIT_MS);
    };
    const activityEvents = ["pointerdown", "keydown", "scroll", "touchstart", "mousemove"];
    activityEvents.forEach((eventName) => window.addEventListener(eventName, resetTimer, { passive: true }));
    const onStorage = (event) => { if (event.key === "token" && !event.newValue) clearSession("remote"); else resetTimer(); };
    const onAuthExpired = () => clearSession("invalid");
    const validateAccount = async () => {
      const token = localStorage.getItem("token");
      if (!token) return;
      try {
        const response = await fetch(`${import.meta.env.VITE_API_BASE_URL || "/api"}/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.status === 401 || response.status === 403) {
          window.dispatchEvent(new Event("authExpired"));
        }
      } catch {
        // A temporary network issue should not log the user out.
      }
    };
    const accountCheckTimer = window.setInterval(validateAccount, 60 * 1000);
    window.addEventListener("storage", onStorage);
    window.addEventListener("authExpired", onAuthExpired);
    window.addEventListener("authChanged", resetTimer);
    resetTimer();
    return () => {
      window.clearTimeout(idleTimer);
      window.clearInterval(accountCheckTimer);
      activityEvents.forEach((eventName) => window.removeEventListener(eventName, resetTimer));
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("authExpired", onAuthExpired);
      window.removeEventListener("authChanged", resetTimer);
    };
  }, [navigate]);

  useEffect(() => {
    let socket;
    let toastTimer;

    const connectSocket = () => {
      const token = localStorage.getItem("token");
      if (!token) {
        socket?.disconnect();
        socket = null;
        return;
      }
      if (socket?.connected) return;

      socket?.disconnect();
      socket = createAuthenticatedSocket(token);

      socket?.on("connect", () => {
        console.info("RailSwap live notifications connected.");
      });

      socket?.on("notification:new", (notification) => {
        if (!notification?._id) return;

        window.dispatchEvent(
          new CustomEvent("notificationReceived", { detail: notification })
        );

        setNotificationToast({
          id: String(notification._id),
          title: notification.title || "New RailSwap notification",
          message: notification.message || "You have a new update.",
          actionUrl: notification.actionUrl || "",
          createdAt: notification.createdAt || new Date().toISOString(),
        });

        window.clearTimeout(toastTimer);
        toastTimer = window.setTimeout(() => setNotificationToast(null), 7000);

        if ("Notification" in window && Notification.permission === "granted") {
          try {
            new Notification(notification.title || "RailSwap", {
              body: notification.message || "You have a new update.",
            });
          } catch {
            // Browser notifications are optional; the in-app toast remains available.
          }
        }
      });

      socket?.on("connect_error", (error) => {
        console.warn("RailSwap live notifications connection failed:", error.message);
      });
    };

    connectSocket();

    const handleAuthChange = () => {
      socket?.disconnect();
      socket = null;
      connectSocket();
    };

    window.addEventListener("authChanged", handleAuthChange);
    window.addEventListener("storage", handleAuthChange);

    return () => {
      window.clearTimeout(toastTimer);
      window.removeEventListener("authChanged", handleAuthChange);
      window.removeEventListener("storage", handleAuthChange);
      socket?.disconnect();
    };
  }, []);

  const openNotificationToast = async () => {
    if (!notificationToast) return;
    const target = notificationToast.actionUrl;
    setNotificationToast(null);

    if (notificationToast.id) {
      try {
        await api.markNotificationRead(notificationToast.id);
      } catch {
        // Navigation should not be blocked if marking as read fails.
      }
    }

    if (typeof target === "string" && target.startsWith("/") && !target.startsWith("//")) {
      navigate(target);
    } else {
      navigate("/notifications");
    }
  };

  // Admin pages par normal Navbar/Footer nahi dikhega
  const isAdminPage =
    location.pathname === "/admin-login" ||
    location.pathname === "/admin-dashboard" ||
    location.pathname.startsWith("/admin/");

  return (
    <>
      {!isAdminPage && <Navbar />}
      {notificationToast && (
        <div className="rs-live-toast" role="status" aria-live="polite">
          <button
            type="button"
            className="rs-live-toast-main"
            onClick={openNotificationToast}
            aria-label={`Open notification: ${notificationToast.title}`}
          >
            <span className="rs-live-toast-icon" aria-hidden="true"><i className="fa-solid fa-bell" aria-hidden="true" /></span>
            <span className="rs-live-toast-copy">
              <strong>{notificationToast.title}</strong>
              <span>{notificationToast.message}</span>
              <small>View update</small>
            </span>
          </button>
          <button
            type="button"
            className="rs-live-toast-close"
            onClick={() => setNotificationToast(null)}
            aria-label="Dismiss notification"
          >
            ×
          </button>
        </div>
      )}

      <main>
        <Routes>
          {/* =========================
              USER PAGES
          ========================= */}

          <Route
            path="/"
            element={<Home />}
          />
          <Route path="/verify-otp" element={<VerifyOTP />} />
          <Route
            path="/login"
            element={<Login />}
          />

          <Route
            path="/register"
            element={<Register />}
          />

          <Route
            path="/dashboard"
            element={<ProtectedRoute><Dashboard /></ProtectedRoute>}
          />

          <Route
            path="/add-journey"
            element={<ProtectedRoute><AddJourney /></ProtectedRoute>}
          />

          <Route
            path="/my-journeys"
            element={<ProtectedRoute><MyJourneys /></ProtectedRoute>}
          />

          {/* Legacy URLs redirect into the unified SeatSwap workspace. */}
          <Route path="/find-matches" element={<Navigate to="/seat-swap" replace />} />
          <Route path="/exchange-requests" element={<Navigate to="/seat-swap" replace />} />

          <Route path="/seat-swap" element={<ProtectedRoute><SeatSwap /></ProtectedRoute>} />

          <Route path="/chat/seatswap/:proposalId" element={<ProtectedRoute><Chat /></ProtectedRoute>} />
          <Route path="/chat/:requestId" element={<ProtectedRoute><Chat /></ProtectedRoute>} />
          <Route path="/messages" element={<ProtectedRoute><Messages /></ProtectedRoute>} />
          <Route path="/my-swaps" element={<ProtectedRoute><MySwaps /></ProtectedRoute>} />
          <Route path="/notifications" element={<ProtectedRoute><Notifications /></ProtectedRoute>} />
          <Route path="/profile" element={<ProtectedRoute><MyProfile /></ProtectedRoute>} />

          {/* =========================
              TRAIN ENQUIRY
          ========================= */}

          <Route
            path="/train-enquiry"
            element={<ProtectedRoute><TrainEnquiry /></ProtectedRoute>}
          />

          <Route
            path="/train-enquiry/live-station"
            element={<ProtectedRoute><LiveStation /></ProtectedRoute>}
          />

          <Route
            path="/train-enquiry/spot-train"
            element={<ProtectedRoute><SpotYourTrain /></ProtectedRoute>}
          />

          <Route
            path="/train-enquiry/coach-position"
            element={<ProtectedRoute><CoachPosition /></ProtectedRoute>}
          />

          <Route
            path="/train-enquiry/diverted"
            element={<ProtectedRoute><Diverted /></ProtectedRoute>}
          />

          {/* =========================
              ADMIN
          ========================= */}

          <Route
            path="/admin-login"
            element={<AdminLogin />}
          />

          <Route path="/admin/dashboard" element={<AdminRoute><AdminDashboard /></AdminRoute>} />
          <Route path="/admin/pnr-reviews" element={<AdminRoute><PnrReview /></AdminRoute>} />
          <Route path="/admin-dashboard" element={<Navigate to="/admin/dashboard" replace />} />
        </Routes>
      </main>

      {!isAdminPage && <Footer />}
    </>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AppLayout />
    </BrowserRouter>
  );
}

export default App;