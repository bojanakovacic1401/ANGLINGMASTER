import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Container } from "@/components/layout/Container";
import { Input } from "@/components/ui/Input";
import { api } from "@/services/api";
import { authErrorMessage } from "@/features/auth/auth.service";
export function WholesaleActivationPage() {
  const [params] = useSearchParams(); const token = params.get("token") ?? "";
  const [password, setPassword] = useState(""), [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false), [done, setDone] = useState(false), [error, setError] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault(); if (busy) return; setError("");
    if (password !== confirm) { setError("Lozinke se ne poklapaju."); return; }
    setBusy(true);
    try { await api.post("/b2b/activate", { token, password }); setDone(true); }
    catch (e) { setError(authErrorMessage(e)); } finally { setBusy(false); }
  }
  return <Container className="max-w-xl py-12"><h1 className="font-brand text-3xl">Aktivacija veleprodajnog naloga</h1>{done ? <div className="mt-6"><p>Lozinka je postavljena i email potvrđen. Prijavite se da vidite B2B cene.</p><Link to="/prijava" className="mt-4 inline-block font-bold text-brand-500">Prijavi se</Link></div> : <form onSubmit={submit} className="mt-6 space-y-4"><p>Postavite svoju lozinku od 12 do 128 karaktera. Poziv važi 24 sata i može da se koristi jednom.</p><Input label="Nova lozinka" type="password" autoComplete="new-password" minLength={12} maxLength={128} required value={password} onChange={e => setPassword(e.target.value)} /><Input label="Ponovite lozinku" type="password" autoComplete="new-password" minLength={12} maxLength={128} required value={confirm} onChange={e => setConfirm(e.target.value)} />{error && <p role="alert" className="text-rose-500">{error}</p>}<button disabled={busy || !token} className="rounded-lg bg-brand-500 px-5 py-3 font-bold text-white disabled:opacity-40">{busy ? "Aktivacija…" : "Postavi lozinku"}</button><p className="text-xs">Za novi poziv kontaktirajte office@anglingmaster.rs.</p></form>}</Container>;
}
