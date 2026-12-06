import { Category } from "../models/Category.js";
import { Product } from "../models/Product.js";
import { emitStockUpdate } from "../utils/socket.js";

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export const getCategories = async (req, res, next) => {
  try {
    const categories = await Category.find().sort({ name: 1 });
    res.json(categories);
  } catch (error) {
    next(error);
  }
};

export const createCategory = async (req, res, next) => {
  try {
    const rawName = req.body?.name;
    const trimmed = typeof rawName === "string" ? rawName.trim() : "";
    if (!trimmed) {
      return res.status(400).json({ message: "Category name is required" });
    }

    // Case-insensitive uniqueness check
    const existing = await Category.findOne({
      name: { $regex: new RegExp(`^${escapeRegex(trimmed)}$`, "i") }
    });
    if (existing) {
      return res.status(400).json({ message: "Category already exists" });
    }

    const category = await Category.create({
      name: trimmed,
      description: typeof req.body?.description === "string" ? req.body.description.trim() : "",
      icon: typeof req.body?.icon === "string" && req.body.icon.trim() ? req.body.icon.trim() : "pill",
      color: typeof req.body?.color === "string" && req.body.color.trim() ? req.body.color.trim() : "#168BFF"
    });

    emitStockUpdate({ type: "category-created", category });
    return res.status(201).json(category);
  } catch (error) {
    return next(error);
  }
};

export const deleteCategory = async (req, res, next) => {
  try {
    const category = await Category.findById(req.params.id);
    if (!category) {
      return res.status(404).json({ success: false, message: "Category not found" });
    }

    const assignedCount = await Product.countDocuments({ category: category.name });
    const reassignTo = req.query?.reassignTo || req.body?.reassignTo || "";

    if (assignedCount > 0) {
      if (!reassignTo) {
        return res.status(409).json({
          success: false,
          code: "CATEGORY_IN_USE",
          assignedCount,
          message: `Cannot delete category "${category.name}" because ${assignedCount} drug(s) are currently assigned to it. Reassign those drugs to another category first.`
        });
      }

      const targetCategory = await Category.findById(reassignTo);
      if (!targetCategory || String(targetCategory._id) === String(category._id)) {
        return res.status(400).json({
          success: false,
          message: "Please select a valid target category to reassign existing drugs."
        });
      }

      await Product.updateMany({ category: category.name }, { category: targetCategory.name });
    }

    await Category.findByIdAndDelete(req.params.id);
    emitStockUpdate({ type: "category-deleted", categoryId: req.params.id });
    return res.json({
      success: true,
      reassignedCount: assignedCount,
      message:
        assignedCount > 0
          ? `Reassigned ${assignedCount} drug(s) and deleted category "${category.name}".`
          : `Category "${category.name}" deleted.`
    });
  } catch (error) {
    return next(error);
  }
};

export const updateCategory = async (req, res, next) => {
  try {
    const rawName = req.body?.name;
    const trimmed = typeof rawName === "string" ? rawName.trim() : "";
    if (!trimmed) {
      return res.status(400).json({ message: "Category name is required" });
    }

    // Check if another category has the same name
    const existing = await Category.findOne({
      _id: { $ne: req.params.id },
      name: { $regex: new RegExp(`^${escapeRegex(trimmed)}$`, "i") }
    });
    if (existing) {
      return res.status(400).json({ message: "Category already exists" });
    }

    const category = await Category.findById(req.params.id);
    if (!category) {
      return res.status(404).json({ message: "Category not found" });
    }

    const oldName = category.name;
    category.name = trimmed;
    if (typeof req.body?.description === "string") {
      category.description = req.body.description.trim();
    }
    if (typeof req.body?.icon === "string" && req.body.icon.trim()) {
      category.icon = req.body.icon.trim();
    }
    if (typeof req.body?.color === "string" && req.body.color.trim()) {
      category.color = req.body.color.trim();
    }

    await category.save();

    // If category name changed, synchronize existing products
    if (oldName !== trimmed) {
      await Product.updateMany({ category: oldName }, { category: trimmed });
    }

    emitStockUpdate({ type: "category-updated", category });
    return res.json(category);
  } catch (error) {
    return next(error);
  }
};
