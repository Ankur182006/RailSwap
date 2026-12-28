
import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { io } from "socket.io-client";
import { HugeiconsIcon } from "@hugeicons/react";

import {
    SendIcon,
    ArrowLeft01Icon,
    Message01Icon
} from "@hugeicons/core-free-icons";

import api from "../../services/api";
import "./Chat.css";

export default function Chat() {
    const { requestId, proposalId } = useParams();
    const conversationId = proposalId || requestId;
    const isSeatSwap = Boolean(proposalId);

    const [messages, setMessages] = useState([]);
    const [text, setText] = useState("");
    const [loading, setLoading] = useState(true);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState("");

    const bottomRef = useRef(null);

    const userId = (() => {
        try {
            const user = JSON.parse(
                localStorage.getItem("currentUser") || "null"
            );

            return String(user?._id || user?.id || "");
        } catch {
            return "";
        }
    })();

    // LOAD MESSAGES + SOCKET CONNECTION
    useEffect(() => {
        let active = true;
        let socket;

        const loadMessages = async () => {
            try {
                setLoading(true);
                setError("");

                const response = await (isSeatSwap ? api.getSeatSwapChatMessages(conversationId) : api.getChatMessages(conversationId));

                const payload = response?.data ?? response;

                const fetchedMessages =
                    payload?.messages ||
                    payload?.data?.messages ||
                    [];

                if (active) {
                    setMessages(fetchedMessages);
                }
            } catch (err) {
                console.error("Chat loading error:", err);

                if (active) {
                    setError(
                        err.response?.data?.message ||
                        err.message ||
                        "Unable to load conversation."
                    );
                }
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        };

        loadMessages();

        const token = localStorage.getItem("token");

        if (token) {
            const configuredApiUrl = import.meta.env.VITE_API_BASE_URL || "";
            const socketUrl = import.meta.env.VITE_SOCKET_URL ||
                (configuredApiUrl ? configuredApiUrl.replace(/\/api\/?$/, "") : window.location.origin);
            socket = io(socketUrl, {
                auth: { token },
                transports: ["websocket", "polling"]
            });

            socket.on("connect", () => {
                console.log("Chat socket connected:", socket.id);

                socket.emit("chat:join", isSeatSwap ? { proposalId: conversationId, conversationType:"seatswap" } : { requestId });
            });

            socket.on("connect_error", (err) => {
                console.error("Socket connection error:", err.message);

                if (active) {
                    setError("Live chat connection failed. Please refresh.");
                }
            });

            socket.on("chat:new-message", (message) => {
                const messageConversationId = isSeatSwap ? (message.swapProposal?._id || message.swapProposal) : (message.request?._id || message.request || message.requestId);
                if (String(messageConversationId) !== String(conversationId)) {
                    return;
                }

                if (!active) return;

                setMessages((current) => {
                    const alreadyExists = current.some(
                        (item) => String(item._id) === String(message._id)
                    );

                    return alreadyExists
                        ? current
                        : [...current, message];
                });
            });

            socket.on("chat:error", (payload) => {
                if (active) {
                    setError(
                        payload?.message || "Chat connection failed."
                    );
                }
            });
        }

        return () => {
            active = false;

            if (socket) {
                socket.emit("chat:leave", isSeatSwap ? { proposalId: conversationId, conversationType:"seatswap" } : { requestId });
                socket.disconnect();
            }
        };
    }, [conversationId, isSeatSwap]);

    // AUTO SCROLL
    useEffect(() => {
        if (bottomRef.current) {
            bottomRef.current.scrollIntoView({
                behavior: "smooth",
                block: "end"
            });
        }
    }, [messages]);

    // SEND MESSAGE
    const send = async (event) => {
        event.preventDefault();

        const clean = text.trim();

        if (!clean || sending) return;

        setSending(true);
        setError("");

        try {
            const response = await (isSeatSwap ? api.sendSeatSwapChatMessage(conversationId, clean) : api.sendChatMessage(conversationId, clean));

            const payload = response?.data ?? response;

            const message =
                payload?.message ||
                payload?.data?.message;

            if (!message) {
                throw new Error("Message response was invalid.");
            }

            setMessages((current) => {
                const exists = current.some(
                    (item) => String(item._id) === String(message._id)
                );

                return exists ? current : [...current, message];
            });

            setText("");
        } catch (err) {
            console.error("Send message error:", err);

            setError(
                err.response?.data?.message ||
                err.message ||
                "Message could not be sent."
            );
        } finally {
            setSending(false);
        }
    };

    return (
        <main className="rs-chat-page">
            <section className="rs-chat-shell">

                <header className="rs-chat-header">

                    <Link
                        to={isSeatSwap ? "/my-swaps" : "/seat-swap"}
                        className="rs-chat-back"
                    >
                        <HugeiconsIcon
                            icon={ArrowLeft01Icon}
                            size={19}
                        />
                        {isSeatSwap ? "My Swaps" : "Requests"}
                    </Link>

                    <div className="rs-chat-title">
                        <span>
                            <HugeiconsIcon
                                icon={Message01Icon}
                                size={22}
                            />
                        </span>

                        <div>
                            <h1>{isSeatSwap ? "SeatSwap Chat" : "Exchange Chat"}</h1>
                            <p>
                                Private conversation for this accepted swap
                            </p>
                        </div>
                    </div>

                    <span className="rs-chat-secure">
                        Private
                    </span>

                </header>

                {error && (
                    <div className="rs-chat-error">
                        {error}
                    </div>
                )}

                <div className="rs-chat-messages">

                    {loading ? (
                        <p className="rs-chat-empty">
                            Loading conversation...
                        </p>
                    ) : messages.length === 0 ? (
                        <p className="rs-chat-empty">
                            No messages yet. Start the conversation.
                        </p>
                    ) : (
                        messages.map((message) => {
                            const senderId = String(
                                message.sender?._id ||
                                message.sender ||
                                ""
                            );

                            const mine = senderId === userId;

                            return (
                                <div
                                    key={message._id}
                                    className={`rs-chat-row ${mine ? "mine" : ""
                                        }`}
                                >
                                    <div className="rs-chat-bubble">

                                        {!mine && (
                                            <small>
                                                {message.sender?.name ||
                                                    "Passenger"}
                                            </small>
                                        )}

                                        <p>{message.text}</p>

                                        <time>
                                            {message.createdAt
                                                ? new Date(
                                                    message.createdAt
                                                ).toLocaleString("en-IN", {
                                                    hour: "2-digit",
                                                    minute: "2-digit",
                                                    day: "2-digit",
                                                    month: "short"
                                                })
                                                : ""}
                                        </time>

                                    </div>
                                </div>
                            );
                        })
                    )}

                    <div ref={bottomRef} />

                </div>

                <form
                    className="rs-chat-compose"
                    onSubmit={send}
                >
                    <input
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        maxLength={2000}
                        placeholder="Write a message..."
                        aria-label="Message"
                    />

                    <button
                        type="submit"
                        disabled={!text.trim() || sending}
                        aria-label="Send message"
                    >
                        <HugeiconsIcon
                            icon={SendIcon}
                            size={19}
                        />

                        {sending ? "Sending" : "Send"}
                    </button>
                </form>

            </section>
        </main>
    );
}
