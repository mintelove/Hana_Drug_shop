import { motion } from "framer-motion";
import { HanaLogo } from "./HanaLogo";

export const Preloader = () => {
  return (
    <div className="preloader-overlay">
      <motion.div
        className="preloader-container"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
      >
        <div className="preloader-ring" />
        <div className="preloader-content-stack">
          <div className="preloader-logo-wrap">
            <HanaLogo variant="icon" size="lg" animated={true} />
          </div>
          <p className="preloader-brand-title">HANA DRUG SHOP</p>
          <motion.p
            className="preloader-text"
            animate={{ opacity: [0.45, 1, 0.45] }}
            transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
          >
            Loading Pharmacy Suite...
          </motion.p>
        </div>
      </motion.div>
    </div>
  );
};
