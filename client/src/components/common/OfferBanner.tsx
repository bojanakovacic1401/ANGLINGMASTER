import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import fishingPhoto from "@/assets/lifestyle/auth.webp";

/** Promotes the real catalog. No discount is shown without a priced promotion. */
export function OfferBanner() {
  return <section id="ponuda" className="offer-banner" aria-label="Angling Master ponuda">
    <img src={fishingPhoto} alt="" aria-hidden="true" loading="lazy" />
    <div><p className="section-eyebrow">Iz naše ponude</p><h2 className="font-brand">Spremni za <span>bolji ulov.</span></h2><p>Odaberi mamce i prihranu za svoj način ribolova.</p></div>
    <Link to="/proizvodi" className="store-primary-link">Pogledaj ponudu <ArrowRight size={16} /></Link>
  </section>;
}
