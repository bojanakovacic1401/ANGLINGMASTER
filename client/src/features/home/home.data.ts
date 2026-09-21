import { Droplets, Fish, PackageOpen, Sparkles } from "lucide-react";
import { shopProducts } from "@/features/products/products.data";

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

export const featuredProducts = ["p02", "p03", "p06", "p19"]
  .map((id) => shopProducts.find((product) => product.id === id))
  .filter((product): product is NonNullable<typeof product> => Boolean(product));
