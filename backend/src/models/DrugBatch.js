import mongoose from "mongoose";

const drugBatchSchema = new mongoose.Schema(
  {
    product_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
      index: true
    },
    batchNumber: {
      type: String,
      required: true,
      trim: true
    },
    initialQuantity: {
      type: Number,
      required: true,
      min: 0
    },
    remainingQuantity: {
      type: Number,
      required: true,
      min: 0
    },
    purchasePrice: {
      type: Number,
      default: 0,
      min: 0
    },
    sellingPrice: {
      type: Number,
      default: 0,
      min: 0
    },
    manufacturingDate: {
      type: Date,
      default: null
    },
    expiryDate: {
      type: Date,
      required: true,
      index: true
    },
    supplier: {
      type: String,
      trim: true,
      default: ""
    },
    notes: {
      type: String,
      trim: true,
      default: ""
    },
    isInitialStockMigration: {
      type: Boolean,
      default: false
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    }
  },
  { timestamps: true }
);

drugBatchSchema.index({ product_id: 1, batchNumber: 1 }, { unique: true });
drugBatchSchema.index({ product_id: 1, expiryDate: 1 });

export const DrugBatch = mongoose.model("DrugBatch", drugBatchSchema);
