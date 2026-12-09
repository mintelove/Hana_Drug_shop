import express from "express";
import { body } from "express-validator";
import { protect, authorize } from "../middleware/auth.js";
import { handleValidation } from "../utils/validation.js";
import { emitStockUpdate } from "../utils/socket.js";
import { VALID_SELLING_PRICE_MODES } from "../models/AppSetting.js";
import { getGlobalSettings, updateSellingPriceMode } from "../services/settingsService.js";
import { isDeveloperSuperAdmin } from "../utils/roles.js";
import { recordDeveloperAudit } from "../services/developerAuditService.js";

const router = express.Router();

/**
 * GET /api/settings/selling-price-mode
 * Authenticated users (admin, salesman, purchaser) can read the active selling price mode.
 */
router.get("/selling-price-mode", protect, async (req, res, next) => {
  try {
    const setting = await getGlobalSettings();
    return res.json({
      success: true,
      sellingPriceMode: setting.sellingPriceMode || "manual",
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
