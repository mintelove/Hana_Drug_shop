import { useCallback, useEffect, useState } from "react";
import { api } from "../api/client";
import { PageLoader } from "../components/PageLoader";

export const DeveloperConsolePage = () => {
  const [accountInfo, setAccountInfo] = useState(null);
  const [auditData, setAuditData] = useState({ developerLogs: [], resetLogs: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDeveloperData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [acctRes, auditRes] = await Promise.all([
        api.get("/admin/developer-account"),
        api.get("/admin/developer-audit")
      ]);
      setAccountInfo(acctRes.data || null);
      setAuditData({
        developerLogs: auditRes.data?.developerLogs || [],
        resetLogs: auditRes.data?.resetLogs || []
      });
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load Developer Super Admin console.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDeveloperData();
  }, [loadDeveloperData]);

  if (loading) {
    return <PageLoader loading={true} message="Loading restricted Developer Super Admin security records..." />;
  }

  if (error) {
    return <PageLoader loading={false} error={error} onRetry={loadDeveloperData} />;
  }

  const acct = accountInfo?.account;
  const privileges = accountInfo?.privileges || [];

  return (
    <div className="stack" style={{ gap: "1.2rem" }}>
      <div className="row-between" style={{ flexWrap: "wrap", gap: "0.75rem" }}>
        <div>
          <span
            className="user-role-badge"
            style={{
              display: "inline-block",
              marginBottom: "0.4rem",
              background: "var(--status-purple-bg)",
              color: "var(--status-purple-text)",
              border: "1px solid rgba(139, 92, 246, 0.35)"
            }}
          >
            RESTRICTED SECURITY ZONE
          </span>
          <h2 style={{ margin: 0 }}>Developer Super Admin &amp; Security Audit</h2>
          <p className="muted" style={{ margin: "0.25rem 0 0", fontSize: "0.86rem" }}>
            Auditable system governance account and security activity ledger
          </p>
        </div>

        <button type="button" className="btn btn-secondary" onClick={loadDeveloperData}>
          Refresh Audit Log
        </button>
      </div>

      {/* Developer Account Summary */}
      {acct && (
        <div className="card stack" style={{ gap: "0.9rem" }}>
          <div className="row-between" style={{ flexWrap: "wrap", gap: "0.6rem" }}>
            <div>
              <h3 style={{ margin: 0 }}>{acct.name}</h3>
              <p className="muted" style={{ margin: "0.2rem 0 0", fontSize: "0.84rem" }}>
                Username: <strong>{acct.username}</strong> • Role: <code>{acct.role}</code>
              </p>
            </div>
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
              <span
                className="user-role-badge"
                style={{
                  background: acct.isActive ? "var(--status-ok-bg)" : "var(--status-danger-bg)",
                  color: acct.isActive ? "var(--text-success)" : "var(--text-danger)"
                }}
              >
                {acct.isActive ? "Active System Account" : "Inactive"}
              </span>
              <span
                className="user-role-badge"
                style={{
                  background: acct.mustChangePassword ? "var(--status-warn-bg)" : "var(--status-info-bg)",
                  color: acct.mustChangePassword ? "var(--text-warning)" : "var(--text-info)"
                }}
              >
                {acct.mustChangePassword ? "Password Rotation Pending" : "Password Updated"}
              </span>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(220px, 100%), 1fr))", gap: "0.6rem" }}>
            {privileges.map((priv, i) => (
              <div
                key={i}
                style={{
                  padding: "0.6rem 0.8rem",
                  borderRadius: "10px",
                  background: "var(--subtle-surface)",
                  border: "1px solid var(--border)",
                  fontSize: "0.83rem"
                }}
              >
                {priv}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Developer Security Audit Log */}
      <div className="card">
        <h3 style={{ marginBottom: "0.75rem" }}>
          Security &amp; Privileged Action Audit Log ({auditData.developerLogs.length})
        </h3>
        <div className="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Action</th>
                <th>Actor</th>
                <th>Role</th>
                <th>Status</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {auditData.developerLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="no-results">
                    No security audit events recorded yet.
                  </td>
                </tr>
              ) : (
                auditData.developerLogs.map((log) => (
                  <tr key={log._id}>
                    <td style={{ whiteSpace: "nowrap", fontSize: "0.82rem" }}>
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td>
                      <code style={{ fontSize: "0.8rem" }}>{log.action}</code>
                    </td>
                    <td>{log.actorUsername || "system"}</td>
                    <td>{log.actorRole || "—"}</td>
                    <td>
                      <span
                        className="user-role-badge"
                        style={{
                          background:
                            log.status === "success"
                              ? "var(--status-ok-bg)"
                              : log.status === "blocked"
                              ? "var(--status-warn-bg)"
                              : "var(--status-danger-bg)",
                          color:
                            log.status === "success"
                              ? "var(--text-success)"
                              : log.status === "blocked"
                              ? "var(--text-warning)"
                              : "var(--text-danger)"
                        }}
                      >
                        {log.status}
                      </span>
                    </td>
                    <td style={{ fontSize: "0.84rem" }}>{log.details}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
