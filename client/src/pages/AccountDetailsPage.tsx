import { Check, Copy, ShieldCheck, Smartphone } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Container } from "@/components/layout/Container";
import { PageHero } from "@/components/layout/PageHero";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import {
  accountErrorMessage,
  beginMfa,
  confirmMfa,
  getProfileForAccount,
  type MfaSetupResponse,
  regenerateMfaRecoveryCodes,
  updateProfile,
} from "@/features/auth/account.service";
import { useAuthStore } from "@/features/auth/auth.store";

export function AccountDetailsPage() {
  const navigate = useNavigate();
  const { hash } = useLocation();
  const [searchParams] = useSearchParams();
  const mfaRequired = searchParams.get("mfa") === "required";
  const storedUser = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const accountId = storedUser?.id ?? null;
  const [name, setName] = useState(storedUser?.name ?? "");
  const [lastname, setLastname] = useState(storedUser?.lastname ?? "");
  const [username, setUsername] = useState(storedUser?.username ?? "");
  const [avatarUrl, setAvatarUrl] = useState(storedUser?.avatarUrl ?? "");
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [profileState, setProfileState] = useState<"loading" | "ready" | "error">("loading");
  const [profileAttempt, setProfileAttempt] = useState(0);
  const dirtyFields = useRef(new Set<string>());
  const profileAccount = useRef<number | null | undefined>(undefined);
  const profileReady = useRef(false);

  const [mfaPassword, setMfaPassword] = useState("");
  const [mfaSetup, setMfaSetup] = useState<MfaSetupResponse | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [mfaLoading, setMfaLoading] = useState(false);
  const [mfaError, setMfaError] = useState<string | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [showRecoveryRegeneration, setShowRecoveryRegeneration] = useState(false);
  const [recoveryPassword, setRecoveryPassword] = useState("");
  const [recoveryMfaCode, setRecoveryMfaCode] = useState("");
  const [recoveryLoading, setRecoveryLoading] = useState(false);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);
  const [regeneratedCodes, setRegeneratedCodes] = useState<string[]>([]);
  const [copiedRecoveryCodes, setCopiedRecoveryCodes] = useState(false);
  const preserveRecoveryCodesOnLogoutRef = useRef(false);


  useEffect(() => {
    if (!mfaRequired && hash !== "#mfa-setup") return;
    const timer = window.setTimeout(() => {
      document.getElementById("mfa-setup")?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [mfaRequired, hash]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    const accountChanged = profileAccount.current !== accountId;
    profileReady.current = false;
    setProfileState("loading");
    setError(null);
    if (accountChanged) {
      profileAccount.current = accountId;
      dirtyFields.current.clear();
      // Account-bound forms must never survive a login/logout performed in a
      // different tab. Clear both ordinary form state and MFA secrets first.
      setStatus(null);
      setError(null);
      setLoading(false);
      setMfaPassword("");
      setMfaSetup(null);
      setMfaCode("");
      setMfaLoading(false);
      setMfaError(null);
      setCopiedSecret(false);
      setShowRecoveryRegeneration(false);
      setRecoveryPassword("");
      setRecoveryMfaCode("");
      setRecoveryLoading(false);
      setRecoveryError(null);
      setRegeneratedCodes([]);
      setCopiedRecoveryCodes(false);
    }

    if (!accountId || !storedUser) {
      setName("");
      setLastname("");
      setUsername("");
      setAvatarUrl("");

      // confirmMfa intentionally invalidates the current session. Recovery
      // codes are one-time output and must remain visible until the user has
      // saved them; every other logout/account change clears them.
      if (preserveRecoveryCodesOnLogoutRef.current) {
        preserveRecoveryCodesOnLogoutRef.current = false;
        return () => controller.abort();
      }
      setRecoveryCodes([]);
      navigate("/prijava", { replace: true });
      return () => controller.abort();
    }

    preserveRecoveryCodesOnLogoutRef.current = false;
    setRecoveryCodes([]);
    if (accountChanged) {
      setName(storedUser.name);
      setLastname(storedUser.lastname);
      setUsername(storedUser.username);
      setAvatarUrl(storedUser.avatarUrl ?? "");
    }

    const expectedAccountId = accountId;
    void getProfileForAccount(expectedAccountId, controller.signal)
      .then((user) => {
        if (!active || controller.signal.aborted) return;
        if (useAuthStore.getState().user?.id !== expectedAccountId) return;
        setUser(user);
        if (!dirtyFields.current.has("name")) setName(user.name);
        if (!dirtyFields.current.has("lastname")) setLastname(user.lastname);
        if (!dirtyFields.current.has("username")) setUsername(user.username);
        if (!dirtyFields.current.has("avatarUrl")) setAvatarUrl(user.avatarUrl ?? "");
        profileReady.current = true;
        setProfileState("ready");
      })
      .catch((reason) => {
        if (!active || controller.signal.aborted) return;
        if (useAuthStore.getState().user?.id !== expectedAccountId) return;
        setProfileState("error");
        setError(accountErrorMessage(reason));
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [accountId, navigate, setUser, profileAttempt]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (loading || !profileReady.current || profileAccount.current !== accountId) return;
    setLoading(true);
    setError(null);
    setStatus(null);
    const expectedAccountId = accountId;
    if (!expectedAccountId) {
      setLoading(false);
      setError("Nalog je promenjen. Prijavi se ponovo.");
      return;
    }
    try {
      const user = await updateProfile(expectedAccountId, {
        name: name.trim(),
        lastname: lastname.trim(),
        username: username.trim(),
        avatarUrl: avatarUrl.trim() || null,
      });
      if (useAuthStore.getState().user?.id !== expectedAccountId) {
        setError("Nalog je promenjen u drugom tabu. Osveži stranicu i pokušaj ponovo.");
        return;
      }
      setUser(user);
      setName(user.name);
      setLastname(user.lastname);
      setUsername(user.username);
      setAvatarUrl(user.avatarUrl ?? "");
      dirtyFields.current.clear();
      setStatus("Podaci su sačuvani.");
    } catch (reason) {
      if (useAuthStore.getState().user?.id === expectedAccountId) setError(accountErrorMessage(reason));
    } finally {
      if (useAuthStore.getState().user?.id === expectedAccountId) setLoading(false);
    }
  }

  async function startMfa() {
    setMfaError(null);
    setMfaLoading(true);
    const expectedAccountId = accountId;
    if (!expectedAccountId) {
      setMfaLoading(false);
      setMfaError("Nalog je promenjen. Prijavi se ponovo.");
      return;
    }
    try {
      const setup = await beginMfa(expectedAccountId, mfaPassword);
      if (useAuthStore.getState().user?.id !== expectedAccountId) return;
      setMfaSetup(setup);
      setMfaPassword("");
    } catch (reason) {
      setMfaError(accountErrorMessage(reason));
    } finally {
      setMfaLoading(false);
    }
  }


  async function copyMfaSecret() {
    if (!mfaSetup?.secret) return;
    try {
      await navigator.clipboard.writeText(mfaSetup.secret);
      setCopiedSecret(true);
      window.setTimeout(() => setCopiedSecret(false), 1800);
    } catch {
      setMfaError("Kopiranje nije uspelo. Označi secret ručno i kopiraj ga u authenticator aplikaciju.");
    }
  }

  async function finishMfa() {
    setMfaError(null);
    setMfaLoading(true);
    const expectedAccountId = accountId;
    if (!expectedAccountId) {
      setMfaLoading(false);
      setMfaError("Nalog je promenjen. Prijavi se ponovo.");
      return;
    }
    try {
      const result = await confirmMfa(expectedAccountId, mfaCode.trim());
      if (useAuthStore.getState().user?.id !== expectedAccountId) return;
      setRecoveryCodes(result.recoveryCodes);
      preserveRecoveryCodesOnLogoutRef.current = true;
      setUser(null);
    } catch (reason) {
      setMfaError(accountErrorMessage(reason));
    } finally {
      setMfaLoading(false);
    }
  }

  async function regenerateRecoveryCodes() {
    setRecoveryError(null);
    setCopiedRecoveryCodes(false);

    const code = recoveryMfaCode.trim();
    if (!/^\d{6}$/.test(code)) {
      setRecoveryError("Unesi važeći 6-cifreni kod iz authenticator aplikacije.");
      return;
    }

    const expectedAccountId = accountId;
    if (!expectedAccountId) {
      setRecoveryError("Nalog je promenjen. Prijavi se ponovo.");
      return;
    }

    setRecoveryLoading(true);
    try {
      const codes = await regenerateMfaRecoveryCodes(expectedAccountId, {
        password: recoveryPassword,
        code,
      });
      if (useAuthStore.getState().user?.id !== expectedAccountId) return;
      setRegeneratedCodes(codes);
      setRecoveryPassword("");
      setRecoveryMfaCode("");
    } catch (reason) {
      setRecoveryError(accountErrorMessage(reason));
    } finally {
      setRecoveryLoading(false);
    }
  }

  async function copyRecoveryCodes() {
    if (!regeneratedCodes.length) return;
    try {
      await navigator.clipboard.writeText(regeneratedCodes.join("\n"));
      setCopiedRecoveryCodes(true);
      window.setTimeout(() => setCopiedRecoveryCodes(false), 1800);
    } catch {
      setRecoveryError("Kopiranje nije uspelo. Kopiraj recovery kodove ručno i sačuvaj ih na sigurnom mestu.");
    }
  }

  return (
    <>
      <PageHero title="Detalji naloga" description="Podaci se čuvaju direktno na tvom korisničkom nalogu." />
      <Container className="space-y-6 py-10 sm:py-12">
        {mfaRequired && storedUser?.role === "admin" && !storedUser.mfaEnabled ? (
          <div className="mx-auto max-w-3xl rounded-[6px] border border-brand-500/30 bg-brand-500/10 p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-500 text-white"><ShieldCheck size={22} /></span>
              <div>
                <h2 className="text-lg font-black text-[var(--text)]">Još jedan korak do admin panela</h2>
                <p className="mt-1 text-sm leading-6 text-[var(--text-muted)]">
                  Tvoj nalog već ima admin ulogu. Backend samo zahteva da prvo uključiš MFA. Unesi lozinku ispod, poveži authenticator aplikaciju, potvrdi 6-cifreni kod i zatim se prijavi ponovo.
                </p>
              </div>
            </div>
          </div>
        ) : null}

        <form onSubmit={submit} className="mx-auto max-w-3xl rounded-[6px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-soft dark:shadow-soft-dark sm:p-8">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Ime" value={name} disabled={loading} onChange={(e) => { dirtyFields.current.add("name"); setName(e.target.value); }} required />
            <Input label="Prezime" value={lastname} disabled={loading} onChange={(e) => { dirtyFields.current.add("lastname"); setLastname(e.target.value); }} required />
            <Input label="Korisničko ime" value={username} disabled={loading} onChange={(e) => { dirtyFields.current.add("username"); setUsername(e.target.value); }} required />
            <Input label="Avatar URL" type="url" value={avatarUrl} disabled={loading} onChange={(e) => { dirtyFields.current.add("avatarUrl"); setAvatarUrl(e.target.value); }} placeholder="https://..." />
          </div>
          <div className="mt-5 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-4 py-3 text-sm text-[var(--text-muted)]">
            Email se zbog bezbednosti menja posebnim email-confirmation flow-om. Trenutni email:{" "}
            <strong className="text-[var(--text)]">{storedUser?.email ?? "—"}</strong>
          </div>
          {status ? <p className="mt-4 text-sm font-semibold text-emerald-500">{status}</p> : null}
          {error ? <p className="mt-4 text-sm font-semibold text-rose-500">{error}</p> : null}
          {profileState === "loading" ? <p role="status" className="mt-4 text-sm">Učitavanje profila...</p> : null}
          {profileState === "error" ? <button type="button" onClick={() => setProfileAttempt(n => n + 1)} className="mt-3 text-sm font-bold text-brand-500">Pokušaj ponovo</button> : null}
          <div className="mt-6 flex flex-wrap gap-3">
            <Button type="submit" disabled={loading || profileState !== "ready"}>{loading ? "Čuvanje..." : "Sačuvaj izmene"}</Button>
            <Link to="/nalog" className="inline-flex h-11 items-center rounded-xl border border-[var(--border)] px-5 text-sm font-bold text-[var(--text)]">Nazad na nalog</Link>
          </div>
        </form>

        <section id="mfa-setup" className={`mx-auto max-w-3xl rounded-[6px] border bg-[var(--surface)] p-6 shadow-soft dark:shadow-soft-dark sm:p-8 ${mfaRequired && !storedUser?.mfaEnabled ? "border-brand-500 ring-4 ring-brand-500/10" : "border-[var(--border)]"}`}>
          <div className="flex items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-500/10 text-brand-500"><ShieldCheck size={22} /></span>
            <div>
              <h2 className="font-brand text-2xl text-[var(--text)]">Dvofaktorska zaštita (MFA)</h2>
              <p className="mt-1 text-sm leading-6 text-[var(--text-muted)]">
                Admin nalog na tvom backendu mora imati uključen MFA. Za običan nalog je opciono.
              </p>
            </div>
          </div>

          {storedUser?.mfaEnabled ? (
            <div className="mt-6 space-y-4">
              <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                MFA je uključen na ovom nalogu.
              </div>

              {regeneratedCodes.length ? (
                <div className="rounded-2xl border border-amber-500/25 bg-amber-500/10 p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-bold text-[var(--text)]">Novi recovery kodovi</p>
                      <p className="mt-1 text-sm leading-6 text-[var(--text-muted)]">
                        Stari recovery kodovi su poništeni. Ovi kodovi se prikazuju samo sada — svaki može da se iskoristi jednom. Sačuvaj ih na sigurnom mestu.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={copyRecoveryCodes}
                      className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-bold text-[var(--text)] transition hover:border-brand-500 hover:text-brand-500"
                    >
                      {copiedRecoveryCodes ? <Check size={15} /> : <Copy size={15} />}
                      {copiedRecoveryCodes ? "Kopirano" : "Kopiraj sve"}
                    </button>
                  </div>
                  <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    {regeneratedCodes.map((code) => (
                      <code key={code} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm font-bold tracking-wide text-[var(--text)]">
                        {code}
                      </code>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="max-w-xl">
                      <p className="font-bold text-[var(--text)]">Recovery kodovi</p>
                      <p className="mt-1 text-sm leading-6 text-[var(--text-muted)]">
                        Ako su ti rezervni kodovi pri kraju ili više nisu bezbedni, generiši novi set. Kada novi set uspešno nastane, svi prethodni recovery kodovi prestaju da važe.
                      </p>
                    </div>
                    {!showRecoveryRegeneration ? (
                      <Button type="button" onClick={() => { setShowRecoveryRegeneration(true); setRecoveryError(null); }}>
                        Generiši nove recovery kodove
                      </Button>
                    ) : null}
                  </div>

                  {showRecoveryRegeneration ? (
                    <div className="mt-5 border-t border-[var(--border)] pt-5">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Input
                          label="Trenutna lozinka"
                          type="password"
                          value={recoveryPassword}
                          onChange={(e) => setRecoveryPassword(e.target.value)}
                          autoComplete="current-password"
                          placeholder="Unesi lozinku"
                        />
                        <Input
                          label="6-cifreni MFA kod"
                          value={recoveryMfaCode}
                          onChange={(e) => setRecoveryMfaCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          placeholder="123456"
                        />
                      </div>
                      <p className="mt-3 text-xs leading-5 text-[var(--text-muted)]">
                        Koristi trenutni kod iz Authenticator aplikacije. Novi recovery kodovi neće biti napravljeni ako lozinka ili MFA kod nisu ispravni.
                      </p>
                      {recoveryError ? <p className="mt-3 text-sm font-semibold text-rose-500">{recoveryError}</p> : null}
                      <div className="mt-4 flex flex-wrap gap-3">
                        <Button
                          type="button"
                          onClick={regenerateRecoveryCodes}
                          disabled={recoveryLoading || !recoveryPassword || recoveryMfaCode.length !== 6}
                        >
                          {recoveryLoading ? "Generisanje..." : "Potvrdi i generiši nove kodove"}
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => {
                            setShowRecoveryRegeneration(false);
                            setRecoveryPassword("");
                            setRecoveryMfaCode("");
                            setRecoveryError(null);
                          }}
                          disabled={recoveryLoading}
                        >
                          Otkaži
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          ) : recoveryCodes.length ? (
            <div className="mt-6 space-y-4">
              <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 px-4 py-3 text-sm text-[var(--text)]">
                MFA je potvrđen. Backend je odjavio trenutnu sesiju. Sačuvaj recovery kodove pre ponovne prijave.
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {recoveryCodes.map((code) => <code key={code} className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-sm text-[var(--text)]">{code}</code>)}
              </div>
              <Link to="/prijava" className="inline-flex h-11 items-center rounded-xl bg-brand-500 px-5 text-sm font-bold text-white hover:bg-brand-600">Prijavi se ponovo</Link>
            </div>
          ) : !mfaSetup ? (
            <div className="mt-6 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
              <Input label="Potvrdi lozinku" type="password" value={mfaPassword} onChange={(e) => setMfaPassword(e.target.value)} placeholder="Trenutna lozinka" />
              <Button type="button" onClick={startMfa} disabled={mfaLoading || !mfaPassword} className="sm:min-w-[160px]">
                {mfaLoading ? "Pokretanje..." : "Uključi MFA"}
              </Button>
            </div>
          ) : (
            <div className="mt-6 space-y-4">
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-4 text-sm text-[var(--text-muted)]">
                <div className="flex items-start gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-500/10 text-brand-500"><Smartphone size={18} /></span>
                  <div>
                    <p className="font-bold text-[var(--text)]">Poveži authenticator ručno</p>
                    <p className="mt-1 leading-6">Dugme „Otvori u authenticator aplikaciji“ često ne radi iz desktop browsera. Otvori Google Authenticator, Microsoft Authenticator ili sličnu aplikaciju na telefonu i izaberi <strong className="text-[var(--text)]">+ → Enter setup key / Unesi ključ</strong>.</p>
                  </div>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-[150px_1fr] sm:items-center">
                  <span className="font-semibold text-[var(--text-muted)]">Naziv naloga</span>
                  <span className="font-bold text-[var(--text)]">Angling Master</span>
                  <span className="font-semibold text-[var(--text-muted)]">Tip ključa</span>
                  <span className="font-bold text-[var(--text)]">Time based / TOTP</span>
                  <span className="font-semibold text-[var(--text-muted)]">Setup key</span>
                  <div className="flex min-w-0 items-center gap-2">
                    <code className="min-w-0 flex-1 break-all rounded-lg bg-[var(--surface)] px-3 py-2 font-bold text-[var(--text)]">{mfaSetup.secret}</code>
                    <button type="button" onClick={copyMfaSecret} className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-bold text-[var(--text)] transition hover:border-brand-500 hover:text-brand-500">
                      {copiedSecret ? <Check size={15} /> : <Copy size={15} />}
                      {copiedSecret ? "Kopirano" : "Kopiraj"}
                    </button>
                  </div>
                </div>

                <div className="mt-4 rounded-lg border border-brand-500/20 bg-brand-500/8 px-3 py-3 leading-6 text-[var(--text-muted)]">
                  Nakon što dodaš ključ u aplikaciju, ona će prikazati 6-cifreni kod koji se menja otprilike na 30 sekundi. Taj kod unesi ispod i klikni <strong className="text-[var(--text)]">Potvrdi MFA</strong>.
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
                <Input label="6-cifreni kod" value={mfaCode} onChange={(e) => setMfaCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" placeholder="123456" />
                <Button type="button" onClick={finishMfa} disabled={mfaLoading || !mfaCode.trim()} className="sm:min-w-[160px]">
                  {mfaLoading ? "Provera..." : "Potvrdi MFA"}
                </Button>
              </div>
            </div>
          )}

          {mfaError ? <p className="mt-4 text-sm font-semibold text-rose-500">{mfaError}</p> : null}
        </section>
      </Container>
    </>
  );
}
