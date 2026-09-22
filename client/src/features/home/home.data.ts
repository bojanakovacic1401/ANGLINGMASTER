import { Droplets, Fish, PackageOpen, Sparkles } from "lucide-react";
import { shopProducts } from "@/features/products/products.data";

export const homeCategories = [
  {
    title: "Prihrana i pelete",
    description: "Osnova za pripremu hranilišta i precizno hranjenje.",
    href: "/proizvodi?category=Prihrana",
    icon: PackageOpen,
  },
  {
    title: "Wafters",
    description: "Balansirani mamci za moderan šaranski ribolov.",
    href: "/proizvodi?category=Wafters",
    icon: Fish,
  },
  {
    title: "Kuvane žitarice",
    description: "Spremne kuvane žitarice za brzo i efikasno prihranjivanje.",
    href: "/proizvodi?category=Kuvane%20%C5%BEitarice",
    icon: Sparkles,
  },
  {
    title: "Aditivi",
    description: "Dodaci i pojačivači za prilagođavanje prihrane i mamaca.",
    href: "/proizvodi?category=Aditivi",
    icon: Droplets,
  },
  {
    title: "Arome i aditivi",
    description: "Arome i pojačivači za dodatnu atraktivnost mamca.",
    href: "/proizvodi?category=Arome%20i%20aditivi",
    icon: Droplets,
  },
] as const;

export const featuredProducts = ["p02", "p03", "p06", "p19"]
  .map((id) => shopProducts.find((product) => product.id === id))
  .filter((product): product is NonNullable<typeof product> => Boolean(product));
