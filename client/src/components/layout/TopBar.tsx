import { MapPin, Phone, Truck } from "lucide-react";
import { Container } from "./Container";

export function TopBar() {
  return (
    <div className="border-b border-[var(--border)] bg-[var(--surface-2)] text-xs text-[var(--text-muted)]">
      <Container className="flex min-h-9 items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Truck size={15} className="text-brand-500" />
          <span><strong className="font-semibold text-brand-500">Besplatna dostava</strong> za porudžbine preko 5.000 RSD</span>
        </div>
        <div className="hidden items-center gap-8 md:flex">
          <span className="flex items-center gap-2"><Phone size={14} className="text-brand-500" /> +381 60 123 45 67</span>
          <span className="flex items-center gap-2"><MapPin size={14} className="text-brand-500" /> Beograd, Srbija</span>
        </div>
      </Container>
    </div>
  );
}
