import { Eye, EyeOff, KeyRound, LockKeyhole, Mail, ShieldCheck } from "lucide-react";
import { FormEvent, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Input } from "@/components/ui/Input";
import { AuthShell } from "@/features/auth/components/AuthShell";
import { authErrorMessage, login } from "@/features/auth/auth.service";
import { resendVerification } from "@/features/auth/account.service";
import { useAuthStore } from "@/features/auth/auth.store";

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState(() => localStorage.getItem("angling-master-login-email") ?? "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [needsMfa, setNeedsMfa] = useState(false);
  const [secondFactorMode, setSecondFactorMode] = useState<"email" | "authenticator" | "recovery">("authenticator");
  const [secondFactor, setSecondFactor] = useState("");
  const [needsVerification, setNeedsVerification] = useState(false);
  const [verificationStatus, setVerificationStatus] = useState("");
  const setUser = useAuthStore((state) => state.setUser);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const user = await login({
        email: email.trim(),
        password,
        ...(needsMfa && secondFactor.trim()
          ? secondFactorMode === "recovery"
            ? { recoveryCode: secondFactor.trim() }
            : secondFactorMode === "email"
              ? { emailCode: secondFactor.trim() }
              : { mfaCode: secondFactor.trim() }
          : {}),
      });

      setUser(user);
      if (remember) localStorage.setItem("angling-master-login-email", email.trim());
      else localStorage.removeItem("angling-master-login-email");

      const requested = (location.state as { from?: string } | null)?.from;
      if (user.role === "admin" && !user.mfaEnabled) {
        navigate("/nalog/detalji?mfa=required", { replace: true });
      } else {
        navigate(user.role === "admin" && !requested ? "/admin" : requested || "/nalog", { replace: true });
      }
    } catch (requestError) {
      const message = authErrorMessage(requestError);
      if (message === "ADMIN_EMAIL_CODE_REQUIRED") {
        setNeedsMfa(true);
        setNeedsVerification(false);
        setSecondFactorMode("email");
        setSecondFactor("");
        setError("");
      } else if (/invalid admin email code/i.test(message)) {
        setNeedsMfa(true);
        setSecondFactorMode("email");
        setError("Email kod nije ispravan ili je istekao. Pokušaj ponovo.");
      } else if (/mfa|second factor|recovery code/i.test(message)) {
        setNeedsMfa(true);
        setNeedsVerification(false);
        setSecondFactorMode("authenticator");
        setError("Unesi kod iz authenticator aplikacije ili recovery kod.");
      } else if (/email verification/i.test(message)) {
        setNeedsVerification(true);
        setError("Email mora biti potvrđen pre prijave.");
      } else {
        setError(message);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      active="login"
      title="Dobro došli nazad"
      description="Prijavite se na svoj nalog i nastavite sa kupovinom."
    >
      <form className="space-y-5" onSubmit={handleSubmit}>
        <Input
          label="Email adresa"
          type="email"
          name="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="vas@email.com"
          icon={<Mail size={18} />}
          required
          className="h-[52px] rounded-xl px-4"
        />

        <div>
          <span className="mb-2 block text-sm font-semibold text-[var(--text)]">Lozinka <span className="text-brand-500">*</span></span>
          <div className="flex h-[52px] items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 transition focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/10">
            <LockKeyhole size={18} className="shrink-0 text-[var(--text-muted)]" />
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              placeholder="Unesite svoju lozinku"
              required
              className="min-w-0 flex-1 bg-transparent text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-muted)]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((current) => !current)}
              aria-label={showPassword ? "Sakrij lozinku" : "Prikaži lozinku"}
              className="text-[var(--text-muted)] transition hover:text-brand-500"
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>

        {needsMfa ? (
          <div className="rounded-2xl border border-brand-500/25 bg-brand-500/5 p-4">
            <div className="mb-3 flex items-center gap-2 text-sm font-bold text-[var(--text)]">
              <ShieldCheck size={18} className="text-brand-500" />
              Dvofaktorska prijava
            </div>
            {secondFactorMode === "email" ? (
              <p className="mb-3 text-xs leading-5 text-[var(--text-muted)]">
                Poslali smo 6-cifreni kod na sigurnosni email administratora podešen u server konfiguraciji. Kod važi 10 minuta.
              </p>
            ) : null}
            <Input
              label={
                secondFactorMode === "recovery"
                  ? "Recovery kod"
                  : secondFactorMode === "email"
                    ? "Kod poslat na email administratora"
                    : "Kod iz authenticator aplikacije"
              }
              value={secondFactor}
              onChange={(event) => setSecondFactor(event.target.value)}
              placeholder={secondFactorMode === "recovery" ? "XXXX-XXXX-XXXX" : "123456"}
              inputMode={secondFactorMode === "recovery" ? undefined : "numeric"}
              autoComplete="one-time-code"
              icon={<KeyRound size={18} />}
              required
              className="h-[52px] rounded-xl px-4"
            />
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
              {secondFactorMode !== "email" ? (
                <button
                  type="button"
                  onClick={() => { setSecondFactorMode("email"); setSecondFactor(""); setError(""); }}
                  className="text-xs font-bold text-brand-500 hover:text-brand-600"
                >
                  Koristi email kod
                </button>
              ) : null}
              {secondFactorMode !== "authenticator" ? (
                <button
                  type="button"
                  onClick={() => { setSecondFactorMode("authenticator"); setSecondFactor(""); setError(""); }}
                  className="text-xs font-bold text-brand-500 hover:text-brand-600"
                >
                  Koristi authenticator kod
                </button>
              ) : null}
              {secondFactorMode !== "recovery" ? (
                <button
                  type="button"
                  onClick={() => { setSecondFactorMode("recovery"); setSecondFactor(""); setError(""); }}
                  className="text-xs font-bold text-brand-500 hover:text-brand-600"
                >
                  Koristi recovery kod
                </button>
              ) : null}
            </div>
          </div>
        ) : null}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Checkbox checked={remember} onChange={(event) => setRemember(event.target.checked)} label="Zapamti me" />
          <Link to="/zaboravljena-lozinka" className="text-sm font-semibold text-brand-500 transition hover:text-brand-600">
            Zaboravljena lozinka?
          </Link>
        </div>

        {error ? (
          <div className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400">
            {error}
          </div>
        ) : null}

        {needsVerification ? (
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-4 py-3 text-sm">
            <button
              type="button"
              onClick={async () => {
                setVerificationStatus("");
                try {
                  await resendVerification(email.trim());
                  setVerificationStatus("Novi verification email je poslat ako nalog postoji i još nije potvrđen.");
                } catch {
                  setVerificationStatus("Nije moguće poslati email trenutno.");
                }
              }}
              className="font-bold text-brand-500 hover:text-brand-600"
            >
              Pošalji verification email ponovo
            </button>
            {verificationStatus ? <p className="mt-2 text-xs leading-5 text-[var(--text-muted)]">{verificationStatus}</p> : null}
          </div>
        ) : null}

        <Button type="submit" disabled={loading} className="h-[52px] w-full rounded-xl text-base font-black">
          {loading ? "Prijavljivanje..." : needsMfa ? "Potvrdi i prijavi se" : "Prijavi se"}
          {!loading ? <span aria-hidden="true">→</span> : null}
        </Button>

        <div className="flex items-center gap-4 py-2 text-xs text-[var(--text-muted)]">
          <span className="h-px flex-1 bg-[var(--border)]" />
          <span>ili</span>
          <span className="h-px flex-1 bg-[var(--border)]" />
        </div>

        <p className="text-center text-sm text-[var(--text-muted)]">
          Nemate nalog?{" "}
          <Link to="/registracija" className="font-bold text-brand-500 transition hover:text-brand-600">
            Registrujte se
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
