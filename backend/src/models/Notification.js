import mongoose from "mongoose";

import { ALL_VALID_ROLES } from "../utils/roles.js";

const notificationSchema = new mongoose.Schema(
  {
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    salesman_id: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    role: { type: String, enum: ALL_VALID_ROLES, default: "salesman" },
    title: { type: String },
    message: { type: String, required: true },
    type: { type: String, required: true },
    transaction_id: { type: mongoose.Schema.Types.ObjectId, ref: "Sale" },
    request_id: { type: mongoose.Schema.Types.ObjectId, ref: "EditRequest" },
    product_id: { type: mongoose.Schema.Types.ObjectId, ref: "Product", default: null },
    batch_id: { type: mongoose.Schema.Types.ObjectId, ref: "DrugBatch", default: null },
    batchNumber: { type: String, default: "" },
    expiryDate: { type: Date, default: null },
    severity: {
      type: String,
      enum: ["normal", "warning", "critical_near_expiry", "critical_expired", ""],
      default: ""
    },
    alertKey: { type: String, default: "" },
    isRead: { type: Boolean, default: false }
  },
  { timestamps: true }
);

notificationSchema.index({ user_id: 1, isRead: 1 });
notificationSchema.index({ salesman_id: 1, isRead: 1 });
notificationSchema.index({ user_id: 1, alertKey: 1 });

notificationSchema.pre("save", function (next) {
  if (this.salesman_id && !this.user_id) {
    this.user_id = this.salesman_id;
  }
  if (this.user_id && !this.salesman_id) {
    this.salesman_id = this.user_id;
  }
  next();
});

export const Notification = mongoose.model("Notification", notificationSchema);
