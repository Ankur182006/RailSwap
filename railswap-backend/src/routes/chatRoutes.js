import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import {
  getChatMessages,
  sendChatMessage,
  uploadChatAttachments,
  downloadChatAttachment,
  deleteChatMessage,
  editChatMessage,
  reactToChatMessage,
  forwardChatMessage,
  markChatMessageRead,
  markChatMessageDelivered,
} from "../controllers/chatController.js";

const router = express.Router();
const allowedMimeTypes = new Set([
  "image/jpeg", "image/png", "image/webp", "image/gif",
  "application/pdf",
  "video/mp4", "video/webm",
  "audio/webm", "audio/ogg", "audio/mpeg", "audio/wav", "audio/mp4",
  "text/plain", "text/csv",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
]);

// Small dependency-free multipart parser for chat attachments.
// Total request limit is 60 MB (up to five files, 12 MB each).
const parseChatMultipart = (req, res, next) => {
  const contentType = req.headers["content-type"] || "";
  const boundaryMatch = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i);
  if (!contentType.toLowerCase().startsWith("multipart/form-data") || !boundaryMatch) {
    return res.status(400).json({ success: false, message: "Expected multipart file upload." });
  }
  const boundary = Buffer.from(`--${(boundaryMatch[1] || boundaryMatch[2]).trim()}`);
  const chunks = [];
  let total = 0;
  req.on("data", (chunk) => {
    total += chunk.length;
    if (total > 60 * 1024 * 1024) {
      res.status(413).json({ success: false, message: "Total upload is too large. Select fewer or smaller files." });
      req.destroy();
      return;
    }
    chunks.push(chunk);
  });
  req.on("end", () => {
    try {
      const body = Buffer.concat(chunks);
      const fields = {};
      const files = [];
      let cursor = 0;
      while (cursor < body.length) {
        const start = body.indexOf(boundary, cursor);
        if (start < 0) break;
        let partStart = start + boundary.length;
        if (body.slice(partStart, partStart + 2).toString() === "--") break;
        if (body.slice(partStart, partStart + 2).toString() === "\r\n") partStart += 2;
        const next = body.indexOf(boundary, partStart);
        if (next < 0) break;
        let part = body.slice(partStart, next);
        if (part.slice(-2).toString() === "\r\n") part = part.slice(0, -2);
        const headerEnd = part.indexOf(Buffer.from("\r\n\r\n"));
        if (headerEnd < 0) { cursor = next; continue; }
        const headers = part.slice(0, headerEnd).toString("utf8");
        const data = part.slice(headerEnd + 4);
        const disposition = headers.match(/content-disposition:\s*form-data;([^\r\n]+)/i)?.[1] || "";
        const fieldName = disposition.match(/name="([^"]*)"/i)?.[1];
        const filename = disposition.match(/filename="([^"]*)"/i)?.[1];
        const mimeType = headers.match(/content-type:\s*([^\r\n]+)/i)?.[1]?.trim().toLowerCase() || "application/octet-stream";
        if (filename !== undefined && filename !== "") {
          if (files.length >= 5) return res.status(400).json({ success: false, message: "You can attach up to 5 files at once." });
          if (data.length > 12 * 1024 * 1024) return res.status(400).json({ success: false, message: `${filename} exceeds the 12 MB file limit.` });
          if (!allowedMimeTypes.has(mimeType)) return res.status(400).json({ success: false, message: `Unsupported file type: ${mimeType}` });
          files.push({
            originalname: filename.replace(/[\/\\\0\r\n]/g, "_").slice(0, 255),
            mimetype: mimeType,
            size: data.length,
            buffer: data,
          });
        } else if (fieldName) {
          fields[fieldName] = data.toString("utf8");
        }
        cursor = next;
      }
      req.body = { ...(req.body || {}), ...fields };
      req.files = files;
      if (!files.length) return res.status(400).json({ success: false, message: "Select at least one supported file." });
      next();
    } catch (error) {
      console.error("Multipart parsing error:", error);
      res.status(400).json({ success: false, message: "Unable to read uploaded files." });
    }
  });
  req.on("error", (error) => next(error));
};

router.use(authMiddleware);

// Message interactions
router.post("/seatswap/:proposalId/messages/:messageId/reactions", reactToChatMessage);
router.post("/seatswap/:proposalId/messages/:messageId/forward", forwardChatMessage);
router.post("/seatswap/:proposalId/messages/:messageId/read", markChatMessageRead);
router.post("/seatswap/:proposalId/messages/:messageId/delivered", markChatMessageDelivered);
router.post("/:requestId/messages/:messageId/reactions", reactToChatMessage);
router.post("/:requestId/messages/:messageId/forward", forwardChatMessage);
router.post("/:requestId/messages/:messageId/read", markChatMessageRead);
router.post("/:requestId/messages/:messageId/delivered", markChatMessageDelivered);

// SeatSwap chat routes
router.get("/seatswap/:proposalId/messages", getChatMessages);
router.post("/seatswap/:proposalId/messages", sendChatMessage);
router.post("/seatswap/:proposalId/messages/attachments", parseChatMultipart, uploadChatAttachments);
router.get("/seatswap/:proposalId/messages/:messageId/attachments/:fileId", downloadChatAttachment);
router.patch("/seatswap/:proposalId/messages/:messageId", editChatMessage);
router.delete("/seatswap/:proposalId/messages/:messageId", deleteChatMessage);

// Legacy ExchangeRequest chat routes
router.get("/:requestId/messages", getChatMessages);
router.post("/:requestId/messages", sendChatMessage);
router.post("/:requestId/messages/attachments", parseChatMultipart, uploadChatAttachments);
router.get("/:requestId/messages/:messageId/attachments/:fileId", downloadChatAttachment);
router.patch("/:requestId/messages/:messageId", editChatMessage);
router.delete("/:requestId/messages/:messageId", deleteChatMessage);

export default router;
