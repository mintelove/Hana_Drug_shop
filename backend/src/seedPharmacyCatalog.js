import { AppSetting } from "./models/AppSetting.js";
import { Category } from "./models/Category.js";
import { Product } from "./models/Product.js";
import { APP_CURRENCY } from "./utils/currency.js";

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export const PHARMACY_CATEGORIES = [
  {
    name: "Analgesics & Antipyretics",
    description: "Pain relief, fever reduction, and anti-inflammatory medications.",
    icon: "pill",
    color: "#FF6A00",
    drugs: [
      { name: "Paracetamol 500mg Tablets", genericName: "Paracetamol", strength: "500 mg", dosageForm: "Tablets", unit: "Box" },
      { name: "Ibuprofen 400mg Tablets", genericName: "Ibuprofen", strength: "400 mg", dosageForm: "Tablets", unit: "Box" },
      { name: "Diclofenac Sodium 50mg Tablets", genericName: "Diclofenac Sodium", strength: "50 mg", dosageForm: "Tablets", unit: "Box" },
      { name: "Paracetamol 120mg/5ml Syrup", genericName: "Paracetamol", strength: "120 mg/5 ml", dosageForm: "Syrups", unit: "Bottle" },
      { name: "Diclofenac 75mg/3ml Injection", genericName: "Diclofenac Sodium", strength: "75 mg/3 ml", dosageForm: "Injections", unit: "Ampoule" }
    ]
  },
  {
    name: "Antibiotics",
    description: "Broad and narrow-spectrum antibacterial therapies.",
    icon: "capsule",
    color: "#168BFF",
    drugs: [
      { name: "Amoxicillin 500mg Capsules", genericName: "Amoxicillin", strength: "500 mg", dosageForm: "Capsules", unit: "Box" },
      { name: "Azithromycin 500mg Tablets", genericName: "Azithromycin", strength: "500 mg", dosageForm: "Tablets", unit: "Pack" },
      { name: "Ciprofloxacin 500mg Tablets", genericName: "Ciprofloxacin", strength: "500 mg", dosageForm: "Tablets", unit: "Box" },
      { name: "Amoxicillin 250mg/5ml Suspension", genericName: "Amoxicillin", strength: "250 mg/5 ml", dosageForm: "Suspensions", unit: "Bottle" },
      { name: "Ceftriaxone 1g Powder for Injection", genericName: "Ceftriaxone", strength: "1 g", dosageForm: "Injections", unit: "Vial" }
    ]
  },
  {
    name: "Antimalarial Medicines",
    description: "Artemisinin combination and antiprotozoal treatments.",
    icon: "shield",
    color: "#16A36A",
    drugs: [
      { name: "Artemether/Lumefantrine 20/120mg Tablets", genericName: "Artemether + Lumefantrine", strength: "20 mg / 120 mg", dosageForm: "Tablets", unit: "Pack" },
      { name: "Chloroquine Phosphate 250mg Tablets", genericName: "Chloroquine Phosphate", strength: "250 mg", dosageForm: "Tablets", unit: "Box" },
      { name: "Primaquine 15mg Tablets", genericName: "Primaquine", strength: "15 mg", dosageForm: "Tablets", unit: "Box" },
      { name: "Artesunate 60mg Injection", genericName: "Artesunate", strength: "60 mg", dosageForm: "Injections", unit: "Vial" },
      { name: "Quinine Sulfate 300mg Tablets", genericName: "Quinine Sulfate", strength: "300 mg", dosageForm: "Tablets", unit: "Box" }
    ]
  },
  {
    name: "Antihypertensive Medicines",
    description: "Blood pressure management and vascular control agents.",
    icon: "activity",
    color: "#FF3030",
    drugs: [
      { name: "Amlodipine 5mg Tablets", genericName: "Amlodipine", strength: "5 mg", dosageForm: "Tablets", unit: "Box" },
      { name: "Enalapril 10mg Tablets", genericName: "Enalapril Maleate", strength: "10 mg", dosageForm: "Tablets", unit: "Box" },
      { name: "Losartan 50mg Tablets", genericName: "Losartan Potassium", strength: "50 mg", dosageForm: "Tablets", unit: "Box" },
      { name: "Hydrochlorothiazide 25mg Tablets", genericName: "Hydrochlorothiazide", strength: "25 mg", dosageForm: "Tablets", unit: "Box" },
      { name: "Nifedipine 20mg Retard Tablets", genericName: "Nifedipine", strength: "20 mg", dosageForm: "Tablets", unit: "Box" }
    ]
  },
  {
    name: "Antidiabetic Medicines",
    description: "Oral hypoglycemic agents and glycemic therapy.",
    icon: "droplet",
    color: "#00D9FF",
    drugs: [
      { name: "Metformin 500mg Tablets", genericName: "Metformin Hydrochloride", strength: "500 mg", dosageForm: "Tablets", unit: "Box" },
      { name: "Metformin 850mg Tablets", genericName: "Metformin Hydrochloride", strength: "850 mg", dosageForm: "Tablets", unit: "Box" },
      { name: "Glibenclamide 5mg Tablets", genericName: "Glibenclamide", strength: "5 mg", dosageForm: "Tablets", unit: "Box" },
      { name: "Glimepiride 2mg Tablets", genericName: "Glimepiride", strength: "2 mg", dosageForm: "Tablets", unit: "Box" },
      { name: "Regular Human Insulin 100IU/ml Injection", genericName: "Insulin Human", strength: "100 IU/ml", dosageForm: "Injections", unit: "Vial" }
    ]
  },
  {
    name: "Gastrointestinal Medicines",
    description: "Acid suppression, antispasmodic, and digestive care.",
    icon: "capsule",
    color: "#168BFF",
    drugs: [
      { name: "Omeprazole 20mg Capsules", genericName: "Omeprazole", strength: "20 mg", dosageForm: "Capsules", unit: "Box" },
      { name: "Pantoprazole 40mg Tablets", genericName: "Pantoprazole", strength: "40 mg", dosageForm: "Tablets", unit: "Box" },
      { name: "Albendazole 400mg Suspension", genericName: "Albendazole", strength: "400 mg/10 ml", dosageForm: "Suspensions", unit: "Bottle" },
      { name: "Metronidazole 200mg/5ml Suspension", genericName: "Metronidazole", strength: "200 mg/5 ml", dosageForm: "Suspensions", unit: "Bottle" },
      { name: "Hyoscine Butylbromide 10mg Tablets", genericName: "Hyoscine Butylbromide", strength: "10 mg", dosageForm: "Tablets", unit: "Box" }
    ]
  },
  {
    name: "Respiratory Medicines",
    description: "Bronchodilators, antitussives, and airway therapy.",
    icon: "lungs",
    color: "#00D9FF",
    drugs: [
      { name: "Salbutamol 4mg Tablets", genericName: "Salbutamol", strength: "4 mg", dosageForm: "Tablets", unit: "Box" },
      { name: "Salbutamol 2mg/5ml Syrup", genericName: "Salbutamol", strength: "2 mg/5 ml", dosageForm: "Syrups", unit: "Bottle" },
      { name: "Dextromethorphan 15mg/5ml Syrup", genericName: "Dextromethorphan", strength: "15 mg/5 ml", dosageForm: "Syrups", unit: "Bottle" },
      { name: "Bromhexine 8mg Tablets", genericName: "Bromhexine", strength: "8 mg", dosageForm: "Tablets", unit: "Box" },
      { name: "Aminophylline 250mg/10ml Injection", genericName: "Aminophylline", strength: "250 mg/10 ml", dosageForm: "Injections", unit: "Ampoule" }
    ]
  },
  {
    name: "Antihistamines & Allergy Medicines",
    description: "Antihistamines and anti-allergic symptom relief.",
    icon: "shield",
    color: "#39FF88",
    drugs: [
      { name: "Cetirizine 10mg Tablets", genericName: "Cetirizine Hydrochloride", strength: "10 mg", dosageForm: "Tablets", unit: "Box" },
      { name: "Loratadine 10mg Tablets", genericName: "Loratadine", strength: "10 mg", dosageForm: "Tablets", unit: "Box" },
      { name: "Chlorpheniramine 4mg Tablets", genericName: "Chlorpheniramine Maleate", strength: "4 mg", dosageForm: "Tablets", unit: "Box" },
      { name: "Cetirizine 5mg/5ml Syrup", genericName: "Cetirizine Hydrochloride", strength: "5 mg/5 ml", dosageForm: "Syrups", unit: "Bottle" },
      { name: "Promethazine 25mg/ml Injection", genericName: "Promethazine", strength: "25 mg/ml", dosageForm: "Injections", unit: "Ampoule" }
    ]
  },
  {
    name: "Vitamins & Nutritional Supplements",
    description: "Essential vitamins, minerals, and micronutrient support.",
    icon: "leaf",
    color: "#16A36A",
    drugs: [
      { name: "Ferrous Sulfate + Folic Acid Tablets", genericName: "Ferrous Sulfate + Folic Acid", strength: "200 mg / 0.4 mg", dosageForm: "Tablets", unit: "Box" },
      { name: "Vitamin B Complex Capsules", genericName: "Vitamin B Complex", strength: "Standard", dosageForm: "Capsules", unit: "Box" },
      { name: "Ascorbic Acid (Vitamin C) 500mg Tablets", genericName: "Ascorbic Acid", strength: "500 mg", dosageForm: "Tablets", unit: "Box" },
      { name: "Multivitamin Pediatric Syrup", genericName: "Multivitamins", strength: "100 ml", dosageForm: "Syrups", unit: "Bottle" },
      { name: "Zinc Sulfate 20mg Dispersible Tablets", genericName: "Zinc Sulfate", strength: "20 mg", dosageForm: "Tablets", unit: "Box" }
    ]
  },
  {
    name: "Dermatological Medicines",
    description: "Topical antifungal, antibacterial, and anti-inflammatory care.",
    icon: "droplet",
    color: "#FF8C24",
    drugs: [
      { name: "Clotrimazole 1% Cream", genericName: "Clotrimazole", strength: "1%", dosageForm: "Creams", unit: "Tube" },
      { name: "Hydrocortisone 1% Cream", genericName: "Hydrocortisone", strength: "1%", dosageForm: "Creams", unit: "Tube" },
      { name: "Mupirocin 2% Ointment", genericName: "Mupirocin", strength: "2%", dosageForm: "Ointments", unit: "Tube" },
      { name: "Ketoconazole 2% Cream", genericName: "Ketoconazole", strength: "2%", dosageForm: "Creams", unit: "Tube" },
      { name: "Betamethasone 0.1% Ointment", genericName: "Betamethasone", strength: "0.1%", dosageForm: "Ointments", unit: "Tube" }
    ]
  },
  {
    name: "Antiseptics & Disinfectants",
    description: "Topical wound cleansing and infection-control solutions.",
    icon: "shield",
    color: "#168BFF",
    drugs: [
      { name: "Povidone-Iodine 10% Solution", genericName: "Povidone-Iodine", strength: "10%", dosageForm: "Solutions", unit: "Bottle" },
      { name: "Chlorhexidine Gluconate 4% Solution", genericName: "Chlorhexidine", strength: "4%", dosageForm: "Solutions", unit: "Bottle" },
      { name: "Hydrogen Peroxide 3% Solution", genericName: "Hydrogen Peroxide", strength: "3%", dosageForm: "Solutions", unit: "Bottle" },
      { name: "Surgical Spirit 70% Antiseptic", genericName: "Isopropyl Alcohol", strength: "70%", dosageForm: "Solutions", unit: "Bottle" },
      { name: "Silver Sulfadiazine 1% Cream", genericName: "Silver Sulfadiazine", strength: "1%", dosageForm: "Creams", unit: "Tube" }
    ]
  },
  {
    name: "Ophthalmic & ENT Medicines",
    description: "Eye, ear, and nasal drops and sterile ointments.",
    icon: "eye",
    color: "#00D9FF",
    drugs: [
      { name: "Ciprofloxacin 0.3% Eye Drops", genericName: "Ciprofloxacin", strength: "0.3%", dosageForm: "Drops", unit: "Bottle" },
      { name: "Tetracycline 1% Eye Ointment", genericName: "Tetracycline", strength: "1%", dosageForm: "Ointments", unit: "Tube" },
      { name: "Gentamicin 0.3% Ear/Eye Drops", genericName: "Gentamicin Sulfate", strength: "0.3%", dosageForm: "Drops", unit: "Bottle" },
      { name: "Xylometazoline 0.1% Nasal Drops", genericName: "Xylometazoline", strength: "0.1%", dosageForm: "Drops", unit: "Bottle" },
      { name: "Artificial Tears Ophthalmic Drops", genericName: "Carboxymethylcellulose", strength: "0.5%", dosageForm: "Drops", unit: "Bottle" }
    ]
  },
  {
    name: "Cardiovascular Medicines",
    description: "Cardiac protection, antiplatelets, and lipid management.",
    icon: "heart",
    color: "#FF3030",
    drugs: [
      { name: "Atorvastatin 20mg Tablets", genericName: "Atorvastatin", strength: "20 mg", dosageForm: "Tablets", unit: "Box" },
      { name: "Aspirin 81mg Enteric Tablets", genericName: "Acetylsalicylic Acid", strength: "81 mg", dosageForm: "Tablets", unit: "Box" },
      { name: "Furosemide 40mg Tablets", genericName: "Furosemide", strength: "40 mg", dosageForm: "Tablets", unit: "Box" },
      { name: "Atenolol 50mg Tablets", genericName: "Atenolol", strength: "50 mg", dosageForm: "Tablets", unit: "Box" },
      { name: "Digoxin 0.25mg Tablets", genericName: "Digoxin", strength: "0.25 mg", dosageForm: "Tablets", unit: "Box" }
    ]
  },
  {
    name: "Reproductive & Women's Health Medicines",
    description: "Maternal care, gynecological, and reproductive health items.",
    icon: "heart",
    color: "#FF6A00",
    drugs: [
      { name: "Folic Acid 5mg Tablets", genericName: "Folic Acid", strength: "5 mg", dosageForm: "Tablets", unit: "Box" },
      { name: "Levonorgestrel 1.5mg Tablets", genericName: "Levonorgestrel", strength: "1.5 mg", dosageForm: "Tablets", unit: "Pack" },
      { name: "Clotrimazole 100mg Vaginal Tablets", genericName: "Clotrimazole", strength: "100 mg", dosageForm: "Tablets", unit: "Pack" },
      { name: "Oxytocin 10IU/ml Injection", genericName: "Oxytocin", strength: "10 IU/ml", dosageForm: "Injections", unit: "Ampoule" },
      { name: "Calcium + Vitamin D3 Tablets", genericName: "Calcium Carbonate + Cholecalciferol", strength: "500 mg / 400 IU", dosageForm: "Tablets", unit: "Box" }
    ]
  },
  {
    name: "First Aid & Medical Supplies",
    description: "Sterile bandages, dressings, and clinical consumables.",
    icon: "first-aid",
    color: "#16A36A",
    drugs: [
      { name: "Sterile Gauze Swabs Pack", genericName: "Absorbent Cotton Gauze", strength: "10x10 cm", dosageForm: "Dressings", unit: "Pack" },
      { name: "Elastic Crepe Bandage", genericName: "Cotton Elastic Bandage", strength: "7.5 cm", dosageForm: "Dressings", unit: "Roll" },
      { name: "Examination Nitrile Gloves Box", genericName: "Nitrile Exam Gloves", strength: "Medium", dosageForm: "Medical Supplies", unit: "Box" },
      { name: "Disposable 5ml Syringes Pack", genericName: "Sterile Luer Syringe", strength: "5 ml", dosageForm: "Medical Supplies", unit: "Pack" },
      { name: "Surgical Adhesive Plaster Roll", genericName: "Zinc Oxide Tape", strength: "2.5 cm x 5 m", dosageForm: "Dressings", unit: "Roll" }
    ]
  }
];

