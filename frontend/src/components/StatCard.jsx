import React, { useId } from "react";

/**
 * Normalize numeric sparkline points into SVG polyline & area paths.
 */
function buildSparklinePaths(points, width = 120, height = 34) {
  if (!Array.isArray(points) || points.length < 2) return null;
  const nums = points.map((n) => (Number.isFinite(Number(n)) ? Number(n) : 0));
  const min = Math.min(...nums);
  const max = Math.max(...nums);
  const span = max - min || 1;
  const padY = 4;
  const usableH = height - padY * 2;
  const stepX = width / (nums.length - 1);

  const coords = nums.map((val, i) => {
    const x = Number((i * stepX).toFixed(2));
    const y = Number((height - padY - ((val - min) / span) * usableH).toFixed(2));
    return { x, y };
  });

  const linePath = coords.map((p, i) => `${i === 0 ? "M" : "L"}${p.x},${p.y}`).join(" ");
  const areaPath = `${linePath} L${coords[coords.length - 1].x},${height} L0,${height} Z`;
  const lastPoint = coords[coords.length - 1];

  return { linePath, areaPath, lastPoint };
}

/**
 * Shared Hana Drug Shop Pharmaceutical Tech Widget Card
 * Variants:
 * - "kpi" (default): Layered frosted glass KPI widget with floating icon capsule
 * - "feature": Deep Midnight Navy gradient showcase card with subtle neon edge halo
 * - "floating": Airy translucent glass card with floating decorative node & action hint
 * - "analytical": Compact analytical card featuring a real-data SVG sparkline or progress bar
 */
export const StatCard = ({
  title,
  value,
  subtitle,
  icon,
  badge,
  color = "emerald",
  variant = "kpi",
  trend = null,
  sparkline = null,
  progress = null,
  actionLabel = "",
  isAlert = false,
  className = "",
  style = {},
  onClick
}) => {
  const uid = useId().replace(/:/g, "");
  const normalizedColor = color === "negative" ? "red" : color;
  const colorClass = `profit-total-card--${normalizedColor}`;
  const variantClass = `hw-card--${variant}`;
  const isClickable = typeof onClick === "function";

  const sparkPaths = sparkline ? buildSparklinePaths(sparkline) : null;
  const clampedPct = progress
    ? Math.max(0, Math.min(100, Math.round(Number(progress.percent) || 0)))
    : null;

  const handleKeyDown = (e) => {
    if (!isClickable) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onClick(e);
    }
  };

  return (
    <div
      className={`profit-total-card hw-card ${variantClass} ${colorClass} ${isAlert ? "stat-card--alert" : ""} ${isClickable ? "hw-card--interactive" : ""} ${className}`}
      style={style}
      onClick={onClick}
      onKeyDown={handleKeyDown}
      role={isClickable ? "button" : undefined}
      tabIndex={isClickable ? 0 : undefined}
      aria-label={isClickable ? `${title}: ${value}${actionLabel ? ` — ${actionLabel.replace(/[→↑]/g, "").trim()}` : ""}` : undefined}
    >
      {/* Decorative subtle edge halo & floating tech ring */}
      <span className="hw-card__glow" aria-hidden="true" />
      {variant === "floating" && <span className="hw-card__orb" aria-hidden="true" />}

      {/* Top Row: Eyebrow Title + Badge + Floating Icon Medallion */}
      <div className="profit-total-card-header hw-card__header">
        <div className="hw-card__title-group">
          <p className="profit-total-label hw-card__label">{title}</p>
          {badge && <span className="stat-card-badge hw-card__badge">{badge}</span>}
        </div>
        {icon && <span className="stat-card-icon hw-card__icon">{icon}</span>}
      </div>

      {/* Main Prominent KPI Figure + Optional Trend Pill */}
      <div className="hw-card__metric-row">
        <p className="profit-total-value hw-card__value">{value}</p>
        {trend?.label && (
          <span
            className={`hw-card__trend hw-card__trend--${trend.direction || "neutral"}`}
            title={trend.title || trend.label}
          >
            {trend.direction === "up" ? "▲" : trend.direction === "down" ? "▼" : "•"} {trend.label}
          </span>
        )}
      </div>

      {/* Real-Data Compact Sparkline (Analytical Variant) */}
      {sparkPaths && (
        <div className="hw-card__sparkline" aria-hidden="true">
          <svg viewBox="0 0 120 34" preserveAspectRatio="none" className="hw-card__spark-svg">
            <defs>
              <linearGradient id={`spark-fill-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="var(--hw-accent)" stopOpacity="0.38" />
                <stop offset="100%" stopColor="var(--hw-accent)" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={sparkPaths.areaPath} fill={`url(#spark-fill-${uid})`} />
            <path
              d={sparkPaths.linePath}
              fill="none"
              stroke="var(--hw-accent)"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle
              cx={sparkPaths.lastPoint.x}
              cy={sparkPaths.lastPoint.y}
              r="3"
              fill="var(--hw-accent-bright)"
              stroke="#071C35"
              strokeWidth="1.2"
            />
          </svg>
        </div>
      )}

      {/* Real-Data Precision Progress Gauge (Analytical / Inventory Health) */}
      {progress && clampedPct !== null && (
        <div className="hw-card__progress">
          <div className="hw-card__progress-meta">
            <span>{progress.label}</span>
            <strong>{progress.sublabel ?? `${clampedPct}%`}</strong>
          </div>
          <div className="hw-card__progress-track">
            <div className="hw-card__progress-fill" style={{ width: `${clampedPct}%` }} />
          </div>
        </div>
      )}

      {/* Footer Subtitle + Click Affordance */}
      {(subtitle || (isClickable && actionLabel)) && (
        <div className="hw-card__footer">
          {subtitle && <p className="profit-total-subtitle hw-card__subtitle">{subtitle}</p>}
          {isClickable && actionLabel && (
            <span className="hw-card__action">{actionLabel}</span>
          )}
        </div>
      )}
    </div>
  );
};

export default StatCard;
