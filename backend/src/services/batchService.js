import { DrugBatch } from "../models/DrugBatch.js";
import { Product } from "../models/Product.js";
import { Notification } from "../models/Notification.js";
import { User } from "../models/User.js";
import { getExpiryAlertSettings } from "./settingsService.js";
import { emitNotification, emitStockUpdate } from "../utils/socket.js";

const MS_PER_DAY = 86400000;

/**
 * Parse a YYYY-MM-DD string, ISO string, or Date into UTC midnight Date (00:00:00.000Z).
 */
export function parseDateOnlyUTC(input) {
  if (!input) return null;
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) return null;
    return new Date(Date.UTC(input.getUTCFullYear(), input.getUTCMonth(), input.getUTCDate()));
  }
  const str = String(input).trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(str);
  if (match) {
    const y = Number(match[1]);
    const m = Number(match[2]);
    const d = Number(match[3]);
    const dt = new Date(Date.UTC(y, m - 1, d));
    if (
      dt.getUTCFullYear() === y &&
      dt.getUTCMonth() === m - 1 &&
      dt.getUTCDate() === d
    ) {
      return dt;
    }
    return null;
  }
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()));
}

export function formatDateOnlyUTC(input) {
  const dt = parseDateOnlyUTC(input);
  if (!dt) return "";
  return dt.toISOString().slice(0, 10);
}

/**
 * Server local today normalized into UTC midnight Date for exact calendar day subtraction.
 */
export function getServerTodayUTC(referenceDate = new Date()) {
  return new Date(
    Date.UTC(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate())
  );
}

/**
 * Exact integer calendar-day difference: (expiryDate - today).
 * Negative => already expired. 0 => expires today. Positive => days left until expiry.
 */
export function computeDaysRemaining(expiryDate, referenceDate = new Date()) {
  const expUtc = parseDateOnlyUTC(expiryDate);
  if (!expUtc) return null;
  const todayUtc = getServerTodayUTC(referenceDate);
  return Math.round((expUtc.getTime() - todayUtc.getTime()) / MS_PER_DAY);
}

/**
 * Authoritative status & severity evaluation for a batch against configured alertDays.
 */
export function computeBatchStatus(batch, alertDays = 60, referenceDate = new Date()) {
  const safeAlertDays = Math.min(3650, Math.max(1, Number(alertDays) || 60));
  const qty = Math.max(0, Number(batch?.remainingQuantity) || 0);
  const daysRemaining = computeDaysRemaining(batch?.expiryDate, referenceDate);
  const isExpired = daysRemaining !== null && daysRemaining < 0;
  const isDepleted = qty <= 0;
  const isNearExpiry =
    !isExpired && !isDepleted && daysRemaining !== null && daysRemaining <= safeAlertDays;

  let status = "Active";
  let statusKey = "active";
  let severity = "normal";

  if (isDepleted) {
    status = "Depleted";
    statusKey = "depleted";
    severity = isExpired ? "critical_expired" : "normal";
  } else if (isExpired) {
    status = "Expired";
    statusKey = "expired";
    severity = "critical_expired";
  } else if (isNearExpiry) {
    status = "Expiring Soon";
    statusKey = "expiring_soon";
    severity = "critical_near_expiry";
  }

  return {
    daysRemaining,
    isExpired,
    isDepleted,
    isNearExpiry,
    isSellable: !isDepleted && !isExpired,
    status,
    statusKey,
    severity
  };
}

export function formatBatchForClient(batchDoc, alertDays = 60, referenceDate = new Date()) {
  const b = batchDoc?.toObject ? batchDoc.toObject() : { ...batchDoc };
  const statusInfo = computeBatchStatus(b, alertDays, referenceDate);
  return {
    ...b,
    expiryDateFormatted: formatDateOnlyUTC(b.expiryDate),
    manufacturingDateFormatted: formatDateOnlyUTC(b.manufacturingDate),
    ...statusInfo
  };
}

/**
 * Recalculate and persist Product.quantity from sum of its DrugBatch.remainingQuantity.
 */
