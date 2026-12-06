import { useId, useState } from "react";

const FilterSlidersIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <line x1="4" y1="21" x2="4" y2="14" />
    <line x1="4" y1="10" x2="4" y2="3" />
    <line x1="12" y1="21" x2="12" y2="12" />
    <line x1="12" y1="8" x2="12" y2="3" />
    <line x1="20" y1="21" x2="20" y2="16" />
    <line x1="20" y1="12" x2="20" y2="3" />
    <line x1="1" y1="14" x2="7" y2="14" />
    <line x1="9" y1="8" x2="15" y2="8" />
    <line x1="17" y1="16" x2="23" y2="16" />
  </svg>
);

const ChevronIcon = () => (
  <svg className="mef-trigger__chevron" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="6 9 12 15 18 9" />
  </svg>
);

/**
 * Shared mobile-only expandable/collapsible control panel matching Dashboard UX.
 * Hidden above 768px via CSS (.mef-shell) so desktop layouts remain untouched.
 * Manages its own independent open/close state and never mutates filter values on toggle.
 */
export const MobileExpandableFilters = ({
  title,
  activeBadge = "",
  panelId,
  className = "",
  children
}) => {
  const autoId = useId();
  const resolvedPanelId = panelId || `mef-panel-${autoId.replace(/:/g, "")}`;
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className={`mef-shell ${className}`.trim()}>
      <button
        type="button"
        className={`mef-trigger ${isOpen ? "is-open" : ""}`}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-controls={resolvedPanelId}
      >
        <span className="mef-trigger__left">
          <FilterSlidersIcon />
          <span className="mef-trigger__title">{title}</span>
          {activeBadge ? (
            <span className="mef-active-badge">{activeBadge}</span>
          ) : null}
        </span>
        <ChevronIcon />
      </button>

      <div
        id={resolvedPanelId}
        className={`mef-panel ${isOpen ? "is-open" : ""}`}
        aria-hidden={!isOpen}
      >
        <div className="mef-panel__inner">
          <div className="mef-panel__scroll">{children}</div>
        </div>
      </div>
    </div>
  );
};
