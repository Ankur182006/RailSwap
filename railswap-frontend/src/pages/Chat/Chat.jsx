import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { createAuthenticatedSocket } from "../../services/socket";
import api from "../../services/api";
import "./Chat.css";

const MAX_FILES = 5;
const MAX_SIZE = 12 * 1024 * 1024;

function AttachmentPreview({ attachment }) {
    const [objectUrl, setObjectUrl] = useState("");
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let active = true;
        let createdUrl = "";
        api.getChatAttachmentBlob(attachment.url)
            .then((blob) => {
                if (!active) return;
                createdUrl = URL.createObjectURL(blob);
                setObjectUrl(createdUrl);
            })
            .catch(() => active && setFailed(true));
        return () => {
            active = false;
            if (createdUrl) URL.revokeObjectURL(createdUrl);
        };
    }, [attachment.url]);

    const isImage = attachment.mimeType?.startsWith("image/");
    const isVideo = attachment.mimeType?.startsWith("video/");
    const isPdf = attachment.mimeType === "application/pdf";
    const size = `${(attachment.size / (1024 * 1024)).toFixed(2)} MB`;

    if (failed) return <div className="rs-chat-file-error">Could not load {attachment.originalName}</div>;
    if (!objectUrl) return <div className="rs-chat-file-loading">Loading {attachment.originalName}…</div>;

    if (isImage) {
        return <a className="rs-chat-image-link" href={objectUrl} target="_blank" rel="noreferrer">
            <img className="rs-chat-image" src={objectUrl} alt={attachment.originalName} />
            <span>{attachment.originalName} · {size}</span>
        </a>;
    }
    if (isVideo) {
        return <div className="rs-chat-video-wrap">
            <video className="rs-chat-video" src={objectUrl} controls preload="metadata" />
            <span>{attachment.originalName} · {size}</span>
        </div>;
    }
    if (isPdf) {
        return <div className="rs-chat-file-card">
            <span className="rs-chat-file-icon">PDF</span>
            <span className="rs-chat-file-name"><strong>{attachment.originalName}</strong><small>{size}</small></span>
            <a href={objectUrl} target="_blank" rel="noreferrer">Open</a>
            <a href={objectUrl} download={attachment.originalName}>Download</a>
        </div>;
    }
    return <div className="rs-chat-file-card">
        <span className="rs-chat-file-icon">FILE</span>
        <span className="rs-chat-file-name"><strong>{attachment.originalName}</strong><small>{size}</small></span>
        <a href={objectUrl} download={attachment.originalName}>Download</a>
    </div>;
}

