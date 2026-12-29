import mongoose from "mongoose";
import { GridFSBucket } from "mongodb";
import ExchangeRequest from "../models/ExchangeRequest.js";
import SwapProposal from "../models/SwapProposal.js";
import ChatMessage from "../models/ChatMessage.js";
import { createNotification } from "../services/notificationService.js";

const MAX_FILE_SIZE = 12 * 1024 * 1024;
const MAX_FILES = 5;
const bucket = () => new GridFSBucket(mongoose.connection.db, { bucketName: "chatMedia" });

const isMember = (document, userId, fields) =>
  Boolean(document && userId && fields.some((field) => document[field] && String(document[field]) === String(userId)));

const getConversation = async (req) => {
  const userId = req.user?._id;
  if (!userId) return { unauthorized: true };

  if (req.params.proposalId) {
    if (!mongoose.isValidObjectId(req.params.proposalId)) return { error: "Invalid SeatSwap proposal ID." };
    const proposal = await SwapProposal.findById(req.params.proposalId);
    if (!proposal) return { error: "SeatSwap conversation not found." };
    if (!isMember(proposal, userId, ["requester", "requestOwner"])) return { forbidden: true };
    if (!["accepted", "completed"].includes(proposal.status)) return { locked: true };
    return { proposal };
  }

  const requestId = req.params.requestId;
  if (!mongoose.isValidObjectId(requestId)) return { error: "Invalid conversation ID." };
  const request = await ExchangeRequest.findById(requestId);
  if (!request) return { error: "Conversation not found." };
  if (!isMember(request, userId, ["requester", "receiver"])) return { forbidden: true };
  if (request.status !== "accepted") return { locked: true };
  return { request };
};

const guardConversation = (conversation, res) => {
  if (conversation.unauthorized) return res.status(401).json({ success: false, message: "Please login to continue." }), true;
  if (conversation.error) return res.status(404).json({ success: false, message: conversation.error }), true;
  if (conversation.forbidden) return res.status(403).json({ success: false, message: "You are not a member of this conversation." }), true;
  if (conversation.locked) return res.status(403).json({ success: false, message: "Chat is available after swap acceptance." }), true;
  return false;
};

const conversationFields = (conversation) => conversation.proposal
  ? { swapProposal: conversation.proposal._id }
  : { request: conversation.request._id };

const attachmentUrl = (req, message, fileId) => {
  const base = req.baseUrl || "/api/chat";
  const conversationPath = message.swapProposal
    ? `/seatswap/${message.swapProposal}/messages`
    : `/${message.request}/messages`;
  return `${base}${conversationPath}/${message._id}/attachments/${fileId}`;
};

const serializeMessage = (req, message) => ({
  _id: message._id,
  request: message.request,
  swapProposal: message.swapProposal,
  sender: message.sender,
  text: message.text || "",
  attachments: (message.attachments || []).map((a) => ({
    fileId: a.fileId,
    originalName: a.originalName,
    mimeType: a.mimeType,
    size: a.size,
    url: attachmentUrl(req, message, a.fileId),
  })),
  createdAt: message.createdAt,
  editedAt: message.editedAt || null,
  deletedAt: message.deletedAt || null,
  replyTo: message.replyTo || null,
  forwardedFrom: message.forwardedFrom || null,
  reactions: message.reactions || [],
  deliveredTo: message.deliveredTo || [],
  readBy: message.readBy || [],
});

const notifyOtherParticipant = async (req, conversation, isSeatSwap, document) => {
  const otherUserId = isSeatSwap
    ? (String(document.requester) === String(req.user._id) ? document.requestOwner : document.requester)
    : (String(document.requester) === String(req.user._id) ? document.receiver : document.requester);
  try {
    if (otherUserId) {
      await createNotification(req.app.get("io"), {
        userId: otherUserId,
        title: "New chat message",
        message: `${req.user.name || "Passenger"} sent you a message.`,
        type: "system",
        requestId: isSeatSwap ? null : document._id,
        actionUrl: isSeatSwap ? `/chat/seatswap/${document._id}` : `/chat/${document._id}`,
      });
    }
  } catch (err) {
    console.error("Chat notification failed; message is saved:", err.message);
  }
};

const emitMessage = (req, conversation, message) => {
  const io = req.app.get("io");
  const doc = conversation.proposal || conversation.request;
  const room = conversation.proposal ? `chat:seatswap:${doc._id}` : `chat:${doc._id}`;
  if (io) io.to(room).emit("chat:new-message", message);
};