export async function syncProductStockFromBatches(productId) {
  const batches = await DrugBatch.find({ product_id: productId }).sort({ expiryDate: 1, createdAt: 1 });
  const totalQuantity = batches.reduce((sum, b) => sum + Math.max(0, Number(b.remainingQuantity) || 0), 0);
  const product = await Product.findById(productId);
  if (!product) return { totalQuantity, product: null, batches };

  product.quantity = totalQuantity;
  if (totalQuantity > 0) {
    product.isSample = false;
  }
  if (!product.initialExpiryDate && batches.length > 0) {
    product.initialExpiryDate = batches[0].expiryDate;
  }
  await product.save();
  return { totalQuantity, product, batches };
}

/**
 * Keep DrugBatch inventory synchronized when Admin modifies stock via Product Edit / Quick Stock modal.
 */
export async function reconcileStockAdjustmentToBatches(product, targetQuantity, fallbackExpiryDate = null) {
  const desiredQty = Math.max(0, Math.floor(Number(targetQuantity) || 0));
  const batches = await DrugBatch.find({ product_id: product._id }).sort({ expiryDate: 1, createdAt: 1 });

  if (batches.length === 0) {
    if (desiredQty > 0) {
      const exp =
        parseDateOnlyUTC(fallbackExpiryDate) ||
        parseDateOnlyUTC(product.initialExpiryDate) ||
        new Date("2028-01-01T00:00:00.000Z");
      await DrugBatch.create({
        product_id: product._id,
        batchNumber: `BATCH-${Date.now().toString().slice(-6)}`,
        initialQuantity: desiredQty,
        remainingQuantity: desiredQty,
        purchasePrice: Number(product.purchasedPrice) || 0,
        sellingPrice: Number(product.minSellingPrice) || 0,
        expiryDate: exp,
        supplier: "Stock Restock",
        isInitialStockMigration: false
      });
    }
    return syncProductStockFromBatches(product._id);
  }

  const currentSum = batches.reduce((sum, b) => sum + Math.max(0, Number(b.remainingQuantity) || 0), 0);
  const delta = desiredQty - currentSum;
  if (delta === 0) return { totalQuantity: currentSum, product, batches };

  const todayUtc = getServerTodayUTC();
  if (delta > 0) {
    // Add to latest non-expired active batch, or create a new restock batch if none is active
    const eligible = batches.filter((b) => parseDateOnlyUTC(b.expiryDate) >= todayUtc);
    const targetBatch = eligible[eligible.length - 1];
    if (targetBatch) {
      targetBatch.remainingQuantity += delta;
      targetBatch.initialQuantity = Math.max(targetBatch.initialQuantity, targetBatch.remainingQuantity);
      await targetBatch.save();
    } else {
      const exp =
        parseDateOnlyUTC(fallbackExpiryDate) ||
        parseDateOnlyUTC(product.initialExpiryDate) ||
        new Date("2028-01-01T00:00:00.000Z");
      await DrugBatch.create({
        product_id: product._id,
        batchNumber: `RESTOCK-${Date.now().toString().slice(-6)}`,
        initialQuantity: delta,
        remainingQuantity: delta,
        purchasePrice: Number(product.purchasedPrice) || 0,
        sellingPrice: Number(product.minSellingPrice) || 0,
        expiryDate: exp,
        supplier: "Stock Restock"
      });
    }
  } else {
    // Reduction: deduct FEFO across batches with remaining stock
    let remainingToRemove = Math.abs(delta);
    for (const batch of batches) {
      if (remainingToRemove <= 0) break;
      const avail = Math.max(0, Number(batch.remainingQuantity) || 0);
      if (avail <= 0) continue;
      const take = Math.min(avail, remainingToRemove);
      batch.remainingQuantity -= take;
      remainingToRemove -= take;
      await batch.save();
    }
  }

  return syncProductStockFromBatches(product._id);
}

/**
 * FEFO (First Expired, First Out) checkout deduction with hard backend expired-stock protection.
 * Blocks sales if no sufficient non-expired batch quantity exists.
 */
