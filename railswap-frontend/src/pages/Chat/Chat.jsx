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
    const isAudio = attachment.mimeType?.startsWith("audio/");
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
    if (isAudio) {
        return <div className="rs-chat-file-card rs-chat-audio-card">
            <i className="fa-solid fa-microphone" aria-hidden="true" />
            <div><strong>{attachment.originalName}</strong><audio src={objectUrl} controls preload="metadata" /></div>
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
    const [activeMenuId, setActiveMenuId] = useState(null);
    const [editingId, setEditingId] = useState(null);
    const [editText, setEditText] = useState("");
    const [replyTarget, setReplyTarget] = useState(null);
    const [typingUser, setTypingUser] = useState(false);
    const [peerOnline, setPeerOnline] = useState(false);
    const [incomingCall, setIncomingCall] = useState(null);
    const [callState, setCallState] = useState("idle");
    const [callKind, setCallKind] = useState("audio");
    const [callError, setCallError] = useState("");
    const [recording, setRecording] = useState(false);
    const recorderRef = useRef(null);
    const recordedChunksRef = useRef([]);
    const socketRef = useRef(null);
    const peerRef = useRef(null);
    const pendingIceRef = useRef([]);
    const localStreamRef = useRef(null);
    const remoteAudioRef = useRef(null);
    const remoteVideoRef = useRef(null);
    const typingTimerRef = useRef(null);
    const bottomRef = useRef(null);
    const fileInputRef = useRef(null);
    const roomName = isSeatSwap ? `chat:seatswap:${conversationId}` : `chat:${conversationId}`;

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
                if (active) {
                    const loaded = payload?.messages || payload?.data?.messages || [];
                    setMessages(loaded);
                    loaded.filter((item) => String(item.sender?._id || item.sender) !== userId && !item.deletedAt)
                        .forEach((item) => {
                            if (!(item.deliveredTo || []).some((id) => String(id) === userId)) {
                                api.markChatMessageDelivered(conversationId, isSeatSwap, item._id).catch(() => {});
                            }
                            if (!(item.readBy || []).some((id) => String(id) === userId)) {
                                api.markChatMessageRead(conversationId, isSeatSwap, item._id).catch(() => {});
                            }
                        });
                }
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
            socketRef.current = socket;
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
                if (String(message.sender?._id || message.sender) !== userId) {
                    api.markChatMessageDelivered(conversationId, isSeatSwap, message._id).catch(() => {});
                    api.markChatMessageRead(conversationId, isSeatSwap, message._id).catch(() => {});
                }
            });
            socket.on("chat:typing", (payload) => {
                if (payload?.room === roomName && String(payload.userId) !== userId) setTypingUser(true);
            });
            socket.on("chat:stop-typing", (payload) => {
                if (payload?.room === roomName) setTypingUser(false);
            });
            socket.on("user:status", (payload) => {
                if (String(payload.userId) !== userId) setPeerOnline(Boolean(payload.online));
            });
            socket.on("chat:reaction-updated", (payload) => {
                setMessages((current) => current.map((m) => String(m._id) === String(payload._id) ? { ...m, reactions: payload.reactions || [] } : m));
            });
            socket.on("chat:message-read", (payload) => {
                setMessages((current) => current.map((m) => String(m._id) === String(payload._id) ? { ...m, readBy: [...(m.readBy || []), payload.userId] } : m));
            });
            socket.on("chat:message-delivered", (payload) => {
                setMessages((current) => current.map((m) => String(m._id) === String(payload._id) ? { ...m, deliveredTo: [...(m.deliveredTo || []), payload.userId] } : m));
            });
            socket.on("call:offer", (payload) => {
                setIncomingCall(payload);
                setCallKind(payload.kind || "audio");
            });
            socket.on("call:answer", async (payload) => {
                try {
                    await peerRef.current?.setRemoteDescription(new RTCSessionDescription(payload.answer));
                    for (const candidate of pendingIceRef.current.splice(0)) await peerRef.current?.addIceCandidate(new RTCIceCandidate(candidate));
                    setCallState("active");
                } catch (err) { setCallError("Could not connect the call."); }
            });
            socket.on("call:ice-candidate", async (payload) => {
                try {
                    if (!payload.candidate || !peerRef.current) return;
                    if (!peerRef.current.remoteDescription) pendingIceRef.current.push(payload.candidate);
                    else await peerRef.current.addIceCandidate(new RTCIceCandidate(payload.candidate));
                } catch {}
            });
            socket.on("call:reject", () => endCall(false));
            socket.on("call:end", () => endCall(false));
            socket.on("call:error", (payload) => setCallError(payload?.message || "Calling is unavailable."));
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
                socketRef.current = null;
            }
            endCall(false);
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

    const toggleVoiceRecording = async () => {
        if (recording && recorderRef.current) {
            recorderRef.current.stop();
            setRecording(false);
            return;
        }
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const recorder = new MediaRecorder(stream);
            recordedChunksRef.current = [];
            recorder.ondataavailable = (event) => { if (event.data.size) recordedChunksRef.current.push(event.data); };
            recorder.onstop = () => {
                const blob = new Blob(recordedChunksRef.current, { type: recorder.mimeType || "audio/webm" });
                const file = new File([blob], `railswap-voice-${Date.now()}.webm`, { type: blob.type });
                setSelectedFiles((current) => current.length < MAX_FILES && file.size <= MAX_SIZE ? [...current, file] : current);
                stream.getTracks().forEach((track) => track.stop());
                recorderRef.current = null;
            };
            recorderRef.current = recorder;
            recorder.start();
            setRecording(true);
        } catch (err) {
            setError(err?.message || "Microphone permission is required for voice messages.");
        }
    };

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
                    ? api.sendSeatSwapChatMessage(conversationId, clean, replyTarget?._id || null)
                    : api.sendChatMessage(conversationId, clean, replyTarget?._id || null));
            }
            const message = response?.message || response?.data?.message;
            if (!message) throw new Error("Message response was invalid.");
            setMessages((current) => current.some((m) => String(m._id) === String(message._id))
                ? current : [...current, message]);
            setText("");
            setReplyTarget(null);
            setSelectedFiles([]);
            setUploadProgress(0);
        } catch (err) {
            setError(err.message || "Message could not be sent.");
        } finally {
            setSending(false);
        }
    };

    const beginEdit = (message) => {
        setEditingId(message._id);
        setEditText(message.text || "");
        setActiveMenuId(null);
    };

    const saveEdit = async (event, message) => {
        event.preventDefault();
        const nextText = editText.trim();
        if (!nextText || nextText === message.text) {
            setEditingId(null);
            return;
        }
        try {
            const response = await api.editChatMessage(conversationId, isSeatSwap, message._id, nextText);
            const updated = response?.message || response?.data?.message;
            if (updated) setMessages((current) => current.map((m) => String(m._id) === String(message._id) ? updated : m));
            setEditingId(null);
            setEditText("");
        } catch (err) {
            setError(err.message || "Unable to edit message.");
        }
    };

    const deleteMessage = async (messageId, scope) => {
        setActiveMenuId(null);
        try {
            const response = await api.deleteChatMessage(conversationId, isSeatSwap, messageId, scope);
            if (scope === "me") {
                setMessages((current) => current.filter((m) => String(m._id) !== String(messageId)));
                return;
            }
            const deleted = response?.message || response?.data?.message;
            setMessages((current) => current.map((m) => String(m._id) === String(messageId)
                ? { ...m, text: "", attachments: [], deletedAt: deleted?.deletedAt || new Date().toISOString() }
                : m));
        } catch (err) {
            setError(err.message || "Unable to delete message.");
        }
    };


    const endCall = (notifyPeer = true) => {
        if (notifyPeer && socketRef.current) socketRef.current.emit("call:end", { room: roomName });
        if (peerRef.current) { peerRef.current.close(); peerRef.current = null; }
        pendingIceRef.current = [];
        if (localStreamRef.current) {
            localStreamRef.current.getTracks().forEach((track) => track.stop());
            localStreamRef.current = null;
        }
        if (remoteAudioRef.current) remoteAudioRef.current.srcObject = null;
        if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
        setIncomingCall(null);
        setCallState("idle");
    };

    const createPeer = (kind) => {
        const peer = new RTCPeerConnection({
            iceServers: [{ urls: "stun:stun.l.google.com:19302" }]
        });
        peer.onicecandidate = (event) => {
            if (event.candidate) socketRef.current?.emit("call:ice-candidate", { room: roomName, candidate: event.candidate });
        };
        peer.ontrack = (event) => {
            const stream = event.streams[0];
            if (kind === "video" && remoteVideoRef.current) remoteVideoRef.current.srcObject = stream;
            if (kind !== "video" && remoteAudioRef.current) remoteAudioRef.current.srcObject = stream;
        };
        peer.onconnectionstatechange = () => {
            if (["failed", "disconnected", "closed"].includes(peer.connectionState)) endCall(false);
            else if (peer.connectionState === "connected") setCallState("active");
        };
        peerRef.current = peer;
        return peer;
    };

    const startCall = async (kind) => {
        try {
            if (!socketRef.current?.connected) throw new Error("Live chat is not connected yet. Please wait and try again.");
            setCallError("");
            setCallKind(kind);
            setCallState("calling");
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: kind === "video" });
            localStreamRef.current = stream;
            const peer = createPeer(kind);
            stream.getTracks().forEach((track) => peer.addTrack(track, stream));
            const offer = await peer.createOffer();
            await peer.setLocalDescription(offer);
            socketRef.current?.emit("call:offer", { room: roomName, offer, kind });
        } catch (err) {
            setCallError(err?.message || "Microphone/camera permission is required.");
            endCall(false);
        }
    };

    const acceptCall = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: incomingCall?.kind === "video" });
            localStreamRef.current = stream;
            const peer = createPeer(incomingCall?.kind || "audio");
            stream.getTracks().forEach((track) => peer.addTrack(track, stream));
            await peer.setRemoteDescription(new RTCSessionDescription(incomingCall.offer));
            const answer = await peer.createAnswer();
            await peer.setLocalDescription(answer);
            socketRef.current?.emit("call:answer", { room: roomName, answer });
            setIncomingCall(null);
            setCallState("active");
        } catch (err) {
            setCallError(err?.message || "Could not accept the call.");
            endCall(false);
        }
    };

    const react = async (message, key) => {
        try {
            const result = await api.reactToChatMessage(conversationId, isSeatSwap, message._id, key);
            setMessages((current) => current.map((m) => String(m._id) === String(message._id) ? { ...m, reactions: result.reactions || [] } : m));
        } catch (err) { setError(err.message || "Reaction failed."); }
    };

    const copyMessage = async (message) => {
        try { await navigator.clipboard.writeText(message.text || ""); setActiveMenuId(null); }
        catch { setError("Clipboard access is unavailable in this browser."); }
    };

    const onTyping = (value) => {
        setText(value);
        socketRef.current?.emit("chat:typing", { room: roomName });
        clearTimeout(typingTimerRef.current);
        typingTimerRef.current = setTimeout(() => socketRef.current?.emit("chat:stop-typing", { room: roomName }), 900);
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
                            <p>{typingUser ? "typing..." : peerOnline ? "Online" : "Private conversation for this accepted swap"}</p>
                        </div>
                    </div>
                    <div className="rs-chat-header-actions">
                        <button type="button" title="Voice call" onClick={() => startCall("audio")}><i className="fa-solid fa-phone" /></button>
                        <button type="button" title="Video call" onClick={() => startCall("video")}><i className="fa-solid fa-video" /></button>
                        <span className="rs-chat-secure">Private</span>
                    </div>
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
                                        {message.forwardedFrom && <small className="rs-chat-forwarded"><i className="fa-solid fa-share" /> Forwarded</small>}
                                        {message.replyTo && <div className="rs-chat-reply-preview"><i className="fa-solid fa-reply" /> Replying to a message</div>}
                                        {message.deletedAt ? (
                                            <p className="rs-chat-deleted"><i className="fa-solid fa-ban" aria-hidden="true" /> This message was deleted</p>
                                        ) : editingId === message._id ? (
                                            <form className="rs-chat-inline-edit" onSubmit={(event) => saveEdit(event, message)}>
                                                <input value={editText} onChange={(event) => setEditText(event.target.value)} maxLength={2000} autoFocus aria-label="Edit message" />
                                                <button type="submit" disabled={!editText.trim()} aria-label="Save edit"><i className="fa-solid fa-check" /></button>
                                                <button type="button" onClick={() => setEditingId(null)} aria-label="Cancel edit"><i className="fa-solid fa-xmark" /></button>
                                            </form>
                                        ) : (
                                            <>
                                                {message.text && <p>{message.text}</p>}
                                                {message.editedAt && <small className="rs-chat-edited">edited</small>}
                                            </>
                                        )}
                                        {!message.deletedAt && (message.attachments || []).map((attachment) =>
                                            <AttachmentPreview key={String(attachment.fileId)} attachment={attachment} />
                                        )}
                                        {!message.deletedAt && message.reactions?.length > 0 && <div className="rs-chat-reactions">{message.reactions.map((r, i) => <span key={`${r.user}-${i}`} title={r.key}><i className={`fa-solid ${({like:"fa-thumbs-up",love:"fa-heart",laugh:"fa-face-laugh",surprise:"fa-face-surprise",sad:"fa-face-sad-tear",thanks:"fa-hands-clapping"})[r.key] || "fa-thumbs-up"}`} /></span>)}</div>}
                                        <div className="rs-chat-message-meta">
                                            <time>{message.createdAt ? new Date(message.createdAt).toLocaleString("en-IN", {
                                                hour: "2-digit", minute: "2-digit", day: "2-digit", month: "short"
                                            }) : ""}</time>
                                            {mine && !message.deletedAt && <span className={`rs-chat-tick ${(message.readBy || []).length ? "read" : (message.deliveredTo || []).length ? "delivered" : ""}`} title={(message.readBy || []).length ? "Read" : (message.deliveredTo || []).length ? "Delivered" : "Sent"}><i className="fa-solid fa-check-double" /></span>}
                                            {!message.deletedAt && editingId !== message._id && (
                                                <div className="rs-chat-message-menu-wrap">
                                                    <button type="button" className="rs-chat-more" onClick={() => setActiveMenuId(activeMenuId === message._id ? null : message._id)} aria-label="Message options" aria-expanded={activeMenuId === message._id}>
                                                        <i className="fa-solid fa-ellipsis-vertical" aria-hidden="true" />
                                                    </button>
                                                    {activeMenuId === message._id && (
                                                        <div className="rs-chat-message-menu" role="menu">
                                                            <button type="button" role="menuitem" onClick={() => { setReplyTarget(message); setActiveMenuId(null); }}><i className="fa-solid fa-reply" /> Reply</button>
                                                            {message.text && <button type="button" role="menuitem" onClick={() => copyMessage(message)}><i className="fa-solid fa-copy" /> Copy</button>}
                                                            <button type="button" role="menuitem" onClick={() => react(message, "like")}><i className="fa-solid fa-thumbs-up" /> Like</button>
                                                            <button type="button" role="menuitem" onClick={() => react(message, "love")}><i className="fa-solid fa-heart" /> Love</button>
                                                            {mine && !message.attachments?.length && (
                                                                <button type="button" role="menuitem" onClick={() => beginEdit(message)}><i className="fa-solid fa-pen" /> Edit message</button>
                                                            )}
                                                            <button type="button" role="menuitem" onClick={() => deleteMessage(message._id, "me")}><i className="fa-solid fa-user-minus" /> Delete for me</button>
                                                            {mine && <button type="button" role="menuitem" className="danger" onClick={() => deleteMessage(message._id, "everyone")}><i className="fa-solid fa-trash" /> Delete for everyone</button>}
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    <div ref={bottomRef} />
                </div>

                {replyTarget && <div className="rs-chat-reply-bar"><span><i className="fa-solid fa-reply" /> Replying to: {(replyTarget.text || "Attachment").slice(0, 90)}</span><button type="button" onClick={() => setReplyTarget(null)} aria-label="Cancel reply"><i className="fa-solid fa-xmark" /></button></div>}
                {callError && <div className="rs-chat-error">{callError}</div>}
                {incomingCall && <div className="rs-chat-call-banner"><span>Incoming {incomingCall.kind === "video" ? "video" : "voice"} call</span><button type="button" onClick={acceptCall}>Answer</button><button type="button" onClick={() => { socketRef.current?.emit("call:reject", { room: roomName }); setIncomingCall(null); }}>Decline</button></div>}
                {callState !== "idle" && <div className="rs-chat-call-banner"><span>{callState === "calling" ? "Calling..." : "Call connected"}</span><button type="button" onClick={() => endCall(true)}>End call</button></div>}
                <audio ref={remoteAudioRef} autoPlay />
                <video ref={remoteVideoRef} autoPlay playsInline className={callKind === "video" && callState !== "idle" ? "rs-chat-remote-video" : "rs-chat-hidden-video"} />
                <form className="rs-chat-compose rs-chat-compose-media" onSubmit={send}>
                    <div className="rs-chat-compose-main">
                        <input
                            value={text}
                            onChange={(e) => onTyping(e.target.value)}
                            maxLength={2000}
                            placeholder="Write a message..."
                            aria-label="Message"
                        />
                        <input
                            ref={fileInputRef}
                            className="rs-chat-hidden-file"
                            type="file"
                            multiple
                            accept="image/jpeg,image/png,image/webp,image/gif,application/pdf,video/mp4,video/webm,audio/webm,audio/ogg,audio/mpeg,audio/wav,audio/mp4,text/plain,text/csv,.doc,.docx,.xls,.xlsx,.ppt,.pptx"
                            onChange={addFiles}
                        />
                        <button type="button" className="rs-chat-attach" onClick={() => fileInputRef.current?.click()} disabled={sending} aria-label="Attach files">
                            <i className="fa-solid fa-paperclip" aria-hidden="true" /> Attach
                        </button>
                        <button type="button" className={`rs-chat-voice-button ${recording ? "recording" : ""}`} onClick={toggleVoiceRecording} disabled={sending} aria-label={recording ? "Stop recording" : "Record voice message"}>
                            <i className={`fa-solid ${recording ? "fa-stop" : "fa-microphone"}`} aria-hidden="true" /> {recording ? "Stop" : "Voice"}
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
                    <small className="rs-chat-upload-hint">Up to 5 files per message · 12 MB each · Images, PDF, videos, audio and documents</small>
                </form>
            </section>
        </main>
    );
}
