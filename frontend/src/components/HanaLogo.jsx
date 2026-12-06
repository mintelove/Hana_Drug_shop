import { useId } from "react";

/**
 * Reusable Four-Color Futuristic Neon HANA logo component:
 * - Orange glowing lettering (#FF6A00 / #FF8C24)
 * - Red illuminated accents (#C62828 / #FF3030)
 * - Lemon-green fresh healthcare leaves & ECG trails (#C6FF00 / #39FF88)
 * - Electric-blue technological orbital light effects (#168BFF / #00D9FF)
 */
export const HanaLogo = ({
  variant = "full", // "full" | "compact" | "icon"
  surface = "auto", // "auto" | "light" | "dark"
  size = "md", // "xs" | "sm" | "md" | "lg" | "hero"
  animated = false,
  showPulseLine = false,
  subtitleText = "DRUG SHOP",
  glowColor,
  showSubtitle = true,
  className = ""
}) => {
  const uid = useId().replace(/:/g, "");
  const gradLeafId = `hana-leaf-${uid}`;
  const gradCapTopId = `hana-cap-top-${uid}`;
  const gradCapBotId = `hana-cap-bot-${uid}`;
  const gradOrbitId = `hana-orbit-${uid}`;

  const classes = [
    "hana-logo",
    `hana-logo--${variant}`,
    `hana-logo--surface-${surface}`,
    `hana-logo--size-${size}`,
    animated ? "hana-logo--animated" : "",
    className
  ]
    .filter(Boolean)
    .join(" ");

  const style = glowColor ? { "--hana-glow-color": glowColor } : undefined;

  return (
    <div className={classes} style={style} aria-label="Hana Drug Shop">
      <div className="hana-logo__emblem-wrap">
        {animated && <span className="hana-logo__halo" aria-hidden="true" />}
        <svg
          className="hana-logo__emblem"
          viewBox="0 0 72 72"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <defs>
            {/* Lemon-green fresh healthcare leaves */}
            <linearGradient id={gradLeafId} x1="12" y1="6" x2="48" y2="44" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#C6FF00" />
              <stop offset="52%" stopColor="#39FF88" />
              <stop offset="100%" stopColor="#087F5B" />
            </linearGradient>

            {/* Warm white glossy top capsule */}
            <linearGradient id={gradCapTopId} x1="18" y1="14" x2="44" y2="40" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFF9F3" />
              <stop offset="75%" stopColor="#E6F7FF" />
              <stop offset="100%" stopColor="#00D9FF" />
            </linearGradient>

            {/* Orange-to-red energetic lower capsule */}
            <linearGradient id={gradCapBotId} x1="26" y1="28" x2="52" y2="56" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FF8C24" />
              <stop offset="48%" stopColor="#FF6A00" />
              <stop offset="82%" stopColor="#FF3030" />
              <stop offset="100%" stopColor="#C62828" />
            </linearGradient>

            {/* Electric-blue & lemon-green orbital trail */}
            <linearGradient id={gradOrbitId} x1="6" y1="48" x2="66" y2="24" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#168BFF" stopOpacity="0" />
              <stop offset="32%" stopColor="#00D9FF" stopOpacity="0.98" />
              <stop offset="68%" stopColor="#39FF88" stopOpacity="0.96" />
              <stop offset="100%" stopColor="#FF6A00" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Lemon-Green Leaves Backdrop */}
          <path
            d="M15 41C10 25 18 11 33 7C36 19 30 33 15 41Z"
            fill={`url(#${gradLeafId})`}
          />
          <path
            d="M31 27C35 14 47 7 58 8C57 21 48 31 31 27Z"
            fill={`url(#${gradLeafId})`}
            opacity="0.92"
          />
          <path
            d="M19 34C22 25 27 18 32 11"
            stroke="#C6FF00"
            strokeOpacity="0.82"
            strokeWidth="1.4"
            strokeLinecap="round"
          />

          {/* Glossy Angled Orange-Red & Warm White Capsule */}
          <g transform="rotate(-34 36 37)">
            <rect
              x="23"
              y="15"
              width="24"
              height="44"
              rx="12"
              fill={`url(#${gradCapBotId})`}
              stroke="#00D9FF"
              strokeOpacity="0.65"
              strokeWidth="1.2"
            />
            <path
              d="M23 27C23 20.3726 28.3726 15 35 15C41.6274 15 47 20.3726 47 27V37H23V27Z"
              fill={`url(#${gradCapTopId})`}
            />
            <path
              d="M28.5 22C28.5 20.2 30.2 19 32 19"
              stroke="#FFF9F3"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </g>

          {/* Electric-Blue & Lemon-Green Animated Orbital Trail */}
          <path
            className="hana-logo__orbit"
            d="M8 46C19 59 50 58 64 39"
            stroke={`url(#${gradOrbitId})`}
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            className="hana-logo__orbit-spark"
            d="M14 49C26 57 47 55 59 42"
            stroke="#C6FF00"
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray="15 64"
          />

          {/* Illuminated Medical Cross (Warm White with Red-Orange Glow Rim) */}
          <g className="hana-logo__cross">
            <path
              d="M44 18.5C44 17.6716 44.6716 17 45.5 17H49.5C50.3284 17 51 17.6716 51 18.5V24H56.5C57.3284 24 58 24.6716 58 25.5V29.5C58 30.3284 57.3284 31 56.5 31H51V36.5C51 37.3284 50.3284 38 49.5 38H45.5C44.6716 38 44 37.3284 44 36.5V31H38.5C37.6716 31 37 30.3284 37 29.5V25.5C37 24.6716 37.6716 24 38.5 24H44V18.5Z"
              fill="#FFF9F3"
              stroke="#FF3030"
              strokeOpacity="0.72"
              strokeWidth="1.3"
            />
          </g>
        </svg>
      </div>

      {variant !== "icon" && (
        <div className="hana-logo__wordmark">
          <span className="hana-logo__title">HANA</span>
          {showSubtitle && (
            <div className="hana-logo__subtitle-row">
              <span className="hana-logo__subtitle-pill">{subtitleText}</span>
              {showPulseLine && (
                <svg className="hana-logo__ecg" viewBox="0 0 74 22" fill="none" aria-hidden="true">
                  <path
                    className="hana-logo__ecg-path"
                    d="M1 12H16L22 4L28 19L34 2L40 15L45 12H73"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
