import { AppSetting, VALID_SELLING_PRICE_MODES } from "../models/AppSetting.js";

const GLOBAL_KEY = "global";

/**
 * Retrieve the persistent global AppSetting document (auto-initializes to "manual" if absent).
 */
export async function getGlobalSettings() {
  let setting = await AppSetting.findOne({ key: GLOBAL_KEY }).populate("updatedBy", "name email role");
  if (!setting) {
    try {
      setting = await AppSetting.create({
        key: GLOBAL_KEY,
        sellingPriceMode: "manual"
      });
    } catch (err) {
      // Handle rare concurrent creation race
      if (err?.code === 11000) {
        setting = await AppSetting.findOne({ key: GLOBAL_KEY }).populate("updatedBy", "name email role");
      } else {
        throw err;
      }
    }
  }
  return setting;
}

/**
 * Get the active selling price mode ("manual" | "fixed"). Defaults cleanly to "manual".
 */
export async function getSellingPriceMode() {
  const setting = await getGlobalSettings();
  return VALID_SELLING_PRICE_MODES.includes(setting?.sellingPriceMode)
    ? setting.sellingPriceMode
    : "manual";
}

/**
 * Persist the active selling price mode (Admin-only action validated at route layer).
 */
export async function updateSellingPriceMode(mode, userId) {
  if (!VALID_SELLING_PRICE_MODES.includes(mode)) {
    throw new Error("Invalid selling price mode. Must be 'manual' or 'fixed'.");
  }

  const setting = await AppSetting.findOneAndUpdate(
    { key: GLOBAL_KEY },
    {
      $set: {
        sellingPriceMode: mode,
        updatedBy: userId || null
      }
    },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  ).populate("updatedBy", "name email role");

  return setting;
}