export const getChatMessages = async (req, res) => {
  try {
    const conversation = await getConversation(req);
    if (guardConversation(conversation, res)) return;
    const messages = await ChatMessage.find({
      ...conversationFields(conversation),
      deletedFor: { $ne: req.user._id },
    })
      .populate("sender", "name").sort({ createdAt: 1 }).limit(500).lean();
    return res.status(200).json({ success: true, messages: messages.map((m) => serializeMessage(req, m)) });
  } catch (error) {
    console.error("Get chat messages:", error);
    return res.status(500).json({ success: false, message: "Unable to load messages." });
  }
};

export const sendChatMessage = async (req, res) => {
  try {
    const text = String(req.body?.text || "").trim();
    if (!text) return res.status(400).json({ success: false, message: "Please enter a message." });
    if (text.length > 2000) return res.status(400).json({ success: false, message: "Message cannot exceed 2000 characters." });
    const conversation = await getConversation(req);
    if (guardConversation(conversation, res)) return;
    let replyTo = null;
    if (req.body?.replyTo) {
      replyTo = await ChatMessage.findOne({
        _id: req.body.replyTo,
        ...conversationFields(conversation),
        deletedAt: null,
      }).select("_id");
      if (!replyTo) return res.status(400).json({ success: false, message: "Reply target is not available in this conversation." });
    }
    const message = await ChatMessage.create({ ...conversationFields(conversation), sender: req.user._id, text, replyTo: replyTo?._id || null });
    const populated = await ChatMessage.findById(message._id).populate("sender", "name").lean();
    const payload = serializeMessage(req, populated);
    emitMessage(req, conversation, payload);
    await notifyOtherParticipant(req, conversation, Boolean(conversation.proposal), conversation.proposal || conversation.request);
    return res.status(201).json({ success: true, message: payload });
  } catch (error) {
    console.error("Send chat message:", error);
    return res.status(500).json({ success: false, message: error.message || "Unable to send message." });
  }
};

export const uploadChatAttachments = async (req, res) => {
  const uploadedIds = [];
  try {
    const conversation = await getConversation(req);
    if (guardConversation(conversation, res)) return;
    const files = req.files || [];
    const text = String(req.body?.text || "").trim();
    if (!files.length) return res.status(400).json({ success: false, message: "Select at least one file." });
    if (files.length > MAX_FILES) return res.status(400).json({ success: false, message: `You can attach up to ${MAX_FILES} files at once.` });
    if (text.length > 2000) return res.status(400).json({ success: false, message: "Message cannot exceed 2000 characters." });

    const attachments = [];
    for (const file of files) {
      const upload = bucket().openUploadStream(file.originalname, {
        contentType: file.mimetype,
        metadata: { uploadedBy: String(req.user._id) },
      });
      await new Promise((resolve, reject) => {
        upload.once("error", reject);
        upload.once("finish", resolve);
        upload.end(file.buffer);
      });
      uploadedIds.push(upload.id);
      attachments.push({
        fileId: upload.id,
        originalName: file.originalname,
        mimeType: file.mimetype,
        size: file.size,
      });
    }

    const message = await ChatMessage.create({
      ...conversationFields(conversation),
      sender: req.user._id,
      text,
      attachments,
    });
    const populated = await ChatMessage.findById(message._id).populate("sender", "name").lean();
    const payload = serializeMessage(req, populated);
    emitMessage(req, conversation, payload);
    await notifyOtherParticipant(req, conversation, Boolean(conversation.proposal), conversation.proposal || conversation.request);
    return res.status(201).json({ success: true, message: payload });
  } catch (error) {
    // Remove orphaned GridFS files if the message record could not be saved.
    for (const id of uploadedIds) {
      try { await bucket().delete(id); } catch {}
    }
    console.error("Upload chat attachments:", error);
    return res.status(500).json({ success: false, message: error.message || "Unable to upload attachments." });
  }
};

