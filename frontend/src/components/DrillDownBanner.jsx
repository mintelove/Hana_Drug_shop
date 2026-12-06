import { DASHBOARD_KPI_META } from "../utils/dashboardDrilldown";

/**
 * Shared drill-down context banner rendered on Sales, Profit, and Drug Stock pages
 * whenever navigated from a Dashboard KPI card. Provides Back to Dashboard, Clear Filter,
 * KPI description, applied date/filter context, record count, and reconciled summary total.
 */
export const DrillDownBanner = ({
  kpiKey,
  appliedFilterText,
  recordCount,
  summaryValue,
  summaryLabel,
  onBack,
  onClear
}) => {
  if (!kpiKey || !DASHBOARD_KPI_META[kpiKey]) return null;
  const meta = DASHBOARD_KPI_META[kpiKey];

  return (
    <section
      className="drilldown-banner"
      role="region"
      aria-label={meta.title}
    >
      <div className="drilldown-banner__top">
        <div className="drilldown-banner__info">
          <span className="drilldown-banner__eyebrow">DASHBOARD KPI DRILL-DOWN</span>
          <h2 className="drilldown-banner__title">{meta.title}</h2>
          <p className="drilldown-banner__desc">{meta.description}</p>
        </div>

        <div className="drilldown-banner__actions">
          <button
            type="button"
            className="btn drilldown-back-btn"
            onClick={onBack}
          >
            ← Back to Dashboard
          </button>
          {typeof onClear === "function" && (
            <button
              type="button"
              className="btn btn-secondary drilldown-clear-btn"
              onClick={onClear}
            >
              Reset View
            </button>
          )}
        </div>
      </div>

      <div className="drilldown-banner__chips">
        {appliedFilterText && (
          <div className="drilldown-chip">
            <span>Applied Filter</span>
            <strong>{appliedFilterText}</strong>
          </div>
        )}
        <div className="drilldown-chip">
          <span>Matching Records</span>
          <strong>{recordCount}</strong>
        </div>
        {summaryValue !== undefined && summaryValue !== null && (
          <div className="drilldown-chip drilldown-chip--accent">
            <span>{summaryLabel || meta.summaryLabel}</span>
            <strong>{summaryValue}</strong>
          </div>
        )}
      </div>
    </section>
  );
};
