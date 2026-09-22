import { CheckCircle2, XCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Container } from "@/components/layout/Container";
import { confirmEmailChange } from "@/features/auth/account.service";

export function ConfirmEmailChangePage() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [state, setState] = useState<"loading" | "success" | "error">("loading");

  useEffect(() => {
    if (!token) {
      setState("error");
      return;
    }
    confirmEmailChange(token).then(() => setState("success")).catch(() => setState("error"));
  }, [token]);

  return (
    <Container className="py-16 sm:py-24">
      <div className="brand-pattern mx-auto max-w-xl rounded-[28px] border border-[var(--border)] bg-[var(--surface)] p-8 text-center shadow-soft dark:shadow-soft-dark sm:p-10">
        {state === "loading" ? (
          <>
            <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-[var(--border)] border-t-brand-500" />
            <h1 className="font-brand mt-6 text-3xl text-[var(--text)]">Potvrđujemo novu email adresu...</h1>
          </>
        ) : state === "success" ? (
          <>
            <CheckCircle2 className="mx-auto text-emerald-500" size={46} />
            <h1 className="font-brand mt-5 text-3xl text-[var(--text)]">Email adresa je promenjena</h1>
            <p className="mt-3 text-sm leading-6 text-[var(--text-muted)]">Zbog bezbednosti su prethodne sesije opozvane. Prijavi se ponovo novom email adresom.</p>
            <Link to="/prijava" className="mt-7 inline-flex h-11 items-center rounded-xl bg-brand-500 px-6 text-sm font-bold text-white hover:bg-brand-600">Idi na prijavu</Link>
          </>
        ) : (
          <>
            <XCircle className="mx-auto text-rose-500" size={46} />
            <h1 className="font-brand mt-5 text-3xl text-[var(--text)]">Link nije važeći</h1>
            <p className="mt-3 text-sm leading-6 text-[var(--text-muted)]">Link je istekao, već je iskorišćen ili nije ispravan.</p>
            <Link to="/nalog/detalji" className="mt-7 inline-flex h-11 items-center rounded-xl border border-[var(--border)] px-6 text-sm font-bold text-[var(--text)] hover:border-brand-500">Detalji naloga</Link>
          </>
        )}
      </div>
    </Container>
  );
}
