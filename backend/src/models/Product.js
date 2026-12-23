import mongoose from "mongoose";

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    genericName: { type: String, trim: true, default: "" },
    brandName: { type: String, trim: true, default: "" },
    strength: { type: String, trim: true, default: "" },
    dosageForm: { type: String, trim: true, default: "" },
    unit: { type: String, trim: true, default: "" },
    description: { type: String, trim: true, default: "" },
    purchasedPrice: { type: Number, default: 0, min: 0 },
    minSellingPrice: { type: Number, default: 0, min: 0 },
    currency: { type: String, default: "ETB", enum: ["ETB", "USD"] },
    quantity: { type: Number, required: true, min: 0 },
    initialStock: { type: Number, default: 0, min: 0 },
    category: { type: String, required: true, trim: true },
    lowStockThreshold: { type: Number, default: 1, min: 1 },
    initialExpiryDate: { type: Date, default: null },
    isSample: { type: Boolean, default: false }
  },
  { timestamps: true }
);

productSchema.index({ category: 1 });
productSchema.index({ name: 1 });

export const Product = mongoose.model("Product", productSchema);