export const downloadChatAttachment = async (req, res) => {
  try {
    const conversation = await getConversation(req);
    if (guardConversation(conversation, res)) return;
    if (!mongoose.isValidObjectId(req.params.messageId) || !mongoose.isValidObjectId(req.params.fileId)) {
      return res.status(400).json({ success: false, message: "Invalid attachment reference." });
    }
    const message = await ChatMessage.findOne({
      _id: req.params.messageId,
      ...conversationFields(conversation),
      "attachments.fileId": req.params.fileId,
      deletedAt: null,
    });
    if (!message) return res.status(404).json({ success: false, message: "Attachment not found." });
    const attachment = message.attachments.find((a) => String(a.fileId) === String(req.params.fileId));
    res.setHeader("Content-Type", attachment.mimeType);
    res.setHeader("Content-Length", attachment.size);
    res.setHeader("X-Content-Type-Options", "nosniff");
    const inline = attachment.mimeType.startsWith("image/") || attachment.mimeType === "application/pdf" || attachment.mimeType.startsWith("video/");
    const safeName = attachment.originalName.replace(/["\r\n]/g, "_");
    res.setHeader("Content-Disposition", `${inline ? "inline" : "attachment"}; filename="${safeName}"`);
    const stream = bucket().openDownloadStream(new mongoose.Types.ObjectId(req.params.fileId));
    stream.on("error", () => { if (!res.headersSent) res.status(404).end(); else res.destroy(); });
    stream.pipe(res);
  } catch (error) {
    console.error("Download chat attachment:", error);
    if (!res.headersSent) res.status(500).json({ success: false, message: "Unable to open attachment." });
  }
};


export const editChatMessage = async (req, res) => {
  try {
    const conversation = await getConversation(req);
    if (guardConversation(conversation, res)) return;
    if (!mongoose.isValidObjectId(req.params.messageId)) {
      return res.status(400).json({ success: false, message: "Invalid message ID." });
    }
    const text = String(req.body?.text || "").trim();
    if (!text) return res.status(400).json({ success: false, message: "Message cannot be empty." });
    if (text.length > 2000) return res.status(400).json({ success: false, message: "Message cannot exceed 2000 characters." });

    const message = await ChatMessage.findOne({
      _id: req.params.messageId,
      ...conversationFields(conversation),
      sender: req.user._id,
      deletedAt: null,
      attachments: { $size: 0 },
    });
    if (!message) return res.status(404).json({ success: false, message: "Message not found, cannot be edited, or contains attachments." });

    message.text = text;
    message.editedAt = new Date();
    await message.save();
    const populated = await ChatMessage.findById(message._id).populate("sender", "name").lean();
    const payload = serializeMessage(req, populated);
    const doc = conversation.proposal || conversation.request;
    const room = conversation.proposal ? `chat:seatswap:${doc._id}` : `chat:${doc._id}`;
    req.app.get("io")?.to(room).emit("chat:message-updated", payload);
    return res.json({ success: true, message: payload });
  } catch (error) {
    console.error("Edit chat message:", error);
    return res.status(500).json({ success: false, message: "Unable to edit message." });
  }
};

export const deleteChatMessage = async (req, res) => {
  try {
    const conversation = await getConversation(req);
    if (guardConversation(conversation, res)) return;
    if (!mongoose.isValidObjectId(req.params.messageId)) {
      return res.status(400).json({ success: false, message: "Invalid message ID." });
    }

    const scope = req.body?.scope === "me" ? "me" : "everyone";
    const message = await ChatMessage.findOne({
      _id: req.params.messageId,
      ...conversationFields(conversation),
    });
    if (!message) return res.status(404).json({ success: false, message: "Message not found." });

    if (scope === "me") {
      if (!message.deletedFor.some((id) => String(id) === String(req.user._id))) {
        message.deletedFor.push(req.user._id);
        await message.save();
      }
      return res.json({ success: true, scope: "me", messageId: String(message._id) });
    }

    if (String(message.sender) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: "You can delete for everyone only your own messages." });
    }
    if (message.deletedAt) {
      return res.json({ success: true, message: { _id: message._id, deletedAt: message.deletedAt, attachments: [] } });
    }

    for (const attachment of message.attachments || []) {
      try { await bucket().delete(attachment.fileId); } catch (err) { console.error("GridFS cleanup:", err.message); }
    }

    message.deletedAt = new Date();
    message.text = "";
    message.attachments = [];
    await message.save();

    const payload = { _id: message._id, deletedAt: message.deletedAt, text: "", attachments: [] };
    const doc = conversation.proposal || conversation.request;
    const room = conversation.proposal ? `chat:seatswap:${doc._id}` : `chat:${doc._id}`;
    req.app.get("io")?.to(room).emit("chat:message-deleted", payload);
    return res.json({ success: true, scope: "everyone", message: payload });
  } catch (error) {
    console.error("Delete chat message:", error);
    return res.status(500).json({ success: false, message: "Unable to delete message." });
  }
};


const emitConversationEvent = (req, conversation, event, payload) => {
  const io = req.app.get("io");
  const doc = conversation.proposal || conversation.request;
  const room = conversation.proposal ? `chat:seatswap:${doc._id}` : `chat:${doc._id}`;
  io?.to(room).emit(event, payload);
};

