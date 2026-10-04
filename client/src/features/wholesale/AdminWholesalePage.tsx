import { useEffect, useState, type FormEvent } from "react";
import { api } from "@/services/api";
import { authErrorMessage } from "@/features/auth/auth.service";
import type { WholesaleAccount } from "./wholesale.types";

type Account = WholesaleAccount & { email: string; name: string; lastname: string; userActive: boolean; invitationPending: boolean };
const empty = { email: "", name: "", lastname: "", companyName: "", pib: "", registrationNumber: "", address: "", city: "", postalCode: "", phone: "", shippingCost: "0.00" };
const fields: Array<[keyof typeof empty, string]> = [["email", "Email naloga"], ["name", "Ime kontakta"], ["lastname", "Prezime kontakta"], ["companyName", "Naziv firme"], ["pib", "PIB (9 cifara)"], ["registrationNumber", "Matični broj (8 cifara)"], ["address", "Adresa firme"], ["city", "Grad"], ["postalCode", "Poštanski broj"], ["phone", "Telefon"], ["shippingCost", "Dogovorena dostava po porudžbini (RSD)"]];
export function AdminWholesalePage() {
  const [accounts, setAccounts] = useState<Account[]>([]), [form, setForm] = useState(empty);
  const [editingUserId, setEditingUserId] = useState<number | null>(null);
  const [page, setPage] = useState(1), [refresh, setRefresh] = useState(0);
  const [error, setError] = useState(""), [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false), [loading, setLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController(); setLoading(true);
    api.get<{ accounts: Account[] }>("/admin/b2b/accounts", { params: { page }, signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setAccounts(data.accounts); })
      .catch(e => { if (!controller.signal.aborted) setError(authErrorMessage(e)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [page, refresh]);
  async function submit(e: FormEvent) {
    e.preventDefault(); if (busy) return; setBusy(true); setError(""); setMessage("");
    try {
      const payload = { ...form, shippingCost: form.shippingCost.replace(",", ".") };
      if (editingUserId !== null) {
        const { data } = await api.put<{ invitationSent: boolean }>(`/admin/b2b/accounts/${editingUserId}`, payload);
        setMessage(data.invitationSent ? "Podaci istog naloga su izmenjeni. Novi poziv za aktivaciju je stavljen u red za slanje na novi email; prethodni link više ne važi." : "Podaci istog B2B naloga su izmenjeni. Korisnik zadržava postojeću lozinku.");
      } else {
        const { data } = await api.post<{ created: boolean }>("/admin/b2b/accounts", payload);
        setMessage(data.created ? "Nalog je napravljen. Email poziv za postavljanje lozinke je stavljen u red za slanje (važi 24 sata)." : "B2B podaci su sačuvani i pristup je odobren. Korisnik zadržava postojeću lozinku.");
      }
      setForm(empty); setEditingUserId(null); setRefresh(r => r + 1);
    } catch (e) { setError(authErrorMessage(e)); } finally { setBusy(false); }
  }
  async function action(fn: () => Promise<unknown>, done: string) {
    if (busy) return; setBusy(true); setError(""); setMessage("");
    try { await fn(); setMessage(done); setRefresh(r => r + 1); }
    catch (e) { setError(authErrorMessage(e)); } finally { setBusy(false); }
  }
  const cls = "mt-1 w-full rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 py-2 text-[var(--admin-text)]";
  return <div className="space-y-6 text-[var(--admin-text)]"><div><h1 className="text-2xl font-black">B2B veleprodaja</h1><p className="mt-2 text-sm text-[var(--admin-muted)]">Prijave stižu na vaš email. Ovde odobravate firmu i kreirate nalog. Cene i pakovanja podešavate u editoru proizvoda, u odeljku „Veleprodaja — B2B“.</p></div>
    {error && <p role="alert" className="rounded-lg border border-rose-500/30 p-3 text-rose-500">{error}</p>}{message && <p role="status" className="rounded-lg border border-brand-500/30 p-3 text-brand-500">{message}</p>}
    <form onSubmit={submit} className="space-y-4 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-5"><h2 className="font-bold">{editingUserId === null ? "Kreiraj / odobri B2B firmu" : "Izmeni podatke B2B naloga"}</h2><p className="text-xs text-[var(--admin-muted)]">{editingUserId === null ? "Za postojeći email odobrava se postojeći nalog." : "Menjate postojeći nalog. Promena emaila šalje novi poziv za aktivaciju na novu adresu."} Iznos dostave je konačan i unapred dogovoren; 0 znači da firmi ne naplaćujete dostavu.</p><div className="grid gap-4 sm:grid-cols-2">{fields.map(([key, label]) => <label key={key} className="text-sm">{label}<input className={cls} type={key === "email" ? "email" : "text"} inputMode={["pib", "registrationNumber", "shippingCost"].includes(key) ? "decimal" : undefined} value={form[key]} disabled={busy} required maxLength={key === "pib" ? 9 : key === "registrationNumber" ? 8 : key === "companyName" ? 160 : key === "address" ? 255 : undefined} onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))} /></label>)}</div><button disabled={busy} className="rounded-lg bg-brand-500 px-4 py-3 font-bold text-white disabled:opacity-50">{busy ? "Čuvanje…" : editingUserId === null ? "Odobri i sačuvaj nalog" : "Sačuvaj izmene"}</button>{editingUserId !== null && <button type="button" disabled={busy} onClick={() => { setEditingUserId(null); setForm(empty); setError(""); setMessage(""); }} className="ml-3 text-sm text-brand-500">Otkaži izmenu</button>}</form>
    <section className="space-y-3 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-5"><h2 className="font-bold">Odobrene firme</h2>{loading ? <p role="status">Učitavanje…</p> : accounts.length ? accounts.map(a => <article key={a.userId} className="flex flex-wrap items-start justify-between gap-3 border-t border-[var(--admin-border)] py-4"><div><strong>{a.companyName}</strong><p className="text-sm">{a.email} · PIB {a.pib}</p><p className="text-xs">{a.active ? "B2B aktivan" : "B2B deaktiviran"}{!a.userActive ? " · Korisnički nalog deaktiviran" : ""} · Dostava {a.shippingCost} RSD{a.invitationPending ? " · Čeka aktivaciju" : ""}</p></div><div className="flex flex-wrap gap-3 text-xs"><button type="button" disabled={busy} onClick={() => { setEditingUserId(a.userId); setError(""); setMessage(""); setForm(Object.fromEntries(Object.keys(empty).map(k => [k, a[k as keyof Account]])) as typeof empty); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="text-brand-500">Izmeni podatke</button><button type="button" disabled={busy} onClick={() => action(() => api.patch(`/admin/b2b/accounts/${a.userId}`, { active: !a.active }), "B2B status je promenjen.")} className="text-brand-500">{a.active ? "Deaktiviraj B2B" : "Aktiviraj B2B"}</button>{a.invitationPending && a.active && <button type="button" disabled={busy} onClick={() => action(() => api.post(`/admin/b2b/accounts/${a.userId}/invite`, {}), "Novi poziv je stavljen u red za slanje. Prethodni link više ne važi.")} className="text-brand-500">Pošalji novi poziv</button>}</div></article>) : <p>Nema B2B firmi na ovoj stranici.</p>}<div className="flex gap-4"><button type="button" disabled={page === 1 || loading} onClick={() => setPage(p => p - 1)}>Prethodna</button><span>Strana {page}</span><button type="button" disabled={accounts.length < 50 || loading} onClick={() => setPage(p => p + 1)}>Sledeća</button></div></section>
  </div>;
}
