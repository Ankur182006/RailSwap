import Notification from "../models/Notification.js";

export const createNotification = async (
  io,
  { userId, title, message, type = "system", requestId = null, actionUrl = "" }
) => {
  if (!userId) return null;
  const notification = await Notification.create({
    user: userId, title, message, type, requestId, actionUrl
  });
  const payload = {
    _id: notification._id,
    title: notification.title,
    message: notification.message,
    type: notification.type,
    requestId: notification.requestId,
    actionUrl: notification.actionUrl,
    isRead: notification.isRead,
    createdAt: notification.createdAt,
  };
  io?.to(`user:${userId}`).emit("notification:new", payload);
  return notification;
};

export const createBroadcast = async (io, { title, message, actionUrl = "" }) => {
  const User = (await import("../models/User.js")).default;
  const users = await User.find({ role: "user" }).select("_id").lean();
  if (!users.length) return { count: 0 };
  const docs = users.map(({ _id }) => ({
    user: _id, title, message, type: "broadcast", actionUrl
  }));
  const created = await Notification.insertMany(docs, { ordered: false });
  const byUser = new Map(created.map((n) => [String(n.user), n]));
  for (const user of users) {
    const n = byUser.get(String(user._id));
    if (!n) continue;
    io?.to(`user:${user._id}`).emit("notification:new", {
      _id: n._id, title: n.title, message: n.message, type: n.type,
      actionUrl: n.actionUrl, isRead: n.isRead, createdAt: n.createdAt
    });
  }
  return { count: created.length };
};