export default function Chat() {
    const { requestId, proposalId } = useParams();
    const conversationId = proposalId || requestId;
    const isSeatSwap = Boolean(proposalId);
    const [messages, setMessages] = useState([]);
    const [text, setText] = useState("");
    const [selectedFiles, setSelectedFiles] = useState([]);
    const [loading, setLoading] = useState(true);
    const [sending, setSending] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [error, setError] = useState("");
    const bottomRef = useRef(null);
    const fileInputRef = useRef(null);

    const userId = (() => {
        try {
            const user = JSON.parse(localStorage.getItem("currentUser") || "null");
            return String(user?._id || user?.id || "");
        } catch { return ""; }
    })();

    useEffect(() => {
        let active = true;
        let socket;
        const loadMessages = async () => {
            try {
                setLoading(true);
                setError("");
                const response = await (isSeatSwap
                    ? api.getSeatSwapChatMessages(conversationId)
                    : api.getChatMessages(conversationId));
                const payload = response?.data ?? response;
                if (active) setMessages(payload?.messages || payload?.data?.messages || []);
            } catch (err) {
                if (active) setError(err.message || "Unable to load conversation.");
            } finally {
                if (active) setLoading(false);
            }
        };
        loadMessages();

        const token = localStorage.getItem("token");
        if (token) {
            socket = createAuthenticatedSocket(token);
            socket.on("connect", () => {
                socket.emit("chat:join", isSeatSwap
                    ? { proposalId: conversationId, conversationType: "seatswap" }
                    : { requestId });
            });
            socket.on("connect_error", (err) => active && setError(`Live chat connection failed: ${err.message}`));
            socket.on("chat:new-message", (message) => {
                const id = isSeatSwap
                    ? (message.swapProposal?._id || message.swapProposal)
                    : (message.request?._id || message.request || message.requestId);
                if (String(id) !== String(conversationId) || !active) return;
                setMessages((current) => current.some((m) => String(m._id) === String(message._id))
                    ? current : [...current, message]);
            });
            socket.on("chat:message-updated", (updated) => {
                if (!active) return;
                setMessages((current) => current.map((m) => String(m._id) === String(updated._id) ? updated : m));
            });
            socket.on("chat:message-deleted", (deleted) => {
                if (!active) return;
                setMessages((current) => current.map((m) => String(m._id) === String(deleted._id)
                    ? { ...m, text: deleted.text, attachments: [], deletedAt: deleted.deletedAt } : m));
            });
            socket.on("chat:error", (payload) => active && setError(payload?.message || "Chat connection failed."));
        }
        return () => {
            active = false;
            if (socket) {
                socket.emit("chat:leave", isSeatSwap
                    ? { proposalId: conversationId, conversationType: "seatswap" }
                    : { requestId });
                socket.disconnect();
            }
        };
    }, [conversationId, isSeatSwap, requestId]);

    // Do not return scrollIntoView's value from an effect. React effects may
    // only return a cleanup function (or undefined); keeping this block-bodied
    // avoids accidentally treating a browser/polyfill return value as cleanup.
    useEffect(() => {
        bottomRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "end",
        });
    }, [messages]);

    const addFiles = (event) => {
        const incoming = Array.from(event.target.files || []);
        event.target.value = "";
        if (selectedFiles.length + incoming.length > MAX_FILES) {
            setError(`You can attach up to ${MAX_FILES} files per message.`);
            return;
        }
        const tooLarge = incoming.find((file) => file.size > MAX_SIZE);
        if (tooLarge) {
            setError(`${tooLarge.name} is larger than 12 MB.`);
            return;
        }
        setError("");
        setSelectedFiles((current) => [...current, ...incoming]);
    };

    const send = async (event) => {
        event.preventDefault();
        const clean = text.trim();
        if ((!clean && !selectedFiles.length) || sending) return;
        setSending(true);
        setError("");
        try {
            let response;
            if (selectedFiles.length) {
                response = await api.uploadChatAttachments(
                    conversationId, isSeatSwap, selectedFiles, clean, setUploadProgress
                );
            } else {
                response = await (isSeatSwap
                    ? api.sendSeatSwapChatMessage(conversationId, clean)
                    : api.sendChatMessage(conversationId, clean));
            }
            const message = response?.message || response?.data?.message;
            if (!message) throw new Error("Message response was invalid.");
            setMessages((current) => current.some((m) => String(m._id) === String(message._id))
                ? current : [...current, message]);
            setText("");
            setSelectedFiles([]);
            setUploadProgress(0);
        } catch (err) {
            setError(err.message || "Message could not be sent.");
        } finally {
            setSending(false);
        }
    };

    const editMessage = async (message) => {
        const nextText = window.prompt("Edit message", message.text || "");
        if (nextText === null || nextText.trim() === "" || nextText.trim() === message.text) return;
        try {
            const response = await api.editChatMessage(conversationId, isSeatSwap, message._id, nextText.trim());
            const updated = response?.message || response?.data?.message;
            if (updated) setMessages((current) => current.map((m) => String(m._id) === String(message._id) ? updated : m));
        } catch (err) {
            setError(err.message || "Unable to edit message.");
        }
    };

    const deleteMessage = async (messageId) => {
        if (!window.confirm("Delete this message for everyone?")) return;
        try {
            const response = await api.deleteChatMessage(conversationId, isSeatSwap, messageId);
            const deleted = response?.message || response?.data?.message;
            setMessages((current) => current.map((m) => String(m._id) === String(messageId)
                ? { ...m, text: deleted?.text || "This message was deleted.", attachments: [], deletedAt: new Date().toISOString() }
                : m));
        } catch (err) {
            setError(err.message || "Unable to delete message.");
        }
    };

    return (
        <main className="rs-chat-page">
            <section className="rs-chat-shell">
                <header className="rs-chat-header">
                    <Link to={isSeatSwap ? "/my-swaps" : "/seat-swap"} className="rs-chat-back">
                        <i className="fa-solid fa-arrow-left" aria-hidden="true" />
                        {isSeatSwap ? "My Swaps" : "Requests"}
                    </Link>
                    <div className="rs-chat-title">
                        <span aria-hidden="true"><i className="fa-solid fa-comments" aria-hidden="true" /></span>
                        <div>
                            <h1>{isSeatSwap ? "SeatSwap Chat" : "Exchange Chat"}</h1>
                            <p>Private conversation for this accepted swap</p>
                        </div>
                    </div>
                    <span className="rs-chat-secure">Private</span>
                </header>

                {error && <div className="rs-chat-error">{error}</div>}

                <div className="rs-chat-messages">
                    {loading ? <p className="rs-chat-empty">Loading conversation...</p> :
                        messages.length === 0 ? <p className="rs-chat-empty">No messages yet. Start the conversation.</p> :
                        messages.map((message) => {
                            const senderId = String(message.sender?._id || message.sender || "");
                            const mine = senderId === userId;
                            return (
                                <div key={message._id} className={`rs-chat-row ${mine ? "mine" : ""}`}>
                                    <div className="rs-chat-bubble">
                                        {!mine && <small>{message.sender?.name || "Passenger"}</small>}
                                        {message.text && <p>{message.text}</p>}
                                        {message.editedAt && !message.deletedAt && <small className="rs-chat-edited">edited</small>}
                                        {!message.deletedAt && (message.attachments || []).map((attachment) =>
                                            <AttachmentPreview key={String(attachment.fileId)} attachment={attachment} />
                                        )}
                                        {message.deletedAt && <p className="rs-chat-deleted">This message was deleted.</p>}
                                        <div className="rs-chat-message-meta">
                                            <time>{message.createdAt ? new Date(message.createdAt).toLocaleString("en-IN", {
                                                hour: "2-digit", minute: "2-digit", day: "2-digit", month: "short"
                                            }) : ""}</time>
                                            {mine && !message.deletedAt && <>
                                                {!message.attachments?.length && <button type="button" onClick={() => editMessage(message)} className="rs-chat-delete"><i className="fa-solid fa-pen" aria-hidden="true" /> Edit</button>}
                                                <button type="button" onClick={() => deleteMessage(message._id)} className="rs-chat-delete"><i className="fa-solid fa-trash" aria-hidden="true" /> Delete for everyone</button>
                                            </>}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    <div ref={bottomRef} />
                </div>

                <form className="rs-chat-compose rs-chat-compose-media" onSubmit={send}>
                    <div className="rs-chat-compose-main">
                        <input
                            value={text}
                            onChange={(e) => setText(e.target.value)}
                            maxLength={2000}
                            placeholder="Write a message..."
                            aria-label="Message"
                        />
                        <input
                            ref={fileInputRef}
                            className="rs-chat-hidden-file"
                            type="file"
                            multiple
                            accept="image/jpeg,image/png,image/webp,image/gif,application/pdf,video/mp4,video/webm,text/plain,text/csv,.doc,.docx,.xls,.xlsx,.ppt,.pptx"
                            onChange={addFiles}
                        />
                        <button type="button" className="rs-chat-attach" onClick={() => fileInputRef.current?.click()} disabled={sending} aria-label="Attach files">
                            <i className="fa-solid fa-paperclip" aria-hidden="true" /> Attach
                        </button>
                        <button type="submit" disabled={(!text.trim() && !selectedFiles.length) || sending}>
                            <span aria-hidden="true"><i className="fa-solid fa-paper-plane" aria-hidden="true" /></span>
                            {sending ? "Sending" : "Send"}
                        </button>
                    </div>
                    {selectedFiles.length > 0 && (
                        <div className="rs-chat-selected-files">
                            {selectedFiles.map((file, index) => (
                                <span key={`${file.name}-${file.lastModified}`}>
                                    {file.name} ({(file.size / 1024 / 1024).toFixed(2)} MB)
                                    <button type="button" onClick={() => setSelectedFiles((current) => current.filter((_, i) => i !== index))}>×</button>
                                </span>
                            ))}
                        </div>
                    )}
                    {sending && selectedFiles.length > 0 && (
                        <div className="rs-chat-upload-progress">
                            <div style={{ width: `${uploadProgress}%` }} />
                            <span>{uploadProgress}% uploaded</span>
                        </div>
                    )}
                    <small className="rs-chat-upload-hint">Up to 5 files per message · 12 MB each · Images, PDF, videos and documents</small>
                </form>
            </section>
        </main>
    );
}
