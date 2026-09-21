import { type FormEvent, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Container } from "@/components/layout/Container";
import { PageHero } from "@/components/layout/PageHero";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { accountErrorMessage, getProfile, updateProfile } from "@/features/auth/account.service";
import { useAuthStore } from "@/features/auth/auth.store";

export function AccountDetailsPage() {
  const navigate = useNavigate();
  const storedUser = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const [name, setName] = useState(storedUser?.name ?? "");
  const [lastname, setLastname] = useState(storedUser?.lastname ?? "");
  const [username, setUsername] = useState(storedUser?.username ?? "");
  const [avatarUrl, setAvatarUrl] = useState(storedUser?.avatarUrl ?? "");
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    getProfile().then((user) => {
      if (!active) return;
      setUser(user); setName(user.name); setLastname(user.lastname); setUsername(user.username); setAvatarUrl(user.avatarUrl ?? "");
    }).catch(() => { if (active && !storedUser) navigate("/prijava"); });
    return () => { active = false; };
  }, [navigate, setUser]);

  async function submit(event: FormEvent) {
    event.preventDefault(); setLoading(true); setError(null); setStatus(null);
    try {
      const user = await updateProfile({ name: name.trim(), lastname: lastname.trim(), username: username.trim(), avatarUrl: avatarUrl.trim() || null });
      setUser(user); setStatus("Podaci su sačuvani.");
    } catch (reason) { setError(accountErrorMessage(reason)); } finally { setLoading(false); }
  }

  return (
    <>
      <PageHero title="Detalji naloga" description="Podaci se čuvaju direktno na tvom korisničkom nalogu." />
      <Container className="py-10 sm:py-12">
        <form onSubmit={submit} className="mx-auto max-w-3xl rounded-[24px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-soft dark:shadow-soft-dark sm:p-8">
          <div className="grid gap-4 sm:grid-cols-2"><Input label="Ime" value={name} onChange={(e) => setName(e.target.value)} required /><Input label="Prezime" value={lastname} onChange={(e) => setLastname(e.target.value)} required /><Input label="Korisničko ime" value={username} onChange={(e) => setUsername(e.target.value)} required /><Input label="Avatar URL" type="url" value={avatarUrl} onChange={(e) => setAvatarUrl(e.target.value)} placeholder="https://..." /></div>
          <div className="mt-5 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-4 py-3 text-sm text-[var(--text-muted)]">Email se zbog bezbednosti menja posebnim email-confirmation flow-om na backendu. Trenutni email: <strong className="text-[var(--text)]">{storedUser?.email ?? "—"}</strong></div>
          {status ? <p className="mt-4 text-sm font-semibold text-emerald-500">{status}</p> : null}{error ? <p className="mt-4 text-sm font-semibold text-rose-500">{error}</p> : null}
          <div className="mt-6 flex flex-wrap gap-3"><Button type="submit" disabled={loading}>{loading ? "Čuvanje..." : "Sačuvaj izmene"}</Button><Link to="/nalog" className="inline-flex h-11 items-center rounded-xl border border-[var(--border)] px-5 text-sm font-bold text-[var(--text)]">Nazad na nalog</Link></div>
        </form>
      </Container>
    </>
  );
}
