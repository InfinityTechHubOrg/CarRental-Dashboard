import type { Bilingual, Branch, Emirate, PaymentMethod, Plate, RentalExtra, VehicleCategory } from "@/types";

export const EMIRATES: Record<Emirate, { en: string; ar: string; accent: string; style: "letter" | "number" }> = {
  DXB: { en: "DUBAI", ar: "دبي", accent: "#111111", style: "letter" },
  AUH: { en: "ABU DHABI", ar: "أبوظبي", accent: "#C8102E", style: "number" },
  SHJ: { en: "SHARJAH", ar: "الشارقة", accent: "#D9661F", style: "number" },
  AJM: { en: "AJMAN", ar: "عجمان", accent: "#1F4E9C", style: "letter" },
  RAK: { en: "RAS AL KHAIMAH", ar: "رأس الخيمة", accent: "#A3121B", style: "letter" },
  FUJ: { en: "FUJAIRAH", ar: "الفجيرة", accent: "#0F7B3F", style: "letter" },
  UAQ: { en: "UMM AL QUWAIN", ar: "أم القيوين", accent: "#6B4423", style: "letter" },
};

/** "N 53729" for letter-code emirates, "10 / 48213" for number-code emirates. */
export const plateLabel = (p: Plate) => (EMIRATES[p.emirate].style === "number" ? `${p.code} / ${p.number}` : `${p.code} ${p.number}`);

/** Plate code ranges per emirate. */
export const PLATE_CODES: Record<Emirate, string[]> = {
  DXB: "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split(""),
  AUH: [...Array.from({ length: 21 }, (_, i) => String(i + 1)), "50"],
  SHJ: ["1", "2", "3", "4"],
  AJM: ["A", "B", "C", "D", "E", "H"],
  RAK: ["A", "B", "C", "D", "K", "M", "N", "S", "V", "X", "Y"],
  FUJ: ["B", "C", "D", "E", "F", "G", "K", "M", "P", "R", "S"],
  UAQ: ["A", "B", "C", "D", "X"],
};

export const PLATE_SKEW: readonly (readonly [Emirate, number])[] = [
  ["DXB", 60], ["AUH", 18], ["SHJ", 12], ["AJM", 3], ["RAK", 3], ["FUJ", 2], ["UAQ", 2],
];

export interface CatalogModel {
  make: string;
  model: string;
  /** Short label for feed text, e.g. "Land Cruiser" */
  short: string;
  category: VehicleCategory;
  rate: number;
  deposit: number;
  isEV?: boolean;
  /** Counts toward the luxury revenue share */
  flagship?: boolean;
  year?: number;
}

export const CATALOG = {
  corolla: { make: "Toyota", model: "Corolla", short: "Corolla", category: "Economy", rate: 130, deposit: 1000, year: 2026 },
  camry: { make: "Toyota", model: "Camry", short: "Camry", category: "Sedan", rate: 175, deposit: 1500 },
  sunny: { make: "Nissan", model: "Sunny", short: "Sunny", category: "Economy", rate: 95, deposit: 1000 },
  seltos: { make: "Kia", model: "Seltos", short: "Seltos", category: "SUV", rate: 190, deposit: 1500 },
  tucson: { make: "Hyundai", model: "Tucson", short: "Tucson", category: "SUV", rate: 230, deposit: 2000 },
  fortuner: { make: "Toyota", model: "Fortuner", short: "Fortuner", category: "SUV", rate: 340, deposit: 2500 },
  patrol: { make: "Nissan", model: "Patrol Platinum", short: "Patrol", category: "SUV", rate: 620, deposit: 3000 },
  landcruiser: { make: "Toyota", model: "Land Cruiser GXR", short: "Land Cruiser", category: "SUV", rate: 720, deposit: 5000, flagship: true },
  pajero: { make: "Mitsubishi", model: "Pajero", short: "Pajero", category: "SUV", rate: 280, deposit: 2000 },
  c300: { make: "Mercedes", model: "C300", short: "C300", category: "Luxury", rate: 520, deposit: 3000 },
  s500: { make: "Mercedes", model: "S500", short: "S500", category: "Luxury", rate: 1500, deposit: 10000 },
  g63: { make: "Mercedes", model: "G63 AMG", short: "G63 AMG", category: "Luxury", rate: 2000, deposit: 20000, flagship: true },
  bmw520: { make: "BMW", model: "520i", short: "520i", category: "Luxury", rate: 560, deposit: 3000 },
  x5: { make: "BMW", model: "X5", short: "X5", category: "Luxury", rate: 780, deposit: 5000 },
  rrsport: { make: "Range Rover", model: "Sport", short: "Range Rover Sport", category: "Luxury", rate: 1150, deposit: 5000, flagship: true },
  cayenne: { make: "Porsche", model: "Cayenne", short: "Cayenne", category: "Luxury", rate: 1350, deposit: 8000, flagship: true },
  mustang: { make: "Ford", model: "Mustang GT Convertible", short: "Mustang GT", category: "Sports", rate: 720, deposit: 5000 },
  model3: { make: "Tesla", model: "Model 3", short: "Model 3", category: "Electric", rate: 360, deposit: 2500, isEV: true },
} satisfies Record<string, CatalogModel>;

