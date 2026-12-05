import { forwardRef, useState } from "react";
import { Link } from "react-router-dom";
import { useLanguage } from "@/contexts/LanguageContext";
import { KOPF, FUSS } from "@/i18n/startseite.i18n";
import { KASSE, tx } from "@/i18n/kasse.i18n";
import logo from "@/assets/staplero/img/logo.svg";
import Sprachwahl from "./Sprachwahl";
import "@/styles/staplero/makieta.css";
import "@/styles/staplero/anpassungen.css";
import "@/styles/staplero/makieta-kurs.css";
import "@/styles/staplero/makieta-konto.css";
import "@/styles/staplero/kasse-uklad.css";

const TEL = "+4916092490070";
const TEL_ANZEIGE = "+49 160 92490070";

/**
 * Strona kasy i stron wokół konta (makieta, rundy 19-20): wąski nagłówek (logo, w kasie „Sichere Zahlung mit Stripe”,
 * język strony, telefon), treść strony i krótka stopka z linkami prawnymi. Bez menu i bez dolnej belki,
 * żeby nic nie odciągało od zakupu albo logowania.
 */
export const KasseSeite = ({ art, children, klasse = "", wo, rechts, sprachwahl = true }: {
  art: "kasse" | "konto";
  children: React.ReactNode;
  /** etap 4: dodatkowe klasy strony z makiety (np. „bereich-seite konto-bereich”) */
  klasse?: string;
  /** etap 4: nazwa obszaru obok logo („Kundenbereich”, „Firmenbereich”, „Echtheitsprüfung”) */
  wo?: string;
  /** etap 4: element z prawej zamiast telefonu (np. imię w koncie); null: nic */
  rechts?: React.ReactNode;
  /** etap 4: wybór języka strony (bez niego np. w panelu firmy, który ma język firmy) */
  sprachwahl?: boolean;
}) => {
  const { language, setLanguage, t } = useLanguage();
  const [swOffen, setSwOffen] = useState(false);
  const l = (o: Record<string, string>) => o[language] ?? o.de;

  return (
    <div className={`stp kasse-seite${art === "konto" ? " konto-seite" : ""}${klasse ? ` ${klasse}` : ""}`}>
      <a className="sprung" href="#inhalt">{l(KOPF.sprung)}</a>
      <header className="kasse-kopf">
        <Link className="logo" to="/" aria-label={l(KOPF.startseite)}>
          <img src={logo} alt="Staplero" width={122} height={44} />
        </Link>
        {wo !== undefined && <span className="bereich-wo">{wo}</span>}
        {art === "kasse" ? (
          <p className="kasse-sicher">
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="1.5" /><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" /></svg>
            {t("checkout.secureStripe")}
          </p>
        ) : (
          <span className="kk-luecke" />
        )}
        {/* Język strony: w kasie od niego zależy język e-maili po zakupie (jak na produkcji). Język kursu się nie zmienia. */}
        {sprachwahl && <Sprachwahl ort="kopf" sprache={language} offen={swOffen} setOffen={setSwOffen} onWahl={setLanguage} />}
        {rechts !== undefined ? rechts : (
          <a className="kasse-tel" href={`tel:${TEL}`} aria-label={l(KOPF.anrufenAria)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 3h3l1.5 4.2-2 1.6a12 12 0 0 0 6.1 6.1l1.6-2 4.2 1.5v3A2.6 2.6 0 0 1 18.4 20 15.4 15.4 0 0 1 4 5.6A2.6 2.6 0 0 1 6.6 3Z" /></svg>
            <span>{TEL_ANZEIGE}</span>
          </a>
        )}
      </header>

      {children}

      <footer className="fuss kasse-fuss">
        <nav aria-label={tx(KASSE.rechtliches, language)}>
          <Link to="/impressum">{l(FUSS.impressum)}</Link>
          <Link to="/datenschutz">{l(FUSS.datenschutz)}</Link>
          <Link to="/agb">{l(FUSS.agb)}</Link>
        </nav>
        <p>© {new Date().getFullYear()} Staplero. {l(FUSS.rechte)}</p>
      </footer>
    </div>
  );
};

type PwProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">;

/** Pole hasła z przyciskiem „Anzeigen / Verbergen” (makieta: tekst w polu z prawej, cel dotyku 96x44 px) */
export const PwFeld = forwardRef<HTMLInputElement, PwProps>((props, ref) => {
  const [sichtbar, setSichtbar] = useState(false);
  const { language, t } = useLanguage();
  return (
    <span className="pw">
      <input ref={ref} type={sichtbar ? "text" : "password"} {...props} />
      <button
        className="pw-zeigen"
        type="button"
        aria-label={sichtbar ? t("login.hidePassword") : t("login.showPassword")}
        aria-pressed={sichtbar}
        onClick={() => setSichtbar((v) => !v)}
      >
        {tx(sichtbar ? KASSE.verbergen : KASSE.anzeigen, language)}
      </button>
    </span>
  );
});
PwFeld.displayName = "PwFeld";
