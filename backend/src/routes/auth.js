import express from "express";
import jwt from "jsonwebtoken";
import { body } from "express-validator";
import { User } from "../models/User.js";
import { protect, authorize } from "../middleware/auth.js";
import { handleValidation } from "../utils/validation.js";
import { ROLE_DEV_SUPER_ADMIN, STAFF_CREATABLE_ROLES, isDeveloperSuperAdmin } from "../utils/roles.js";
import { recordDeveloperAudit } from "../services/developerAuditService.js";

const router = express.Router();

const serializeAuthUser = (user) => ({
  id: user._id,
  name: user.name,
  username: user.username || "",
  email: user.email,
  role: user.role,
  isActive: user.isActive,
  mustChangePassword: Boolean(user.mustChangePassword)
});

const signToken = (user) =>
  jwt.sign({ id: user._id, role: user.role, tokenVersion: user.tokenVersion || 0 }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "1d"
  });

router.post(
  "/login",
  [
    body("email")
      .trim()
      .isLength({ min: 2 })
      .withMessage("Username or email is required."),
    body("password").isLength({ min: 6 })
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const identifier = String(req.body.email || "").trim().toLowerCase();
      const { password } = req.body;
      const user = await User.findOne({
        $or: [{ email: identifier }, { username: identifier }]
      });

      if (!user || !(await user.comparePassword(password))) {
        if (user && isDeveloperSuperAdmin(user.role)) {
          await recordDeveloperAudit({
            req,
            user,
            action: "DEVELOPER_LOGIN_FAILED",
            targetType: "Auth",
            targetId: user._id,
            details: "Failed authentication attempt for Developer Super Admin account.",
            status: "failed"
          });
        }
        return res.status(401).json({ message: "Invalid credentials" });
      }
      if (!user.isActive) {
        if (isDeveloperSuperAdmin(user.role)) {
          await recordDeveloperAudit({
            req,
            user,
            action: "DEVELOPER_LOGIN_BLOCKED",
            targetType: "Auth",
            targetId: user._id,
            details: "Login blocked because account is inactive.",
            status: "blocked"
          });
        }
        return res.status(403).json({ message: "Account is inactive. Contact admin." });
      }

      if (isDeveloperSuperAdmin(user.role)) {
        await recordDeveloperAudit({
          req,
          user,
          action: "DEVELOPER_LOGIN_SUCCESS",
          targetType: "Auth",
          targetId: user._id,
          details: user.mustChangePassword
            ? "Developer Super Admin authenticated (initial password change pending)."
            : "Developer Super Admin authenticated.",
          status: "success"
        });
      }

      const token = signToken(user);
      return res.json({
        token,
        user: serializeAuthUser(user)
      });
    } catch (error) {
      return next(error);
    }
  }
);

router.get("/me", protect, async (req, res) => {
  res.json({ user: req.user });
});

router.post(
  "/users",
  protect,
  authorize("admin"),
  async (req, res, next) => {
    if (req.body?.role === ROLE_DEV_SUPER_ADMIN) {
      await recordDeveloperAudit({
        req,
        action: "UNAUTHORIZED_DEVELOPER_ROLE_ATTEMPT",
        targetType: "User",
        details: `Blocked attempt to create developer_super_admin account (${req.body?.email || "unknown"}).`,
        status: "blocked"
      });
      return res.status(403).json({
        message: "Developer Super Admin accounts cannot be created via user management."
      });
    }
    return next();
  },
  [
    body("name").notEmpty(),
    body("email").isEmail(),
    body("password").isLength({ min: 6 }),
    body("role").isIn(STAFF_CREATABLE_ROLES)
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const { name, email, password, role } = req.body;
      const exists = await User.findOne({ email: email.toLowerCase() });
      if (exists) {
        return res.status(409).json({ message: "Email already in use." });
      }

      const newUser = await User.create({
        name,
        email: email.toLowerCase(),
        password,
        role,
        isActive: true
      });

      if (isDeveloperSuperAdmin(req.user.role)) {
        await recordDeveloperAudit({
          req,
          action: "DEVELOPER_USER_CREATED",
          targetType: "User",
          targetId: newUser._id,
          details: `Created user ${newUser.email} with role ${newUser.role}.`,
          status: "success"
        });
      }

      return res.status(201).json({
        message: "User created successfully",
        user: serializeAuthUser(newUser)
      });
    } catch (error) {
      return next(error);
    }
  }
);

