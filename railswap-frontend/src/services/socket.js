import { io } from "socket.io-client";

export const getSocketUrl = () => {
    const configuredSocketUrl = String(import.meta.env.VITE_SOCKET_URL || "").trim();
    if (configuredSocketUrl) return configuredSocketUrl.replace(/\/api\/?$/i, "").replace(/\/+$/, "");

    const apiBaseUrl = String(import.meta.env.VITE_API_BASE_URL || "").trim();
    if (/^https?:\/\//i.test(apiBaseUrl)) {
        try {
            return new URL(apiBaseUrl).origin;
        } catch {
            // Fall back to the current origin if the environment URL is malformed.
        }
    }

    return window.location.origin;
};

export const createAuthenticatedSocket = (token) => {
    if (!token) return null;

    return io(getSocketUrl(), {
        auth: { token },
        transports: ["websocket", "polling"],
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 10000,
        timeout: 20000,
    });
};