export async function allocateAndDeductFEFO(product, requestedQuantity) {
  const qtyNeeded = Math.floor(Number(requestedQuantity) || 0);
  if (qtyNeeded < 1) {
    const err = new Error("Sale quantity must be at least 1.");
    err.status = 400;
    throw err;
  }

  const allBatches = await DrugBatch.find({ product_id: product._id }).sort({ expiryDate: 1, createdAt: 1 });

  // Backward-compatible path only if a product has zero batch records in database
  if (allBatches.length === 0) {
    if (product.initialExpiryDate) {
      const daysLeft = computeDaysRemaining(product.initialExpiryDate);
      if (daysLeft !== null && daysLeft < 0) {
        const err = new Error(`"${product.name}" has expired and cannot be sold.`);
        err.status = 400;
        throw err;
      }
    }
    const updatedProduct = await Product.findOneAndUpdate(
      { _id: product._id, quantity: { $gte: qtyNeeded } },
      { $inc: { quantity: -qtyNeeded } },
      { new: true }
    );
    if (!updatedProduct) {
      const err = new Error("Insufficient stock quantity.");
      err.status = 400;
      throw err;
    }
    return { updatedProduct, allocations: [] };
  }

  const todayUtc = getServerTodayUTC();
  const eligibleBatches = [];
  let eligibleQty = 0;
  let expiredQty = 0;

  for (const batch of allBatches) {
    const rem = Math.max(0, Number(batch.remainingQuantity) || 0);
    if (rem <= 0) continue;
    const expUtc = parseDateOnlyUTC(batch.expiryDate);
    if (expUtc && expUtc.getTime() < todayUtc.getTime()) {
      expiredQty += rem;
    } else {
      eligibleBatches.push(batch);
      eligibleQty += rem;
    }
  }

  if (eligibleQty < qtyNeeded) {
    let msg = "Insufficient eligible non-expired stock quantity.";
    if (eligibleQty === 0 && expiredQty > 0) {
      msg = `Cannot sell "${product.name}": all remaining stock (${expiredQty} unit(s)) has expired and is blocked from sale.`;
    } else if (expiredQty > 0) {
      msg = `Cannot sell ${qtyNeeded} unit(s) of "${product.name}": only ${eligibleQty} valid non-expired unit(s) available (${expiredQty} expired unit(s) blocked).`;
    }
    const err = new Error(msg);
    err.status = 400;
    throw err;
  }

  // Atomic guarded deduction in strict FEFO order with rollback protection
  let remainingToDeduct = qtyNeeded;
  const deductedOps = [];
  try {
    for (const batch of eligibleBatches) {
      if (remainingToDeduct <= 0) break;
      const avail = Math.max(0, Number(batch.remainingQuantity) || 0);
      const take = Math.min(avail, remainingToDeduct);
      if (take <= 0) continue;

      const updatedBatch = await DrugBatch.findOneAndUpdate(
        {
          _id: batch._id,
          remainingQuantity: { $gte: take },
          expiryDate: { $gte: todayUtc }
        },
        { $inc: { remainingQuantity: -take } },
        { new: true }
      );

      if (!updatedBatch) {
        const err = new Error("Batch stock changed concurrently or expired during checkout. Please try again.");
        err.status = 409;
        throw err;
      }

      deductedOps.push({
        batch_id: batch._id,
        batchNumber: batch.batchNumber,
        expiryDate: batch.expiryDate,
        quantity: take
      });
      remainingToDeduct -= take;
    }

    if (remainingToDeduct > 0) {
      const err = new Error("Insufficient eligible non-expired batch stock.");
      err.status = 400;
      throw err;
    }
  } catch (err) {
    // Compensate partial deductions on failure
    for (const op of deductedOps) {
      await DrugBatch.updateOne(
        { _id: op.batch_id },
        { $inc: { remainingQuantity: op.quantity } }
      ).catch(() => {});
    }
    throw err;
  }

  const { product: syncedProduct } = await syncProductStockFromBatches(product._id);
  return { updatedProduct: syncedProduct, allocations: deductedOps };
}

/**
 * Restore batch stock accurately when a sale is returned/reversed.
 */
export async function restoreBatchesForSale(sale) {
  if (!sale) return null;
  const allocations = Array.isArray(sale.batchAllocations) ? sale.batchAllocations : [];
  if (allocations.length > 0) {
    for (const alloc of allocations) {
      if (alloc?.batch_id && Number(alloc.quantity) > 0) {
        await DrugBatch.updateOne(
          { _id: alloc.batch_id },
          { $inc: { remainingQuantity: Number(alloc.quantity) } }
        ).catch(() => {});
      }
    }
    return syncProductStockFromBatches(sale.product_id);
  }

  const product = await Product.findById(sale.product_id);
  if (!product) return null;
  return reconcileStockAdjustmentToBatches(product, (Number(product.quantity) || 0) + (Number(sale.quantity) || 0));
}

