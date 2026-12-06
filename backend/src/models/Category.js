import mongoose from "mongoose";

const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    description: { type: String, trim: true, default: "" },
    icon: { type: String, trim: true, default: "pill" },
    color: { type: String, trim: true, default: "#168BFF" }
  },
  { timestamps: true }
);

export const Category = mongoose.model("Category", categorySchema);
