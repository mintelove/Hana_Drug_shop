import { useEffect, useState } from "react";

const FEATURE_PILLS = [
  {
    id: "medicines",
    label: "Genuine\nMedicines",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10.5 20.5 19 12a4.95 4.95 0 1 0-7-7L3.5 13.5a4.95 4.95 0 1 0 7 7Z" />
        <path d="m8.5 8.5 7 7" />
      </svg>
    )
  },
  {
    id: "reliable",
    label: "Safe &\nReliable",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        <path d="m9 12 2 2 4-4" />
      </svg>
    )
  },
  {
    id: "consultation",
    label: "Expert\nConsultation",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    )
  },
  {
    id: "healthcare",
    label: "Better\nHealthcare",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
        <path d="M7 11h2l1.5-2.5 2 5 1.5-2.5H17" />
      </svg>
    )
  }
];

/**
 * Clean fallback gradient when an image fails to load so the slideshow never
 * renders broken image icons or blank white frames.
 */
const getFallbackBackdropStyle = (theme) => ({
  backgroundImage: `radial-gradient(circle at 30% 25%, ${theme?.primary || "#FF6A00"}3a 0%, transparent 50%), radial-gradient(circle at 75% 75%, ${theme?.secondary || "#168BFF"}3a 0%, transparent 52%), linear-gradient(135deg, #071C35 0%, #111827 100%)`
});

/**
 * Crystal-clear, unblurred full-screen background slideshow that preloads all 7
 * pharmacy photographs, provides a graceful fallback on load error, and
 * transitions smoothly every 5 seconds.
 */
export const PharmacySlideshowBackground = ({
  slides,
  activeIndex,
  onSelectSlide,
  intervalMs = 5000,
  failedSlides = {},
  onSlideError
}) => {
  const [loadedMap, setLoadedMap] = useState({});

  useEffect(() => {
    let cancelled = false;
    const preloadedImages = [];

    slides.forEach((slide) => {
      const img = new Image();
      img.onload = () => {
        if (!cancelled) {
          setLoadedMap((prev) => ({ ...prev, [slide.id]: true }));
        }
      };
      img.onerror = () => {
        if (!cancelled && onSlideError) {
          onSlideError(slide.id);
        }
      };
      img.src = slide.image;
      preloadedImages.push(img);
    });

    return () => {
      cancelled = true;
      preloadedImages.forEach((img) => {
        img.onload = null;
        img.onerror = null;
      });
    };
  }, [slides, onSlideError]);

  useEffect(() => {
    if (!slides || slides.length <= 1) return undefined;
    const timer = setInterval(() => {
      onSelectSlide((prev) => (prev + 1) % slides.length);
    }, intervalMs);
    return () => clearInterval(timer);
  }, [slides, intervalMs, onSelectSlide]);

  return (
    <div
      className="lp-bg-stage"
      aria-hidden="true"
      data-images-ready={Object.keys(loadedMap).length}
    >
      {slides.map((slide, index) => {
        const isFailed = Boolean(failedSlides[slide.id]);
        const bgStyle = isFailed
          ? getFallbackBackdropStyle(slide.theme)
          : { backgroundImage: `url(${slide.image})` };

        return (
          <div
            key={slide.id}
            className={`lp-slide-frame ${index === activeIndex ? "is-active" : ""}`}
            style={bgStyle}
          />
        );
      })}
      <div className="lp-photo-rim-glow" />
      <div className="lp-visual-overlay" />
      <svg className="lp-neon-waves" viewBox="0 0 1440 900" preserveAspectRatio="none">
        <defs>
          <linearGradient id="lpWaveA" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="var(--slide-primary, #FF6A00)" stopOpacity="0.34" />
            <stop offset="48%" stopColor="var(--slide-fresh, #39FF88)" stopOpacity="0.18" />
            <stop offset="82%" stopColor="var(--slide-secondary, #168BFF)" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#071C35" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="lpWaveB" x1="15%" y1="95%" x2="95%" y2="10%">
            <stop offset="0%" stopColor="#FF6A00" stopOpacity="0.48" />
            <stop offset="38%" stopColor="#FF3030" stopOpacity="0.4" />
            <stop offset="70%" stopColor="#C6FF00" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#00D9FF" stopOpacity="0.52" />
          </linearGradient>
        </defs>
        <path
          d="M0 840 C 320 790, 560 880, 920 770 C 1180 690, 1320 560, 1440 420 L 1440 900 L 0 900 Z"
          fill="url(#lpWaveA)"
        />
        <path
          d="M0 865 C 340 820, 680 885, 1020 790 C 1240 730, 1360 660, 1440 590"
          fill="none"
          stroke="url(#lpWaveB)"
          strokeWidth="3"
        />
        <path
          d="M840 900 C 960 650, 1180 350, 1440 80 L 1440 900 Z"
          fill="url(#lpWaveA)"
          opacity="0.55"
        />
      </svg>
    </div>
  );
};

