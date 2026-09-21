import { Box, Heart, ShoppingCart } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Container } from "@/components/layout/Container";
import { useTheme } from "@/hooks/useTheme";
import authLight from "@/assets/lifestyle/auth-light.png";
import authDark from "@/assets/lifestyle/auth-dark.png";

type AuthShellProps = {
  active: "login" | "register";
  title: string;
  description: string;
  children: ReactNode;
};

export function AuthShell({ active, title, description, children }: AuthShellProps) {
  const { theme } = useTheme();
  const authImage = theme === "dark" ? authDark : authLight;

  return (
    <main className="brand-pattern auth-page-shell border-b border-[var(--border)]">
      <Container className="py-8 sm:py-10 lg:py-14">
        <section className="overflow-hidden rounded-[28px] border border-[var(--border)] bg-[var(--surface)] shadow-soft dark:shadow-soft-dark">
          <div className="grid lg:grid-cols-[1fr_1.02fr]">
            <div className="relative min-h-[520px] overflow-hidden border-b border-[var(--border)] text-white lg:min-h-[720px] lg:border-b-0 lg:border-r">
              <img
                src={authImage}
                alt="Ribolovac pored jezera u zalasku sunca"
                className={`absolute inset-0 h-full w-full object-cover transition-[filter] duration-300 ${theme === "dark" ? "brightness-[0.56] saturate-[0.9]" : "brightness-[0.98] saturate-[0.9]"}`}
              />
              <div className={`absolute inset-0 ${theme === "dark" ? "bg-gradient-to-b from-black/55 via-black/18 to-black/70" : "bg-gradient-to-b from-black/20 via-black/5 to-black/48"}`} />
              <div className="absolute inset-0 auth-visual-honeycomb opacity-50" />

              <div className="relative z-10 flex min-h-[520px] flex-col justify-between p-7 sm:p-9 lg:min-h-[720px] lg:p-10 xl:p-12">
                <div>
                  <p className="text-xs font-black uppercase tracking-[0.38em] text-brand-400">ANGLING MASTER</p>
                  <h1 className="font-brand mt-4 max-w-[7ch] text-5xl leading-[0.88] sm:text-6xl xl:text-7xl">
                    Više od <span className="text-brand-500">ribolova.</span>
                  </h1>
                  <p className="mt-5 max-w-sm text-lg leading-7 text-white/90">
                    Zajednica ljudi koje povezuje ista strast.
                  </p>
                </div>

                <div className="pb-2">
                  <p className="font-brand max-w-[10ch] text-3xl leading-[0.95] text-white sm:text-4xl">
                    Ribolov je način života.
                  </p>
                  <span className="mt-4 block h-1 w-20 rounded-full bg-brand-500" />
                </div>
              </div>
            </div>

            <div className="p-6 sm:p-8 lg:p-10 xl:p-12">
              <div className="grid grid-cols-2 border-b border-[var(--border)]">
                <Link
                  to="/prijava"
                  className={`font-brand relative pb-4 text-center text-xl transition sm:text-2xl ${
                    active === "login" ? "text-brand-500" : "text-[var(--text-muted)] hover:text-[var(--text)]"
                  }`}
                >
                  Prijava
                  {active === "login" ? <span className="absolute inset-x-0 -bottom-px h-0.5 bg-brand-500" /> : null}
                </Link>
                <Link
                  to="/registracija"
                  className={`font-brand relative pb-4 text-center text-xl transition sm:text-2xl ${
                    active === "register" ? "text-brand-500" : "text-[var(--text-muted)] hover:text-[var(--text)]"
                  }`}
                >
                  Registracija
                  {active === "register" ? <span className="absolute inset-x-0 -bottom-px h-0.5 bg-brand-500" /> : null}
                </Link>
              </div>

              <div className="pt-9 sm:pt-11">
                <h2 className="font-brand text-3xl leading-none text-[var(--text)] sm:text-4xl">{title}</h2>
                <p className="mt-3 text-sm leading-6 text-[var(--text-muted)] sm:text-base">{description}</p>
                <div className="mt-8">{children}</div>
              </div>
            </div>
          </div>
        </section>

        <section className="grid gap-5 py-8 sm:grid-cols-3 sm:py-10">
          <AuthBenefit icon={<ShoppingCart size={28} />} title="Brža kupovina" text="Sačuvaj svoje podatke i poruči još brže." />
          <AuthBenefit icon={<Box size={28} />} title="Praćenje porudžbina" text="Uvek imaj uvid u status svojih porudžbina." />
          <AuthBenefit icon={<Heart size={28} />} title="Liste želja" text="Sačuvaj omiljene proizvode i vrati im se kasnije." />
        </section>
      </Container>
    </main>
  );
}

function AuthBenefit({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <div className="flex gap-4 rounded-2xl px-2 py-3 sm:px-4">
      <span className="inline-grid h-12 w-12 flex-none place-items-center rounded-2xl bg-brand-500/10 text-brand-500">{icon}</span>
      <div>
        <p className="font-black text-[var(--text)]">{title}</p>
        <p className="mt-1 text-sm leading-5 text-[var(--text-muted)]">{text}</p>
      </div>
    </div>
  );
}
