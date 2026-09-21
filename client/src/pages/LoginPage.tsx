import { Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import { FormEvent, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Input } from "@/components/ui/Input";
import { AuthShell } from "@/features/auth/components/AuthShell";
import { authErrorMessage, login } from "@/features/auth/auth.service";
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
  const setUser = useAuthStore((state) => state.setUser);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const user = await login({ email: email.trim(), password });
      setUser(user);
      if (remember) localStorage.setItem("angling-master-login-email", email.trim());
      else localStorage.removeItem("angling-master-login-email");
      const requested = (location.state as { from?: string } | null)?.from;
      navigate(user.role === "admin" && !requested ? "/admin" : requested || "/nalog", { replace: true });
    } catch (requestError) {
      setError(authErrorMessage(requestError));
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

        <Button type="submit" disabled={loading} className="h-[52px] w-full rounded-xl text-base font-black">
          {loading ? "Prijavljivanje..." : "Prijavi se"}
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
