import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import mamLogo from "../picture/logo.jpg";

const COMPANY = {
  name: "MaM App Studio",
  founder: "Mintesnot Milkias",
  role: "Founder & CEO — MaM App Studio",
  phoneDisplay: "0916733489",
  phoneHref: "tel:0916733489",
  email: "mamappstudio00@gmail.com",
  emailHref: "mailto:mamappstudio00@gmail.com",
  motto: "“Your Vision. Our Innovation. Limitless Possibilities.”"
};

const CORE_VALUES = [
  {
    title: "Innovation",
    desc: "Turning forward-looking ideas into intelligent digital tools built for real impact.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M9 18h6" />
        <path d="M10 22h4" />
        <path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.2 1 2v.3h6v-.3c0-.8.4-1.5 1-2A7 7 0 0 0 12 2z" />
      </svg>
    )
  },
  {
    title: "Excellence",
    desc: "Delivering reliable, secure, and scalable engineering across every detail.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
      </svg>
    )
  },
  {
    title: "Integrity",
    desc: "Building lasting trust through honest communication and transparent craft.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        <path d="m9 12 2 2 4-4" />
      </svg>
    )
  },
  {
    title: "Creativity",
    desc: "Blending design clarity with bold thinking to craft memorable user experiences.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z" />
      </svg>
    )
  },
  {
    title: "Customer Satisfaction",
    desc: "Designing practical, user-centered solutions shaped around real-world needs.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
      </svg>
    )
  },
  {
    title: "Continuous Improvement",
    desc: "Evolving every system with modern standards, feedback, and relentless refinement.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <polyline points="23 4 23 10 17 10" />
        <polyline points="1 20 1 14 7 14" />
        <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
      </svg>
    )
  }
];

const PARTICLES = [
  { left: "8%", top: "14%", size: 4, delay: "0s", dur: "7s" },
  { left: "22%", top: "32%", size: 3, delay: "1.2s", dur: "9s" },
  { left: "86%", top: "18%", size: 5, delay: "0.6s", dur: "8s" },
  { left: "74%", top: "42%", size: 3, delay: "2.1s", dur: "10s" },
  { left: "14%", top: "68%", size: 4, delay: "1.8s", dur: "8.5s" },
  { left: "90%", top: "74%", size: 3, delay: "0.4s", dur: "7.5s" },
  { left: "50%", top: "8%", size: 3, delay: "2.5s", dur: "9.5s" },
  { left: "62%", top: "84%", size: 4, delay: "1.1s", dur: "8s" },
  { left: "34%", top: "90%", size: 3, delay: "0.9s", dur: "11s" },
  { left: "80%", top: "60%", size: 3, delay: "2.8s", dur: "9s" }
];

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: (i = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.55, delay: i * 0.06, ease: [0.22, 1, 0.36, 1] }
  })
};

