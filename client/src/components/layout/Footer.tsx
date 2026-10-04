import { Headphones, Instagram, Mail, MapPin, Phone, ShieldCheck, Truck, Trophy } from "lucide-react";
import { Link } from "react-router-dom";
import logo from "@/assets/logos/angling-master-logo.png";
import { BrandSignature } from "@/components/common/BrandSignature";
import { Container } from "./Container";
import "./site-footer.css";

const legalLinks = [
  ["/pravila-i-obrasci/uslovi-online-kupovine", "Uslovi online kupovine"],
  ["/pravila-i-obrasci/politika-privatnosti", "Politika privatnosti"],
  ["/pravila-i-obrasci/nacin-isporuke", "Način isporuke"],
  ["/pravila-i-obrasci/nacin-placanja", "Način plaćanja"],
  ["/pravila-i-obrasci/obavestenja", "Obaveštenja"],
] as const;
const quickLinks = [["/", "Početna"], ["/proizvodi", "Proizvodi"], ["/o-nama", "O nama"], ["/kontakt", "Kontakt"], ["/veleprodaja", "Veleprodajni partneri"], ["/favoriti", "Favoriti"]] as const;
const benefits = [
  [Trophy, "Proveren kvalitet", "Od ribolovaca za ribolovce"],
  [Truck, "Brza dostava", "Širom Srbije"],
  [ShieldCheck, "Sigurna kupovina", "Jasni uslovi kupovine"],
  [Headphones, "Podrška ribolovcima", "Tu smo za sva vaša pitanja"],
] as const;

export function Footer() {
  return <footer className="site-footer mt-auto">
    <section aria-label="Prednosti kupovine" className="site-footer-benefits">
      <Container className="footer-benefits-grid">
        {benefits.map(([Icon, title, description]) => <div key={title} className="footer-benefit"><Icon size={30} strokeWidth={1.7} /><div><h3>{title}</h3><p>{description}</p></div></div>)}
      </Container>
    </section>
    <div className="footer-body brand-pattern">
      <Container className="footer-columns">
        <div className="footer-brand-column">
          <Link to="/" aria-label="Angling Master početna"><img src={logo} alt="Angling Master" className="brand-logo" /></Link>
          <p>Sve za moderne ribolovce.</p>
          <div className="footer-shortcuts">
            <a href="tel:+381693022235" className="social-button" aria-label="Pozovi Angling Master"><Phone size={17} /></a>
            <a href="mailto:office@anglingmaster.rs" className="social-button" aria-label="Pošalji email"><Mail size={17} /></a>
            <a href="https://www.instagram.com/angling.master/" target="_blank" rel="noopener noreferrer" className="social-button" aria-label="Angling Master Instagram"><Instagram size={17} /></a>
            <a href="https://www.tiktok.com/@angling.master" target="_blank" rel="noopener noreferrer" className="social-button" aria-label="Angling Master TikTok"><TikTokIcon /></a>
          </div>
        </div>
        <FooterColumn title="Brzi linkovi" links={quickLinks} />
        <FooterColumn title="Pravila i obrasci" links={legalLinks} />
        <div className="footer-contact-column">
          <h3 className="footer-title">Kontakt</h3>
          <a href="tel:+381693022235" className="footer-contact-row"><Phone size={16} /><span>069/30-222-35</span></a>
          <a href="mailto:office@anglingmaster.rs" className="footer-contact-row"><Mail size={16} /><span>office@anglingmaster.rs</span></a>
          <Link to="/kontakt" className="footer-contact-row"><MapPin size={16} /><span>Bogojevo i Apatin, Srbija</span></Link>
          <a href="tel:+381693022115" className="footer-contact-row"><Phone size={16} /><span>Apatin: 069/30-22-115</span></a>
        </div>
        <div className="site-footer-signature"><BrandSignature /></div>
      </Container>
    </div>
    <div className="footer-bottom"><Container><span>© {new Date().getFullYear()} Angling Master. Sva prava zadržana.</span><span>Dizajnirano za ribolovce. <i aria-hidden="true" /> Made in Serbia RS</span></Container></div>
  </footer>;
}
function FooterColumn({ title, links }: { title: string; links: readonly (readonly [string, string])[] }) {
  return <div><h3 className="footer-title">{title}</h3><ul>{links.map(([to, label]) => <li key={to}><Link to={to}>{label}</Link></li>)}</ul></div>;
}

function TikTokIcon() {
  return <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 4v9.2a4.2 4.2 0 1 1-3.2-4.08" /><path d="M14 4c.55 2.23 1.92 3.6 4 4" /></svg>;
}
