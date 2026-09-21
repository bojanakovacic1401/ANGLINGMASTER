import { Container } from "./Container";

export function PageHero({
  eyebrow = "ANGLING MASTER",
  title,
  description,
  backgroundImage,
  backgroundImageDark,
  backgroundImageLight,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  backgroundImage?: string;
  backgroundImageDark?: string;
  backgroundImageLight?: string;
}) {
  const hasThemeSpecificBackground = Boolean(backgroundImageDark || backgroundImageLight);
  const lightBackground = backgroundImageLight ?? backgroundImageDark ?? backgroundImage;
  const darkBackground = backgroundImageDark ?? backgroundImageLight ?? backgroundImage;
  const hasDistinctThemeBackgrounds = Boolean(lightBackground && darkBackground && lightBackground !== darkBackground);

  return (
    <section className="relative overflow-hidden border-b border-[var(--border)] bg-[var(--hero-bg)]">
      {lightBackground ? (
        <>
          <img src={lightBackground} alt="" aria-hidden="true" className={`absolute inset-0 h-full w-full object-cover object-center ${hasDistinctThemeBackgrounds ? "dark:hidden" : ""}`} />
          {hasDistinctThemeBackgrounds && darkBackground ? <img src={darkBackground} alt="" aria-hidden="true" className="absolute inset-0 hidden h-full w-full object-cover object-center dark:block" /> : null}
          {!hasThemeSpecificBackground ? (
            <>
              <div className="absolute inset-0 bg-gradient-to-r from-[var(--hero-bg)] via-[var(--hero-bg)]/88 to-[var(--hero-bg)]/18 dark:from-[#080c0f] dark:via-[#080c0f]/82 dark:to-black/15" />
              <div className="absolute inset-0 bg-gradient-to-t from-[var(--hero-bg)]/55 via-transparent to-transparent dark:from-[#080c0f]/60" />
            </>
          ) : null}
        </>
      ) : null}

      <Container className="relative flex min-h-[250px] items-center py-10 sm:min-h-[290px] sm:py-12 lg:min-h-[320px]">
        <div className="max-w-[650px]">
          {eyebrow ? (
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.34em] text-brand-500">{eyebrow}</p>
          ) : null}
          <h1 className="font-brand max-w-3xl text-4xl font-black italic tracking-tight text-[var(--text)] sm:text-6xl">
            {title}
          </h1>
          {description ? (
            <p className="mt-4 max-w-2xl text-base font-medium leading-7 text-[var(--text-muted)] sm:text-lg">
              {description}
            </p>
          ) : null}
        </div>
      </Container>
    </section>
  );
}