export type ModelKey = keyof typeof CATALOG;

export const COLORS = {
  "Pearl White": "#ECEAE4",
  "Jet Black": "#121214",
  "Matte Black": "#252527",
  "Titanium Grey": "#6B6E73",
  "Midnight Blue": "#1D2B44",
  Burgundy: "#5E1A26",
  "Desert Sand": "#C2A982",
  "Ultra Red": "#A3121B",
} as const;

export type ColorName = keyof typeof COLORS;
export const FILLER_COLORS: ColorName[] = ["Pearl White", "Jet Black", "Matte Black", "Titanium Grey", "Midnight Blue", "Burgundy", "Desert Sand"];

export const BRANCHES: Branch[] = ["Dubai Marina", "DXB Terminal 3", "Abu Dhabi Corniche", "Sharjah City Centre", "Al Quoz Head Office"];

export const BRANCH_AR: Record<Branch, string> = {
  "Dubai Marina": "دبي مارينا",
  "DXB Terminal 3": "مطار دبي T3",
  "Abu Dhabi Corniche": "كورنيش أبوظبي",
  "Sharjah City Centre": "سيتي سنتر الشارقة",
  "Al Quoz Head Office": "القوز",
};

export const BRANCH_COORDS: Record<Branch, [number, number]> = {
  "Dubai Marina": [25.0789, 55.1385],
  "DXB Terminal 3": [25.2497, 55.3519],
  "Abu Dhabi Corniche": [24.4795, 54.3313],
  "Sharjah City Centre": [25.3251, 55.3937],
  "Al Quoz Head Office": [25.1379, 55.2268],
};

export const BRANCH_ROUTE: Record<Branch, string> = {
  "Dubai Marina": "marina-downtown",
  "DXB Terminal 3": "dxb-airport-loop",
  "Abu Dhabi Corniche": "abu-dhabi-corniche-loop",
  "Sharjah City Centre": "dubai-sharjah-e11",
  "Al Quoz Head Office": "jebelali-dubaimall",
};

export const CARD_METHODS: PaymentMethod[] = ["Visa", "Mastercard", "Apple Pay"];

export const INSURERS = ["Sukoon", "Orient Insurance", "Dubai Insurance", "Emirates Insurance", "Salama"];
export const WORKSHOPS = ["Al Tayer Motors Service", "Al-Futtaim Auto Centre", "Arabian Automobiles", "Gargash Service Centre"];

export const EXTRAS: RentalExtra[] = [
  { label: "Full insurance (CDW)", perDay: 45 },
  { label: "Child seat", perDay: 25 },
  { label: "Additional driver", perDay: 30 },
  { label: "GPS navigation", perDay: 20 },
];

/* ---------------- People ---------------- */

export type PersonGroup = "emirati" | "southAsian" | "arabExpat" | "western" | "cis" | "eastAsian";

export interface PoolPerson extends Bilingual {
  nationality: string;
  cc: string;
  tourist: boolean;
  native?: string;
}

export const GROUP_WEIGHTS: readonly (readonly [PersonGroup, number])[] = [
  ["emirati", 25], ["southAsian", 25], ["arabExpat", 15], ["western", 15], ["cis", 10], ["eastAsian", 10],
];

export const EMIRATI_FIRST: Bilingual[] = [
  { en: "Mohammed", ar: "محمد" }, { en: "Khalid", ar: "خالد" }, { en: "Saeed", ar: "سعيد" }, { en: "Rashid", ar: "راشد" },
  { en: "Hamdan", ar: "حمدان" }, { en: "Sultan", ar: "سلطان" }, { en: "Fatima", ar: "فاطمة" }, { en: "Mariam", ar: "مريم" },
  { en: "Shamsa", ar: "شمسة" }, { en: "Latifa", ar: "لطيفة" }, { en: "Noura", ar: "نورة" },
];

export const EMIRATI_FAMILY: Bilingual[] = [
  { en: "Al Mansoori", ar: "المنصوري" }, { en: "Al Nuaimi", ar: "النعيمي" }, { en: "Al Shamsi", ar: "الشامسي" },
  { en: "Al Ketbi", ar: "الكتبي" }, { en: "Al Hammadi", ar: "الحمادي" }, { en: "Al Falasi", ar: "الفلاسي" },
  { en: "Al Suwaidi", ar: "السويدي" }, { en: "Al Marri", ar: "المري" }, { en: "Al Dhaheri", ar: "الظاهري" },
  { en: "Al Zaabi", ar: "الزعابي" }, { en: "Al Kaabi", ar: "الكعبي" }, { en: "Al Muhairi", ar: "المهيري" },
  { en: "Al Blooshi", ar: "البلوشي" }, { en: "Al Qasimi", ar: "القاسمي" },
];

