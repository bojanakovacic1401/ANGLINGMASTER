import { Droplets, Fish, PackageOpen, Sparkles } from "lucide-react";

export const homeCategories = [
  {
    title: "Prihrana i pelete",
    description: "Osnova za pripremu hranilišta i precizno hranjenje.",
    href: "/proizvodi?category=prihrana",
    icon: PackageOpen,
  },
  {
    title: "Wafters",
    description: "Balansirani mamci za moderan šaranski ribolov.",
    href: "/proizvodi?category=wafters",
    icon: Fish,
  },
  {
    title: "Boile",
    description: "Pouzdani mamci za kratke i duge ribolovačke sesije.",
    href: "/proizvodi?category=boile",
    icon: Sparkles,
  },
  {
    title: "Aditivi",
    description: "Arome i pojačivači za dodatnu atraktivnost mamca.",
    href: "/proizvodi?category=aditivi",
    icon: Droplets,
  },
] as const;

export const featuredProducts = [
  {
    id: "mock-1",
    name: "Angling Master Flouro Amino Method Pellet",
    meta: "2mm · 800g",
    price: 790,
    href: "/proizvodi/flouro-amino-method-pellet",
  },
  {
    id: "mock-2",
    name: "Smoke Bait Wafters Pineapple Banana",
    meta: "8mm · 50g",
    price: 590,
    href: "/proizvodi/smoke-bait-wafters-pineapple-banana",
  },
  {
    id: "mock-3",
    name: "Boile Classic Mix",
    meta: "20mm · 1kg",
    price: 990,
    href: "/proizvodi/boile-classic-mix",
  },
  {
    id: "mock-4",
    name: "Gothic Additiv Pineapple",
    meta: "100ml",
    price: 490,
    href: "/proizvodi/gothic-additiv-pineapple",
  },
] as const;