export const reactToChatMessage = async (req, res) => {
  try {
    const conversation = await getConversation(req);
    if (guardConversation(conversation, res)) return;
    const { key } = req.body || {};
    const allowed = ["like", "love", "laugh", "surprise", "sad", "thanks"];
    if (!allowed.includes(key)) return res.status(400).json({ success: false, message: "Invalid reaction." });
    const message = await ChatMessage.findOne({ _id: req.params.messageId, ...conversationFields(conversation), deletedAt: null });
    if (!message) return res.status(404).json({ success: false, message: "Message not found." });
    const existing = message.reactions.find((r) => String(r.user) === String(req.user._id));
    if (existing?.key === key) message.reactions = message.reactions.filter((r) => String(r.user) !== String(req.user._id));
    else if (existing) existing.key = key;
    else message.reactions.push({ user: req.user._id, key });
    await message.save();
    const payload = { _id: message._id, reactions: message.reactions };
    emitConversationEvent(req, conversation, "chat:reaction-updated", payload);
    return res.json({ success: true, ...payload });
  } catch (error) {
    console.error("React to message:", error);
    return res.status(500).json({ success: false, message: "Unable to update reaction." });
  }
};

export const forwardChatMessage = async (req, res) => {
  try {
    const sourceConversation = await getConversation(req);
    if (guardConversation(sourceConversation, res)) return;
    const source = await ChatMessage.findOne({ _id: req.params.messageId, ...conversationFields(sourceConversation), deletedAt: null, deletedFor: { $ne: req.user._id } });
    if (!source) return res.status(404).json({ success: false, message: "Message not found." });
    const targetId = String(req.body?.targetId || "");
    const targetIsSeatSwap = req.body?.targetType === "seatswap";
    const targetConversation = targetIsSeatSwap
      ? await getConversation({ ...req, params: { proposalId: targetId } })
      : await getConversation({ ...req, params: { requestId: targetId } });
    if (guardConversation(targetConversation, res)) return;
    const forwarded = await ChatMessage.create({
      ...conversationFields(targetConversation),
      sender: req.user._id,
      text: source.text,
      attachments: source.attachments,
      forwardedFrom: source._id,
    });
    const populated = await ChatMessage.findById(forwarded._id).populate("sender", "name").lean();
    const payload = serializeMessage(req, populated);
    emitConversationEvent(req, targetConversation, "chat:new-message", payload);
    return res.status(201).json({ success: true, message: payload });
  } catch (error) {
    console.error("Forward message:", error);
    return res.status(500).json({ success: false, message: "Unable to forward message." });
  }
};

export const markChatMessageRead = async (req, res) => {
  try {
    const conversation = await getConversation(req);
    if (guardConversation(conversation, res)) return;
    const message = await ChatMessage.findOne({ _id: req.params.messageId, ...conversationFields(conversation), sender: { $ne: req.user._id }, deletedAt: null });
    if (!message) return res.status(404).json({ success: false, message: "Message not found." });
    if (!message.readBy.some((id) => String(id) === String(req.user._id))) message.readBy.push(req.user._id);
    message.readAt = new Date();
    await message.save();
    const payload = { _id: message._id, userId: String(req.user._id), readAt: message.readAt };
    emitConversationEvent(req, conversation, "chat:message-read", payload);
    return res.json({ success: true, ...payload });
  } catch (error) {
    console.error("Mark message read:", error);
    return res.status(500).json({ success: false, message: "Unable to mark message read." });
  }
};

export const markChatMessageDelivered = async (req, res) => {
  try {
    const conversation = await getConversation(req);
    if (guardConversation(conversation, res)) return;
    const message = await ChatMessage.findOne({ _id: req.params.messageId, ...conversationFields(conversation), sender: { $ne: req.user._id }, deletedAt: null });
    if (!message) return res.status(404).json({ success: false, message: "Message not found." });
    if (!message.deliveredTo.some((id) => String(id) === String(req.user._id))) message.deliveredTo.push(req.user._id);
    await message.save();
    const payload = { _id: message._id, userId: String(req.user._id), deliveredAt: new Date() };
    emitConversationEvent(req, conversation, "chat:message-delivered", payload);
    return res.json({ success: true, ...payload });
  } catch (error) {
    console.error("Mark message delivered:", error);
    return res.status(500).json({ success: false, message: "Unable to mark message delivered." });
  }
};