export const POOLS: Record<Exclude<PersonGroup, "emirati">, PoolPerson[]> = {
  arabExpat: [
    { en: "Omar Haddad", ar: "عمر حداد", nationality: "Lebanese", cc: "LB", tourist: false },
    { en: "Youssef El-Sayed", ar: "يوسف السيد", nationality: "Egyptian", cc: "EG", tourist: false },
    { en: "Tariq Nasser", ar: "طارق ناصر", nationality: "Jordanian", cc: "JO", tourist: false },
    { en: "Layla Karam", ar: "ليلى كرم", nationality: "Lebanese", cc: "LB", tourist: false },
    { en: "Hassan Darwish", ar: "حسن درويش", nationality: "Palestinian", cc: "PS", tourist: false },
    { en: "Ahmed Benali", ar: "أحمد بنعلي", nationality: "Moroccan", cc: "MA", tourist: false },
  ],
  southAsian: [
    { en: "Rahul Menon", ar: "راهول مينون", nationality: "Indian", cc: "IN", tourist: false },
    { en: "Priya Nair", ar: "بريا ناير", nationality: "Indian", cc: "IN", tourist: false },
    { en: "Arjun Mehta", ar: "أرجون ميهتا", nationality: "Indian", cc: "IN", tourist: false },
    { en: "Imran Qureshi", ar: "عمران قريشي", nationality: "Pakistani", cc: "PK", tourist: false },
    { en: "Bilal Chaudhry", ar: "بلال شودري", nationality: "Pakistani", cc: "PK", tourist: false },
    { en: "Sana Siddiqui", ar: "سناء صديقي", nationality: "Pakistani", cc: "PK", tourist: false },
    { en: "Faisal Rehman", ar: "فيصل رحمن", nationality: "Pakistani", cc: "PK", tourist: false },
    { en: "Aisha Khan", ar: "عائشة خان", nationality: "Indian", cc: "IN", tourist: false },
    { en: "Nimal Perera", ar: "نيمال بيريرا", nationality: "Sri Lankan", cc: "LK", tourist: false },
  ],
  western: [
    { en: "Emma Thornton", ar: "إيما ثورنتون", nationality: "British", cc: "GB", tourist: true },
    { en: "Oliver Hughes", ar: "أوليفر هيوز", nationality: "British", cc: "GB", tourist: true },
    { en: "Lukas Brandt", ar: "لوكاس براندت", nationality: "German", cc: "DE", tourist: true },
    { en: "Sophie Laurent", ar: "صوفي لوران", nationality: "French", cc: "FR", tourist: true },
    { en: "Marco Rossi", ar: "ماركو روسي", nationality: "Italian", cc: "IT", tourist: true },
  ],
  cis: [
    { en: "Dmitri Volkov", ar: "دميتري فولكوف", nationality: "Russian", cc: "RU", tourist: true },
    { en: "Anastasia Sokolova", ar: "أناستاسيا سوكولوفا", nationality: "Russian", cc: "RU", tourist: true },
    { en: "Aibek Nurlanov", ar: "أيبيك نورلانوف", nationality: "Kazakh", cc: "KZ", tourist: true },
  ],
  eastAsian: [
    { en: "Wei Zhang", ar: "تشانغ وي", nationality: "Chinese", cc: "CN", tourist: true, native: "张伟" },
    { en: "Li Na", ar: "لي نا", nationality: "Chinese", cc: "CN", tourist: true, native: "李娜" },
    { en: "Joshua Dela Cruz", ar: "جوشوا ديلا كروز", nationality: "Filipino", cc: "PH", tourist: false },
    { en: "Maria Santos", ar: "ماريا سانتوس", nationality: "Filipino", cc: "PH", tourist: false },
  ],
};

export const MOBILE_PREFIXES = ["50", "52", "54", "55", "56", "58"];
export const TOURIST_VISAS = ["Visit visa - 30 days", "Visit visa - 90 days", "Tourist multiple entry"];
export const RESIDENCE_VISAS = ["Residence visa - Dubai", "Residence visa - Abu Dhabi", "Residence visa - Sharjah"];

export const LICENCE_LABEL = {
  UAE: "UAE licence",
  GCC: "GCC licence",
  IDP: "International Driving Permit (IDP)",
} as const;

/* ---------------- Fines ---------------- */

export const SALIK_GATES = ["Al Barsha", "Al Safa", "Al Garhoud Bridge", "Airport Tunnel", "Business Bay Crossing", "Al Mamzar"];

export const PARKING_SPOTS = [
  "Al Wahda Mall, Abu Dhabi",
  "Dubai Marina Walk",
  "Deira City Centre",
  "Business Bay",
  "Al Majaz Waterfront, Sharjah",
  "Downtown Dubai - Boulevard",
];

export const RADAR_LOCATIONS = [
  "Sheikh Zayed Road near Al Safa",
  "Sheikh Zayed Road (E11), Ghantoot radar",
  "Al Khail Road, Al Quoz",
  "Emirates Road E611",
  "Jumeirah Beach Road, Umm Suqeim",
  "E44 Al Awir radar",
];

/** RTA speeding tiers: [max km/h over limit, AED, black points] */
export const SPEED_TIERS: readonly (readonly [number, number, number])[] = [
  [20, 300, 0],
  [30, 600, 0],
  [40, 700, 4],
  [50, 1000, 6],
  [60, 1500, 6],
];
