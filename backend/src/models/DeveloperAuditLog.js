import mongoose from "mongoose";

const developerAuditLogSchema = new mongoose.Schema(
  {
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    actorUsername: { type: String, default: "" },
    actorRole: { type: String, default: "" },
    action: { type: String, required: true, trim: true },
    targetType: { type: String, default: "" },
    targetId: { type: String, default: "" },
    details: { type: String, default: "" },
    ip: { type: String, default: "" },
    userAgent: { type: String, default: "" },
    status: { type: String, enum: ["success", "blocked", "failed"], default: "success" }
  },
  { timestamps: true }
);

developerAuditLogSchema.index({ createdAt: -1 });
developerAuditLogSchema.index({ action: 1, createdAt: -1 });

export const DeveloperAuditLog = mongoose.model("DeveloperAuditLog", developerAuditLogSchema);
