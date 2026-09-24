import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Mail, MapPin, Phone, Store } from "lucide-react";
import { ContactForm } from "@/features/contact/ContactForm";
import { Container } from "@/components/layout/Container";
import { PageHero } from "@/components/layout/PageHero";
import contactHeroDark from "@/assets/lifestyle/contact-hero-dark.png";
import contactHeroLight from "@/assets/lifestyle/contact-hero-light.png";

const mapQuery = encodeURIComponent("Petefi Šandora 2, Bogojevo, Srbija");
export function ContactPage() {
  const [showMap, setShowMap] = useState(false);
  return <div className="contact-page">
    <PageHero
      eyebrow="Tu smo za vas"
      title="Kontaktirajte nas"
      description="Imate pitanje? Naš tim je tu da vam pomogne."
      backgroundImageLight={contactHeroLight}
      backgroundImageDark={contactHeroDark}
    />
    <Container className="contact-content">
      <div className="contact-info-grid">
        <ContactItem icon={<Phone />} label="Telefon — Bogojevo" value="069/30-222-35" href="tel:+381693022235" />
        <ContactItem icon={<Mail />} label="Email adresa" value="office@anglingmaster.rs" href="mailto:office@anglingmaster.rs" />
        <ContactItem icon={<Phone />} label="Telefon — Apatin" value="069/30-22-115" href="tel:+381693022115" />
        <ContactItem icon={<Store />} label="Prodajni objekti" value="Bogojevo i Apatin" href="#lokacije" />
      </div>
      <div className="contact-main-grid">
        <ContactForm />
        <div className="contact-location-column">
          <section id="lokacije" className="location-panel">
            <p className="section-eyebrow">Posetite nas</p>
            <h2 className="font-brand">Naše lokacije</h2>
            <div className="contact-map">
              {showMap ? <iframe title="Mapa: Petefi Šandora 2, Bogojevo" src={`https://maps.google.com/maps?q=${mapQuery}&output=embed`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" /> : <div className="contact-map-placeholder"><MapPin size={38} /><strong>Pronađite nas u Bogojevu</strong><span>Petefi Šandora 2, Bogojevo</span><button type="button" onClick={() => setShowMap(true)} className="store-secondary-link">Prikaži mapu <ArrowRight size={15} /></button></div>}
            </div>
            <Location title="Maloprodajni objekat Bogojevo" address="Petefi Šandora 2, Bogojevo" />
            <Location title="Maloprodajni objekat Apatin" address="Dunavska obala 45, Apatin (Marina)" />
          </section>
          <section className="contact-help">
            <h2 className="font-brand">Kako možemo da pomognemo?</h2>
            <p>Informacije o kupovini, isporuci i načinu plaćanja na jednom mestu.</p>
            <Link to="/pravila-i-obrasci/uslovi-online-kupovine" className="store-primary-link">Pravila i obrasci <ArrowRight size={16} /></Link>
          </section>
        </div>
      </div>
      <div className="contact-company"><span><strong>Sedište:</strong> BEM APO 13, 25245 Bogojevo, Republika Srbija</span><span><strong>PIB:</strong> 103915932</span><span><strong>Matični broj:</strong> 57082020</span></div>
    </Container>
  </div>;
}
function ContactItem({ icon, label, value, href }: { icon: React.ReactNode; label: string; value: string; href: string }) {
  return <a className="contact-info-card" href={href}>{icon}<div><h2>{label}</h2><p>{value}</p></div></a>;
}
function Location({ title, address }: { title: string; address: string }) {
  return <a className="contact-location" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address + ", Srbija")}`} target="_blank" rel="noopener noreferrer"><MapPin size={20} /><div><h3>{title}</h3><p>{address}</p><span>Otvori u mapama <ArrowRight size={13} /></span></div></a>;
}
