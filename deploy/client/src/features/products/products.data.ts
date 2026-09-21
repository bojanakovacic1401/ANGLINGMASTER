export type ProductCategory = "prihrana" | "wafters" | "boile" | "aditivi" | "pelete" | "oprema";

export type ShopProduct = {
  id: string;
  name: string;
  meta: string;
  price: number;
  href: string;
  category: ProductCategory;
  aroma: string;
  available: boolean;
  popularity: number;
};

export const productCategories = [
  { value: "prihrana", label: "Prihrana" },
  { value: "wafters", label: "Wafters" },
  { value: "boile", label: "Boile" },
  { value: "aditivi", label: "Aditivi" },
  { value: "pelete", label: "Pelete" },
  { value: "oprema", label: "Oprema" },
] as const;

export const productAromas = ["Kukuruz", "Jagoda", "Šljiva", "Ananas", "Tuti Fruti", "Bela riba", "Banana"] as const;

export const shopProducts: ShopProduct[] = [
  { id: "p01", name: "Angling Master Flouro Amino Method Pellet", meta: "2mm · 800g", price: 790, href: "/proizvodi/flouro-amino-method-pellet", category: "pelete", aroma: "Bela riba", available: true, popularity: 100 },
  { id: "p02", name: "Smoke Bait Wafters Pineapple Banana", meta: "8mm · 50g", price: 590, href: "/proizvodi/smoke-bait-wafters-pineapple-banana", category: "wafters", aroma: "Banana", available: true, popularity: 98 },
  { id: "p03", name: "Angling Master Full Corn – Vanila", meta: "800g", price: 690, href: "/proizvodi/full-corn-vanila", category: "prihrana", aroma: "Kukuruz", available: true, popularity: 95 },
  { id: "p04", name: "Gothic Additiv Pineapple", meta: "100ml", price: 490, href: "/proizvodi/gothic-additiv-pineapple", category: "aditivi", aroma: "Ananas", available: true, popularity: 94 },
  { id: "p05", name: "Angling Master Red Spicy Boile", meta: "20mm · 1kg", price: 890, href: "/proizvodi/red-spicy-boile", category: "boile", aroma: "Jagoda", available: true, popularity: 92 },
  { id: "p06", name: "Gothic Additiv Mix", meta: "4 ukusa · 60ml", price: 490, href: "/proizvodi/gothic-additiv-mix", category: "aditivi", aroma: "Tuti Fruti", available: true, popularity: 89 },
  { id: "p07", name: "Angling Master Method Mix River", meta: "800g", price: 690, href: "/proizvodi/method-mix-river", category: "prihrana", aroma: "Bela riba", available: true, popularity: 88 },
  { id: "p08", name: "Smoke Bait Wafters Strawberry", meta: "8mm · 50g", price: 590, href: "/proizvodi/smoke-bait-wafters-strawberry", category: "wafters", aroma: "Jagoda", available: true, popularity: 87 },
  { id: "p09", name: "Angling Master Method Mix Sweet Corn", meta: "800g", price: 690, href: "/proizvodi/method-mix-sweet-corn", category: "prihrana", aroma: "Kukuruz", available: true, popularity: 84 },
  { id: "p10", name: "Smoke Bait Wafters Plum", meta: "8mm · 50g", price: 590, href: "/proizvodi/smoke-bait-wafters-plum", category: "wafters", aroma: "Šljiva", available: true, popularity: 83 },
  { id: "p11", name: "Boile Classic Mix", meta: "20mm · 1kg", price: 990, href: "/proizvodi/boile-classic-mix", category: "boile", aroma: "Tuti Fruti", available: true, popularity: 82 },
  { id: "p12", name: "Boile Vanilla", meta: "20mm · 1kg", price: 990, href: "/proizvodi/boile-vanilla", category: "boile", aroma: "Banana", available: false, popularity: 80 },
  { id: "p13", name: "Angling Master Amino Groundbait", meta: "1kg", price: 740, href: "/proizvodi/amino-groundbait", category: "prihrana", aroma: "Bela riba", available: true, popularity: 78 },
  { id: "p14", name: "Angling Master Corn Groundbait", meta: "1kg", price: 720, href: "/proizvodi/corn-groundbait", category: "prihrana", aroma: "Kukuruz", available: true, popularity: 76 },
  { id: "p15", name: "Angling Master Fruit Groundbait", meta: "1kg", price: 720, href: "/proizvodi/fruit-groundbait", category: "prihrana", aroma: "Tuti Fruti", available: true, popularity: 75 },
  { id: "p16", name: "Smoke Bait Wafters Tutti Frutti", meta: "8mm · 50g", price: 590, href: "/proizvodi/smoke-bait-wafters-tutti-frutti", category: "wafters", aroma: "Tuti Fruti", available: false, popularity: 72 },
  { id: "p17", name: "Gothic Additiv Strawberry", meta: "100ml", price: 490, href: "/proizvodi/gothic-additiv-strawberry", category: "aditivi", aroma: "Jagoda", available: true, popularity: 70 },
  { id: "p18", name: "Gothic Additiv Plum", meta: "100ml", price: 490, href: "/proizvodi/gothic-additiv-plum", category: "aditivi", aroma: "Šljiva", available: true, popularity: 68 },
  { id: "p19", name: "Mini Method Pellet Corn", meta: "2mm · 800g", price: 790, href: "/proizvodi/mini-method-pellet-corn", category: "pelete", aroma: "Kukuruz", available: true, popularity: 66 },
  { id: "p20", name: "Method Pellet Strawberry", meta: "2mm · 800g", price: 790, href: "/proizvodi/method-pellet-strawberry", category: "pelete", aroma: "Jagoda", available: true, popularity: 64 },
  { id: "p21", name: "Boile Plum Spice", meta: "20mm · 1kg", price: 940, href: "/proizvodi/boile-plum-spice", category: "boile", aroma: "Šljiva", available: true, popularity: 61 },
  { id: "p22", name: "Method Feeder Set", meta: "Set · 3 kom", price: 1290, href: "/proizvodi/method-feeder-set", category: "oprema", aroma: "Bela riba", available: true, popularity: 58 },
  { id: "p23", name: "Angling Master Bait Bucket", meta: "10L", price: 1590, href: "/proizvodi/bait-bucket", category: "oprema", aroma: "Kukuruz", available: true, popularity: 54 },
  { id: "p24", name: "Rig & Tackle Organizer", meta: "Medium", price: 1990, href: "/proizvodi/rig-tackle-organizer", category: "oprema", aroma: "Ananas", available: false, popularity: 50 },
];