/**
 * Left 60% showcase section matching reference:
 * Welcome to HANA DRUG STORE + ECG heart, tagline, 4 feature cards,
 * 7 bottom thumbnails (with unavailable-image fallback), and centered < dots > controls.
 */
export const PharmacySlideshow = ({
  slides,
  activeIndex,
  onSelectSlide,
  failedSlides = {},
  onSlideError
}) => {
  const goPrev = () => {
    onSelectSlide((prev) => (prev - 1 + slides.length) % slides.length);
  };

  const goNext = () => {
    onSelectSlide((prev) => (prev + 1) % slides.length);
  };

  return (
    <section className="lp-visual-pane" aria-label="Hana Drug Store visual showcase">
      <div className="lp-visual-hero-copy">
        <p className="lp-visual-welcome">Welcome to</p>
        <h2 className="lp-visual-hana">HANA</h2>

        <div className="lp-visual-sub-ecg">
          <span className="lp-visual-pill-frame">DRUG SHOP</span>
          <svg className="lp-visual-ecg-svg" viewBox="0 0 118 32" fill="none" aria-hidden="true">
            <path
              className="lp-visual-ecg-trace"
              d="M2 18H28L35 7L43 28L51 4L58 21L64 18H80"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M97 26.5c-5.2-4.2-8.8-7.6-8.8-11.7a5.4 5.4 0 0 1 8.8-4.3 5.4 5.4 0 0 1 8.8 4.3c0 4.1-3.6 7.5-8.8 11.7Z"
              stroke="currentColor"
              strokeWidth="2"
              fill="rgba(255,255,255,0.14)"
            />
          </svg>
        </div>

        <p className="lp-visual-tagline-main">
          Your Trusted Partner
          <br />
          in Health &amp; Wellness
        </p>

        {/* 4 Decorative Glass Feature Cards */}
        <div className="lp-feature-grid">
          {FEATURE_PILLS.map((item) => (
            <div className="lp-feature-card" key={item.id}>
              <span className="lp-feature-icon" aria-hidden="true">
                {item.icon}
              </span>
              <span className="lp-feature-label">{item.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom 7-Image Thumbnail Strip + Centered Controls */}
      <div className="lp-thumb-dock">
        <div className="lp-thumb-strip" role="tablist" aria-label="Pharmacy slideshow thumbnails">
          {slides.map((slide, idx) => {
            const isActive = idx === activeIndex;
            const isFailed = Boolean(failedSlides[slide.id]);

            return (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={`Slide ${idx + 1}: ${slide.badge}`}
                className={`lp-thumb-item ${isActive ? "is-active" : ""}`}
                onClick={() => onSelectSlide(idx)}
              >
                {isFailed ? (
                  <span className="lp-thumb-fallback" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M12 5v14M5 12h14" strokeLinecap="round" />
                    </svg>
                  </span>
                ) : (
                  <img
                    src={slide.image}
                    alt={slide.badge}
                    loading="eager"
                    onError={() => onSlideError && onSlideError(slide.id)}
                  />
                )}
                {isActive && <span className="lp-thumb-progress" />}
              </button>
            );
          })}
        </div>

        <div className="lp-thumb-controls">
          <button
            type="button"
            className="lp-nav-arrow"
            onClick={goPrev}
            aria-label="Previous slide"
          >
            &#8249;
          </button>

          <div className="lp-slide-dots">
            {slides.map((slide, idx) => (
              <button
                key={slide.id}
                type="button"
                aria-label={`Go to slide ${idx + 1}`}
                className={`lp-dot-btn ${idx === activeIndex ? "is-active" : ""}`}
                onClick={() => onSelectSlide(idx)}
              />
            ))}
          </div>

          <button
            type="button"
            className="lp-nav-arrow"
            onClick={goNext}
            aria-label="Next slide"
          >
            &#8250;
          </button>
        </div>
      </div>
    </section>
  );
};