router.get("/users", protect, authorize("admin"), async (req, res, next) => {
  try {
    // Keep restricted Developer Super Admin account out of ordinary Admin user management listings
    const users = await User.find({ role: { $ne: ROLE_DEV_SUPER_ADMIN } }).select("-password").sort({ createdAt: -1 });
    return res.json(users);
  } catch (error) {
    return next(error);
  }
});

router.patch(
  "/users/:id/status",
  protect,
  authorize("admin"),
  [body("isActive").isBoolean()],
  handleValidation,
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const { isActive } = req.body;
      const targetUser = await User.findById(id);
      if (!targetUser) {
        return res.status(404).json({ message: "User not found." });
      }
      if (isDeveloperSuperAdmin(targetUser.role)) {
        await recordDeveloperAudit({
          req,
          action: "DEVELOPER_ACCOUNT_MODIFICATION_BLOCKED",
          targetType: "User",
          targetId: targetUser._id,
          details: "Blocked attempt to change Developer Super Admin active status.",
          status: "blocked"
        });
        return res.status(403).json({
          message: "Developer Super Admin account is protected and cannot be deactivated or modified here."
        });
      }
      if (String(id) === String(req.user._id)) {
        return res.status(400).json({ message: "You cannot change your own account status." });
      }
      targetUser.isActive = isActive;
      targetUser.tokenVersion += 1;
      await targetUser.save();

      if (isDeveloperSuperAdmin(req.user.role)) {
        await recordDeveloperAudit({
          req,
          action: "DEVELOPER_USER_STATUS_UPDATED",
          targetType: "User",
          targetId: targetUser._id,
          details: `Set ${targetUser.email} active status to ${isActive}.`,
          status: "success"
        });
      }

      return res.json({
        message: "User status updated successfully.",
        user: serializeAuthUser(targetUser)
      });
    } catch (error) {
      return next(error);
    }
  }
);

router.patch(
  "/users/:id",
  protect,
  authorize("admin"),
  async (req, res, next) => {
    if (req.body?.role === ROLE_DEV_SUPER_ADMIN) {
      await recordDeveloperAudit({
        req,
        action: "UNAUTHORIZED_DEVELOPER_ROLE_ATTEMPT",
        targetType: "User",
        targetId: req.params.id,
        details: "Blocked attempt to promote user to developer_super_admin.",
        status: "blocked"
      });
      return res.status(403).json({
        message: "Cannot assign developer_super_admin role via user management."
      });
    }
    return next();
  },
  [
    body("name").optional().notEmpty(),
    body("email").optional().isEmail(),
    body("password").optional().isLength({ min: 6 }),
    body("role").optional().isIn(STAFF_CREATABLE_ROLES)
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const { name, email, password, role } = req.body;
      const targetUser = await User.findById(id);
      if (!targetUser) {
        return res.status(404).json({ message: "User not found." });
      }
      if (isDeveloperSuperAdmin(targetUser.role)) {
        await recordDeveloperAudit({
          req,
          action: "DEVELOPER_ACCOUNT_MODIFICATION_BLOCKED",
          targetType: "User",
          targetId: targetUser._id,
          details: "Blocked attempt to modify Developer Super Admin via user management.",
          status: "blocked"
        });
        return res.status(403).json({
          message: "Developer Super Admin account cannot be edited or reassigned through standard user management."
        });
      }

      if (email && email.toLowerCase() !== targetUser.email) {
        const exists = await User.findOne({ email: email.toLowerCase(), _id: { $ne: id } });
        if (exists) {
          return res.status(409).json({ message: "Email already in use." });
        }
        targetUser.email = email.toLowerCase();
      }
      if (name) targetUser.name = name;
      if (password) {
        targetUser.password = password;
        targetUser.tokenVersion += 1;
      }
      if (role) {
        if (String(id) === String(req.user._id) && role !== targetUser.role) {
          return res.status(400).json({ message: "You cannot change your own role." });
        }
        targetUser.role = role;
      }

      await targetUser.save();

      if (isDeveloperSuperAdmin(req.user.role)) {
        await recordDeveloperAudit({
          req,
          action: "DEVELOPER_USER_UPDATED",
          targetType: "User",
          targetId: targetUser._id,
          details: `Updated user ${targetUser.email} (role: ${targetUser.role}).`,
          status: "success"
        });
      }

      return res.json({
        message: "User updated successfully.",
        user: serializeAuthUser(targetUser)
      });
    } catch (error) {
      return next(error);
    }
  }
);

