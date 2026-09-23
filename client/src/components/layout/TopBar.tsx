import { MapPin, Phone, Truck } from "lucide-react";
import { Container } from "./Container";

export function TopBar() {
  return (
    <div className="site-topbar border-b border-[var(--border)] bg-[var(--surface-2)] text-[11px] text-[var(--text-muted)] sm:text-xs">
      <Container className="flex min-h-[34px] items-center justify-between gap-4 py-1.5">
        <div className="flex min-w-0 items-center gap-2">
          <Truck size={15} strokeWidth={2.2} className="shrink-0 text-brand-500" />
          <span className="truncate sm:whitespace-normal">
            <strong className="font-semibold text-brand-500">Besplatna dostava</strong>{" "}
            <span className="hidden sm:inline">za porudžbine </span>od 5.000 RSD
          </span>
        </div>

        <span className="site-topbar-slogan">Proveren kvalitet <span aria-hidden="true">|</span> Sve za moderne ribolovce</span>
        <div className="hidden items-center gap-8 md:flex">
          <a href="tel:+381693022235" className="flex items-center gap-2 transition hover:text-brand-500">
            <Phone size={14} strokeWidth={2.2} className="text-brand-500" />
            069/30-222-35
          </a>
          <span className="flex items-center gap-2">
            <MapPin size={14} strokeWidth={2.2} className="text-brand-500" />
            Bogojevo, Srbija
          </span>
        </div>
      </Container>
    </div>
  );
}
