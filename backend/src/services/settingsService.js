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

const pad2 = (n) => String(n).padStart(2, "0");
export const formatServerLocalDate = (d) =>
  `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

/**
 * Compute rolling [windowStart .. windowEnd] bounds for a configured day count.
 * 7 days means Today + previous 6 calendar days (7 calendar days total ending today).
 */
export function computeRollingDateWindow(days = 30) {
  const safeDays = Math.min(3650, Math.max(1, Number.parseInt(days, 10) || 30));
  const now = new Date();
  const windowEnd = new Date(now);
  windowEnd.setHours(23, 59, 59, 999);

  const windowStart = new Date(now);
  windowStart.setHours(0, 0, 0, 0);
  windowStart.setDate(windowStart.getDate() - (safeDays - 1));

  return {
    days: safeDays,
    windowStart,
    windowEnd,
    minAllowedDate: formatServerLocalDate(windowStart),
    maxAllowedDate: formatServerLocalDate(windowEnd)
  };
}

/**
 * Retrieve persistent Salesman data visibility and Profit access settings with rolling bounds.
 */
export async function getSalesmanVisibilitySettings() {
  const setting = await getGlobalSettings();
  const salesmanCanViewProfit = Boolean(setting?.salesmanCanViewProfit);
  const salesmanVisibilityDays = Math.min(3650, Math.max(1, Number(setting?.salesmanVisibilityDays) || 30));
  const windowBounds = computeRollingDateWindow(salesmanVisibilityDays);

  return {
    salesmanCanViewProfit,
    salesmanVisibilityDays: windowBounds.days,
    minAllowedDate: windowBounds.minAllowedDate,
    maxAllowedDate: windowBounds.maxAllowedDate,
    windowStart: windowBounds.windowStart,
    windowEnd: windowBounds.windowEnd,
    updatedAt: setting?.updatedAt || null,
    updatedBy: setting?.updatedBy || null
  };
}

/**
 * Persist Salesman Profit access toggle and historical day window (Admin / Developer Super Admin only).
 */
export async function updateSalesmanVisibilitySettings({ salesmanCanViewProfit, salesmanVisibilityDays }, userId) {
  const parsedDays = Number.parseInt(salesmanVisibilityDays, 10);
  if (!Number.isInteger(parsedDays) || parsedDays < 1 || parsedDays > 3650) {
    throw new Error("salesmanVisibilityDays must be a whole number between 1 and 3650.");
  }

  const setting = await AppSetting.findOneAndUpdate(
    { key: GLOBAL_KEY },
    {
      $set: {
        salesmanCanViewProfit: Boolean(salesmanCanViewProfit),
        salesmanVisibilityDays: parsedDays,
        updatedBy: userId || null
      }
    },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  ).populate("updatedBy", "name email role");

  const windowBounds = computeRollingDateWindow(parsedDays);
  return {
    salesmanCanViewProfit: Boolean(setting.salesmanCanViewProfit),
    salesmanVisibilityDays: windowBounds.days,
    minAllowedDate: windowBounds.minAllowedDate,
    maxAllowedDate: windowBounds.maxAllowedDate,
    windowStart: windowBounds.windowStart,
    windowEnd: windowBounds.windowEnd,
    updatedAt: setting.updatedAt,
    updatedBy: setting.updatedBy
  };
}

/**
 * Retrieve persistent Drug Expiry Notification period in days (defaults to 60 days / 2 months).
 */
export async function getExpiryAlertSettings() {
  const setting = await getGlobalSettings();
  const expiryAlertDays = Math.min(3650, Math.max(1, Number(setting?.expiryAlertDays) || 60));
  return {
    expiryAlertDays,
    updatedAt: setting?.updatedAt || null,
    updatedBy: setting?.updatedBy || null
  };
}

/**
 * Persist Drug Expiry Notification period in days (Admin / Developer Super Admin only).
 */
export async function updateExpiryAlertSettings(expiryAlertDays, userId) {
  const parsedDays = Number.parseInt(expiryAlertDays, 10);
  if (!Number.isInteger(parsedDays) || parsedDays < 1 || parsedDays > 3650) {
    throw new Error("expiryAlertDays must be a whole number between 1 and 3650.");
  }

  const setting = await AppSetting.findOneAndUpdate(
    { key: GLOBAL_KEY },
    {
      $set: {
        expiryAlertDays: parsedDays,
        updatedBy: userId || null
      }
    },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  ).populate("updatedBy", "name email role");

  return {
    expiryAlertDays: Number(setting.expiryAlertDays) || 60,
    updatedAt: setting.updatedAt,
    updatedBy: setting.updatedBy
  };
}
