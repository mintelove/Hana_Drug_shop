import { DrugBatch } from "../models/DrugBatch.js";
import { Product } from "../models/Product.js";
import { AppSetting } from "../models/AppSetting.js";

export const INITIAL_STOCK_EXPIRY_ISO = "2028-01-01T00:00:00.000Z";
export const INITIAL_STOCK_BATCH_NUMBER = "INIT-2028-01";

/**
 * Safe, idempotent startup migration:
 * Assigns initial expiry date January 1, 2028 (2028-01-01) ONLY to existing stocked drugs
 * that do not currently have any DrugBatch records or an existing expiry date.
 * Preserves existing quantities, purchase prices, selling prices, and transaction history.
 */
export async function migrateInitialBatchExpiry() {
  const defaultExpiryDate = new Date(INITIAL_STOCK_EXPIRY_ISO);

  const [products, batchCounts] = await Promise.all([
    Product.find().lean(),
    DrugBatch.aggregate([
      {
        $group: {
          _id: "$product_id",
          count: { $sum: 1 }
        }
      }
    ])
  ]);

  const countMap = new Map(batchCounts.map((b) => [String(b._id), b.count]));
  const batchesToInsert = [];
  const productOps = [];

  for (const product of products) {
    const existingBatches = countMap.get(String(product._id)) || 0;
    const qty = Number(product.quantity) || 0;
    const validExistingExpiry =
      product.initialExpiryDate && !Number.isNaN(new Date(product.initialExpiryDate).getTime())
        ? new Date(product.initialExpiryDate)
        : null;
    const effectiveExpiry = validExistingExpiry || defaultExpiryDate;

    if (existingBatches === 0 && qty > 0) {
      batchesToInsert.push({
        product_id: product._id,
        batchNumber: INITIAL_STOCK_BATCH_NUMBER,
        initialQuantity: Math.max(Number(product.initialStock) || 0, qty),
        remainingQuantity: qty,
        purchasePrice: Number(product.purchasedPrice) || 0,
        sellingPrice: Number(product.minSellingPrice) || 0,
        manufacturingDate: null,
        expiryDate: effectiveExpiry,
        supplier: "Initial Stock Assignment",
        notes: validExistingExpiry
          ? "Migrated from existing product expiry record."
          : "Initial expiry date assignment (2028-01-01) for existing stock.",
        isInitialStockMigration: !validExistingExpiry
      });
    }

    if (!validExistingExpiry) {
      productOps.push({
        updateOne: {
          filter: {
            _id: product._id,
            $or: [{ initialExpiryDate: { $exists: false } }, { initialExpiryDate: null }]
          },
          update: { $set: { initialExpiryDate: defaultExpiryDate } }
        }
      });
    }
  }

  let insertedCount = 0;
  if (batchesToInsert.length > 0) {
    try {
      const inserted = await DrugBatch.insertMany(batchesToInsert, { ordered: false });
      insertedCount = inserted.length;
    } catch (err) {
      // Ordered:false allows remaining docs to insert if a rare concurrent duplicate hits index
      if (err?.insertedDocs) {
        insertedCount = err.insertedDocs.length;
      } else if (err?.code !== 11000) {
        throw err;
      }
    }
  }

  if (productOps.length > 0) {
    await Product.bulkWrite(productOps);
  }

  await AppSetting.updateOne(
    { key: "global" },
    { $set: { initialBatchExpiryMigrated: true } },
    { upsert: true }
  );

  if (insertedCount > 0 || productOps.length > 0) {
    // eslint-disable-next-line no-console
    console.log(
      `Initial batch expiry migration complete: created ${insertedCount} batch(es), updated ${productOps.length} product(s) with default expiry 2028-01-01.`
    );
  }

  return { insertedCount, updatedProductsCount: productOps.length };
}
