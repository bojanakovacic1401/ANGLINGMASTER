import { Facebook, Instagram, Mail, MapPin, Phone, Youtube } from "lucide-react";
import { Link } from "react-router-dom";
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
  ["/kategorije", "Kategorije"],
  ["/o-nama", "O nama"],
  ["/kontakt", "Kontakt"],
] as const;

export function Footer() {
  return (
    <footer className="brand-pattern border-t border-[var(--border)] bg-[var(--surface-2)]">
      <Container className="relative grid gap-10 py-12 sm:grid-cols-2 xl:grid-cols-4">
        <div>
          <img src={logo} alt="Angling Master" className="mb-4 h-8 w-auto" />
          <p className="max-w-xs text-sm leading-6 text-[var(--text-muted)]">Sve za moderne ribolovce. Oprema, mamci i pouzdana kupovina na jednom mestu.</p>
          <div className="mt-5 flex gap-2">
            {[Facebook, Instagram, Youtube].map((Icon, index) => (
              <a key={index} href="#" aria-label="Društvena mreža" className="icon-button"><Icon size={18} /></a>
            ))}
          </div>
        </div>

        <FooterColumn title="Brzi linkovi" links={quickLinks} />

        <div>
          <h3 className="mb-4 text-sm font-bold text-[var(--text)]">Kontakt</h3>
          <div className="space-y-3 text-sm text-[var(--text-muted)]">
            <p className="flex gap-2"><Phone size={16} className="mt-0.5 text-brand-500" /> +381 60 123 45 67</p>
            <p className="flex gap-2"><Mail size={16} className="mt-0.5 text-brand-500" /> office@anglingmaster.rs</p>
            <p className="flex gap-2"><MapPin size={16} className="mt-0.5 text-brand-500" /> Beograd, Srbija</p>
            <p>Pon - Pet: 08–16h</p>
          </div>
        </div>

        <FooterColumn title="Pravila i obrasci" links={legalLinks} />
      </Container>

      <div className="border-t border-[var(--border)]">
        <Container className="flex flex-col gap-2 py-5 text-xs text-[var(--text-muted)] sm:flex-row sm:items-center sm:justify-between">
          <span>© 2026 Angling Master. Sva prava zadržana.</span>
          <span>Dizajnirano za ribolovce. · Made in Serbia 🇷🇸</span>
        </Container>
      </div>
    </footer>
  );
}

function FooterColumn({ title, links }: { title: string; links: readonly (readonly [string, string])[] }) {
  return (
    <div>
      <h3 className="mb-4 text-sm font-bold text-[var(--text)]">{title}</h3>
      <ul className="space-y-2.5 text-sm text-[var(--text-muted)]">
        {links.map(([to, label]) => (
          <li key={to}><Link to={to} className="transition hover:text-brand-500">{label}</Link></li>
        ))}
      </ul>
    </div>
  );
}
