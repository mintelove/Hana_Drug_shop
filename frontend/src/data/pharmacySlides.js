import slidePharmacistCustomer from "../assets/pharmacy/slide-2-pharmacist-customer.jpg";
import slideInterior from "../assets/pharmacy/slide-1-interior.jpg";
import slideProducts from "../assets/pharmacy/slide-5-products.jpg";
import slideMedicineShelves from "../assets/pharmacy/slide-3-medicine-shelves.jpg";
import slideHealthcareTeam from "../assets/pharmacy/slide-4-healthcare-team.jpg";
import slideConsultation from "../assets/pharmacy/slide-6-consultation.jpg";
import slideEquipment from "../assets/pharmacy/slide-7-equipment.jpg";

/**
 * 7 crystal-clear pharmacy slideshow scenes grounded in Deep Charcoal (#111827) &
 * Midnight Navy (#071C35), illuminated by Orange, Red, Lemon Green & Electric Blue.
 */
export const PHARMACY_SLIDES = [
  {
    id: "pharmacist-customer",
    image: slidePharmacistCustomer,
    badge: "Patient Care",
    title: "Your Trusted Partner in Health & Wellness",
    theme: {
      name: "Orange + Electric Blue",
      primary: "#FF6A00",
      secondary: "#168BFF",
      fresh: "#39FF88",
      highlight: "#00D9FF",
      glow: "rgba(255, 106, 0, 0.72)",
      borderGlow: "rgba(0, 217, 255, 0.76)",
      titleGradient: "linear-gradient(180deg, #FFF9F3 12%, #FF8C24 62%, #FF6A00 100%)",
      overlay: "linear-gradient(90deg, rgba(7, 28, 53, 0.74) 0%, rgba(17, 24, 39, 0.2) 38%, rgba(7, 28, 53, 0.06) 66%, rgba(17, 24, 39, 0.48) 100%)",
      rimLight: "radial-gradient(circle at 82% 18%, rgba(22, 139, 255, 0.24), transparent 52%), radial-gradient(circle at 12% 86%, rgba(255, 106, 0, 0.22), transparent 48%)",
      buttonGradient: "linear-gradient(90deg, #FF6A00 0%, #FF3030 34%, #39FF88 68%, #168BFF 100%)",
      glassBg: "linear-gradient(155deg, rgba(17, 24, 39, 0.68) 0%, rgba(7, 28, 53, 0.78) 100%)"
    }
  },
  {
    id: "pharmacy-interior",
    image: slideInterior,
    badge: "Licensed Pharmacist",
    title: "Your Trusted Partner in Health & Wellness",
    theme: {
      name: "Red + Lemon Green",
      primary: "#FF3030",
      secondary: "#39FF88",
      fresh: "#C6FF00",
      highlight: "#39FF88",
      glow: "rgba(255, 48, 48, 0.7)",
      borderGlow: "rgba(57, 255, 136, 0.76)",
      titleGradient: "linear-gradient(180deg, #FFF9F3 12%, #FF8C24 58%, #FF3030 100%)",
      overlay: "linear-gradient(90deg, rgba(17, 24, 39, 0.76) 0%, rgba(17, 24, 39, 0.22) 38%, rgba(7, 28, 53, 0.06) 66%, rgba(17, 24, 39, 0.5) 100%)",
      rimLight: "radial-gradient(circle at 80% 18%, rgba(57, 255, 136, 0.22), transparent 52%), radial-gradient(circle at 14% 86%, rgba(255, 48, 48, 0.22), transparent 48%)",
      buttonGradient: "linear-gradient(90deg, #FF8C24 0%, #C62828 36%, #C6FF00 72%, #168BFF 100%)",
      glassBg: "linear-gradient(155deg, rgba(17, 24, 39, 0.68) 0%, rgba(7, 28, 53, 0.78) 100%)"
    }
  },
  {
    id: "pharmaceutical-products",
    image: slideProducts,
    badge: "Genuine Medicines",
    title: "Your Trusted Partner in Health & Wellness",
    theme: {
      name: "Orange + Lemon Green",
      primary: "#FF8C24",
      secondary: "#C6FF00",
      fresh: "#39FF88",
      highlight: "#C6FF00",
      glow: "rgba(255, 140, 36, 0.72)",
      borderGlow: "rgba(198, 255, 0, 0.74)",
      titleGradient: "linear-gradient(180deg, #FFF9F3 14%, #FF8C24 62%, #FF6A00 100%)",
      overlay: "linear-gradient(90deg, rgba(17, 24, 39, 0.75) 0%, rgba(17, 24, 39, 0.22) 38%, rgba(7, 28, 53, 0.08) 66%, rgba(17, 24, 39, 0.5) 100%)",
      rimLight: "radial-gradient(circle at 82% 20%, rgba(198, 255, 0, 0.2), transparent 52%), radial-gradient(circle at 14% 84%, rgba(255, 106, 0, 0.24), transparent 48%)",
      buttonGradient: "linear-gradient(90deg, #FF6A00 0%, #FF3030 34%, #C6FF00 68%, #00D9FF 100%)",
      glassBg: "linear-gradient(155deg, rgba(17, 24, 39, 0.68) 0%, rgba(7, 28, 53, 0.78) 100%)"
    }
  },
  {
    id: "medicine-shelves",
    image: slideMedicineShelves,
    badge: "Customer Assistance",
    title: "Your Trusted Partner in Health & Wellness",
    theme: {
      name: "Electric Blue + Red",
      primary: "#168BFF",
      secondary: "#FF3030",
      fresh: "#39FF88",
      highlight: "#00D9FF",
      glow: "rgba(22, 139, 255, 0.72)",
      borderGlow: "rgba(255, 48, 48, 0.72)",
      titleGradient: "linear-gradient(180deg, #FFF9F3 12%, #FF8C24 58%, #FF3030 100%)",
      overlay: "linear-gradient(90deg, rgba(7, 28, 53, 0.76) 0%, rgba(17, 24, 39, 0.22) 38%, rgba(7, 28, 53, 0.06) 66%, rgba(17, 24, 39, 0.5) 100%)",
      rimLight: "radial-gradient(circle at 80% 18%, rgba(255, 48, 48, 0.2), transparent 52%), radial-gradient(circle at 12% 86%, rgba(0, 217, 255, 0.22), transparent 48%)",
      buttonGradient: "linear-gradient(90deg, #FF6A00 0%, #C62828 35%, #39FF88 68%, #00D9FF 100%)",
      glassBg: "linear-gradient(155deg, rgba(7, 28, 53, 0.7) 0%, rgba(17, 24, 39, 0.8) 100%)"
    }
  },
  {
    id: "healthcare-professionals",
    image: slideHealthcareTeam,
    badge: "Expert Team",
    title: "Your Trusted Partner in Health & Wellness",
    theme: {
      name: "Electric Blue + Orange",
      primary: "#00D9FF",
      secondary: "#FF6A00",
      fresh: "#39FF88",
      highlight: "#00D9FF",
      glow: "rgba(0, 217, 255, 0.7)",
      borderGlow: "rgba(255, 106, 0, 0.76)",
      titleGradient: "linear-gradient(180deg, #FFF9F3 12%, #FF8C24 62%, #FF6A00 100%)",
      overlay: "linear-gradient(90deg, rgba(7, 28, 53, 0.74) 0%, rgba(17, 24, 39, 0.2) 38%, rgba(7, 28, 53, 0.06) 66%, rgba(17, 24, 39, 0.48) 100%)",
      rimLight: "radial-gradient(circle at 82% 20%, rgba(255, 106, 0, 0.22), transparent 52%), radial-gradient(circle at 12% 86%, rgba(22, 139, 255, 0.22), transparent 48%)",
      buttonGradient: "linear-gradient(90deg, #FF8C24 0%, #FF3030 34%, #39FF88 68%, #168BFF 100%)",
      glassBg: "linear-gradient(155deg, rgba(7, 28, 53, 0.68) 0%, rgba(17, 24, 39, 0.78) 100%)"
    }
  },
  {
    id: "pharmacy-consultation",
    image: slideConsultation,
    badge: "Expert Consultation",
    title: "Your Trusted Partner in Health & Wellness",
    theme: {
      name: "Lemon Green + Electric Blue",
      primary: "#39FF88",
      secondary: "#168BFF",
      fresh: "#C6FF00",
      highlight: "#39FF88",
      glow: "rgba(57, 255, 136, 0.7)",
      borderGlow: "rgba(22, 139, 255, 0.76)",
      titleGradient: "linear-gradient(180deg, #FFF9F3 14%, #FF8C24 62%, #FF6A00 100%)",
      overlay: "linear-gradient(90deg, rgba(17, 24, 39, 0.75) 0%, rgba(17, 24, 39, 0.22) 38%, rgba(7, 28, 53, 0.06) 66%, rgba(17, 24, 39, 0.48) 100%)",
      rimLight: "radial-gradient(circle at 78% 18%, rgba(0, 217, 255, 0.22), transparent 52%), radial-gradient(circle at 14% 88%, rgba(57, 255, 136, 0.22), transparent 48%)",
      buttonGradient: "linear-gradient(90deg, #FF6A00 0%, #FF3030 32%, #39FF88 66%, #00D9FF 100%)",
      glassBg: "linear-gradient(155deg, rgba(17, 24, 39, 0.68) 0%, rgba(7, 28, 53, 0.78) 100%)"
    }
  },
  {
    id: "medical-equipment",
    image: slideEquipment,
    badge: "Clinical Diagnostics",
    title: "Your Trusted Partner in Health & Wellness",
    theme: {
      name: "Orange + Red + Electric Blue",
      primary: "#FF6A00",
      secondary: "#FF3030",
      fresh: "#C6FF00",
      highlight: "#00D9FF",
      glow: "rgba(255, 48, 48, 0.7)",
      borderGlow: "rgba(0, 217, 255, 0.78)",
      titleGradient: "linear-gradient(180deg, #FFF9F3 14%, #FF8C24 60%, #FF3030 100%)",
      overlay: "linear-gradient(90deg, rgba(7, 28, 53, 0.76) 0%, rgba(17, 24, 39, 0.22) 38%, rgba(7, 28, 53, 0.08) 66%, rgba(17, 24, 39, 0.5) 100%)",
      rimLight: "radial-gradient(circle at 80% 20%, rgba(0, 217, 255, 0.24), transparent 52%), radial-gradient(circle at 14% 86%, rgba(255, 48, 48, 0.22), transparent 48%)",
      buttonGradient: "linear-gradient(90deg, #FF6A00 0%, #C62828 34%, #C6FF00 68%, #168BFF 100%)",
      glassBg: "linear-gradient(155deg, rgba(7, 28, 53, 0.7) 0%, rgba(17, 24, 39, 0.8) 100%)"
    }
  }
];
