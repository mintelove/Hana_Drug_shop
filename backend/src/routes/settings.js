import express from "express";
import { body } from "express-validator";
import { protect, authorize } from "../middleware/auth.js";
import { handleValidation } from "../utils/validation.js";
import { emitStockUpdate } from "../utils/socket.js";
import { VALID_SELLING_PRICE_MODES } from "../models/AppSetting.js";
import {
  getGlobalSettings,
  updateSellingPriceMode,
  getSalesmanVisibilitySettings,
  updateSalesmanVisibilitySettings,
  getExpiryAlertSettings,
  updateExpiryAlertSettings
} from "../services/settingsService.js";
import { syncExpiryNotificationsForAllBatches } from "../services/batchService.js";
import { isDeveloperSuperAdmin } from "../utils/roles.js";
import { recordDeveloperAudit } from "../services/developerAuditService.js";

const router = express.Router();

/**
 * GET /api/settings/selling-price-mode
 * Authenticated users (admin, salesman, purchaser, developer_super_admin) can read global POS & visibility settings.
 */
router.get("/selling-price-mode", protect, async (req, res, next) => {
  try {
    const [setting, salesmanVisibility, expirySettings] = await Promise.all([
      getGlobalSettings(),
      getSalesmanVisibilitySettings(),
      getExpiryAlertSettings()
    ]);
    return res.json({
      success: true,
      sellingPriceMode: setting.sellingPriceMode || "manual",
      salesmanCanViewProfit: salesmanVisibility.salesmanCanViewProfit,
      salesmanVisibilityDays: salesmanVisibility.salesmanVisibilityDays,
      minAllowedDate: salesmanVisibility.minAllowedDate,
      maxAllowedDate: salesmanVisibility.maxAllowedDate,
      expiryAlertDays: expirySettings.expiryAlertDays,
      updatedAt: setting.updatedAt,
      updatedBy: setting.updatedBy
        ? {
            _id: setting.updatedBy._id,
            name: setting.updatedBy.name,
            email: setting.updatedBy.email
          }
        : null
    });
  } catch (error) {
    return next(error);
  }
});

/**
 * GET /api/settings/expiry-alerts
 * Returns persistent Drug Expiry Notification window configuration (defaults to 60 days).
 */
router.get("/expiry-alerts", protect, async (req, res, next) => {
  try {
    const expirySettings = await getExpiryAlertSettings();
    return res.json({
      success: true,
      expiryAlertDays: expirySettings.expiryAlertDays,
      updatedAt: expirySettings.updatedAt
    });
  } catch (error) {
    return next(error);
  }
});

/**
 * PUT /api/settings/expiry-alerts
 * Strictly Admin / Developer Super Admin: update Drug Expiry Notification period (days) and re-evaluate alerts.
 */
router.put(
  "/expiry-alerts",
  protect,
  authorize("admin"),
  [
    body("expiryAlertDays")
      .isInt({ min: 1, max: 3650 })
      .withMessage("expiryAlertDays must be a whole number between 1 and 3650.")
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const updated = await updateExpiryAlertSettings(req.body.expiryAlertDays, req.user._id);
      const syncResult = await syncExpiryNotificationsForAllBatches({ emitRealtime: true });

      emitStockUpdate({
        type: "expiry-settings-updated",
        expiryAlertDays: updated.expiryAlertDays
      });

      if (isDeveloperSuperAdmin(req.user.role)) {
        await recordDeveloperAudit({
          req,
          action: "DEVELOPER_SETTINGS_UPDATED",
          targetType: "AppSetting",
          details: `Updated expiry alert notification window to ${updated.expiryAlertDays} day(s). Synced alerts (created=${syncResult.created}, updated=${syncResult.updated}, removed=${syncResult.removed}).`,
          status: "success"
        });
      }

      return res.json({
        success: true,
        expiryAlertDays: updated.expiryAlertDays,
        updatedAt: updated.updatedAt,
        syncResult,
        message: `Expiry notification window saved: ${updated.expiryAlertDays} day(s) before expiry.`
      });
    } catch (error) {
      return next(error);
    }
  }
);

