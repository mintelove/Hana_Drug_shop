import { Link } from "react-router-dom";
import mamLogo from "../picture/logo.jpg";

/**
 * Reusable official MaM App Studio glowing logo + "About MaM App Studio" link.
 * Preserves the original logo artwork, colors, and proportions without distortion.
 */
export const MaMLogoLink = ({
  to = "/about",
  label = "About MaM App Studio",
  variant = "login", // "login" | "footer" | "compact"
  className = ""
}) => {
  return (
    <Link
      to={to}
      className={`mam-logo-link mam-logo-link--${variant} ${className}`.trim()}
      aria-label={label}
    >
      <span className="mam-logo-link__glow-frame" aria-hidden="true">
        <span className="mam-logo-link__pulse-ring" />
        <img
          src={mamLogo}
          alt="MaM App Studio"
          className="mam-logo-link__img"
          loading="lazy"
        />
      </span>
      <span className="mam-logo-link__text">{label}</span>
    </Link>
  );
};

export default MaMLogoLink;