/**
 * Compute per-product batch & expiry summaries to attach to product listings.
 */
export async function enrichProductsWithBatches(products, alertDaysOverride = null) {
  if (!Array.isArray(products) || products.length === 0) return [];
  const { expiryAlertDays } =
    alertDaysOverride !== null ? { expiryAlertDays: alertDaysOverride } : await getExpiryAlertSettings();

  const productIds = products.map((p) => p._id);
  const allBatches = await DrugBatch.find({ product_id: { $in: productIds } })
    .sort({ expiryDate: 1, createdAt: 1 })
    .lean();

  const byProduct = new Map();
  for (const b of allBatches) {
    const pid = String(b.product_id);
    if (!byProduct.has(pid)) byProduct.set(pid, []);
    byProduct.get(pid).push(b);
  }

  const now = new Date();
  return products.map((prod) => {
    const pid = String(prod._id);
    const pBatches = byProduct.get(pid) || [];
    let totalBatchQuantity = 0;
    let sellableQuantity = 0;
    let expiredQuantity = 0;
    let expiringSoonCount = 0;
    let expiredBatchCount = 0;
    let earliestSellableExpiry = null;
    let earliestAnyExpiry = null;
    let minSellableDays = null;
    let minAnyDays = null;

    for (const b of pBatches) {
      const evaluated = computeBatchStatus(b, expiryAlertDays, now);
      const qty = Math.max(0, Number(b.remainingQuantity) || 0);
      totalBatchQuantity += qty;

      if (!evaluated.isDepleted) {
        if (!earliestAnyExpiry || new Date(b.expiryDate) < new Date(earliestAnyExpiry)) {
          earliestAnyExpiry = b.expiryDate;
          minAnyDays = evaluated.daysRemaining;
        }
        if (evaluated.isExpired) {
          expiredQuantity += qty;
          expiredBatchCount += 1;
        } else {
          sellableQuantity += qty;
          if (!earliestSellableExpiry || new Date(b.expiryDate) < new Date(earliestSellableExpiry)) {
            earliestSellableExpiry = b.expiryDate;
            minSellableDays = evaluated.daysRemaining;
          }
          if (evaluated.isNearExpiry) {
            expiringSoonCount += 1;
          }
        }
      }
    }

    // Determine effective product-level expiry status
    let expiryStatus = "normal";
    let expiryStatusLabel = "Normal";
    if (pBatches.length === 0) {
      const fallbackDays = computeDaysRemaining(prod.initialExpiryDate, now);
      sellableQuantity = Number(prod.quantity) || 0;
      totalBatchQuantity = sellableQuantity;
      earliestSellableExpiry = prod.initialExpiryDate || null;
      earliestAnyExpiry = prod.initialExpiryDate || null;
      minAnyDays = fallbackDays;
      minSellableDays = fallbackDays;
      if (sellableQuantity <= 0) {
        expiryStatus = "depleted";
        expiryStatusLabel = "Depleted";
      } else if (fallbackDays !== null && fallbackDays < 0) {
        expiryStatus = "expired";
        expiryStatusLabel = "Expired";
        expiredQuantity = sellableQuantity;
        sellableQuantity = 0;
      } else if (fallbackDays !== null && fallbackDays <= expiryAlertDays) {
        expiryStatus = "expiring_soon";
        expiryStatusLabel = "Expiring Soon";
      }
    } else if (sellableQuantity <= 0 && expiredQuantity > 0) {
      expiryStatus = "expired";
      expiryStatusLabel = "Expired";
    } else if (expiredBatchCount > 0 && sellableQuantity > 0) {
      // Has both expired stock and good stock
      expiryStatus = expiringSoonCount > 0 ? "expiring_soon" : "expired";
      expiryStatusLabel = expiringSoonCount > 0 ? "Expiring Soon (+Expired Batch)" : "Contains Expired Batch";
    } else if (expiringSoonCount > 0) {
      expiryStatus = "expiring_soon";
      expiryStatusLabel = "Expiring Soon";
    } else if (totalBatchQuantity <= 0) {
      expiryStatus = "depleted";
      expiryStatusLabel = "Depleted";
    }

    const displayExpiryDate = earliestSellableExpiry || earliestAnyExpiry;
    const displayDaysLeft = earliestSellableExpiry ? minSellableDays : minAnyDays;

    return {
      ...prod,
      batchSummary: {
        batchCount: pBatches.length,
        totalBatchQuantity,
        sellableQuantity,
        expiredQuantity,
        expiredBatchCount,
        expiringSoonCount,
        earliestExpiryDate: displayExpiryDate ? formatDateOnlyUTC(displayExpiryDate) : null,
        daysUntilEarliestExpiry: displayDaysLeft,
        expiryStatus,
        expiryStatusLabel,
        expiryAlertDays
      }
    };
  });
}

