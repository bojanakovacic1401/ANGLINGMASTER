import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, User, UserRound } from "lucide-react";
import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Input } from "@/components/ui/Input";
import { AuthShell } from "@/features/auth/components/AuthShell";
import { authErrorMessage, register } from "@/features/auth/auth.service";

export function RegisterPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", lastname: "", username: "", email: "", password: "", confirmPassword: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  function updateField(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (form.password.length < 12) {
      setError("Lozinka mora imati najmanje 12 karaktera.");
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError("Lozinke se ne podudaraju.");
      return;
    }
    if (!accepted) {
      setError("Potrebno je da prihvatiš uslove online kupovine i politiku privatnosti.");
      return;
    }

    setLoading(true);
    try {
      const result = await register({
        name: form.name.trim(),
        lastname: form.lastname.trim(),
        username: form.username.trim(),
        email: form.email.trim(),
        password: form.password,
      });

      if (result.verificationRequired) {
        setSuccess("Nalog je kreiran. Proveri email i potvrdi adresu pre prijave.");
      } else {
        navigate("/prijava");
      }
    } catch (requestError) {
      setError(authErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      active="register"
      title="Kreirajte svoj nalog"
      description="Sačuvajte podatke, pratite porudžbine i napravite svoju listu omiljenih proizvoda."
    >
      <form className="auth-form auth-register-form" onSubmit={handleSubmit} aria-busy={loading}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input id="register-name" name="name" autoComplete="given-name" maxLength={100} label="Ime" value={form.name} onChange={(event) => updateField("name", event.target.value)} icon={<User size={18} />} placeholder="Ime" required className="h-[52px] rounded-xl px-4" />
          <Input id="register-lastname" name="lastname" autoComplete="family-name" maxLength={100} label="Prezime" value={form.lastname} onChange={(event) => updateField("lastname", event.target.value)} icon={<User size={18} />} placeholder="Prezime" required className="h-[52px] rounded-xl px-4" />
        </div>

        <Input id="register-username" name="username" autoComplete="username" maxLength={40} label="Korisničko ime" value={form.username} onChange={(event) => updateField("username", event.target.value)} icon={<UserRound size={18} />} placeholder="npr. ribolovac92" required className="h-[52px] rounded-xl px-4" />
        <Input id="register-email" name="email" autoComplete="email" maxLength={120} label="Email adresa" type="email" value={form.email} onChange={(event) => updateField("email", event.target.value)} icon={<Mail size={18} />} placeholder="vas@email.com" required className="h-[52px] rounded-xl px-4" />

        <div className="grid gap-4 sm:grid-cols-2">
          <PasswordField label="Lozinka" value={form.password} onChange={(value) => updateField("password", value)} show={showPassword} onToggle={() => setShowPassword((current) => !current)} />
          <PasswordField label="Ponovi lozinku" value={form.confirmPassword} onChange={(value) => updateField("confirmPassword", value)} show={showPassword} onToggle={() => setShowPassword((current) => !current)} />
        </div>
        <p className="-mt-2 text-xs text-[var(--text-muted)]">Lozinka mora imati najmanje 12 karaktera.</p>

        <Checkbox
          checked={accepted}
          onChange={(event) => setAccepted(event.target.checked)}
          label={
            <span className="leading-5 text-[var(--text-muted)]">
              Prihvatam{" "}
              <Link to="/pravila-i-obrasci/uslovi-online-kupovine" className="font-semibold text-brand-500">uslove online kupovine</Link>
              {" "}i{" "}
              <Link to="/pravila-i-obrasci/politika-privatnosti" className="font-semibold text-brand-500">politiku privatnosti</Link>.
            </span>
          }
        />

        {error ? <div role="alert" className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400">{error}</div> : null}
        {success ? <div role="status" className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-400">{success}</div> : null}

        <Button type="submit" disabled={loading || Boolean(success)} className="auth-submit">
          {loading ? "Kreiranje naloga..." : success ? "Nalog je kreiran" : "Registruj se"}
          {!loading && !success ? <ArrowRight size={21} aria-hidden="true" /> : null}
        </Button>

        <p className="auth-form-footer">
          Već imate nalog?{" "}
          <Link to="/prijava" className="font-bold text-brand-500 transition hover:text-brand-600">Prijavite se</Link>
        </p>
      </form>
    </AuthShell>
  );
}

function PasswordField({ label, value, onChange, show, onToggle }: { label: string; value: string; onChange: (value: string) => void; show: boolean; onToggle: () => void }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-semibold text-[var(--text)]">{label} <span className="text-brand-500">*</span></span>
      <span className="flex h-[52px] items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 transition focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/10">
        <LockKeyhole size={18} className="shrink-0 text-[var(--text-muted)]" />
        <input autoComplete="new-password" type={show ? "text" : "password"} value={value} onChange={(event) => onChange(event.target.value)} minLength={12} maxLength={128} required className="min-w-0 flex-1 bg-transparent text-sm text-[var(--text)] outline-none" />
        <button type="button" onClick={onToggle} className="text-[var(--text-muted)] transition hover:text-brand-500" aria-label={show ? "Sakrij lozinku" : "Prikaži lozinku"}>
          {show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </span>
    </label>
  );
}
