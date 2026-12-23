import express from "express";
import { body } from "express-validator";
import { Product } from "../models/Product.js";
import { DrugBatch } from "../models/DrugBatch.js";
import { Notification } from "../models/Notification.js";
import { Sale } from "../models/Sale.js";
import { protect, authorize } from "../middleware/auth.js";
import { handleValidation } from "../utils/validation.js";
import { emitStockUpdate } from "../utils/socket.js";
import { APP_CURRENCY, getRecordCurrency, toAppCurrency } from "../utils/currency.js";
import { isAdminOrDev } from "../utils/roles.js";
import {
  enrichProductsWithBatches,
  parseDateOnlyUTC,
  reconcileStockAdjustmentToBatches,
  syncExpiryNotificationsForAllBatches,
  syncProductStockFromBatches
} from "../services/batchService.js";
import { INITIAL_STOCK_EXPIRY_ISO, INITIAL_STOCK_BATCH_NUMBER } from "../utils/migrateInitialBatchExpiry.js";

const router = express.Router();

router.get("/", protect, async (req, res, next) => {
  try {
    const { search, category } = req.query;
    const query = {};

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: "i" } },
        { genericName: { $regex: search, $options: "i" } },
        { brandName: { $regex: search, $options: "i" } },
        { strength: { $regex: search, $options: "i" } }
      ];
    }
    if (category) {
      query.category = category;
    }

    const includePurchaseCost = isAdminOrDev(req.user.role) || req.user.role === "purchaser";
    const products = await Product.find(query).sort({ createdAt: -1 });
    const normalizedProducts = products.map((product) => {
      const sourceCurrency = getRecordCurrency(product.currency);
      const data = product.toObject ? product.toObject() : { ...product };
      if (sourceCurrency !== APP_CURRENCY) {
        data.purchasedPrice = toAppCurrency(data.purchasedPrice || 0, sourceCurrency);
        data.minSellingPrice = toAppCurrency(data.minSellingPrice || 0, sourceCurrency);
        data.currency = APP_CURRENCY;
      }
      if (!includePurchaseCost) {
        delete data.purchasedPrice;
      }
      return data;
    });
    const enrichedProducts = await enrichProductsWithBatches(normalizedProducts);
    return res.json(enrichedProducts);
  } catch (error) {
    return next(error);
  }
});

router.post(
  "/",
  protect,
  authorize("admin"),
  [
    body("name").notEmpty(),
    body("purchasedPrice").optional().isFloat({ min: 0 }).withMessage("Purchased price must be a valid number ≥ 0"),
    body("minSellingPrice").optional().isFloat({ min: 0 }).withMessage("Minimum selling price must be a valid number ≥ 0"),
    body("quantity").isInt({ min: 0 }),
    body("category").notEmpty()
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const qty = Number(req.body.quantity) || 0;
      const purchasedPrice = Number(req.body.purchasedPrice) || 0;
      const minSellingPrice = Number(req.body.minSellingPrice) || 0;

      // Cross-field validation
      if (minSellingPrice < purchasedPrice) {
        return res.status(400).json({
          success: false,
          message: "Minimum selling price must be greater than or equal to purchased price"
        });
      }

      const initialExpiry =
        parseDateOnlyUTC(req.body.expiryDate) || new Date(INITIAL_STOCK_EXPIRY_ISO);

      const product = await Product.create({
        name: req.body.name,
        genericName: req.body.genericName || "",
        brandName: req.body.brandName || "",
        strength: req.body.strength || "",
        dosageForm: req.body.dosageForm || "",
        unit: req.body.unit || "",
        description: req.body.description || "",
        purchasedPrice,
        minSellingPrice,
        quantity: qty,
        category: req.body.category,
        lowStockThreshold: req.body.lowStockThreshold,
        currency: APP_CURRENCY,
        initialStock: qty,
        initialExpiryDate: initialExpiry,
        isSample: false
      });

      if (qty > 0) {
        const parsedMfg = req.body.manufacturingDate ? parseDateOnlyUTC(req.body.manufacturingDate) : null;
        const batchNum = String(req.body.batchNumber || "").trim() || INITIAL_STOCK_BATCH_NUMBER;
        await DrugBatch.create({
          product_id: product._id,
          batchNumber: batchNum,
          initialQuantity: qty,
          remainingQuantity: qty,
          purchasePrice: purchasedPrice,
          sellingPrice: minSellingPrice,
          manufacturingDate: parsedMfg,
          expiryDate: initialExpiry,
          supplier: String(req.body.supplier || "").trim(),
          isInitialStockMigration: !req.body.expiryDate && !req.body.batchNumber,
          createdBy: req.user._id
        });
        await syncProductStockFromBatches(product._id);
        await syncExpiryNotificationsForAllBatches({ emitRealtime: true });
      }

      const [enriched] = await enrichProductsWithBatches([product.toObject()]);
      emitStockUpdate({ type: "product-created", product: enriched });
      return res.status(201).json({
        success: true,
        message: "Product Added Successfully",
        product: enriched
      });
    } catch (error) {
      return next(error);
    }
  }
);

