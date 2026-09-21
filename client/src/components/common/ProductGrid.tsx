import { clsx } from "clsx";
import { ProductCard } from "./ProductCard";

type Product = {
  id: number;
  name: string;
  sku: string;
  price: number;
  href: string;
  images?: string[];
  available: boolean;
  stock: number;
};

export function ProductGrid({ products, className }: { products: readonly Product[]; className?: string }) {
  return (
    <div className={clsx("grid gap-4 sm:grid-cols-2 lg:gap-5", className ?? "lg:grid-cols-4")}>
      {products.map((product) => (
        <ProductCard key={product.id} {...product} />
      ))}
    </div>
  );
}
