import { useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "../context/AuthContext";
import { useI18n } from "../context/I18nContext";
import { HanaLogo } from "../components/HanaLogo";
import { PharmacySlideshow, PharmacySlideshowBackground } from "../components/PharmacySlideshow";
import { LivingHeartbeat } from "../components/LivingHeartbeat";
import { MaMLogoLink } from "../components/MaMLogoLink";
import { PHARMACY_SLIDES } from "../data/pharmacySlides";

const rememberedEmailKey = "rememberedEmail";

const InputIcon = ({ path }) => (
  <svg className="lp-input-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d={path} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const EyeIcon = ({ open }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ display: "block" }}>
    {open ? (
      <>
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.8" />
      </>
    ) : (
      <>
        <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M1 1l22 22" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </>
    )}
  </svg>
);

const LockIcon = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="4" y="11" width="16" height="10" rx="2.5" stroke="currentColor" strokeWidth="2" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.08, delayChildren: 0.08 }
  }
};

const childVariants = {
  hidden: { opacity: 0, y: 14 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] }
  }
};

const shakeVariants = {
  shake: {
    x: [0, -10, 8, -6, 4, -2, 0],
    transition: { duration: 0.45, ease: "easeInOut" }
  }
};

export const LoginPage = () => {
  const rememberedEmail = localStorage.getItem(rememberedEmailKey) || "";
  const [email, setEmail] = useState(rememberedEmail);
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(Boolean(rememberedEmail));
  const [showPassword, setShowPassword] = useState(false);
  const [forgotNotice, setForgotNotice] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [touched, setTouched] = useState({ email: false, password: false });
  const [loading, setLoading] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);
  const [activeSlide, setActiveSlide] = useState(0);
  const [failedSlides, setFailedSlides] = useState({});

  const handleSlideError = useCallback((slideId) => {
    setFailedSlides((prev) => (prev[slideId] ? prev : { ...prev, [slideId]: true }));
  }, []);

  const { login } = useAuth();
  const { t, language } = useI18n();
  const navigate = useNavigate();

  const currentSlide = PHARMACY_SLIDES[activeSlide] || PHARMACY_SLIDES[0];
  const activeTheme = currentSlide.theme;

  const themeVars = useMemo(
    () => ({
      "--slide-primary": activeTheme.primary,
      "--slide-secondary": activeTheme.secondary,
      "--slide-fresh": activeTheme.fresh,
      "--slide-highlight": activeTheme.highlight,
      "--slide-glow": activeTheme.glow,
      "--slide-border-glow": activeTheme.borderGlow,
      "--slide-title-gradient": activeTheme.titleGradient,
      "--slide-overlay": activeTheme.overlay,
      "--slide-rim-light": activeTheme.rimLight,
      "--slide-btn-gradient": activeTheme.buttonGradient,
      "--slide-glass-bg": activeTheme.glassBg
    }),
    [activeTheme]
  );

  const fieldErrors = useMemo(() => {
    const nextErrors = {};
    const trimmedIdentifier = email.trim();
    const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedIdentifier);
    const isValidUsername = /^[A-Za-z0-9._-]{2,64}$/.test(trimmedIdentifier);
    if (!trimmedIdentifier) {
      nextErrors.email = t("auth.emailRequired");
    } else if (!isValidEmail && !isValidUsername) {
      nextErrors.email = t("auth.emailInvalid");
    }
    if (!password.trim()) {
      nextErrors.password = t("auth.passwordRequired");
    } else if (password.length < 6) {
      nextErrors.password = t("auth.passwordMin");
    }
    return nextErrors;
  }, [email, password, t]);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setTouched({ email: true, password: true });
    if (Object.keys(fieldErrors).length > 0 || loading) return;
    setLoading(true);
    try {
      await login(email.trim(), password);
      if (rememberMe) {
        localStorage.setItem(rememberedEmailKey, email.trim());
      } else {
        localStorage.removeItem(rememberedEmailKey);
      }
      setSuccess(t("auth.loginSuccess"));
      navigate("/");
    } catch (err) {
      const msg = !err.response
        ? t("auth.serverUnavailable")
        : err.response?.data?.message || t("auth.loginFailed");
      setError(msg);
      setShakeKey((prev) => prev + 1);
    } finally {
      setLoading(false);
    }
  };

  const isAm = language === "am";

  return (
    <div className="lp-screen" style={themeVars}>
      {/* Crystal-clear unblurred 7-image background slideshow */}
      <PharmacySlideshowBackground
        slides={PHARMACY_SLIDES}
        activeIndex={activeSlide}
        onSelectSlide={setActiveSlide}
        intervalMs={5000}
        failedSlides={failedSlides}
        onSlideError={handleSlideError}
      />

      <div className="lp-split-shell">
        {/* Left Section (~60%): Hero Branding, 4 Trust Tiles, 7 Bottom Thumbnails */}
        <PharmacySlideshow
          slides={PHARMACY_SLIDES}
          activeIndex={activeSlide}
          onSelectSlide={setActiveSlide}
          failedSlides={failedSlides}
          onSlideError={handleSlideError}
        />

        {/* Right Section (~40%): Floating Transparent Cyan/Teal Glass Login Panel */}
        <section className="lp-auth-pane" aria-label="Drug store staff login">
          <motion.div
            key={shakeKey}
            className="lp-pod"
            variants={shakeKey > 0 ? shakeVariants : undefined}
            animate={shakeKey > 0 ? "shake" : undefined}
          >
            <motion.form
              onSubmit={onSubmit}
              variants={containerVariants}
              initial="hidden"
              animate="visible"
              className="lp-form"
              noValidate
            >
              {/* Animated Luminous HANA DRUG STORE Logo */}
              <motion.div className="lp-logo-row" variants={childVariants}>
                <HanaLogo
                  variant="full"
                  surface="dark"
                  size="lg"
                  animated={true}
                  showPulseLine={true}
                  subtitleText="DRUG SHOP"
                  glowColor={activeTheme.glow}
                />
              </motion.div>

              <motion.div className="lp-welcome-block" variants={childVariants}>
                <h1 className="lp-title">
                  {isAm ? t("auth.signIn") : "Sign In to Your Account"}
                </h1>
                <p className="lp-subtitle">
                  {isAm ? t("auth.hint") : "Access your Hana Drug Shop system"}
                </p>
              </motion.div>

              {/* Username or Email */}
              <motion.div className="lp-field" variants={childVariants}>
                <label className="lp-sr-only" htmlFor="login-email-input">
                  {t("auth.emailOrUsername")}
                </label>
                <div className={`lp-input-wrap ${touched.email && fieldErrors.email ? "lp-input-wrap--error" : ""}`}>
                  <InputIcon path="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm0 2c-4.42 0-8 2.24-8 5v1h16v-1c0-2.76-3.58-5-8-5Z" />
                  <input
                    id="login-email-input"
                    type="text"
                    placeholder={isAm ? t("auth.emailOrUsername") : "Username or Email"}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    onBlur={() => setTouched((prev) => ({ ...prev, email: true }))}
                    autoComplete="username"
                  />
                </div>
                <AnimatePresence>
                  {touched.email && fieldErrors.email ? (
                    <motion.p
                      className="lp-field-error"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                    >
                      {fieldErrors.email}
                    </motion.p>
                  ) : null}
                </AnimatePresence>
              </motion.div>

              {/* Password */}
              <motion.div className="lp-field" variants={childVariants}>
                <label className="lp-sr-only" htmlFor="login-password-input">
                  {t("auth.password")}
                </label>
                <div className={`lp-input-wrap ${touched.password && fieldErrors.password ? "lp-input-wrap--error" : ""}`}>
                  <InputIcon path="M7 11V8a5 5 0 0110 0v3M6 11h12a1 1 0 011 1v7a1 1 0 01-1 1H6a1 1 0 01-1-1v-7a1 1 0 011-1z" />
                  <input
                    id="login-password-input"
                    type={showPassword ? "text" : "password"}
                    placeholder={isAm ? t("auth.password") : "Password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onBlur={() => setTouched((prev) => ({ ...prev, password: true }))}
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    className="lp-eye-btn"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? t("auth.hidePassword") : t("auth.showPassword")}
                    title={showPassword ? t("auth.hidePassword") : t("auth.showPassword")}
                  >
                    <EyeIcon open={showPassword} />
                  </button>
                </div>
                <AnimatePresence>
                  {touched.password && fieldErrors.password ? (
                    <motion.p
                      className="lp-field-error"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                    >
                      {fieldErrors.password}
                    </motion.p>
                  ) : null}
                </AnimatePresence>
              </motion.div>

              {/* Remember Me + Forgot Password */}
              <motion.div className="lp-options" variants={childVariants}>
                <label className="lp-check-label">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                  />
                  <span>{isAm ? t("auth.rememberMe") : "Remember Me"}</span>
                </label>
                <button
                  type="button"
                  className="lp-forgot-btn"
                  onClick={() => setForgotNotice((prev) => !prev)}
                >
                  {isAm ? t("auth.forgotPassword") : "Forgot Password?"}
                </button>
              </motion.div>

              <AnimatePresence>
                {forgotNotice && (
                  <motion.p
                    className="lp-info-note"
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                  >
                    Please contact your system administrator to reset your password.
                  </motion.p>
                )}
              </AnimatePresence>

              {/* Error / Success Messages */}
              <AnimatePresence mode="wait">
                {error ? (
                  <motion.p
                    key="err"
                    className="lp-error"
                    role="alert"
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                  >
                    {error}
                  </motion.p>
                ) : null}
              </AnimatePresence>
              {success ? (
                <p className="lp-success" role="status">
                  {success}
                </p>
              ) : null}

              {/* Large Glowing Pill Login Button */}
              <motion.button
                className="lp-submit"
                type="submit"
                disabled={loading}
                variants={childVariants}
                whileHover={loading ? {} : { scale: 1.015 }}
                whileTap={loading ? {} : { scale: 0.985 }}
              >
                {loading ? (
                  <span className="lp-loading">
                    <span className="lp-spinner" />
                    {t("auth.signingIn")}
                  </span>
                ) : (
                  <span className="lp-submit-inner">
                    <span className="lp-submit-sweep" aria-hidden="true" />
                    <LockIcon />
                    <span>{isAm ? t("auth.login") : "Login to Hana Drug Shop"}</span>
                    <span className="lp-submit-arrows" aria-hidden="true">&#187;</span>
                  </span>
                )}
              </motion.button>

              {/* Bottom Living Neon Medical Heartbeat & MaM App Studio About Link */}
              <motion.div className="lp-panel-footer" variants={childVariants}>
                <LivingHeartbeat />
                <div className="lp-mam-footer">
                  <MaMLogoLink variant="login" label="About MaM App Studio" />
                </div>
              </motion.div>
            </motion.form>
          </motion.div>
        </section>
      </div>
    </div>
  );
};
