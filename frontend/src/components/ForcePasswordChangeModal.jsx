import { useState } from "react";
import { useAuth } from "../context/AuthContext";

/**
 * Enforces an immediate password change on initial login whenever user.mustChangePassword is true.
 * Cannot be dismissed without either updating the password cleanly or logging out.
 */
export const ForcePasswordChangeModal = () => {
  const { user, updateProfile, logout } = useAuth();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  if (!user?.mustChangePassword) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!currentPassword) {
      setError("Please enter your current temporary password.");
      return;
    }
    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters long.");
      return;
    }
    if (!/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      setError("Use a strong password combining both letters and numbers.");
      return;
    }
    if (newPassword === currentPassword) {
      setError("New password must be different from the temporary initial password.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("New password and confirmation do not match.");
      return;
    }

    setSaving(true);
    try {
      await updateProfile({ currentPassword, password: newPassword });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to update password. Please verify your current password.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="force-pwd-title"
      style={{ zIndex: 9999 }}
    >
      <div className="modal-card" style={{ maxWidth: "460px", width: "92%" }}>
        <div className="modal-header">
          <h3 id="force-pwd-title" style={{ margin: 0 }}>
            Security Password Change Required
          </h3>
        </div>

        <form onSubmit={handleSubmit} className="stack" style={{ gap: "0.9rem", paddingTop: "0.5rem" }}>
          <div
            style={{
              padding: "0.75rem 0.9rem",
              borderRadius: "10px",
              background: "var(--status-warn-bg)",
              border: "1px solid rgba(245, 158, 11, 0.35)",
              color: "var(--text-warning)",
              fontSize: "0.86rem",
              lineHeight: 1.45
            }}
          >
            First-time privileged login detected for <strong>{user.username || user.name}</strong>. Set a
            unique, strong password before accessing system operations.
          </div>

          {error && (
            <div
              role="alert"
              style={{
                padding: "0.65rem 0.85rem",
                borderRadius: "8px",
                background: "var(--status-danger-bg)",
                border: "1px solid rgba(239, 68, 68, 0.35)",
                color: "var(--text-danger)",
                fontSize: "0.85rem",
                fontWeight: 600
              }}
            >
              {error}
            </div>
          )}

          <div className="stack" style={{ gap: "0.35rem" }}>
            <label htmlFor="force-curr-pwd" style={{ fontSize: "0.85rem", fontWeight: 600 }}>
              Current Temporary Password
            </label>
            <input
              id="force-curr-pwd"
              type={showPasswords ? "text" : "password"}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Enter current password"
              autoComplete="current-password"
              required
            />
          </div>

          <div className="stack" style={{ gap: "0.35rem" }}>
            <label htmlFor="force-new-pwd" style={{ fontSize: "0.85rem", fontWeight: 600 }}>
              New Strong Password (8+ chars, letters &amp; numbers)
            </label>
            <input
              id="force-new-pwd"
              type={showPasswords ? "text" : "password"}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Enter new strong password"
              autoComplete="new-password"
              required
            />
          </div>

          <div className="stack" style={{ gap: "0.35rem" }}>
            <label htmlFor="force-confirm-pwd" style={{ fontSize: "0.85rem", fontWeight: 600 }}>
              Confirm New Password
            </label>
            <input
              id="force-confirm-pwd"
              type={showPasswords ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
              autoComplete="new-password"
              required
            />
          </div>

          <label style={{ display: "flex", alignItems: "center", gap: "0.45rem", fontSize: "0.84rem", cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={showPasswords}
              onChange={(e) => setShowPasswords(e.target.checked)}
              style={{ width: "auto", minHeight: "auto" }}
            />
            Show passwords
          </label>

          <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap", justifyContent: "flex-end", marginTop: "0.25rem" }}>
            <button type="button" className="btn btn-secondary" onClick={logout} disabled={saving}>
              Logout
            </button>
            <button type="submit" className="btn" disabled={saving}>
              {saving ? "Updating..." : "Save New Password"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
