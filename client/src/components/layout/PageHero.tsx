import { ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { Container } from "./Container";

export function PageHero({
  eyebrow = "ANGLING MASTER",
  title,
  description,
  backgroundImage,
  backgroundImageDark,
  backgroundImageLight,
  compact = false,
  showProductsBreadcrumb = false,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  backgroundImage?: string;
  backgroundImageDark?: string;
  backgroundImageLight?: string;
  compact?: boolean;
  showProductsBreadcrumb?: boolean;
}) {
  const hasThemeSpecificBackground = Boolean(backgroundImageDark || backgroundImageLight);
  const lightBackground = backgroundImageLight ?? backgroundImageDark ?? backgroundImage;
  const darkBackground = backgroundImageDark ?? backgroundImageLight ?? backgroundImage;
  const hasDistinctThemeBackgrounds = Boolean(lightBackground && darkBackground && lightBackground !== darkBackground);

  return (
    <section className={`relative overflow-hidden border-b border-[var(--border)] bg-[var(--hero-bg)] ${compact ? "lg:h-[185px]" : ""}`}>
      {lightBackground ? (
        <>
          <img src={lightBackground} alt="" aria-hidden="true" style={compact ? { objectPosition: "center 24%" } : undefined} className={`absolute inset-0 h-full w-full object-cover ${compact ? "" : "object-center"} ${hasDistinctThemeBackgrounds ? "dark:hidden" : ""}`} />
          {hasDistinctThemeBackgrounds && darkBackground ? <img src={darkBackground} alt="" aria-hidden="true" style={compact ? { objectPosition: "center 24%" } : undefined} className={`absolute inset-0 hidden h-full w-full object-cover dark:block ${compact ? "" : "object-center"}`} /> : null}
          {!hasThemeSpecificBackground ? (
            <>
              <div className="absolute inset-0 bg-gradient-to-r from-[var(--hero-bg)] via-[var(--hero-bg)]/88 to-[var(--hero-bg)]/18 dark:from-[#080c0f] dark:via-[#080c0f]/82 dark:to-black/15" />
              <div className="absolute inset-0 bg-gradient-to-t from-[var(--hero-bg)]/55 via-transparent to-transparent dark:from-[#080c0f]/60" />
            </>
          ) : null}
        </>
      ) : null}

      <Container
        className={`relative h-full ${
          compact
            ? "min-h-[150px] py-4 sm:min-h-[165px] sm:py-5 lg:min-h-0 lg:py-4"
            : "min-h-[250px] py-10 sm:min-h-[290px] sm:py-12 lg:min-h-[320px]"
        }`}
      >
        <div className={`flex h-full max-w-[650px] flex-col justify-center ${compact ? "lg:translate-y-1.5" : ""}`}>
          {showProductsBreadcrumb ? (
            <nav aria-label="Breadcrumb" className="mb-3 sm:mb-4">
              <ol className="flex items-center gap-2 text-[11px] font-medium text-slate-700 dark:text-white/70 sm:text-xs">
                <li>
                  <Link to="/" className="transition hover:text-brand-500 dark:hover:text-brand-400">
                    Početna
                  </Link>
                </li>
                <li aria-hidden="true"><ChevronRight size={13} className="opacity-65" /></li>
                <li className="text-slate-950 dark:text-white">Proizvodi</li>
              </ol>
            </nav>
          ) : eyebrow ? (
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.34em] text-brand-500">{eyebrow}</p>
          ) : null}

          <h1 className={`font-brand max-w-3xl font-black italic tracking-tight text-slate-950 dark:text-white ${compact ? "text-4xl leading-none sm:text-5xl" : "text-4xl sm:text-6xl"}`}>
            {title}
          </h1>
          {description ? (
            <p className={`max-w-2xl font-medium text-slate-800 dark:text-white/90 ${compact ? "mt-1.5 text-sm leading-5 sm:mt-2 sm:text-base" : "mt-4 text-base leading-7 sm:text-lg"}`}>
              {description}
            </p>
          ) : null}
        </div>
      </Container>
    </section>
  );
}