/**
 * Build Admin Dashboard & API Drug Expiry Alerts summary & detailed records.
 */
export async function buildExpiryAlertsSummary(alertDaysOverride = null) {
  const { expiryAlertDays } =
    alertDaysOverride !== null ? { expiryAlertDays: alertDaysOverride } : await getExpiryAlertSettings();
  const now = new Date();

  const batches = await DrugBatch.find({ remainingQuantity: { $gt: 0 } })
    .populate("product_id", "name genericName strength dosageForm unit category lowStockThreshold")
    .sort({ expiryDate: 1 })
    .lean();

  const alerts = [];
  let expiredCount = 0;
  let expiringSoonCount = 0;
  let lowAndExpiringCount = 0;

  for (const b of batches) {
    if (!b.product_id) continue;
    const evalStatus = computeBatchStatus(b, expiryAlertDays, now);
    if (!evalStatus.isExpired && !evalStatus.isNearExpiry) continue;

    const threshold = Number(b.product_id.lowStockThreshold) || 5;
    const isLowStock = Number(b.remainingQuantity) <= threshold;

    if (evalStatus.isExpired) expiredCount += 1;
    else expiringSoonCount += 1;
    if (isLowStock) lowAndExpiringCount += 1;

    alerts.push({
      batchId: String(b._id),
      productId: String(b.product_id._id),
      drugName: b.product_id.name,
      genericName: b.product_id.genericName || "",
      strength: b.product_id.strength || "",
      category: b.product_id.category || "",
      unit: b.product_id.unit || "units",
      batchNumber: b.batchNumber,
      remainingQuantity: b.remainingQuantity,
      expiryDate: formatDateOnlyUTC(b.expiryDate),
      daysRemaining: evalStatus.daysRemaining,
      supplier: b.supplier || "—",
      status: evalStatus.status,
      severity: evalStatus.severity,
      isLowStock
    });
  }

  return {
    expiryAlertDays,
    expiredCount,
    expiringSoonCount,
    lowAndExpiringCount,
    totalAlertCount: alerts.length,
    alerts
  };
}

/**
 * Synchronize Admin & Developer Super Admin expiry notifications in database without duplicates.
 * Updates existing notifications when expiryAlertDays changes and clears stale non-applicable alerts.
 */
