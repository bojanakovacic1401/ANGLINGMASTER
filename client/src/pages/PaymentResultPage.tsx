import { CheckCircle2, Clock3, XCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Container } from "@/components/layout/Container";
import { PageHero } from "@/components/layout/PageHero";
import { getPaymentForOrder, type PaymentView } from "@/features/cart/order.service";

export function PaymentResultPage() {
  const orderId = Number(sessionStorage.getItem("angling-master-last-order-id"));
  const [payment, setPayment] = useState<PaymentView | null>(null);
  const [checking, setChecking] = useState(orderId > 0);

  useEffect(() => {
    if (!orderId) return;
    let active = true;
    let attempts = 0;
    let timer: number | undefined;

    const check = async () => {
      attempts += 1;
      try {
        const result = await getPaymentForOrder(orderId);
        if (!active) return;
        setPayment(result);
        if (result?.status === "paid" || result?.status === "failed" || attempts >= 6) {
          setChecking(false);
          return;
        }
      } catch {
        if (attempts >= 3) {
          if (active) setChecking(false);
          return;
        }
      }
      timer = window.setTimeout(check, 2000);
    };

    void check();
    return () => { active = false; if (timer) window.clearTimeout(timer); };
  }, [orderId]);

  const status = payment?.status ?? (checking ? "pending" : "unknown");
  const paid = status === "paid";
  const failed = status === "failed";
  const Icon = paid ? CheckCircle2 : failed ? XCircle : Clock3;

  return (
    <>
      <PageHero title="Rezultat plaćanja" description="Status se proverava preko backend payment zapisa, ne preko same browser povratne stranice." />
      <Container className="py-12 sm:py-16">
        <div className="mx-auto max-w-2xl rounded-[24px] border border-[var(--border)] bg-[var(--surface)] p-8 text-center shadow-soft dark:shadow-soft-dark sm:p-10">
          <Icon size={52} className={`mx-auto ${paid ? "text-emerald-500" : failed ? "text-rose-500" : "text-brand-500"}`} />
          <h1 className="font-brand mt-5 text-4xl text-[var(--text)]">{paid ? "Plaćanje je potvrđeno" : failed ? "Plaćanje nije uspelo" : "Plaćanje se proverava"}</h1>
          <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-[var(--text-muted)]">{paid ? "Backend je primio potvrdu procesora plaćanja." : failed ? "Plaćanje je označeno kao neuspešno. Porudžbinu možeš proveriti u svom nalogu." : "Potvrda kartičnog plaćanja stiže server-to-server. Ako status još nije ažuriran, proveri ponovo kroz porudžbine."}</p>
          {orderId ? <p className="mt-4 text-xs font-bold text-[var(--text-muted)]">Porudžbina #{orderId}</p> : null}
          <div className="mt-7 flex flex-wrap justify-center gap-3"><Link to="/nalog/porudzbine" className="inline-flex h-11 items-center rounded-xl bg-brand-500 px-5 text-sm font-bold text-white">Moje porudžbine</Link><Link to="/proizvodi" className="inline-flex h-11 items-center rounded-xl border border-[var(--border)] px-5 text-sm font-bold text-[var(--text)]">Nazad u prodavnicu</Link></div>
        </div>
      </Container>
    </>
  );
}
