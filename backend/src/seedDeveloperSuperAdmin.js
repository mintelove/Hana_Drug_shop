import { User } from "./models/User.js";
import { ROLE_DEV_SUPER_ADMIN } from "./utils/roles.js";
import { recordDeveloperAudit } from "./services/developerAuditService.js";

/**
 * Idempotently ensures the single Developer Super Admin account exists in the database.
 * - Never logs or returns plaintext passwords.
 * - Never overwrites an already-updated password across restarts/deployments.
 */
export const seedDeveloperSuperAdmin = async () => {
  const username = (process.env.DEV_SUPER_ADMIN_USERNAME || "Mintex").trim().toLowerCase();
  const displayName = (process.env.DEV_SUPER_ADMIN_NAME || "Mintex").trim() || "Mintex";
  const email = (process.env.DEV_SUPER_ADMIN_EMAIL || "mintex@dev.hanadrugshop.local").trim().toLowerCase();
  const initialPassword = process.env.DEV_SUPER_ADMIN_PASSWORD || "Mintex@00";

  const existing = await User.findOne({
    $or: [{ role: ROLE_DEV_SUPER_ADMIN }, { username }, { email }]
  });

  if (!existing) {
    const created = await User.create({
      name: displayName,
      username,
      email,
      password: initialPassword,
      role: ROLE_DEV_SUPER_ADMIN,
      isActive: true,
      mustChangePassword: true,
      isSystemAccount: true
    });

    await recordDeveloperAudit({
      user: created,
      action: "DEVELOPER_SEED_CREATED",
      targetType: "User",
      targetId: created._id,
      details: "Initial Developer Super Admin account provisioned (password change required on first login).",
      status: "success"
    });
    // eslint-disable-next-line no-console
    console.log("Developer Super Admin account provisioned");
    return created;
  }

  let changed = false;
  if (existing.role !== ROLE_DEV_SUPER_ADMIN) {
    existing.role = ROLE_DEV_SUPER_ADMIN;
    changed = true;
  }
  if (existing.username !== username) {
    existing.username = username;
    changed = true;
  }
  if (!existing.isSystemAccount) {
    existing.isSystemAccount = true;
    changed = true;
  }
  if (!existing.isActive) {
    existing.isActive = true;
    changed = true;
  }
  if (changed) {
    await existing.save();
    await recordDeveloperAudit({
      user: existing,
      action: "DEVELOPER_SEED_RECONCILED",
      targetType: "User",
      targetId: existing._id,
      details: "Existing Developer Super Admin metadata reconciled cleanly without altering password.",
      status: "success"
    });
  }

  return existing;
};