export async function syncExpiryNotificationsForAllBatches({ emitRealtime = true } = {}) {
  const { expiryAlertDays } = await getExpiryAlertSettings();
  const now = new Date();

  const [admins, batches] = await Promise.all([
    User.find({ role: { $in: ["admin", "developer_super_admin"] }, isActive: true })
      .select("_id role")
      .lean(),
    DrugBatch.find()
      .populate("product_id", "name lowStockThreshold")
      .sort({ expiryDate: 1 })
      .lean()
  ]);

  if (admins.length === 0) return { created: 0, updated: 0, removed: 0 };

  const activeAlerts = [];
  const activeAlertKeys = new Set();

  for (const b of batches) {
    if (!b.product_id) continue;
    const evalStatus = computeBatchStatus(b, expiryAlertDays, now);
    if (evalStatus.isDepleted || (!evalStatus.isExpired && !evalStatus.isNearExpiry)) continue;

    const eventKind = evalStatus.isExpired ? "expired" : "near_expiry";
    const alertKey = `expiry:${b._id}:${eventKind}`;
    activeAlertKeys.add(alertKey);

    const expStr = formatDateOnlyUTC(b.expiryDate);
    const isLowStock = Number(b.remainingQuantity) <= (Number(b.product_id.lowStockThreshold) || 5);
    const lowStockNote = isLowStock ? " • Low stock!" : "";

    const title = evalStatus.isExpired
      ? `🚨 Expired Drug Batch: ${b.product_id.name}`
      : `⏳ Expiring Soon (${evalStatus.daysRemaining}d): ${b.product_id.name}`;

    const message = evalStatus.isExpired
      ? `Batch ${b.batchNumber} expired on ${expStr} (${Math.abs(evalStatus.daysRemaining)} day(s) ago). ${b.remainingQuantity} unit(s) remaining${lowStockNote}. Sales blocked automatically.`
      : `Batch ${b.batchNumber} expires on ${expStr} (${evalStatus.daysRemaining} day(s) remaining, within ${expiryAlertDays}-day alert window). ${b.remainingQuantity} unit(s) remaining${lowStockNote}.`;

    activeAlerts.push({
      batchId: b._id,
      productId: b.product_id._id,
      batchNumber: b.batchNumber,
      expiryDate: b.expiryDate,
      type: evalStatus.isExpired ? "batch_expired" : "batch_expiring_soon",
      severity: evalStatus.severity,
      alertKey,
      title,
      message
    });
  }

  // Clean up stale expiry notifications (e.g., depleted, expiry updated, or window shortened)
  const existingExpiryNotifs = await Notification.find({
    type: { $in: ["batch_expired", "batch_expiring_soon"] }
  });

  const staleIds = [];
  const existingByUserKey = new Map();
  for (const n of existingExpiryNotifs) {
    if (!n.alertKey || !activeAlertKeys.has(n.alertKey)) {
      staleIds.push(n._id);
    } else {
      existingByUserKey.set(`${String(n.user_id)}|${n.alertKey}`, n);
    }
  }

  if (staleIds.length > 0) {
    await Notification.deleteMany({ _id: { $in: staleIds } });
  }

  const toInsert = [];
  let updatedCount = 0;

  for (const alert of activeAlerts) {
    for (const admin of admins) {
      const lookupKey = `${String(admin._id)}|${alert.alertKey}`;
      const existing = existingByUserKey.get(lookupKey);

      if (existing) {
        if (
          existing.title !== alert.title ||
          existing.message !== alert.message ||
          existing.severity !== alert.severity
        ) {
          existing.title = alert.title;
          existing.message = alert.message;
          existing.severity = alert.severity;
          existing.expiryDate = alert.expiryDate;
          await existing.save();
          updatedCount += 1;
        }
      } else {
        toInsert.push({
          user_id: admin._id,
          salesman_id: admin._id,
          role: admin.role || "admin",
          title: alert.title,
          message: alert.message,
          type: alert.type,
          product_id: alert.productId,
          batch_id: alert.batchId,
          batchNumber: alert.batchNumber,
          expiryDate: alert.expiryDate,
          severity: alert.severity,
          alertKey: alert.alertKey,
          isRead: false
        });
      }
    }
  }

  let createdCount = 0;
  if (toInsert.length > 0) {
    const inserted = await Notification.insertMany(toInsert);
    createdCount = inserted.length;
    if (emitRealtime) {
      for (const notif of inserted) {
        emitNotification({
          _id: notif._id,
          user_id: notif.user_id,
          title: notif.title,
          message: notif.message,
          type: notif.type,
          product_id: notif.product_id,
          batch_id: notif.batch_id,
          batchNumber: notif.batchNumber,
          expiryDate: notif.expiryDate,
          severity: notif.severity,
          createdAt: notif.createdAt,
          isRead: false
        });
      }
    }
  }

  if (emitRealtime && (createdCount > 0 || updatedCount > 0 || staleIds.length > 0)) {
    emitStockUpdate({ type: "expiry-alerts-updated", expiryAlertDays });
  }

  return { created: createdCount, updated: updatedCount, removed: staleIds.length };
}

let schedulerHandle = null;

/**
 * Persistent background expiry monitor interval (runs on server startup + every hour).
 */
export function startExpiryMonitorScheduler(intervalMs = 60 * 60 * 1000) {
  if (schedulerHandle) return schedulerHandle;
  syncExpiryNotificationsForAllBatches({ emitRealtime: false }).catch((err) => {
    console.error("Initial expiry monitor sync error:", err.message);
  });
  schedulerHandle = setInterval(() => {
    syncExpiryNotificationsForAllBatches({ emitRealtime: true }).catch((err) => {
      console.error("Scheduled expiry monitor error:", err.message);
    });
  }, intervalMs);
  if (typeof schedulerHandle.unref === "function") {
    schedulerHandle.unref();
  }
  return schedulerHandle;
}
