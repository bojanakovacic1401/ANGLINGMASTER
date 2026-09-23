import { useRef, useState, type FormEvent } from "react";
import { isAxiosError } from "axios";
import { ArrowRight, CheckCircle2, Loader2, Mail, MessageSquare, Phone, Send } from "lucide-react";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { api } from "@/services/api";

export function ContactForm() {
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{kind: "success" | "error"; text: string} | null>(null);
  const inFlight = useRef(false);
  const lastAttempt = useRef<{body: string; key: string} | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const payload = {
      name: String(data.get("name") ?? "").trim(),
      email: String(data.get("email") ?? "").trim(),
      phone: String(data.get("phone") ?? "").trim(),
      message: String(data.get("message") ?? "").trim(),
      website: String(data.get("website") ?? ""),
    };
    if (payload.name.length < 2 || payload.message.length < 10) {
      setFeedback({kind: "error", text: "Unesite ime (najmanje 2 znaka) i poruku (najmanje 10 znakova)."});
      return;
    }
    inFlight.current = true;
    setBusy(true);
    setFeedback(null);
    try {
      const body = JSON.stringify(payload);
      if (lastAttempt.current?.body !== body) lastAttempt.current = {body, key: `contact-${crypto.randomUUID()}`};
      await api.post("/contact", payload, {headers: {"Idempotency-Key": lastAttempt.current.key}, timeout: 15000});
      setFeedback({kind: "success", text: "Poruka je primljena. Odgovorićemo vam u najkraćem mogućem roku."});
      form.reset();
      lastAttempt.current = null;
    } catch (error) {
      const status = isAxiosError(error) ? error.response?.status : undefined;
      const text = status === 429
        ? "Poslali ste previše zahteva. Pokušajte ponovo za 15 minuta."
        : status === 400
          ? "Proverite ime, email, telefon i poruku. Poruka može imati od 10 do 5.000 znakova."
          : status === 503
            ? "Kontakt forma trenutno nije dostupna. Pišite nam direktno na email ili pokušajte kasnije."
            : "Slanje nije potvrđeno. Proverite vezu i pokušajte ponovo. Uneti podaci su sačuvani u formi.";
      setFeedback({kind: "error", text});
    } finally { inFlight.current = false; setBusy(false); }
  }

  return (
    <section className="contact-form-card mt-6 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8" aria-labelledby="contact-form-title">
      <p className="text-xs font-black uppercase tracking-[0.22em] text-brand-500">Pošaljite nam poruku</p>
      <h2 id="contact-form-title" className="font-brand mt-2 text-3xl text-[var(--text)] sm:text-4xl">Kontakt forma</h2>
      <p className="mt-4 text-sm leading-7 text-[var(--text-muted)]">Popunite formu ispod i naš tim će vam odgovoriti u najkraćem mogućem roku.</p>
      <form onSubmit={submit} className="mt-7" aria-busy={busy}>
        <fieldset disabled={busy} className="min-w-0 space-y-5">
          <legend className="sr-only">Podaci za kontakt i poruka</legend>
          <Input id="contact-name" name="name" label="Ime i prezime" autoComplete="name" placeholder="Unesite vaše ime..." required minLength={2} maxLength={120} icon={<MessageSquare size={17} />} />
          <Input id="contact-email" name="email" type="email" label="Email adresa" autoComplete="email" placeholder="Unesite vašu email adresu..." required maxLength={254} icon={<Mail size={17} />} />
          <Input id="contact-phone" name="phone" type="tel" label="Telefon" autoComplete="tel" placeholder="Unesite vaš broj telefona..." maxLength={30} icon={<Phone size={17} />} />
          <label className="block" htmlFor="contact-message">
            <span className="mb-2 block text-sm font-semibold text-[var(--text)]">Poruka <span className="text-brand-500">*</span></span>
            <span className="flex gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/10">
              <MessageSquare size={17} className="mt-0.5 shrink-0 text-[var(--text-muted)]" />
              <textarea id="contact-message" name="message" required minLength={10} maxLength={5000} rows={6} placeholder="Napišite vašu poruku..." className="min-w-0 flex-1 resize-y bg-transparent text-sm leading-6 text-[var(--text)] outline-none placeholder:text-[var(--text-muted)]" />
            </span>
          </label>
          <div className="hidden" aria-hidden="true">
            <label htmlFor="contact-website">Website</label>
            <input id="contact-website" name="website" type="text" tabIndex={-1} autoComplete="off" maxLength={200} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Button type="submit" disabled={busy} className="gap-3 px-7 font-bold">
              {busy ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
              {busy ? "Slanje..." : "Pošalji poruku"}<ArrowRight size={18} />
            </Button>
            <p className="text-xs text-[var(--text-muted)]"><span className="text-brand-500">*</span> Obavezna polja</p>
          </div>
        </fieldset>
        {feedback && <div role={feedback.kind === "error" ? "alert" : "status"} className={`mt-5 flex items-start gap-2 rounded-lg border p-4 text-sm ${feedback.kind === "success" ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300" : "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-300"}`}>
          {feedback.kind === "success" && <CheckCircle2 size={18} className="shrink-0" />}<span>{feedback.text}</span>
        </div>}
      </form>
    </section>
  );
}