/**
 * Idempotently seed the 15 pharmacy categories and 75 initial sample drug records
 * on initial startup without duplicating or overwriting existing records.
 */
export async function seedPharmacyCatalog({ force = false } = {}) {
  const setting = await AppSetting.findOne({ key: "global" });
  if (!force && setting?.pharmacyCatalogSeeded) {
    return { skipped: true, categoriesCreated: 0, drugsCreated: 0 };
  }

  let categoriesCreated = 0;
  let drugsCreated = 0;

  for (const catDef of PHARMACY_CATEGORIES) {
    const existingCat = await Category.findOne({
      name: { $regex: new RegExp(`^${escapeRegex(catDef.name)}$`, "i") }
    });
    const canonicalCatName = existingCat ? existingCat.name : catDef.name;

    if (!existingCat) {
      await Category.create({
        name: catDef.name,
        description: catDef.description,
        icon: catDef.icon,
        color: catDef.color
      });
      categoriesCreated += 1;
    }

    for (const drug of catDef.drugs) {
      const existingDrug = await Product.findOne({
        name: { $regex: new RegExp(`^${escapeRegex(drug.name)}$`, "i") }
      });
      if (!existingDrug) {
        await Product.create({
          name: drug.name,
          genericName: drug.genericName,
          brandName: "",
          strength: drug.strength,
          dosageForm: drug.dosageForm,
          unit: drug.unit,
          description: `${catDef.name} — sample pharmacy inventory item.`,
          purchasedPrice: 300,
          minSellingPrice: 400,
          currency: APP_CURRENCY,
          quantity: 0,
          initialStock: 0,
          category: canonicalCatName,
          lowStockThreshold: 5,
          isSample: true
        });
        drugsCreated += 1;
      }
    }
  }

  await AppSetting.findOneAndUpdate(
    { key: "global" },
    { $set: { pharmacyCatalogSeeded: true } },
    { upsert: true, setDefaultsOnInsert: true }
  );

  return { skipped: false, categoriesCreated, drugsCreated };
}
