import { DeveloperAuditLog } from "../models/DeveloperAuditLog.js";

/**
 * Safely records security & developer-super-admin audit events in MongoDB.
 * Never persists passwords, tokens, or sensitive credentials, and never crashes callers.
 */
export const recordDeveloperAudit = async ({
  req = null,
  user = null,
  actorId = null,
  actorUsername = "",
  actorRole = "",
  action,
  targetType = "",
  targetId = "",
  details = "",
  status = "success"
}) => {
  try {
    const resolvedUser = user || req?.user || null;
    const ipHeader = req?.headers?.["x-forwarded-for"];
    const ip =
      (Array.isArray(ipHeader) ? ipHeader[0] : String(ipHeader || "").split(",")[0].trim()) ||
      req?.ip ||
      req?.socket?.remoteAddress ||
      "";
    const userAgent = req?.headers?.["user-agent"] || "";

    await DeveloperAuditLog.create({
      actorId: actorId || resolvedUser?._id || null,
      actorUsername: actorUsername || resolvedUser?.username || resolvedUser?.name || resolvedUser?.email || "",
      actorRole: actorRole || resolvedUser?.role || "",
      action,
      targetType,
      targetId: targetId ? String(targetId) : "",
      details,
      ip,
      userAgent: String(userAgent).slice(0, 300),
      status
    });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error("Developer audit logging failed:", err.message);
  }
};