export const AboutUs = ({ standalone = false }) => {
  return (
    <div className={`mam-about-shell ${standalone ? "mam-about-shell--standalone" : ""}`}>
      {/* Digital circuit grid & ambient neon-green particle effects */}
      <div className="mam-about-bg" aria-hidden="true">
        <div className="mam-about-grid" />
        <div className="mam-about-orb mam-about-orb--top" />
        <div className="mam-about-orb mam-about-orb--mid" />
        <div className="mam-about-orb mam-about-orb--bottom" />
        {PARTICLES.map((p, idx) => (
          <span
            key={idx}
            className="mam-about-particle"
            style={{
              left: p.left,
              top: p.top,
              width: `${p.size}px`,
              height: `${p.size}px`,
              animationDelay: p.delay,
              animationDuration: p.dur
            }}
          />
        ))}
      </div>

      {/* Standalone Top Bar (when opened from Login page or direct URL while logged out) */}
      {standalone && (
        <header className="mam-about-topbar">
          <Link to="/login" className="mam-about-back-btn">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="15 18 9 12 15 6" />
            </svg>
            <span>Back to Login</span>
          </Link>
          <span className="mam-about-topbar__badge">Official Studio Profile</span>
        </header>
      )}

      <div className="mam-about-inner">
        {/* 1. HERO SECTION */}
        <motion.section
          className="mam-hero"
          initial="hidden"
          animate="visible"
          variants={fadeUp}
        >
          <div className="mam-hero__logo-stage">
            <span className="mam-hero__ambient" aria-hidden="true" />
            <span className="mam-hero__ring mam-hero__ring--outer" aria-hidden="true" />
            <span className="mam-hero__ring mam-hero__ring--inner" aria-hidden="true" />
            <div className="mam-hero__logo-card">
              <img
                src={mamLogo}
                alt="MaM App Studio Official Logo"
                className="mam-hero__logo-img"
              />
            </div>
          </div>

          <div className="mam-hero__eyebrow">
            <span className="mam-status-dot" aria-hidden="true" />
            <span>SOFTWARE DEVELOPMENT &amp; DIGITAL INNOVATION</span>
          </div>

          <h1 className="mam-hero__title">{COMPANY.name}</h1>

          <p className="mam-hero__motto">{COMPANY.motto}</p>

          <div className="mam-hero__actions">
            <a href={COMPANY.phoneHref} className="mam-glow-btn mam-glow-btn--primary">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
              </svg>
              <span>Call Us</span>
            </a>
            <a href={COMPANY.emailHref} className="mam-glow-btn mam-glow-btn--ghost">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="2" y="4" width="20" height="16" rx="2" />
                <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
              </svg>
              <span>Email Us</span>
            </a>
          </div>
        </motion.section>

        <div className="mam-divider" aria-hidden="true">
          <span className="mam-divider__line" />
          <span className="mam-divider__node">&lt;/&gt;</span>
          <span className="mam-divider__line" />
        </div>

        {/* 2. COMPANY INTRODUCTION & OFFICIAL ABSTRACT */}
        <motion.section
          className="mam-glass-card mam-intro-card"
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.15 }}
          variants={fadeUp}
        >
          <div className="mam-section-head">
            <span className="mam-section-kicker">Company Profile</span>
            <h2 className="mam-section-title">About {COMPANY.name}</h2>
          </div>

          <div className="mam-intro-copy">
            <p>
              MaM App Studio is a forward-thinking software development and digital innovation company dedicated to transforming ideas into powerful, intelligent, and user-centered digital solutions.
            </p>
            <p>
              Founded by Mintesnot Milkias, MaM App Studio combines creativity, technology, and strategic thinking to develop modern applications that solve real-world problems, simplify complex processes, and empower businesses and individuals to achieve more.
            </p>
            <p>
              We specialize in designing and developing innovative software solutions, including business management systems, mobile applications, custom software, and digital platforms. We are committed to delivering technology that is practical, reliable, secure, scalable, and built for the future.
            </p>
            <p>
              At MaM App Studio, we believe every great idea deserves the right technology to bring it to life. Our mission is to bridge the gap between imagination and reality through smart, creative, and impactful software solutions.
            </p>
          </div>
        </motion.section>

        {/* 3 & 4. OUR MISSION & OUR VISION */}
        <section className="mam-mv-grid" aria-label="Mission and Vision">
          <motion.article
            className="mam-glass-card mam-mv-card"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.2 }}
            custom={0}
            variants={fadeUp}
          >
            <div className="mam-icon-badge">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="10" />
                <circle cx="12" cy="12" r="6" />
                <circle cx="12" cy="12" r="2" />
              </svg>
            </div>
            <span className="mam-section-kicker">Purpose</span>
            <h2 className="mam-card-heading">Our Mission</h2>
            <p className="mam-card-body">
              To empower businesses and individuals through accessible, innovative, and high-quality digital solutions that make everyday operations smarter, easier, and more efficient.
            </p>
          </motion.article>

          <motion.article
            className="mam-glass-card mam-mv-card"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.2 }}
            custom={1}
            variants={fadeUp}
          >
            <div className="mam-icon-badge">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            </div>
            <span className="mam-section-kicker">Direction</span>
            <h2 className="mam-card-heading">Our Vision</h2>
            <p className="mam-card-body">
              To become a trusted leader in digital innovation, recognized for creating transformative technology that inspires progress and connects people with new possibilities.
            </p>
          </motion.article>
        </section>

        {/* 5. CORE VALUES */}
        <section className="mam-section-block" aria-labelledby="mam-values-heading">
          <div className="mam-section-head mam-section-head--center">
            <span className="mam-section-kicker">What Drives Us</span>
            <h2 id="mam-values-heading" className="mam-section-title">Our Core Values</h2>
          </div>

          <div className="mam-values-grid">
            {CORE_VALUES.map((val, idx) => (
              <motion.article
                key={val.title}
                className="mam-glass-card mam-value-card"
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, amount: 0.15 }}
                custom={idx % 3}
                variants={fadeUp}
              >
                <div className="mam-value-card__icon">{val.icon}</div>
                <h3 className="mam-value-card__title">{val.title}</h3>
                <p className="mam-value-card__desc">{val.desc}</p>
              </motion.article>
            ))}
          </div>
        </section>

        {/* 6. FOUNDER & CEO + CONTACT */}
        <section className="mam-founder-contact-grid" aria-label="Founder and Contact">
          <motion.article
            className="mam-glass-card mam-founder-card"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.2 }}
            custom={0}
            variants={fadeUp}
          >
            <div className="mam-founder-card__avatar" aria-hidden="true">
              <span className="mam-founder-card__avatar-ring" />
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="8" r="4" />
                <path d="M5 20a7 7 0 0 1 14 0" />
              </svg>
            </div>
            <div className="mam-founder-card__info">
              <span className="mam-section-kicker">Leadership</span>
              <h2 className="mam-founder-card__name">{COMPANY.founder}</h2>
              <p className="mam-founder-card__role">{COMPANY.role}</p>
              <p className="mam-card-body">
                Leading product architecture, engineering craft, and digital strategy to turn ambitious ideas into dependable, future-ready software.
              </p>
            </div>
          </motion.article>

          <motion.article
            className="mam-glass-card mam-contact-card"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.2 }}
            custom={1}
            variants={fadeUp}
          >
            <div className="mam-section-head">
              <span className="mam-section-kicker">Get In Touch</span>
              <h2 className="mam-card-heading">Contact Information</h2>
            </div>

            <div className="mam-contact-list">
              <a href={COMPANY.phoneHref} className="mam-contact-item">
                <span className="mam-contact-item__icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                  </svg>
                </span>
                <span className="mam-contact-item__meta">
                  <span className="mam-contact-item__label">Phone</span>
                  <span className="mam-contact-item__value">{COMPANY.phoneDisplay}</span>
                </span>
              </a>

              <a href={COMPANY.emailHref} className="mam-contact-item">
                <span className="mam-contact-item__icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="2" y="4" width="20" height="16" rx="2" />
                    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                  </svg>
                </span>
                <span className="mam-contact-item__meta">
                  <span className="mam-contact-item__label">Email</span>
                  <span className="mam-contact-item__value">{COMPANY.email}</span>
                </span>
              </a>
            </div>

            <div className="mam-contact-actions">
              <a href={COMPANY.phoneHref} className="mam-glow-btn mam-glow-btn--primary">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                </svg>
                <span>Call Us</span>
              </a>
              <a href={COMPANY.emailHref} className="mam-glow-btn mam-glow-btn--ghost">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="2" y="4" width="20" height="16" rx="2" />
                  <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                </svg>
                <span>Email Us</span>
              </a>
            </div>
          </motion.article>
        </section>

        {/* 7. CLOSING SECTION WITH COMPANY MOTTO */}
        <motion.footer
          className="mam-closing"
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.2 }}
          variants={fadeUp}
        >
          <p className="mam-closing__motto">{COMPANY.motto}</p>
          <p className="mam-closing__copy">
            &copy; {new Date().getFullYear()} {COMPANY.name}. All rights reserved.
          </p>
        </motion.footer>
      </div>
    </div>
  );
};