router.put(
  "/:id",
  protect,
  authorize("admin"),
  [
    body("name").optional().notEmpty(),
    body("purchasedPrice").optional().isFloat({ min: 0 }).withMessage("Purchased price must be a valid number ≥ 0"),
    body("minSellingPrice").optional().isFloat({ min: 0 }).withMessage("Minimum selling price must be a valid number ≥ 0"),
    body("quantity").optional().isInt({ min: 0 }),
    body("category").optional().notEmpty()
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const existing = await Product.findById(req.params.id);
      if (!existing) {
        return res.status(404).json({ message: "Product not found." });
      }

      // Resolve final values (use submitted value or fall back to existing)
      const purchasedPrice = req.body.purchasedPrice !== undefined ? Number(req.body.purchasedPrice) : (existing.purchasedPrice || 0);
      const minSellingPrice = req.body.minSellingPrice !== undefined ? Number(req.body.minSellingPrice) : (existing.minSellingPrice || 0);

      // Cross-field validation
      if (minSellingPrice < purchasedPrice) {
        return res.status(400).json({
          success: false,
          message: "Minimum selling price must be greater than or equal to purchased price"
        });
      }

      const updateData = {
        name: req.body.name,
        genericName: req.body.genericName,
        brandName: req.body.brandName,
        strength: req.body.strength,
        dosageForm: req.body.dosageForm,
        unit: req.body.unit,
        description: req.body.description,
        purchasedPrice,
        minSellingPrice,
        quantity: req.body.quantity,
        category: req.body.category,
        lowStockThreshold: req.body.lowStockThreshold,
        currency: APP_CURRENCY
      };
      if (req.body.quantity !== undefined && Number(req.body.quantity) > 0) {
        updateData.isSample = false;
      }
      // Remove undefined keys so we don't overwrite with undefined
      Object.keys(updateData).forEach((k) => updateData[k] === undefined && delete updateData[k]);

      // If quantity increased (restocking), increase initialStock by the same delta
      if (req.body.quantity !== undefined) {
        const newQty = Number(req.body.quantity);
        const oldQty = existing.quantity;
        if (newQty > oldQty) {
          const delta = newQty - oldQty;
          updateData.initialStock = (existing.initialStock || 0) + delta;
        }
      }

      const product = await Product.findByIdAndUpdate(req.params.id, updateData, { new: true });
      if (req.body.quantity !== undefined) {
        await reconcileStockAdjustmentToBatches(
          product,
          Number(req.body.quantity),
          req.body.expiryDate || null
        );
        await syncExpiryNotificationsForAllBatches({ emitRealtime: true });
      }
      const freshProduct = await Product.findById(req.params.id).lean();
      const [enriched] = await enrichProductsWithBatches([freshProduct]);
      emitStockUpdate({ type: "product-updated", product: enriched });
      return res.json({
        success: true,
        message: "Product Updated Successfully",
        product: enriched
      });
    } catch (error) {
      return next(error);
    }
  }
);

router.get("/:id/delete-check", protect, authorize("admin"), async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ message: "Product not found." });
    }
    const salesCount = await Sale.countDocuments({ product_id: product._id });
    return res.json({
      productId: product._id,
      name: product.name,
      quantity: product.quantity,
      salesCount,
      hasHistoricalSales: salesCount > 0
    });
  } catch (error) {
    return next(error);
  }
});

router.delete("/:id", protect, authorize("admin"), async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ message: "Product not found." });
    }
    const salesCount = await Sale.countDocuments({ product_id: product._id });
    await Product.findByIdAndDelete(req.params.id);
    await Promise.all([
      DrugBatch.deleteMany({ product_id: product._id }),
      Notification.deleteMany({ product_id: product._id })
    ]);
    emitStockUpdate({ type: "product-deleted", productId: req.params.id });
    return res.json({
      success: true,
      preservedSalesCount: salesCount,
      message:
        salesCount > 0
          ? `Drug "${product.name}" removed from active catalog. ${salesCount} historical transaction(s) remain preserved.`
          : `Drug "${product.name}" deleted successfully.`
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
