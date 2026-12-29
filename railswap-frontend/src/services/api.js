const API_BASE_URL =
    (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/$/, "");


/*
=========================================================
COMMON API REQUEST
=========================================================
*/

const apiRequest = async (
    endpoint,
    options = {}
) => {
    const token =
        localStorage.getItem("token");

    const headers = {
        "Content-Type": "application/json",
        ...(options.headers || {}),
    };

    if (token) {
        headers.Authorization =
            `Bearer ${token}`;
    }

    let response;
    try {
        response = await fetch(
            `${API_BASE_URL}${endpoint}`,
            {
                ...options,
                headers,
            }
        );
    } catch (error) {
        console.error("RailSwap API connection error:", error);
        throw new Error(
            "API fetch failed. Backend se connection nahi ho raha. Backend terminal check karo: npm run dev, MongoDB connection aur port 5000.",
            { cause: error }
        );
    }

    let data;

    try {
        data = await response.json();
    } catch {
        throw new Error(
            "Server returned an invalid response."
        );
    }

    if (!response.ok) {
        if ((response.status === 401 || (response.status === 403 && /^Account is /.test(data.message || ""))) && token && !String(endpoint).startsWith("/auth/login") && !String(endpoint).startsWith("/auth/admin-login")) {
            localStorage.removeItem("token");
            localStorage.removeItem("currentUser");
            localStorage.removeItem("adminLoggedIn");
            window.dispatchEvent(new Event("authExpired"));
            window.dispatchEvent(new Event("authChanged"));
        }
        throw new Error(
            data.message ||
            "Something went wrong."
        );
    }

    return data;
};


