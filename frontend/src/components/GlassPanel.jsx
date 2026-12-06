/**
 * Reusable Glassmorphism Surface Component.
 * Tiers balance visual richness with operational legibility:
 * - "high": headers, sidebars, welcome/branding panels
 * - "moderate": dashboard stats, charts, information cards
 * - "minimal": data tables, product lists, POS cart & payment forms
 */
export const GlassPanel = ({
  tier = "moderate", // "high" | "moderate" | "minimal"
  as: Component = "div",
  className = "",
  children,
  ...rest
}) => {
  const classes = ["card", "glass-panel", `glass-panel--${tier}`, className]
    .filter(Boolean)
    .join(" ");

  return (
    <Component className={classes} {...rest}>
      {children}
    </Component>
  );
};
