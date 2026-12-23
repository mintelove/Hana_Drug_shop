import express from "express";
import { body } from "express-validator";
import { DrugBatch } from "../models/DrugBatch.js";
import { Product } from "../models/Product.js";
import { Notification } from "../models/Notification.js";
import { protect, authorize } from "../middleware/auth.js";
import { handleValidation } from "../utils/validation.js";
import { emitStockUpdate } from "../utils/socket.js";
import { getExpiryAlertSettings } from "../services/settingsService.js";
import {
  buildExpiryAlertsSummary,
  formatBatchForClient,
  parseDateOnlyUTC,
  syncExpiryNotificationsForAllBatches,
  syncProductStockFromBatches
} from "../services/batchService.js";
import { isAdminOrDev } from "../utils/roles.js";

const router = express.Router();

/**
 * GET /api/batches/alerts
 * Admin / Developer Super Admin only: return critical expiry & expired batch alert feed.
 */
router.get("/alerts", protect, authorize("admin"), async (req, res, next) => {
  try {
    const summary = await buildExpiryAlertsSummary();
    return res.json({ success: true, ...summary });
  } catch (error) {
    return next(error);
  }
});

/**
 * GET /api/batches
 * Admin / Purchaser: list & filter drug batches with dynamic expiry statuses.
 */
