import {
  Clock3,
  Facebook,
  Headphones,
  Instagram,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Truck,
  Trophy,
  Youtube,
} from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import logo from "@/assets/logos/angling-master-logo.png";
import { Container } from "./Container";

const legalLinks = [
  ["/pravila-i-obrasci/uslovi-online-kupovine", "Uslovi online kupovine"],
  ["/pravila-i-obrasci/politika-privatnosti", "Politika privatnosti"],
  ["/pravila-i-obrasci/nacin-isporuke", "Način isporuke"],
  ["/pravila-i-obrasci/nacin-placanja", "Način plaćanja"],
  ["/pravila-i-obrasci/obavestenja", "Obaveštenja"],
] as const;

const quickLinks = [
  ["/", "Početna"],
  ["/proizvodi", "Proizvodi"],
  ["/o-nama", "O nama"],
  ["/kontakt", "Kontakt"],
] as const;

const benefits = [
  [Trophy, "Proveren kvalitet", "Od ribolovaca za ribolovce"],
  [Truck, "Brza dostava", "Širom Srbije"],
  [ShieldCheck, "Sigurna kupovina", "100% bezbedno plaćanje"],
  [Headphones, "Podrška ribolovcima", "Tu smo za sva vaša pitanja"],
] as const;

export function Footer() {
  const { pathname } = useLocation();
  const hideBenefits = pathname === "/o-nama";

  return (
    <footer className="mt-auto">
      {!hideBenefits ? (
        <section className="border-y border-[var(--border)] bg-[var(--surface)]">
          <Container className="grid gap-x-8 gap-y-5 py-6 sm:grid-cols-2 xl:grid-cols-4 xl:py-7">
            {benefits.map(([Icon, title, description]) => (
              <div key={title} className="flex items-center gap-3.5">
                <Icon size={30} strokeWidth={1.9} className="shrink-0 text-brand-500" />
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-[var(--text)]">{title}</h3>
                  <p className="mt-0.5 text-xs leading-5 text-[var(--text-muted)]">{description}</p>
                </div>
              </div>
            ))}
          </Container>
        </section>
      ) : null}

      <div className="brand-pattern bg-[var(--footer-bg)]">
        <Container className="relative grid gap-9 py-10 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-[1.15fr_.8fr_1fr_1.2fr_.9fr] 2xl:gap-11">
          <div>
            <Link to="/" aria-label="Angling Master početna" className="inline-flex">
              <img src={logo} alt="Angling Master" className="brand-logo mb-4 h-8 w-auto" />
            </Link>
            <p className="max-w-[260px] text-sm leading-6 text-[var(--text-muted)]">Sve za moderne ribolovce.</p>
            <div className="mt-5 flex gap-2">
              <SocialLink label="Facebook"><Facebook size={18} /></SocialLink>
              <SocialLink label="Instagram"><Instagram size={18} /></SocialLink>
              <SocialLink label="YouTube"><Youtube size={18} /></SocialLink>
              <SocialLink label="TikTok"><span className="text-sm font-black">♪</span></SocialLink>
            </div>
          </div>

          <FooterColumn title="Brzi linkovi" links={quickLinks} />

          <div>
            <h3 className="footer-title">Kontakt</h3>
            <div className="space-y-2.5 text-sm text-[var(--text-muted)]">
              <a href="tel:+381601234567" className="footer-contact-row transition hover:text-brand-500">
                <Phone size={17} className="text-brand-500" />
                +381 60 123 45 67
              </a>
              <a href="mailto:office@anglingmaster.rs" className="footer-contact-row transition hover:text-brand-500">
                <Mail size={17} className="text-brand-500" />
                office@anglingmaster.rs
              </a>
              <p className="footer-contact-row">
                <MapPin size={17} className="text-brand-500" />
                Beograd, Srbija
              </p>
              <p className="footer-contact-row">
                <Clock3 size={17} className="text-brand-500" />
                Pon - Pet: 08–16h
              </p>
            </div>
          </div>

          <FooterColumn title="Pravila i obrasci" links={legalLinks} />

          <div className="hidden 2xl:flex 2xl:items-center 2xl:justify-end">
            <div className="max-w-[220px] -rotate-3 text-center">
              <p className="font-serif text-[28px] italic leading-tight text-[var(--text)]">Ribolov</p>
              <p className="font-serif text-[22px] italic leading-tight text-[var(--text)]">je način života.</p>
              <span className="mx-auto mt-3 block h-1 w-28 -skew-x-12 rounded-full bg-brand-500" />
            </div>
          </div>
        </Container>

        <div className="border-t border-[var(--border)]">
          <Container className="flex flex-col gap-2 py-5 text-[11px] text-[var(--text-muted)] sm:flex-row sm:items-center sm:justify-between">
            <span>© 2026 Angling Master. Sva prava zadržana.</span>
            <span className="flex items-center gap-3">
              <span>Dizajnirano za ribolovce.</span>
              <span className="h-4 w-px bg-brand-500" />
              <span>Made in Serbia 🇷🇸</span>
            </span>
          </Container>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({ title, links }: { title: string; links: readonly (readonly [string, string])[] }) {
  return (
    <div>
      <h3 className="footer-title">{title}</h3>
      <ul className="space-y-2 text-sm text-[var(--text-muted)]">
        {links.map(([to, label]) => (
          <li key={to}>
            <Link to={to} className="transition hover:text-brand-500">{label}</Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function SocialLink({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <a href="#" aria-label={label} className="social-button">
      {children}
    </a>
  );
}
