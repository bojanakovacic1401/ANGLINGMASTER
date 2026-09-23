import { useTheme } from "@/hooks/useTheme";
import lightPhoto from "@/assets/lifestyle/auth-light.png";
import darkPhoto from "@/assets/lifestyle/auth-dark.png";

/** Marketing copy is real, selectable text. Only the brand mark is an image. */
export function AuthArtwork() {
  const { theme } = useTheme();
  const dark = theme === "dark";
  return (
    <div className="auth-artwork">
      <img className="auth-artwork-photo" src={dark ? darkPhoto : lightPhoto} alt="" aria-hidden="true" decoding="async" />
      <div className="auth-artwork-copy">
        <p className="auth-artwork-eyebrow">ANGLING MASTER</p>
        <h2 className="auth-artwork-title">Više od<br /><span>ribolova.</span></h2>
        <p className="auth-artwork-description">
          {dark ? <>Strast koja nas povezuje.<br />Dobro došli nazad!</> : <>Zajednica ljudi koje povezuje<br />ista strast.</>}
        </p>
      </div>
      <AuthSignature />
    </div>
  );
}

function AuthSignature() {
  return <p className="auth-signature"><span>Ribolov</span><span>je način života.</span></p>;
}
