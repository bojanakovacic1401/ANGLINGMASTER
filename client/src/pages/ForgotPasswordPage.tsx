import { ArrowLeft, Mail } from "lucide-react";
import { FormEvent, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { AuthShell } from "@/features/auth/components/AuthShell";
import { authErrorMessage, requestPasswordReset } from "@/features/auth/auth.service";

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      await requestPasswordReset(email.trim());
      setSuccess(true);
    } catch (requestError) {
      setError(authErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell active="login" title="Zaboravljena lozinka?" description="Unesi email adresu naloga i poslaćemo ti instrukcije za promenu lozinke.">
      {success ? (
        <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-5 text-sm leading-6 text-emerald-700 dark:text-emerald-400">
          Ako nalog sa tom email adresom postoji, poslate su instrukcije za resetovanje lozinke.
          <Link to="/prijava" className="mt-5 flex items-center gap-2 font-bold text-brand-500">
            <ArrowLeft size={16} /> Nazad na prijavu
          </Link>
        </div>
      ) : (
        <form className="space-y-5" onSubmit={handleSubmit}>
          <Input label="Email adresa" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="vas@email.com" icon={<Mail size={18} />} required className="h-[52px] rounded-xl px-4" />
          {error ? <div className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400">{error}</div> : null}
          <Button type="submit" disabled={loading} className="h-[52px] w-full rounded-xl text-base font-black">
            {loading ? "Slanje..." : "Pošalji instrukcije"}
          </Button>
          <Link to="/prijava" className="flex items-center justify-center gap-2 text-sm font-semibold text-[var(--text-muted)] transition hover:text-brand-500">
            <ArrowLeft size={16} /> Nazad na prijavu
          </Link>
        </form>
      )}
    </AuthShell>
  );
}