router.delete("/users/:id", protect, authorize("admin"), async (req, res, next) => {
  try {
    const { id } = req.params;
    if (String(id) === String(req.user._id)) {
      return res.status(400).json({ message: "You cannot delete your own account." });
    }
    const targetUser = await User.findById(id);
    if (!targetUser) {
      return res.status(404).json({ message: "User not found." });
    }
    if (isDeveloperSuperAdmin(targetUser.role)) {
      await recordDeveloperAudit({
        req,
        action: "DEVELOPER_ACCOUNT_MODIFICATION_BLOCKED",
        targetType: "User",
        targetId: targetUser._id,
        details: "Blocked attempt to delete Developer Super Admin account.",
        status: "blocked"
      });
      return res.status(403).json({
        message: "Developer Super Admin account is protected and cannot be deleted."
      });
    }
    await User.findByIdAndDelete(id);

    if (isDeveloperSuperAdmin(req.user.role)) {
      await recordDeveloperAudit({
        req,
        action: "DEVELOPER_USER_DELETED",
        targetType: "User",
        targetId: targetUser._id,
        details: `Deleted user ${targetUser.email} (role: ${targetUser.role}).`,
        status: "success"
      });
    }

    return res.json({ message: "User deleted successfully." });
  } catch (error) {
    return next(error);
  }
});

router.patch(
  "/me",
  protect,
  [
    body("name").optional().notEmpty(),
    body("email").optional().isEmail(),
    body("password").optional().isLength({ min: 6 }),
    body("currentPassword").optional().isString()
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const { name, email, password, currentPassword } = req.body;
      const currentUser = await User.findById(req.user._id);
      if (!currentUser) {
        return res.status(404).json({ message: "User not found." });
      }
      if (password && currentUser.mustChangePassword) {
        if (currentPassword && !(await currentUser.comparePassword(currentPassword))) {
          return res.status(401).json({ message: "Current password is incorrect." });
        }
        if (await currentUser.comparePassword(password)) {
          return res.status(400).json({
            message: "New password must be different from your initial temporary password."
          });
        }
      } else if (password && currentPassword && !(await currentUser.comparePassword(currentPassword))) {
        return res.status(401).json({ message: "Current password is incorrect." });
      }

      if (email && email.toLowerCase() !== currentUser.email) {
        const exists = await User.findOne({ email: email.toLowerCase(), _id: { $ne: currentUser._id } });
        if (exists) {
          return res.status(409).json({ message: "Email already in use." });
        }
        currentUser.email = email.toLowerCase();
      }
      if (name) currentUser.name = name;
      if (password) {
        currentUser.password = password;
        currentUser.mustChangePassword = false;
        currentUser.tokenVersion += 1;
      }
      await currentUser.save();

      if (isDeveloperSuperAdmin(currentUser.role)) {
        await recordDeveloperAudit({
          req,
          user: currentUser,
          action: password ? "DEVELOPER_PASSWORD_CHANGED" : "DEVELOPER_PROFILE_UPDATED",
          targetType: "User",
          targetId: currentUser._id,
          details: password
            ? "Developer Super Admin updated password securely."
            : "Developer Super Admin updated profile details.",
          status: "success"
        });
      }

      const token = signToken(currentUser);
      return res.json({
        message: "Profile updated successfully.",
        token,
        user: serializeAuthUser(currentUser)
      });
    } catch (error) {
      return next(error);
    }
  }
);

export default router;
