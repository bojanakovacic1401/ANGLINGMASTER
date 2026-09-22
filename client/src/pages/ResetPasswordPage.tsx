import { CheckCircle2, KeyRound } from "lucide-react";
import { FormEvent, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { AuthShell } from "@/features/auth/components/AuthShell";
import { authErrorMessage, resetPassword } from "@/features/auth/auth.service";

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!token) {
      setError("Link za promenu lozinke nije važeći ili mu nedostaje token.");
      return;
    }
    if (password.length < 12 || password.length > 128) {
      setError("Nova lozinka mora imati između 12 i 128 karaktera.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Lozinke se ne podudaraju.");
      return;
    }

    setLoading(true);
    try {
      await resetPassword(token, password);
      setSuccess(true);
      setPassword("");
      setConfirmPassword("");
    } catch (reason) {
      setError(authErrorMessage(reason));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell active="login" title="Postavi novu lozinku" description="Izaberi novu lozinku za svoj Angling Master nalog.">
      {success ? (
        <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-5 text-sm leading-6 text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="mb-3" size={24} />
          Lozinka je uspešno promenjena. Sve prethodne sesije su opozvane.
          <Link to="/prijava" className="mt-5 block font-bold text-brand-500">Idi na prijavu</Link>
        </div>
      ) : (
        <form className="space-y-5" onSubmit={submit}>
          <Input label="Nova lozinka" type="password" value={password} onChange={(event) => setPassword(event.target.value)} icon={<KeyRound size={18} />} autoComplete="new-password" required />
          <Input label="Ponovi novu lozinku" type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} icon={<KeyRound size={18} />} autoComplete="new-password" required />
          <p className="text-xs leading-5 text-[var(--text-muted)]">Lozinka mora imati najmanje 12 karaktera.</p>
          {error ? <div className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400">{error}</div> : null}
          <Button type="submit" disabled={loading || !token} className="h-[52px] w-full rounded-xl text-base font-black">
            {loading ? "Čuvanje..." : "Promeni lozinku"}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
