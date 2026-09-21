import { Link } from "react-router-dom";
import { useTheme } from "@/hooks/useTheme";

type CategoryCardProps = {
  title: string;
  description: string;
  href: string;
  backgroundLight?: string;
  backgroundDark?: string;
};

export function CategoryCard({ title, description, href, backgroundLight, backgroundDark }: CategoryCardProps) {
  const { theme } = useTheme();
  const backgroundImage = theme === "dark" ? backgroundDark ?? backgroundLight : backgroundLight ?? backgroundDark;

  return (
    <Link
      to={href}
      className="group relative min-h-[260px] overflow-hidden rounded-[22px] border border-[var(--border)] bg-[var(--surface)] shadow-soft transition duration-300 hover:-translate-y-1 hover:border-brand-500 dark:shadow-soft-dark"
    >
      {backgroundImage ? (
        <>
          <img
            src={backgroundImage}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover object-center transition duration-500 group-hover:scale-[1.025]"
          />
          <div
            className={`absolute inset-0 ${
              theme === "dark"
                ? "bg-gradient-to-t from-black/90 via-black/28 to-black/5"
                : "bg-gradient-to-t from-white/95 via-white/25 to-transparent"
            }`}
            aria-hidden="true"
          />
        </>
      ) : (
        <div className="category-card-glow" aria-hidden="true" />
      )}

      <div className="relative flex h-full min-h-[260px] flex-col justify-end p-6">
        <div>
          <h3 className={`text-xl font-extrabold tracking-tight ${backgroundImage && theme === "dark" ? "text-white" : "text-[var(--text)]"}`}>{title}</h3>
          <p className={`mt-2 max-w-[30ch] text-sm leading-6 ${backgroundImage && theme === "dark" ? "text-white/80" : "text-[var(--text-muted)]"}`}>{description}</p>
        </div>
      </div>
    </Link>
  );
}