/**
 * GET /api/settings/salesman-visibility
 * Returns active Salesman Profit access toggle & rolling historical day bounds.
 */
router.get("/salesman-visibility", protect, async (req, res, next) => {
  try {
    const visibility = await getSalesmanVisibilitySettings();
    return res.json({
      success: true,
      salesmanCanViewProfit: visibility.salesmanCanViewProfit,
      salesmanVisibilityDays: visibility.salesmanVisibilityDays,
      minAllowedDate: visibility.minAllowedDate,
      maxAllowedDate: visibility.maxAllowedDate,
      updatedAt: visibility.updatedAt,
      updatedBy: visibility.updatedBy
        ? {
            _id: visibility.updatedBy._id,
            name: visibility.updatedBy.name,
            email: visibility.updatedBy.email
          }
        : null
    });
  } catch (error) {
    return next(error);
  }
});

/**
 * PUT /api/settings/salesman-visibility
 * Strictly Admin / Developer Super Admin: update Salesman Profit visibility and rolling days window.
 */
router.put(
  "/salesman-visibility",
  protect,
  authorize("admin"),
  [
    body("salesmanCanViewProfit").isBoolean().withMessage("salesmanCanViewProfit must be true or false."),
    body("salesmanVisibilityDays")
      .isInt({ min: 1, max: 3650 })
      .withMessage("salesmanVisibilityDays must be a whole number between 1 and 3650.")
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const { salesmanCanViewProfit, salesmanVisibilityDays } = req.body;
      const updated = await updateSalesmanVisibilitySettings(
        { salesmanCanViewProfit, salesmanVisibilityDays },
        req.user._id
      );

      emitStockUpdate({
        type: "salesman-visibility-updated",
        salesmanCanViewProfit: updated.salesmanCanViewProfit,
        salesmanVisibilityDays: updated.salesmanVisibilityDays,
        minAllowedDate: updated.minAllowedDate,
        maxAllowedDate: updated.maxAllowedDate
      });

      if (isDeveloperSuperAdmin(req.user.role)) {
        await recordDeveloperAudit({
          req,
          action: "DEVELOPER_SETTINGS_UPDATED",
          targetType: "AppSetting",
          details: `Updated salesman visibility: Profit=${updated.salesmanCanViewProfit}, Days=${updated.salesmanVisibilityDays}.`,
          status: "success"
        });
      }

      return res.json({
        success: true,
        salesmanCanViewProfit: updated.salesmanCanViewProfit,
        salesmanVisibilityDays: updated.salesmanVisibilityDays,
        minAllowedDate: updated.minAllowedDate,
        maxAllowedDate: updated.maxAllowedDate,
        updatedAt: updated.updatedAt,
        message: "Salesman data visibility settings saved successfully."
      });
    } catch (error) {
      return next(error);
    }
  }
);

/**
 * PUT /api/settings/selling-price-mode
 * Strictly Admin-only: switch between "manual" and "fixed" selling price modes.
 */
router.put(
  "/selling-price-mode",
  protect,
  authorize("admin"),
  [
    body("sellingPriceMode")
      .isString()
      .isIn(VALID_SELLING_PRICE_MODES)
      .withMessage("sellingPriceMode must be either 'manual' or 'fixed'.")
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const { sellingPriceMode } = req.body;
      const updated = await updateSellingPriceMode(sellingPriceMode, req.user._id);

      emitStockUpdate({
        type: "selling-mode-updated",
        sellingPriceMode: updated.sellingPriceMode
      });

      if (isDeveloperSuperAdmin(req.user.role)) {
        await recordDeveloperAudit({
          req,
          action: "DEVELOPER_SETTINGS_UPDATED",
          targetType: "AppSetting",
          details: `Changed sellingPriceMode to '${updated.sellingPriceMode}'.`,
          status: "success"
        });
      }

      return res.json({
        success: true,
        sellingPriceMode: updated.sellingPriceMode,
        updatedAt: updated.updatedAt,
        message:
          updated.sellingPriceMode === "fixed"
            ? "Selling price mode updated to Fixed Selling Price."
            : "Selling price mode updated to Manual Selling Price."
      });
    } catch (error) {
      return next(error);
    }
  }
);

export default router;