router.get("/", protect, authorize("admin", "purchaser"), async (req, res, next) => {
  try {
    const { productId, status, search, supplier } = req.query;
    const { expiryAlertDays } = await getExpiryAlertSettings();
    const query = {};
    if (productId) query.product_id = productId;
    if (supplier) query.supplier = { $regex: String(supplier).trim(), $options: "i" };

    const batches = await DrugBatch.find(query)
      .populate("product_id", "name genericName strength dosageForm unit category lowStockThreshold minSellingPrice purchasedPrice")
      .sort({ expiryDate: 1, createdAt: 1 });

    const now = new Date();
    const q = String(search || "").trim().toLowerCase();
    const formatted = batches
      .map((b) => {
        const formattedBatch = formatBatchForClient(b, expiryAlertDays, now);
        if (formattedBatch.product_id && typeof formattedBatch.product_id === "object") {
          formattedBatch.productName = formattedBatch.product_id.name;
        }
        return formattedBatch;
      })
      .filter((b) => {
        if (status && status !== "all" && b.statusKey !== status) return false;
        if (q) {
          const hay = `${b.batchNumber || ""} ${b.supplier || ""} ${b.productName || ""}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

    return res.json({ success: true, expiryAlertDays, batches: formatted });
  } catch (error) {
    return next(error);
  }
});

/**
 * GET /api/batches/product/:productId
 * Returns batches for a specific drug (hides purchase cost fields from salesmen).
 */
router.get("/product/:productId", protect, async (req, res, next) => {
  try {
    const { productId } = req.params;
    if (!/^[0-9a-fA-F]{24}$/.test(productId)) {
      return res.status(400).json({ success: false, message: "Invalid product ID." });
    }

    const product = await Product.findById(productId).lean();
    if (!product) {
      return res.status(404).json({ success: false, message: "Drug not found." });
    }

    const { expiryAlertDays } = await getExpiryAlertSettings();
    const batches = await DrugBatch.find({ product_id: productId }).sort({ expiryDate: 1, createdAt: 1 });
    const includeCost = isAdminOrDev(req.user.role) || req.user.role === "purchaser";
    const now = new Date();

    const formatted = batches.map((b) => {
      const item = formatBatchForClient(b, expiryAlertDays, now);
      if (!includeCost) {
        delete item.purchasePrice;
      }
      return item;
    });

    if (!includeCost) {
      delete product.purchasedPrice;
    }

    return res.json({
      success: true,
      product,
      expiryAlertDays,
      batches: formatted
    });
  } catch (error) {
    return next(error);
  }
});

/**
 * POST /api/batches
 * Admin / Developer Super Admin: add a new batch to an existing drug and reconcile inventory.
 */
router.post(
  "/",
  protect,
  authorize("admin"),
  [
    body("productId").isMongoId().withMessage("Valid drug selection is required."),
    body("batchNumber").trim().notEmpty().withMessage("Batch number is required."),
    body("quantity").isInt({ min: 1 }).withMessage("Batch quantity must be an integer >= 1."),
    body("expiryDate").notEmpty().withMessage("Expiry date is required."),
    body("purchasePrice").optional({ values: "null" }).isFloat({ min: 0 }),
    body("sellingPrice").optional({ values: "null" }).isFloat({ min: 0 })
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const {
        productId,
        batchNumber,
        quantity,
        purchasePrice,
        sellingPrice,
        manufacturingDate,
        expiryDate,
        supplier,
        notes
      } = req.body;

      const product = await Product.findById(productId);
      if (!product) {
        return res.status(404).json({ success: false, message: "Selected drug not found." });
      }

      const parsedExpiry = parseDateOnlyUTC(expiryDate);
      if (!parsedExpiry) {
        return res.status(400).json({ success: false, message: "Valid expiry date (YYYY-MM-DD) is required." });
      }

      let parsedMfg = null;
      if (manufacturingDate && String(manufacturingDate).trim() !== "") {
        parsedMfg = parseDateOnlyUTC(manufacturingDate);
        if (!parsedMfg) {
          return res.status(400).json({ success: false, message: "Manufacturing date is invalid." });
        }
        if (parsedMfg.getTime() > parsedExpiry.getTime()) {
          return res.status(400).json({
            success: false,
            message: "Manufacturing date cannot be later than expiry date."
          });
        }
      }

      const normalizedBatchNumber = String(batchNumber).trim();
      const duplicate = await DrugBatch.findOne({
        product_id: productId,
        batchNumber: { $regex: `^${normalizedBatchNumber.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" }
      });
      if (duplicate) {
        return res.status(400).json({
          success: false,
          message: `Batch number "${normalizedBatchNumber}" already exists for "${product.name}".`
        });
      }

      const qtyNum = Math.floor(Number(quantity));
      const finalPurchasePrice =
        purchasePrice !== undefined && purchasePrice !== null && String(purchasePrice).trim() !== ""
          ? Number(purchasePrice)
          : Number(product.purchasedPrice) || 0;
      const finalSellingPrice =
        sellingPrice !== undefined && sellingPrice !== null && String(sellingPrice).trim() !== ""
          ? Number(sellingPrice)
          : Number(product.minSellingPrice) || 0;

      if (finalSellingPrice > 0 && finalSellingPrice < finalPurchasePrice) {
        return res.status(400).json({
          success: false,
          message: "Selling price must be greater than or equal to purchase price."
        });
      }

      const batch = await DrugBatch.create({
        product_id: productId,
        batchNumber: normalizedBatchNumber,
        initialQuantity: qtyNum,
        remainingQuantity: qtyNum,
        purchasePrice: finalPurchasePrice,
        sellingPrice: finalSellingPrice,
        manufacturingDate: parsedMfg,
        expiryDate: parsedExpiry,
        supplier: String(supplier || "").trim(),
        notes: String(notes || "").trim(),
        isInitialStockMigration: false,
        createdBy: req.user._id
      });

      // Keep product initialStock & quantity synchronized cleanly
      product.initialStock = (Number(product.initialStock) || 0) + qtyNum;
      await product.save();
      const { product: updatedProduct } = await syncProductStockFromBatches(product._id);

      await syncExpiryNotificationsForAllBatches({ emitRealtime: true });
      emitStockUpdate({ type: "batch-created", productId: product._id, batchId: batch._id, product: updatedProduct });

      const { expiryAlertDays } = await getExpiryAlertSettings();
      return res.status(201).json({
        success: true,
        message: `Batch ${batch.batchNumber} added successfully.`,
        batch: formatBatchForClient(batch, expiryAlertDays),
        product: updatedProduct
      });
    } catch (error) {
      if (error?.code === 11000) {
        return res.status(400).json({ success: false, message: "Duplicate batch number for this drug." });
      }
      return next(error);
    }
  }
);

/**
 * PUT /api/batches/:id
 * Admin / Developer Super Admin: update batch info or remaining quantity.
 */
router.put(
  "/:id",
  protect,
  authorize("admin"),
  [
    body("batchNumber").optional().trim().notEmpty(),
    body("remainingQuantity").optional().isInt({ min: 0 }).withMessage("Remaining quantity cannot be negative."),
    body("quantity").optional().isInt({ min: 0 }).withMessage("Quantity cannot be negative."),
    body("purchasePrice").optional({ values: "null" }).isFloat({ min: 0 }),
    body("sellingPrice").optional({ values: "null" }).isFloat({ min: 0 })
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const batch = await DrugBatch.findById(req.params.id);
      if (!batch) {
        return res.status(404).json({ success: false, message: "Batch not found." });
      }

      if (req.body.batchNumber !== undefined) {
        const nextNum = String(req.body.batchNumber).trim();
        const conflict = await DrugBatch.findOne({
          _id: { $ne: batch._id },
          product_id: batch.product_id,
          batchNumber: { $regex: `^${nextNum.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" }
        });
        if (conflict) {
          return res.status(400).json({
            success: false,
            message: `Another batch with number "${nextNum}" already exists for this drug.`
          });
        }
        batch.batchNumber = nextNum;
      }

      if (req.body.expiryDate !== undefined) {
        const parsedExp = parseDateOnlyUTC(req.body.expiryDate);
        if (!parsedExp) {
          return res.status(400).json({ success: false, message: "Valid expiry date is required." });
        }
        batch.expiryDate = parsedExp;
        batch.isInitialStockMigration = false;
      }

      if (req.body.manufacturingDate !== undefined) {
        if (!req.body.manufacturingDate || String(req.body.manufacturingDate).trim() === "") {
          batch.manufacturingDate = null;
        } else {
          const parsedMfg = parseDateOnlyUTC(req.body.manufacturingDate);
          if (!parsedMfg) {
            return res.status(400).json({ success: false, message: "Manufacturing date is invalid." });
          }
          batch.manufacturingDate = parsedMfg;
        }
      }

      if (
        batch.manufacturingDate &&
        batch.expiryDate &&
        batch.manufacturingDate.getTime() > batch.expiryDate.getTime()
      ) {
        return res.status(400).json({
          success: false,
          message: "Manufacturing date cannot be later than expiry date."
        });
      }

      const incomingQty =
        req.body.remainingQuantity !== undefined
          ? Number(req.body.remainingQuantity)
          : req.body.quantity !== undefined
            ? Number(req.body.quantity)
            : undefined;

      if (incomingQty !== undefined) {
        if (!Number.isFinite(incomingQty) || incomingQty < 0) {
          return res.status(400).json({ success: false, message: "Remaining quantity must be >= 0." });
        }
        const safeQty = Math.floor(incomingQty);
        batch.remainingQuantity = safeQty;
        if (safeQty > batch.initialQuantity) {
          batch.initialQuantity = safeQty;
        }
      }

      if (req.body.purchasePrice !== undefined && req.body.purchasePrice !== null && String(req.body.purchasePrice).trim() !== "") {
        batch.purchasePrice = Number(req.body.purchasePrice);
      }
      if (req.body.sellingPrice !== undefined && req.body.sellingPrice !== null && String(req.body.sellingPrice).trim() !== "") {
        batch.sellingPrice = Number(req.body.sellingPrice);
      }
      if (batch.sellingPrice > 0 && batch.sellingPrice < batch.purchasePrice) {
        return res.status(400).json({
          success: false,
          message: "Selling price must be greater than or equal to purchase price."
        });
      }
      if (req.body.supplier !== undefined) batch.supplier = String(req.body.supplier || "").trim();
      if (req.body.notes !== undefined) batch.notes = String(req.body.notes || "").trim();

      await batch.save();
      const { product: updatedProduct } = await syncProductStockFromBatches(batch.product_id);
      await syncExpiryNotificationsForAllBatches({ emitRealtime: true });
      emitStockUpdate({ type: "batch-updated", productId: batch.product_id, batchId: batch._id, product: updatedProduct });

      const { expiryAlertDays } = await getExpiryAlertSettings();
      return res.json({
        success: true,
        message: `Batch ${batch.batchNumber} updated successfully.`,
        batch: formatBatchForClient(batch, expiryAlertDays),
        product: updatedProduct
      });
    } catch (error) {
      return next(error);
    }
  }
);

/**
 * DELETE /api/batches/:id
 * Admin / Developer Super Admin: remove a batch and reconcile product stock + notifications.
 */
router.delete("/:id", protect, authorize("admin"), async (req, res, next) => {
  try {
    const batch = await DrugBatch.findById(req.params.id);
    if (!batch) {
      return res.status(404).json({ success: false, message: "Batch not found." });
    }

    const productId = batch.product_id;
    const batchNum = batch.batchNumber;
    await DrugBatch.findByIdAndDelete(batch._id);
    await Notification.deleteMany({ batch_id: batch._id });
    const { product: updatedProduct } = await syncProductStockFromBatches(productId);
    await syncExpiryNotificationsForAllBatches({ emitRealtime: true });
    emitStockUpdate({ type: "batch-deleted", productId, batchId: batch._id, product: updatedProduct });

    return res.json({
      success: true,
      message: `Batch ${batchNum} deleted and product stock reconciled.`,
      product: updatedProduct
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
