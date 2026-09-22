import { Link } from "react-router-dom";

type CategoryCardProps = {
  title: string;
  description: string;
  href: string;
  backgroundLight?: string;
  backgroundDark?: string;
};

export function CategoryCard({ title, description, href, backgroundLight, backgroundDark }: CategoryCardProps) {
  const lightBackground = backgroundLight ?? backgroundDark;
  const darkBackground = backgroundDark ?? backgroundLight;
  const hasBackground = Boolean(lightBackground || darkBackground);
  const hasDistinctBackgrounds = Boolean(lightBackground && darkBackground && lightBackground !== darkBackground);

  return (
    <Link
      to={href}
      className="group relative min-h-[260px] overflow-hidden rounded-[22px] border border-[var(--border)] bg-[var(--surface)] shadow-soft transition duration-300 hover:-translate-y-1 hover:border-brand-500 dark:shadow-soft-dark"
    >
      {hasBackground ? (
        <>
          {lightBackground ? <img src={lightBackground} alt="" aria-hidden="true" className={`pointer-events-none absolute inset-0 h-full w-full select-none object-cover object-center transition duration-500 group-hover:scale-[1.025] ${hasDistinctBackgrounds ? "dark:hidden" : ""}`} /> : null}
          {hasDistinctBackgrounds && darkBackground ? <img src={darkBackground} alt="" aria-hidden="true" className="pointer-events-none absolute inset-0 hidden h-full w-full select-none object-cover object-center transition duration-500 group-hover:scale-[1.025] dark:block" /> : null}
          <div className="absolute inset-0 bg-gradient-to-t from-white/96 via-white/34 to-white/6 dark:hidden" aria-hidden="true" />
          <div className="absolute inset-0 hidden bg-gradient-to-t from-[#020304]/96 via-[#020304]/44 to-transparent dark:block" aria-hidden="true" />
        </>
      ) : (
        <div className="category-card-glow" aria-hidden="true" />
      )}

      <div className="relative flex h-full min-h-[260px] flex-col justify-end p-6">
        <div>
          <h3 className={`text-xl font-extrabold tracking-tight ${hasBackground ? "text-[var(--text)] dark:text-white" : "text-[var(--text)]"}`}>{title}</h3>
          <p className={`mt-2 max-w-[30ch] text-sm leading-6 ${hasBackground ? "text-[var(--text-muted)] dark:text-white/84" : "text-[var(--text-muted)]"}`}>{description}</p>
        </div>
      </div>
    </Link>
  );
}
