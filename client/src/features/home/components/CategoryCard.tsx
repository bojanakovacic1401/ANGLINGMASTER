import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { useTheme } from "@/hooks/useTheme";

type CategoryCardProps = {
  title: string;
  href: string;
  backgroundLight?: string;
  backgroundDark?: string;
};

export function CategoryCard({ title, href, backgroundLight, backgroundDark }: CategoryCardProps) {
  const { theme } = useTheme();
  const background = theme === "dark"
    ? backgroundDark ?? backgroundLight
    : backgroundLight ?? backgroundDark;

  return (
    <Link
      to={href}
      className="category-card group overflow-hidden rounded-[22px] border border-[var(--border)] bg-[var(--surface)] shadow-soft transition duration-300 hover:-translate-y-1 hover:border-brand-500 dark:shadow-soft-dark"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-[var(--surface-2)]">
        {background ? (
          <img
            src={background}
            alt=""
            aria-hidden="true"
            width={1200}
            height={900}
            loading="lazy"
            decoding="async"
            className="absolute inset-0 h-full w-full select-none object-cover object-center transition duration-500 group-hover:scale-[1.015]"
          />
        ) : null}
      </div>

      <div className="category-card-caption flex min-h-[82px] items-center justify-between gap-4 border-t border-[var(--border)] bg-[var(--surface)] px-5 py-4">
        <h3 className="min-w-0 text-lg font-medium tracking-[-0.01em] text-[var(--text)] transition group-hover:text-brand-500 sm:text-xl">{title}</h3>
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-brand-500/45 text-brand-500 transition group-hover:bg-brand-500 group-hover:text-white">
          <ArrowRight size={18} />
        </span>
      </div>
    </Link>
  );
}
