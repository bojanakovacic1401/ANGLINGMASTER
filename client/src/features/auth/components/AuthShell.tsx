import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { AuthArtwork } from "./AuthArtwork";
import "./auth-design.css";

type AuthShellProps = {
  active: "login" | "register";
  title: string;
  description: string;
  children: ReactNode;
};

export function AuthShell({ active, title, description, children }: AuthShellProps) {
  return (
    <div className={`auth-reference-page brand-pattern auth-${active}`}>
      <div className="auth-reference-container">
        <section className="auth-reference-card" aria-label={active === "login" ? "Prijava na nalog" : "Registracija naloga"}>
          <p className="auth-mobile-brand">Više od ribolova.</p>
          <div className="auth-reference-art"><AuthArtwork /></div>
          <div className="auth-reference-panel">
            <nav className="auth-tabs" aria-label="Prijava i registracija">
              <Link to="/prijava" aria-current={active === "login" ? "page" : undefined}>Prijava</Link>
              <Link to="/registracija" aria-current={active === "register" ? "page" : undefined}>Registracija</Link>
            </nav>
            <div className="auth-intro">
              <h1>{title}</h1>
              <p>{description}</p>
            </div>
            {children}
          </div>
        </section>
      </div>
    </div>
  );
}
