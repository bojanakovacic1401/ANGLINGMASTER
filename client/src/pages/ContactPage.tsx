import { Mail, MapPin, Phone, Store } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { PageHero } from "@/components/layout/PageHero";
import genericHero from "@/assets/lifestyle/generic-hero.webp";

export function ContactPage() {
  return (
    <>
      <PageHero title="Kontakt" description="Tu smo za pitanja o proizvodima, porudžbinama, isporuci i reklamacijama." backgroundImage={genericHero} />
      <Container className="py-10 sm:py-12 lg:py-14">
        <div className="grid gap-6 lg:grid-cols-[1.05fr_.95fr]">
          <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-brand-500">Angling Master</p>
            <h2 className="font-brand mt-2 text-3xl text-[var(--text)] sm:text-4xl">Kontaktirajte nas</h2>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-[var(--text-muted)]">
              Za pitanja u vezi sa porudžbinama, isporukom, reklamacijama, povratom robe ili proizvodima, pišite nam ili pozovite jedan od naših maloprodajnih objekata.
            </p>

            <div className="mt-7 grid gap-3 sm:grid-cols-2">
              <ContactItem icon={<Mail size={19} />} label="E-mail" value="office@anglingmaster.rs" href="mailto:office@anglingmaster.rs" />
              <ContactItem icon={<Phone size={19} />} label="Bogojevo" value="069/30-222-35" href="tel:+381693022235" />
              <ContactItem icon={<Phone size={19} />} label="Apatin" value="069/30-22-115" href="tel:+381693022115" />
              <ContactItem icon={<Store size={19} />} label="Prodajni objekti" value="Bogojevo i Apatin" />
            </div>
          </section>

          <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
            <h2 className="font-brand text-3xl text-[var(--text)]">Lokacije</h2>
            <div className="mt-6 space-y-5">
              <Location title="Maloprodajni objekat Bogojevo" address="Petefi Šandora 2, Bogojevo" />
              <Location title="Maloprodajni objekat Apatin" address="Dunavska obala 45, Apatin (Marina)" />
            </div>
            <div className="mt-7 border-t border-[var(--border)] pt-6 text-sm leading-7 text-[var(--text-muted)]">
              <p><strong className="text-[var(--text)]">Sedište:</strong> BEM APO 13, 25245 Bogojevo, Republika Srbija</p>
              <p><strong className="text-[var(--text)]">PIB:</strong> 103915932</p>
              <p><strong className="text-[var(--text)]">Matični broj:</strong> 57082020</p>
            </div>
          </section>
        </div>
      </Container>
    </>
  );
}

function ContactItem({ icon, label, value, href }: { icon: React.ReactNode; label: string; value: string; href?: string }) {
  const content = (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-4 transition hover:border-brand-500/60">
      <div className="mb-2 flex items-center gap-2 text-brand-500">{icon}<span className="text-xs font-bold uppercase tracking-[0.14em]">{label}</span></div>
      <p className="text-sm font-bold text-[var(--text)]">{value}</p>
    </div>
  );
  return href ? <a href={href}>{content}</a> : content;
}

function Location({ title, address }: { title: string; address: string }) {
  return (
    <div className="flex gap-3">
      <MapPin size={20} className="mt-0.5 shrink-0 text-brand-500" />
      <div>
        <h3 className="font-bold text-[var(--text)]">{title}</h3>
        <p className="mt-1 text-sm text-[var(--text-muted)]">{address}</p>
      </div>
    </div>
  );
}
