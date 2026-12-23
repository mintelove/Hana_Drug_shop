import { useState, useCallback, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api/client";
import { useI18n } from "../context/I18nContext";
import { useSellingMode } from "../context/SellingModeContext";
import { HanaLogo } from "../components/HanaLogo";
import { GlassPanel } from "../components/GlassPanel";

/* -------------------------------------------------------
   Retention option definitions
   ------------------------------------------------------- */
const RETENTION_OPTIONS = [
  { key: "all", labelKey: "settings.optionAll", hintKey: "settings.optionAllHint", exclusive: true },
  { key: "categories", labelKey: "settings.optionCategories" },
  { key: "products", labelKey: "settings.optionProducts" },
  { key: "sales", labelKey: "settings.optionSales" },
  { key: "profits", labelKey: "settings.optionProfits" }
];

const TOTAL_STEPS = 3;

/* -------------------------------------------------------
   Step indicator component
   ------------------------------------------------------- */
const StepIndicator = ({ current, t }) => {
  const steps = [1, 2, 3];
  return (
    <div>
      <div className="reset-step-indicator">
        {steps.map((s, i) => (
          <span key={s} style={{ display: "contents" }}>
            <span
              className={`reset-step-dot${s === current ? " active" : ""}${s < current ? " completed" : ""}`}
            >
              {s < current ? "✓" : s}
            </span>
            {i < steps.length - 1 ? (
              <span className={`reset-step-line${s < current ? " completed" : ""}`} />
            ) : null}
          </span>
        ))}
      </div>
      <p className="reset-step-label">
        {t("settings.stepLabel").replace("{current}", current).replace("{total}", TOTAL_STEPS)}
      </p>
    </div>
  );
};

/* -------------------------------------------------------
   Main component
   ------------------------------------------------------- */
export const AdminSettingsPage = () => {
  const { t } = useI18n();
  const navigate = useNavigate();
  const {
    sellingPriceMode,
    modeLoading,
    modeUpdatedAt,
    saveSellingPriceMode,
    salesmanCanViewProfit,
    salesmanVisibilityDays,
    visibilityUpdatedAt,
    saveSalesmanVisibility,
    expiryAlertDays,
    expirySettingsUpdatedAt,
    saveExpiryAlertSettings
  } = useSellingMode();

  // Selling price mode configuration state
  const [selectedMode, setSelectedMode] = useState(sellingPriceMode);
  const [savingMode, setSavingMode] = useState(false);
  const [modeFeedback, setModeFeedback] = useState(null); // { type: 'success'|'error', text }

  const PRESET_VISIBILITY_DAYS = [7, 15, 30, 60, 90];
  const [profitAccessEnabled, setProfitAccessEnabled] = useState(salesmanCanViewProfit);
  const [periodChoice, setPeriodChoice] = useState(() =>
    PRESET_VISIBILITY_DAYS.includes(salesmanVisibilityDays) ? String(salesmanVisibilityDays) : "custom"
  );
  const [customDaysInput, setCustomDaysInput] = useState(String(salesmanVisibilityDays || 30));
  const [savingVisibility, setSavingVisibility] = useState(false);
  const [visibilityFeedback, setVisibilityFeedback] = useState(null);

  const PRESET_EXPIRY_DAYS = [7, 15, 30, 45, 60, 90];
  const [expiryChoice, setExpiryChoice] = useState(() =>
    PRESET_EXPIRY_DAYS.includes(expiryAlertDays) ? String(expiryAlertDays) : "custom"
  );
  const [customExpiryDays, setCustomExpiryDays] = useState(String(expiryAlertDays || 60));
  const [savingExpiry, setSavingExpiry] = useState(false);
  const [expiryFeedback, setExpiryFeedback] = useState(null);

  useEffect(() => {
    setSelectedMode(sellingPriceMode);
  }, [sellingPriceMode]);

  useEffect(() => {
    setProfitAccessEnabled(Boolean(salesmanCanViewProfit));
    setPeriodChoice(
      PRESET_VISIBILITY_DAYS.includes(salesmanVisibilityDays) ? String(salesmanVisibilityDays) : "custom"
    );
    setCustomDaysInput(String(salesmanVisibilityDays || 30));
  }, [salesmanCanViewProfit, salesmanVisibilityDays]);

  useEffect(() => {
    setExpiryChoice(
      PRESET_EXPIRY_DAYS.includes(expiryAlertDays) ? String(expiryAlertDays) : "custom"
    );
    setCustomExpiryDays(String(expiryAlertDays || 60));
  }, [expiryAlertDays]);

  const handleSaveExpirySettings = async () => {
    const resolvedDays =
      expiryChoice === "custom" ? Number.parseInt(customExpiryDays, 10) : Number.parseInt(expiryChoice, 10);
    if (!Number.isInteger(resolvedDays) || resolvedDays < 1 || resolvedDays > 3650) {
      setExpiryFeedback({
        type: "error",
        text: "Enter a valid number of days between 1 and 3650."
      });
      return;
    }
    setSavingExpiry(true);
    setExpiryFeedback(null);
    try {
      const res = await saveExpiryAlertSettings(resolvedDays);
      setExpiryFeedback({
        type: "success",
        text: res?.message || `Expiry notification window saved: ${resolvedDays} day(s) before expiry.`
      });
    } catch (err) {
      setExpiryFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to save expiry notification settings."
      });
    } finally {
      setSavingExpiry(false);
    }
  };

  const handleSaveVisibility = async () => {
    const resolvedDays = periodChoice === "custom" ? Number.parseInt(customDaysInput, 10) : Number.parseInt(periodChoice, 10);
    if (!Number.isInteger(resolvedDays) || resolvedDays < 1 || resolvedDays > 3650) {
      setVisibilityFeedback({
        type: "error",
        text: "Enter a valid number of days between 1 and 3650."
      });
      return;
    }
    setSavingVisibility(true);
    setVisibilityFeedback(null);
    try {
      const res = await saveSalesmanVisibility({
        salesmanCanViewProfit: profitAccessEnabled,
        salesmanVisibilityDays: resolvedDays
      });
      setVisibilityFeedback({
        type: "success",
        text:
          res?.message ||
          `Saved: Profit access ${profitAccessEnabled ? "enabled" : "disabled"} • Showing last ${resolvedDays} day(s) for salesmen.`
      });
    } catch (err) {
      setVisibilityFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to save salesman data visibility settings."
      });
    } finally {
      setSavingVisibility(false);
    }
  };

  const handleSaveMode = async () => {
    setSavingMode(true);
    setModeFeedback(null);
    try {
      const res = await saveSellingPriceMode(selectedMode);
      setModeFeedback({
        type: "success",
        text:
          res?.message ||
          (selectedMode === "fixed"
            ? "Fixed Selling Price mode is now active across the entire application."
            : "Manual Selling Price mode is now active across the entire application.")
      });
    } catch (err) {
      setModeFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to update selling price configuration."
      });
    } finally {
      setSavingMode(false);
    }
  };

  // Wizard state
  const [showModal, setShowModal] = useState(false);
  const [step, setStep] = useState(1);

  // Step 1 – selection
  const [selected, setSelected] = useState([]);

  // Step 2 – password
  const [password, setPassword] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [attemptsRemaining, setAttemptsRemaining] = useState(null);
  const [lockout, setLockout] = useState(null); // { message, remainingMinutes }

  // Step 3 – confirmation
  const [preview, setPreview] = useState(null);
  const [confirmation, setConfirmation] = useState("");
  const [executing, setExecuting] = useState(false);

  // Step 4 – result
  const [result, setResult] = useState(null); // { success, data }

  /* -------------------------------------------------------
     Reset all wizard state
     ------------------------------------------------------- */
  const resetWizard = useCallback(() => {
    setShowModal(false);
    setStep(1);
    setSelected([]);
    setPassword("");
    setVerifying(false);
    setPasswordError("");
    setAttemptsRemaining(null);
    setLockout(null);
    setPreview(null);
    setConfirmation("");
    setExecuting(false);
    setResult(null);
  }, []);

  const openWizard = () => {
    resetWizard();
    setShowModal(true);
  };

  const closeModal = () => {
    if (verifying || executing) return;
    resetWizard();
  };

  /* -------------------------------------------------------
     Step 1 – toggle checkbox
     ------------------------------------------------------- */
  const toggleOption = (key) => {
    setSelected((prev) => {
      if (key === "all") {
        // "all" is exclusive — selecting it deselects everything else
        return prev.includes("all") ? [] : ["all"];
      }
      // Deselect "all" if a specific option is picked
      const withoutAll = prev.filter((k) => k !== "all");
      if (withoutAll.includes(key)) {
        return withoutAll.filter((k) => k !== key);
      }
      return [...withoutAll, key];
    });
  };

  const canProceedStep1 = selected.length > 0;

  /* -------------------------------------------------------
     Step 2 – verify password
     ------------------------------------------------------- */
  const handleVerifyPassword = async () => {
    if (!password.trim() || password.length < 6) return;
    try {
      setVerifying(true);
      setPasswordError("");
      setAttemptsRemaining(null);
      setLockout(null);

      const { data } = await api.post("/admin/reset-database/verify-password", {
        password,
        retentionOptions: selected
      });

      // Success — store preview and move to step 3
      setPreview(data.preview);
      setStep(3);
    } catch (err) {
      const status = err.response?.status;
      const body = err.response?.data;

      if (status === 423) {
        setLockout({
          message: body?.message || t("settings.lockedOut"),
          remainingMinutes: body?.remainingMinutes || 15
        });
      } else if (status === 401) {
        setPasswordError(body?.message || t("settings.invalidPassword"));
        if (typeof body?.attemptsRemaining === "number") {
          setAttemptsRemaining(body.attemptsRemaining);
        }
      } else {
        setPasswordError(body?.message || t("settings.resetFailed"));
      }
    } finally {
      setVerifying(false);
    }
  };

  /* -------------------------------------------------------
     Step 3 – execute reset
     ------------------------------------------------------- */
  const handleExecuteReset = async () => {
    if (confirmation !== "RESET" || executing) return;
    try {
      setExecuting(true);
      setPasswordError("");

      const { data } = await api.post("/admin/reset-database/execute", {
        password,
        retentionOptions: selected,
        confirmation: "RESET"
      });

      setResult({
        success: true,
        data: {
          message: data.message,
          collectionsRetained: data.collectionsRetained || [],
          collectionsDeleted: data.collectionsDeleted || []
        }
      });
      setStep(4);
    } catch (err) {
      const body = err.response?.data;
      setResult({
        success: false,
        data: {
          message: body?.message || t("settings.resetFailedMsg"),
          reason: body?.reason || body?.message || t("settings.resetFailed"),
          recommendation: body?.recommendation || t("settings.defaultRecommendation")
        }
      });
      setStep(4);
    } finally {
      setExecuting(false);
      // Clear password from memory
      setPassword("");
    }
  };

  /* -------------------------------------------------------
     Render helpers
     ------------------------------------------------------- */

  const renderStep1 = () => (
    <>
      <h3 className="reset-step-title">{t("settings.stepSelectTitle")}</h3>
      <p className="reset-step-desc">{t("settings.stepSelectDesc")}</p>

      <div className="reset-checkbox-group">
        {RETENTION_OPTIONS.map((opt) => {
          const isChecked = selected.includes(opt.key);
          const isDanger = opt.key === "all";
          return (
            <label
              key={opt.key}
              className={`reset-checkbox-item${isChecked ? " checked" : ""}${isDanger ? " danger" : ""}`}
            >
              <input
                type="checkbox"
                checked={isChecked}
                onChange={() => toggleOption(opt.key)}
              />
              <div className="reset-checkbox-label">
                <span>{t(opt.labelKey)}</span>
                {opt.hintKey ? <span>{t(opt.hintKey)}</span> : null}
              </div>
            </label>
          );
        })}
      </div>

      {(selected.includes("sales") || selected.includes("profits")) && !selected.includes("all") ? (
        <p className="reset-sales-note">{t("settings.optionSalesNote")}</p>
      ) : null}

      {!canProceedStep1 ? (
        <p className="reset-step-desc" style={{ textAlign: "center", fontStyle: "italic" }}>
          {t("settings.selectAtLeast")}
        </p>
      ) : null}

      <div className="reset-btn-row">
        <button type="button" className="btn secondary" onClick={closeModal}>
          {t("users.cancel")}
        </button>
        <button
          type="button"
          className="btn btn-danger"
          disabled={!canProceedStep1}
          onClick={() => setStep(2)}
        >
          {t("settings.next")} →
        </button>
      </div>
    </>
  );

  const renderStep2 = () => (
    <>
      <h3 className="reset-step-title">{t("settings.stepPasswordTitle")}</h3>
      <p className="reset-step-desc">{t("settings.stepPasswordDesc")}</p>

      {lockout ? (
        <div className="reset-lockout-banner">
          <div>{t("settings.lockedOut")}</div>
          <div>{t("settings.lockedOutRetry").replace("{minutes}", lockout.remainingMinutes)}</div>
        </div>
      ) : null}

      <div className="reset-password-field">
        <label>{t("settings.passwordLabel")}</label>
        <input
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            setPasswordError("");
          }}
          placeholder={t("settings.passwordPlaceholder")}
          disabled={verifying || !!lockout}
          minLength={6}
        />
      </div>

      {passwordError ? <p className="reset-error">{passwordError}</p> : null}

      {attemptsRemaining !== null && !lockout ? (
        <p className="reset-attempts-hint">
          {t("settings.attemptsRemaining").replace("{count}", attemptsRemaining)}
        </p>
      ) : null}

      <div className="reset-btn-row">
        <button
          type="button"
          className="btn secondary"
          onClick={() => {
            setStep(1);
            setPassword("");
            setPasswordError("");
            setAttemptsRemaining(null);
            setLockout(null);
          }}
          disabled={verifying}
        >
          ← {t("settings.back")}
        </button>
        <button
          type="button"
          className="btn btn-danger"
          disabled={verifying || !password.trim() || password.length < 6 || !!lockout}
          onClick={handleVerifyPassword}
        >
          {verifying ? (
            <span className="reset-spinner-wrap">
              <span className="reset-spinner" />
              {t("settings.verifying")}
            </span>
          ) : (
            t("settings.verifyAndContinue")
          )}
        </button>
      </div>
    </>
  );

  const renderStep3 = () => {
    const canExecute = confirmation === "RESET" && !executing;
    return (
      <>
        <h3 className="reset-step-title">{t("settings.stepConfirmTitle")}</h3>
        <p className="reset-step-desc">{t("settings.stepConfirmDesc")}</p>

        {preview ? (
          <div className="reset-summary">
            {/* Retained */}
            <div className="reset-summary-section retain">
              <h4 className="reset-summary-heading">✅ {t("settings.dataRetained")}</h4>
              <ul className="reset-summary-list">
                {preview.collectionsRetained.length > 0
                  ? preview.collectionsRetained.map((c) => <li key={c}>{c}</li>)
                  : <li>{t("settings.none")}</li>}
              </ul>
            </div>

            {/* Deleted */}
            <div className="reset-summary-section delete">
              <h4 className="reset-summary-heading">🗑️ {t("settings.dataDeleted")}</h4>
              <ul className="reset-summary-list">
                {preview.collectionsDeleted.length > 0
                  ? preview.collectionsDeleted.map((c) => <li key={c}>{c}</li>)
                  : <li>{t("settings.none")}</li>}
              </ul>
            </div>
          </div>
        ) : null}

        <p className="reset-warning-banner">{t("settings.irreversibleWarning")}</p>

        <div className="reset-confirm-input-group">
          <label>{t("settings.typeResetLabel")}</label>
          <input
            value={confirmation}
            onChange={(e) => setConfirmation(e.target.value.toUpperCase())}
            placeholder="RESET"
            disabled={executing}
          />
        </div>

        <div className="reset-btn-row">
          <button
            type="button"
            className="btn secondary"
            onClick={() => {
              setStep(2);
              setConfirmation("");
            }}
            disabled={executing}
          >
            ← {t("settings.back")}
          </button>
          <button
            type="button"
            className="btn btn-danger"
            disabled={!canExecute}
            onClick={handleExecuteReset}
          >
            {executing ? (
              <span className="reset-spinner-wrap">
                <span className="reset-spinner" />
                {t("settings.resetting")}
              </span>
            ) : (
              t("settings.confirmAndReset")
            )}
          </button>
        </div>
      </>
    );
  };

  const renderResult = () => {
    if (!result) return null;
    const { success, data } = result;

    if (success) {
      return (
        <div className="reset-result">
          <div className="reset-result-icon">✅</div>
          <h3 className="reset-result-title success">{t("settings.resetSuccessTitle")}</h3>
          <p className="reset-result-msg">{t("settings.resetSuccessMsg")}</p>

          <div className="reset-result-details">
            <p className="reset-result-detail-label">{t("settings.collectionsRetained")}</p>
            <p className="reset-result-detail-value">
              {data.collectionsRetained.length > 0 ? data.collectionsRetained.join(", ") : t("settings.none")}
            </p>

            <p className="reset-result-detail-label">{t("settings.collectionsDeleted")}</p>
            <p className="reset-result-detail-value">
              {data.collectionsDeleted.length > 0 ? data.collectionsDeleted.join(", ") : t("settings.none")}
            </p>
          </div>

          <div className="reset-btn-row" style={{ justifyContent: "center" }}>
            <button type="button" className="btn" onClick={resetWizard}>
              {t("settings.close")}
            </button>
          </div>
        </div>
      );
    }

    // Error result
    return (
      <div className="reset-result">
        <div className="reset-result-icon">❌</div>
        <h3 className="reset-result-title error">{t("settings.resetFailedTitle")}</h3>
        <p className="reset-result-msg">{t("settings.resetFailedMsg")}</p>

        <div className="reset-result-details">
          <p className="reset-result-detail-label">{t("settings.failureReason")}</p>
          <p className="reset-result-detail-value">{data.reason}</p>

          <p className="reset-result-detail-label">{t("settings.recommendation")}</p>
          <p className="reset-result-detail-value">{data.recommendation}</p>
        </div>

        <div className="reset-btn-row" style={{ justifyContent: "center" }}>
          <button type="button" className="btn" onClick={resetWizard}>
            {t("settings.close")}
          </button>
        </div>
      </div>
    );
  };

  /* -------------------------------------------------------
     Main render
     ------------------------------------------------------- */
  return (
    <div className="stack">
      <div className="card pharmacy-page-header" style={{ padding: "1.05rem 1.35rem" }}>
        <div className="pharmacy-page-header__brand">
          <HanaLogo variant="icon" size="md" />
          <div>
            <div className="pharmacy-page-header__eyebrow">HANA DRUG SHOP • SYSTEM ADMINISTRATION</div>
            <h2 style={{ margin: 0 }}>{t("settings.title")}</h2>
          </div>
        </div>
      </div>

      {/* =========================================================
          SELLING PRICE CONFIGURATION (Admin Only)
          ========================================================= */}
      <GlassPanel tier="moderate" className="selling-config-section">
        <div className="selling-config-header">
          <div>
            <div className="pharmacy-page-header__eyebrow" style={{ marginBottom: "0.25rem" }}>
              PHARMACY PRICING GOVERNANCE
            </div>
            <h3 style={{ margin: 0, fontSize: "1.2rem", fontWeight: 800 }}>
              Selling Price Configuration
            </h3>
            <p className="muted" style={{ margin: "0.25rem 0 0", fontSize: "0.86rem" }}>
              Choose the active pricing method enforced for all salesmen across Sales/POS interfaces.
            </p>
          </div>

          <div className="selling-active-status">
            <span className="selling-active-status__label">Currently Active Method</span>
            <span className={`selling-mode-pill selling-mode-pill--${sellingPriceMode}`}>
              <span className="selling-mode-pill__dot" />
              {modeLoading
                ? "Syncing..."
                : sellingPriceMode === "fixed"
                  ? "Fixed Selling Price"
                  : "Manual Selling Price"}
            </span>
            {modeUpdatedAt && (
              <span className="muted" style={{ fontSize: "0.72rem" }}>
                Updated {new Date(modeUpdatedAt).toLocaleString()}
              </span>
            )}
          </div>
        </div>

        <div className="selling-mode-cards-grid" role="radiogroup" aria-label="Selling Price Method">
          {/* Option A: Manual Selling Price */}
          <label
            className={`selling-option-card ${selectedMode === "manual" ? "is-selected is-manual" : ""}`}
          >
            <input
              type="radio"
              name="sellingPriceMode"
              value="manual"
              checked={selectedMode === "manual"}
              onChange={() => {
                setSelectedMode("manual");
                setModeFeedback(null);
              }}
            />
            <div className="selling-option-card__top">
              <div className="selling-option-card__badge selling-option-card__badge--blue">
                OPTION A
              </div>
              {sellingPriceMode === "manual" && (
                <span className="selling-option-active-tag">Active in App</span>
              )}
            </div>
            <h4 className="selling-option-card__title">Manual Selling Price</h4>
            <p className="selling-option-card__desc">
              Salesmen manually enter the selling price for each checkout transaction.
            </p>
            <ul className="selling-option-card__list">
              <li>Admin minimum selling price validation remains enforced</li>
              <li>Sales below the configured minimum are blocked automatically</li>
              <li>Preserves flexible counter pricing above cost floor</li>
            </ul>
          </label>

          {/* Option B: Fixed Selling Price */}
          <label
            className={`selling-option-card ${selectedMode === "fixed" ? "is-selected is-fixed" : ""}`}
          >
            <input
              type="radio"
              name="sellingPriceMode"
              value="fixed"
              checked={selectedMode === "fixed"}
              onChange={() => {
                setSelectedMode("fixed");
                setModeFeedback(null);
              }}
            />
            <div className="selling-option-card__top">
              <div className="selling-option-card__badge selling-option-card__badge--orange">
                OPTION B
              </div>
              {sellingPriceMode === "fixed" && (
                <span className="selling-option-active-tag selling-option-active-tag--green">Active in App</span>
              )}
            </div>
            <h4 className="selling-option-card__title">Fixed Selling Price</h4>
            <p className="selling-option-card__desc">
              System automatically applies each drug&apos;s existing Admin-configured Minimum Selling Price as its fixed selling price.
            </p>
            <ul className="selling-option-card__list">
              <li>POS auto-populates the Admin-configured price on drug selection</li>
              <li>Manual price entry &amp; editing are locked for salesmen</li>
              <li>Drugs without a configured minimum selling price cannot be sold</li>
            </ul>
          </label>
        </div>

        <div className="selling-config-actions">
          <button
            type="button"
            className="btn pos-checkout-btn"
            disabled={savingMode || selectedMode === sellingPriceMode}
            onClick={handleSaveMode}
          >
            {savingMode
              ? "Saving Method..."
              : selectedMode === sellingPriceMode
                ? "Active Method Saved"
                : `Activate ${selectedMode === "fixed" ? "Fixed Selling Price" : "Manual Selling Price"}`}
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => navigate("/products")}
          >
            Manage Prices in Drug Stock Management →
          </button>

          {modeFeedback && (
            <div
              className={`fpm-feedback ${modeFeedback.type === "error" ? "fpm-feedback--error" : "fpm-feedback--success"}`}
              style={{ margin: 0, flex: 1 }}
              role="status"
            >
              {modeFeedback.text}
            </div>
          )}
        </div>
      </GlassPanel>

      {/* =========================================================
          SALESMAN DATA ACCESS & VISIBILITY (Admin Only)
          ========================================================= */}
      <GlassPanel tier="moderate" className="selling-config-section" id="salesman-visibility-section">
        <div className="selling-config-header">
          <div>
            <div className="pharmacy-page-header__eyebrow" style={{ marginBottom: "0.25rem" }}>
              SALESMAN DATA GOVERNANCE
            </div>
            <h3 style={{ margin: 0, fontSize: "1.2rem", fontWeight: 800 }}>
              Salesman Data Access &amp; Visibility
            </h3>
            <p className="muted" style={{ margin: "0.25rem 0 0", fontSize: "0.86rem" }}>
              Control whether salesmen can view Profit records and how many rolling days of historical data they can access.
            </p>
          </div>

          <div className="selling-active-status">
            <span className="selling-active-status__label">Active Salesman Policy</span>
            <span className={`selling-mode-pill selling-mode-pill--${salesmanCanViewProfit ? "fixed" : "manual"}`}>
              <span className="selling-mode-pill__dot" />
              {salesmanCanViewProfit ? "Profit Enabled" : "Profit Disabled"} • Last {salesmanVisibilityDays} Days
            </span>
            {visibilityUpdatedAt && (
              <span className="muted" style={{ fontSize: "0.72rem" }}>
                Updated {new Date(visibilityUpdatedAt).toLocaleString()}
              </span>
            )}
          </div>
        </div>

        <div className="stack" style={{ gap: "1rem", marginTop: "0.9rem" }}>
          <div>
            <div style={{ fontSize: "0.86rem", fontWeight: 700, marginBottom: "0.5rem" }}>
              Allow Salesmen to View Profit
            </div>
            <div className="selling-mode-cards-grid" role="radiogroup" aria-label="Allow Salesmen to View Profit">
              <label
                className={`selling-option-card ${profitAccessEnabled ? "is-selected is-fixed" : ""}`}
              >
                <input
                  type="radio"
                  name="salesmanCanViewProfit"
                  value="enabled"
                  checked={profitAccessEnabled === true}
                  onChange={() => {
                    setProfitAccessEnabled(true);
                    setVisibilityFeedback(null);
                  }}
                />
                <div className="selling-option-card__top">
                  <div className="selling-option-card__badge selling-option-card__badge--orange">ENABLED</div>
                  {salesmanCanViewProfit && (
                    <span className="selling-option-active-tag selling-option-active-tag--green">Active</span>
                  )}
                </div>
                <h4 className="selling-option-card__title">Enabled</h4>
                <p className="selling-option-card__desc">
                  Salesmen can access the Profit page and Profit metrics, strictly limited to the configured rolling day period.
                </p>
              </label>

              <label
                className={`selling-option-card ${!profitAccessEnabled ? "is-selected is-manual" : ""}`}
              >
                <input
                  type="radio"
                  name="salesmanCanViewProfit"
                  value="disabled"
                  checked={profitAccessEnabled === false}
                  onChange={() => {
                    setProfitAccessEnabled(false);
                    setVisibilityFeedback(null);
                  }}
                />
                <div className="selling-option-card__top">
                  <div className="selling-option-card__badge selling-option-card__badge--blue">DISABLED</div>
                  {!salesmanCanViewProfit && (
                    <span className="selling-option-active-tag">Active</span>
                  )}
                </div>
                <h4 className="selling-option-card__title">Disabled</h4>
                <p className="selling-option-card__desc">
                  Profit page, Profit KPI cards, Profit charts, and Profit APIs are hidden and blocked (403) for all salesmen.
                </p>
              </label>
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(220px, 100%), 1fr))",
              gap: "0.85rem",
              alignItems: "end"
            }}
          >
            <div className="stack" style={{ gap: "0.35rem" }}>
              <label htmlFor="salesman-visibility-period" style={{ fontSize: "0.86rem", fontWeight: 700 }}>
                Salesman Historical Data Visibility
              </label>
              <select
                id="salesman-visibility-period"
                value={periodChoice}
                onChange={(e) => {
                  const val = e.target.value;
                  setPeriodChoice(val);
                  if (val !== "custom") {
                    setCustomDaysInput(val);
                  }
                  setVisibilityFeedback(null);
                }}
                style={{ minHeight: "44px", padding: "0.55rem 0.75rem", borderRadius: "10px" }}
              >
                <option value="7">Last 7 Days</option>
                <option value="15">Last 15 Days</option>
                <option value="30">Last 30 Days (1 Month)</option>
                <option value="60">Last 60 Days</option>
                <option value="90">Last 90 Days</option>
                <option value="custom">Custom Days</option>
              </select>
            </div>

            {periodChoice === "custom" && (
              <div className="stack" style={{ gap: "0.35rem" }}>
                <label htmlFor="salesman-custom-days" style={{ fontSize: "0.86rem", fontWeight: 700 }}>
                  Custom Number of Days (1–3650)
                </label>
                <input
                  id="salesman-custom-days"
                  type="number"
                  min={1}
                  max={3650}
                  value={customDaysInput}
                  onChange={(e) => {
                    setCustomDaysInput(e.target.value);
                    setVisibilityFeedback(null);
                  }}
                  placeholder="Enter days e.g. 45"
                  style={{ minHeight: "44px", padding: "0.55rem 0.75rem", borderRadius: "10px" }}
                />
              </div>
            )}
          </div>
        </div>

        <div className="selling-config-actions" style={{ marginTop: "1rem" }}>
          <button
            type="button"
            id="save-salesman-visibility-btn"
            className="btn pos-checkout-btn"
            disabled={savingVisibility}
            onClick={handleSaveVisibility}
          >
            {savingVisibility ? "Saving Settings..." : "Save Visibility Settings"}
          </button>

          {visibilityFeedback && (
            <div
              className={`fpm-feedback ${visibilityFeedback.type === "error" ? "fpm-feedback--error" : "fpm-feedback--success"}`}
              style={{ margin: 0, flex: 1 }}
              role="status"
            >
              {visibilityFeedback.text}
            </div>
          )}
        </div>
      </GlassPanel>

      {/* =========================================================
          DRUG EXPIRY NOTIFICATION SETTINGS (Admin Only)
          ========================================================= */}
      <GlassPanel tier="moderate" className="selling-config-section" id="expiry-notification-section">
        <div className="selling-config-header">
          <div>
            <div className="pharmacy-page-header__eyebrow" style={{ marginBottom: "0.25rem" }}>
              INVENTORY SAFETY &amp; ALERTS
            </div>
            <h3 style={{ margin: 0, fontSize: "1.2rem", fontWeight: 800 }}>
              Drug Expiry Notification Settings
            </h3>
            <p className="muted" style={{ margin: "0.25rem 0 0", fontSize: "0.86rem" }}>
              Configure how many calendar days prior to expiration critical alerts are triggered on the Admin Dashboard and Notification Center.
            </p>
          </div>

          <div className="selling-active-status">
            <span className="selling-active-status__label">Active Alert Window</span>
            <span className="selling-mode-pill selling-mode-pill--fixed">
              <span className="selling-mode-pill__dot" />
              {expiryAlertDays} Days Before Expiry
            </span>
            {expirySettingsUpdatedAt && (
              <span className="muted" style={{ fontSize: "0.72rem" }}>
                Updated {new Date(expirySettingsUpdatedAt).toLocaleString()}
              </span>
            )}
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(220px, 100%), 1fr))",
            gap: "0.85rem",
            alignItems: "end",
            marginTop: "0.5rem"
          }}
        >
          <div className="stack" style={{ gap: "0.35rem" }}>
            <label htmlFor="expiry-alert-period" style={{ fontSize: "0.86rem", fontWeight: 700 }}>
              Critical Expiry Alert Lead Time
            </label>
            <select
              id="expiry-alert-period"
              value={expiryChoice}
              onChange={(e) => {
                const val = e.target.value;
                setExpiryChoice(val);
                if (val !== "custom") {
                  setCustomExpiryDays(val);
                }
                setExpiryFeedback(null);
              }}
              style={{ minHeight: "44px", padding: "0.55rem 0.75rem", borderRadius: "10px" }}
            >
              <option value="7">7 Days Before Expiry</option>
              <option value="15">15 Days Before Expiry</option>
              <option value="30">30 Days Before Expiry (1 Month)</option>
              <option value="45">45 Days Before Expiry</option>
              <option value="60">60 Days Before Expiry (2 Months - Default)</option>
              <option value="90">90 Days Before Expiry (3 Months)</option>
              <option value="custom">Custom Number of Days</option>
            </select>
          </div>

          {expiryChoice === "custom" && (
            <div className="stack" style={{ gap: "0.35rem" }}>
              <label htmlFor="expiry-custom-days" style={{ fontSize: "0.86rem", fontWeight: 700 }}>
                Custom Lead Time (1–3650 Days)
              </label>
              <input
                id="expiry-custom-days"
                type="number"
                min={1}
                max={3650}
                value={customExpiryDays}
                onChange={(e) => {
                  setCustomExpiryDays(e.target.value);
                  setExpiryFeedback(null);
                }}
                placeholder="Enter days e.g. 21"
                style={{ minHeight: "44px", padding: "0.55rem 0.75rem", borderRadius: "10px" }}
              />
            </div>
          )}
        </div>

        <p className="muted" style={{ margin: 0, fontSize: "0.8rem" }}>
          Calculated using exact calendar day differences against each batch&apos;s expiry date. Expired medicines remain blocked from POS checkout regardless of this alert window.
        </p>

        <div className="selling-config-actions">
          <button
            type="button"
            id="save-expiry-settings-btn"
            className="btn pos-checkout-btn"
            disabled={savingExpiry}
            onClick={handleSaveExpirySettings}
          >
            {savingExpiry ? "Saving Expiry Window..." : "Save Expiry Alert Settings"}
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => navigate("/products")}
          >
            Manage Drug Batches →
          </button>

          {expiryFeedback && (
            <div
              className={`fpm-feedback ${expiryFeedback.type === "error" ? "fpm-feedback--error" : "fpm-feedback--success"}`}
              style={{ margin: 0, flex: 1 }}
              role="status"
            >
              {expiryFeedback.text}
            </div>
          )}
        </div>
      </GlassPanel>

      <section className="card danger-zone-card">
        <div className="row-between">
          <div>
            <h3 className="danger-zone-title">{t("settings.dangerZone")}</h3>
            <p className="error danger-zone-warning">{t("settings.warningText")}</p>
          </div>
          <button className="btn btn-danger" onClick={openWizard}>
            {t("settings.resetDatabase")}
          </button>
        </div>
      </section>

      {showModal ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={t("settings.resetDatabase")}>
          <div className="card modal-card modal-card--wide reset-wizard">
            {step <= 3 ? <StepIndicator current={step} t={t} /> : null}

            {step === 1 ? renderStep1() : null}
            {step === 2 ? renderStep2() : null}
            {step === 3 ? renderStep3() : null}
            {step === 4 ? renderResult() : null}
          </div>
        </div>
      ) : null}
    </div>
  );
};