export const api = {

    // =====================================================
    // AUTH
    // =====================================================

    register: (userData) =>
        apiRequest(
            "/auth/register",
            {
                method: "POST",
                body: JSON.stringify(
                    userData
                ),
            }
        ),

    verifyOTP: (data) =>
        apiRequest(
            "/auth/verify-otp",
            {
                method: "POST",
                body: JSON.stringify(data),
            }
        ),

    sendOTP: (data) =>
        apiRequest(
            "/auth/send-otp",
            {
                method: "POST",
                body: JSON.stringify(data),
            }
        ),

    login: (credentials) =>
        apiRequest(
            "/auth/login",
            {
                method: "POST",
                body: JSON.stringify(
                    credentials
                ),
            }
        ),

    sendLoginOTP: (data) =>
        apiRequest("/auth/login/send-otp", {
            method: "POST",
            body: JSON.stringify(data),
        }),

    verifyLoginOTP: (data) =>
        apiRequest("/auth/login/verify-otp", {
            method: "POST",
            body: JSON.stringify(data),
        }),

    // =====================================================
    // FORGOT PASSWORD
    // =====================================================

    forgotPassword: (data) =>
        apiRequest(
            "/auth/forgot-password",
            {
                method: "POST",
                body: JSON.stringify(data),
            }
        ),

    resetPassword: (data) =>
        apiRequest(
            "/auth/reset-password",
            {
                method: "POST",
                body: JSON.stringify(data),
            }
        ),

    getMe: () =>
        apiRequest("/auth/me"),


    // =====================================================
    // ADMIN AUTH
    // =====================================================

    adminLogin: (credentials) =>
        apiRequest(
            "/auth/admin-login",
            {
                method: "POST",
                body: JSON.stringify(
                    credentials
                ),
            }
        ),


    // =====================================================
    // ADMIN DASHBOARD
    // =====================================================

    getAdminProfile: () =>
        apiRequest(
            "/admin/profile"
        ),

    getAdminDashboard: () =>
        apiRequest(
            "/admin/dashboard"
        ),

    getAdminOverview: () =>
        apiRequest("/admin/overview"),

    sendAdminBroadcast: (data) =>
        apiRequest("/admin/broadcast", { method: "POST", body: JSON.stringify(data) }),

    cancelAdminExchangeRequest: (id) =>
        apiRequest(`/admin/exchange-requests/${id}/cancel`, { method: "PUT" }),


    // =====================================================
    // ADMIN USERS
    // =====================================================

    getAdminUsers: (
        params = {}
    ) => {
        const query =
            new URLSearchParams(
                params
            ).toString();

        return apiRequest(
            query
                ? `/admin/users?${query}`
                : "/admin/users"
        );
    },

    getAdminUserById: (id) =>
        apiRequest(
            `/admin/users/${id}`
        ),

    getAdminUserJourneys: (id) =>
        apiRequest(
            `/admin/users/${id}/journeys`
        ),

    updateAdminUserStatus: (
        id,
        status
    ) =>
        apiRequest(
            `/admin/users/${id}/status`,
            {
                method: "PUT",
                body: JSON.stringify({
                    status,
                }),
            }
        ),


    // =====================================================
    // ADMIN JOURNEYS
    // =====================================================

    getAdminJourneys: (
        params = {}
    ) => {
        const query =
            new URLSearchParams(
                params
            ).toString();

        return apiRequest(
            query
                ? `/admin/journeys?${query}`
                : "/admin/journeys"
        );
    },


    // =====================================================
    // ADMIN EXCHANGE REQUESTS
    // =====================================================

    verifySwapByTC: (id) => apiRequest(`/admin/exchange-requests/${id}/tc-verify`, { method: "PUT" }),
    getSeatSwapAudit: () => apiRequest("/admin/seat-swap-audit"),
    getAdminSeatSwapReports: (status = "open") => apiRequest(`/admin/seat-swap-reports?status=${encodeURIComponent(status)}`),
    updateAdminSeatSwapReportStatus: (id, status) => apiRequest(`/admin/seat-swap-reports/${id}/status`, { method: "PUT", body: JSON.stringify({ status }) }),
    adminOverrideSwap: (id, reason) => apiRequest(`/admin/exchange-requests/${id}/override`, { method: "PUT", body: JSON.stringify({ reason }) }),

    getAdminExchangeRequests: (
        params = {}
    ) => {
        const query =
            new URLSearchParams(
                params
            ).toString();

        return apiRequest(
            query
                ? `/admin/exchange-requests?${query}`
                : "/admin/exchange-requests"
        );
    },


    // =====================================================
    // PNR VERIFICATION
    // =====================================================

    verifyPNR: (pnr) =>
        apiRequest(
            "/pnr/verify",
            {
                method: "POST",
                body: JSON.stringify({
                    pnr,
                }),
            }
        ),


    // =====================================================
    // JOURNEYS
    // =====================================================

    addJourney: (journeyData) =>
        apiRequest(
            "/journeys",
            {
                method: "POST",
                body: JSON.stringify(
                    journeyData
                ),
            }
        ),

    getMyJourneys: () =>
        apiRequest(
            "/journeys/my"
        ),

    createJourneySupportRequest: (data) => apiRequest("/journeys/support-requests", { method: "POST", body: JSON.stringify(data) }),
    getMyJourneySupportRequests: () => apiRequest("/journeys/support-requests/my"),
    withdrawJourneySupportRequest: (id) => apiRequest(`/journeys/support-requests/${id}/withdraw`, { method: "PUT" }),
    getAdminJourneySupportRequests: (status = "") => apiRequest(`/admin/journey-support-requests${status ? `?status=${encodeURIComponent(status)}` : ""}`),
    reviewAdminJourneySupportRequest: (id, status, adminNote = "") => apiRequest(`/admin/journey-support-requests/${id}/review`, { method: "PUT", body: JSON.stringify({ status, adminNote }) }),

    getJourneyById: (id) =>
        apiRequest(
            `/journeys/${id}`
        ),

    updateJourney: (
        id,
        journeyData
    ) =>
        apiRequest(
            `/journeys/${id}`,
            {
                method: "PUT",
                body: JSON.stringify(
                    journeyData
                ),
            }
        ),

    deleteJourney: (id) =>
        apiRequest(
            `/journeys/${id}`,
            {
                method: "DELETE",
            }
        ),

    disableExchange: (id) =>
        apiRequest(
            `/journeys/${id}/disable-exchange`,
            {
                method: "PUT",
            }
        ),

    findMatches: (
        params
    ) => {
        const query =
            new URLSearchParams(
                params
            ).toString();

        return apiRequest(
            `/journeys/matches?${query}`
        );
    },


    // =====================================================
    // EXCHANGE REQUESTS
    // =====================================================

    sendExchangeRequest: (
        data
    ) =>
        apiRequest(
            "/exchange-requests",
            {
                method: "POST",
                body: JSON.stringify(data),
            }
        ),

    getNotifications: () => apiRequest("/notifications"),

    markNotificationRead: (id) => apiRequest(`/notifications/${id}/read`, { method: "PATCH" }),

    markAllNotificationsRead: () => apiRequest("/notifications/read-all", { method: "PATCH" }),
    deleteAllNotifications: () => apiRequest("/notifications/clear-all", { method: "DELETE" }),

    getReceivedRequests: () =>
        apiRequest(
            "/exchange-requests/received"
        ),

    getSentRequests: () =>
        apiRequest(
            "/exchange-requests/sent"
        ),

    acceptExchangeRequest: (
        id
    ) =>
        apiRequest(
            `/exchange-requests/${id}/accept`,
            {
                method: "PUT",
            }
        ),

    rejectExchangeRequest: (
        id
    ) =>
        apiRequest(
            `/exchange-requests/${id}/reject`,
            {
                method: "PUT",
            }
        ),

    cancelExchangeRequest: (id) =>
        apiRequest(`/exchange-requests/${id}/cancel`, { method: "PUT" }),

    getChatMessages: (requestId) => apiRequest(`/chat/${requestId}/messages`),
    sendChatMessage: (requestId, text, replyTo = null) => apiRequest(`/chat/${requestId}/messages`, { method: "POST", body: JSON.stringify({ text, replyTo }) }),
    getSeatSwapChatMessages: (proposalId) => apiRequest(`/chat/seatswap/${proposalId}/messages`),
    sendSeatSwapChatMessage: (proposalId, text, replyTo = null) => apiRequest(`/chat/seatswap/${proposalId}/messages`, { method: "POST", body: JSON.stringify({ text, replyTo }) }),
    uploadChatAttachments: (conversationId, isSeatSwap, files, text = "", onProgress = () => {}) => {
        const token = localStorage.getItem("token");
        const form = new FormData();
        Array.from(files).forEach((file) => form.append("files", file));
        if (text) form.append("text", text);
        const path = isSeatSwap
            ? `/chat/seatswap/${conversationId}/messages/attachments`
            : `/chat/${conversationId}/messages/attachments`;
        return new Promise((resolve, reject) => {
            const xhr = new XMLHttpRequest();
            xhr.open("POST", `${API_BASE_URL}${path}`);
            if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);
            xhr.upload.onprogress = (event) => {
                if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
            };
            xhr.onload = () => {
                let data = {};
                try { data = JSON.parse(xhr.responseText || "{}"); } catch {}
                if (xhr.status >= 200 && xhr.status < 300) resolve(data);
                else reject(new Error(data.message || "Attachment upload failed."));
            };
            xhr.onerror = () => reject(new Error("Network error while uploading attachment."));
            xhr.onabort = () => reject(new Error("Attachment upload cancelled."));
            xhr.send(form);
        });
    },
    editChatMessage: (conversationId, isSeatSwap, messageId, text) => apiRequest(
        isSeatSwap
            ? `/chat/seatswap/${conversationId}/messages/${messageId}`
            : `/chat/${conversationId}/messages/${messageId}`,
        { method: "PATCH", body: JSON.stringify({ text }) }
    ),
    deleteChatMessage: (conversationId, isSeatSwap, messageId, scope = "everyone") => apiRequest(
        isSeatSwap
            ? `/chat/seatswap/${conversationId}/messages/${messageId}`
            : `/chat/${conversationId}/messages/${messageId}`,
        { method: "DELETE", body: JSON.stringify({ scope }) }
    ),
    reactToChatMessage: (conversationId, isSeatSwap, messageId, key) => apiRequest(
        isSeatSwap
            ? `/chat/seatswap/${conversationId}/messages/${messageId}/reactions`
            : `/chat/${conversationId}/messages/${messageId}/reactions`,
        { method: "POST", body: JSON.stringify({ key }) }
    ),
    forwardChatMessage: (conversationId, isSeatSwap, messageId, targetId, targetType = "request") => apiRequest(
        isSeatSwap
            ? `/chat/seatswap/${conversationId}/messages/${messageId}/forward`
            : `/chat/${conversationId}/messages/${messageId}/forward`,
        { method: "POST", body: JSON.stringify({ targetId, targetType }) }
    ),
    markChatMessageRead: (conversationId, isSeatSwap, messageId) => apiRequest(
        isSeatSwap
            ? `/chat/seatswap/${conversationId}/messages/${messageId}/read`
            : `/chat/${conversationId}/messages/${messageId}/read`,
        { method: "POST" }
    ),
    markChatMessageDelivered: (conversationId, isSeatSwap, messageId) => apiRequest(
        isSeatSwap
            ? `/chat/seatswap/${conversationId}/messages/${messageId}/delivered`
            : `/chat/${conversationId}/messages/${messageId}/delivered`,
        { method: "POST" }
    ),
    getChatAttachmentBlob: async (url) => {
        const token = localStorage.getItem("token");
        const response = await fetch(url.startsWith("http") ? url : `${API_BASE_URL.replace(/\/api$/, "")}${url}`, {
            headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (!response.ok) throw new Error("Unable to open attachment.");
        return response.blob();
    },
    getPendingPnrReviews: () => apiRequest("/admin/pnr-reviews"),
    reviewJourneyPnr: (journeyId, decision, note="") => apiRequest(`/admin/journeys/${journeyId}/pnr-review`, { method:"PUT", body:JSON.stringify({decision,note}) }),


    // =====================================================
    // SEATSWAP
    // =====================================================

    createSeatSwapRequest: (data) =>
        apiRequest("/seat-swap/requests", { method: "POST", body: JSON.stringify(data) }),

    pushSeatSwapRequest: (requestId) =>
        apiRequest(`/seat-swap/requests/${requestId}/push`, { method: "PUT" }),

    searchSeatSwapRequests: (params) => {
        const query = new URLSearchParams(params).toString();
        return apiRequest(`/seat-swap/search?${query}`);
    },

    getSeatSwapDashboard: () => apiRequest("/seat-swap/dashboard"),

    createSwapProposal: (data) =>
        apiRequest("/seat-swap/proposals", { method: "POST", body: JSON.stringify(data) }),

    respondToSwapProposal: (proposalId, action) =>
        apiRequest(`/seat-swap/proposals/${proposalId}/respond`, { method: "PUT", body: JSON.stringify({ action }) }),

    completeSeatSwap: (proposalId) =>
        apiRequest(`/seat-swap/proposals/${proposalId}/complete`, { method: "PUT" }),

    cancelSeatSwapRequest: (requestId) =>
        apiRequest(`/seat-swap/requests/${requestId}/cancel`, { method: "PUT" }),

    reportSeatSwapUser: (data) =>
        apiRequest("/seat-swap/reports", { method: "POST", body: JSON.stringify(data) }),

    // =====================================================
    // RAILWAY ENQUIRY
    // =====================================================

    /*
    -------------------------------------------------------
    LIVE TRAIN STATUS
    -------------------------------------------------------
    */

    getLiveTrain: ({
        trainNumber,
        journeyDate,
    }) => {
        const params =
            new URLSearchParams();

        params.set(
            "trainNumber",
            trainNumber
        );

        if (journeyDate) {
            params.set(
                "journeyDate",
                journeyDate
            );
        }

        return apiRequest(
            `/railway/live-train?${params.toString()}`
        );
    },


    /*
    -------------------------------------------------------
    TRAIN ROUTE
    -------------------------------------------------------
    */

    getTrainRoute: (
        trainNumber
    ) =>
        apiRequest(
            `/railway/train/${encodeURIComponent(
                trainNumber
            )}/route`
        ),


    /*
    -------------------------------------------------------
    LIVE STATION BOARD
    -------------------------------------------------------
    */

    getLiveStation: ({
        stationCode,
        hours = 4,
    }) => {
        const params =
            new URLSearchParams();

        params.set(
            "stationCode",
            stationCode
        );

        params.set(
            "hours",
            hours
        );

        return apiRequest(
            `/railway/live-station?${params.toString()}`
        );
    },


    /*
    -------------------------------------------------------
    STATION TRAINS
    -------------------------------------------------------
    */

    getStationTrains: ({
        stationCode,
        includeIntermediate = false,
    }) => {
        const params =
            new URLSearchParams();

        params.set(
            "stationCode",
            stationCode
        );

        params.set(
            "includeIntermediate",
            includeIntermediate
        );

        return apiRequest(
            `/railway/station-trains?${params.toString()}`
        );
    },


    /*
    -------------------------------------------------------
    TRAINS BETWEEN STATIONS
    -------------------------------------------------------
    */

    getTrainsBetweenStations: ({
        from,
        to,
        date,
    }) => {
        const params =
            new URLSearchParams();

        params.set(
            "from",
            from
        );

        params.set(
            "to",
            to
        );

        if (date) {
            params.set(
                "date",
                date
            );
        }

        return apiRequest(
            `/railway/between?${params.toString()}`
        );
    },


    /*
    -------------------------------------------------------
    COACH POSITION
    -------------------------------------------------------

    Backend:
    /api/railway/coach-position
    */

    getCoachPosition: ({
        trainNumber,
        stationCode,
    }) => {
        const params =
            new URLSearchParams();

        params.set(
            "trainNumber",
            trainNumber
        );

        params.set(
            "stationCode",
            stationCode
        );

        return apiRequest(
            `/railway/coach-position?${params.toString()}`
        );
    },
};


export default api;