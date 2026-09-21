import { MapPin, Phone, Truck } from "lucide-react";
import { Container } from "./Container";

export function TopBar() {
  return (
    <div className="border-b border-[var(--border)] bg-[var(--surface-2)] text-[11px] text-[var(--text-muted)] sm:text-xs">
      <Container className="flex min-h-9 items-center justify-between gap-4 py-1.5">
        <div className="flex min-w-0 items-center gap-2">
          <Truck size={15} strokeWidth={2.2} className="shrink-0 text-brand-500" />
          <span className="truncate sm:whitespace-normal">
            <strong className="font-semibold text-brand-500">Besplatna dostava</strong>{" "}
            <span className="hidden sm:inline">za porudžbine </span>preko 5.000 RSD
          </span>
        </div>

        <div className="hidden items-center gap-8 md:flex">
          <a href="tel:+381601234567" className="flex items-center gap-2 transition hover:text-brand-500">
            <Phone size={14} strokeWidth={2.2} className="text-brand-500" />
            +381 60 123 45 67
          </a>
          <span className="flex items-center gap-2">
            <MapPin size={14} strokeWidth={2.2} className="text-brand-500" />
            Beograd, Srbija
          </span>
        </div>
      </Container>
    </div>
  );
}
