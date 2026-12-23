import mongoose from "mongoose";

export const VALID_SELLING_PRICE_MODES = ["manual", "fixed"];

const appSettingSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: "global" },
    sellingPriceMode: {
      type: String,
      enum: VALID_SELLING_PRICE_MODES,
      default: "manual"
    },
    salesmanCanViewProfit: {
      type: Boolean,
      default: false
    },
    salesmanVisibilityDays: {
      type: Number,
      default: 30,
      min: 1,
      max: 3650
    },
    expiryAlertDays: {
      type: Number,
      default: 60,
      min: 1,
      max: 3650
    },
    initialBatchExpiryMigrated: {
      type: Boolean,
      default: false
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },
    pharmacyCatalogSeeded: {
      type: Boolean,
      default: false
    }
  },
  { timestamps: true }
);

export const AppSetting = mongoose.model("AppSetting", appSettingSchema);
