import { Link } from "react-router-dom";
import { useLanguage } from "@/contexts/LanguageContext";
import { FUSS } from "@/i18n/startseite.i18n";
import logo from "@/assets/staplero/img/logo.svg";
import "@/styles/staplero/makieta.css";
import "@/styles/staplero/anpassungen.css";

/**
 * Stopka (makieta: logo, linki prawne, ©). Linki „Kurse und Termine”, „Firmenschulung Berlin”, „Staplerschein Test”
 * i kontakt zostają z produkcji, żeby nie stracić linków wewnętrznych z każdej strony.
 */
const Fuss = ({ startseite = false }: { startseite?: boolean }) => {
  const { language } = useLanguage();
  const t = (o: Record<string, string>) => o[language] ?? o.de;

  return (
    <div className="stp stp-fussbereich">
      <footer className="fuss">
        <Link to="/" className="fuss-logo" aria-label="Staplero">
          <img src={logo} alt="Staplero" width={112} height={40} loading="lazy" />
        </Link>
        <p className="fuss-claim">{t(FUSS.claim)}</p>
        <nav aria-label={t(FUSS.seiten)} className="fuss-seiten">
          <Link to="/schulungen">{t(FUSS.kurse)}</Link>
          <Link to="/firmenschulung-berlin">{t(FUSS.firmen)}</Link>
          <Link to="/staplerschein-test">{t(FUSS.test)}</Link>
        </nav>
        <p className="fuss-kontakt">
          <a href="tel:+4916092490070">+49 160 92490070</a>
          <a href="tel:+4917622067783">+49 176 22067783</a>
          <a href="mailto:info@staplero.de">info@staplero.de</a>
        </p>
        <p className="fuss-sozial">
          <a href="https://www.facebook.com/Staplero" target="_blank" rel="noopener noreferrer">Facebook</a>
          <a href="https://www.instagram.com/staplero.ig/" target="_blank" rel="noopener noreferrer">Instagram</a>
          <a href="https://www.linkedin.com/company/staplero/" target="_blank" rel="noopener noreferrer">LinkedIn</a>
        </p>
        <nav aria-label={t(FUSS.rechtliches)}>
          <Link to="/impressum">{t(FUSS.impressum)}</Link>
          <Link to="/datenschutz">{t(FUSS.datenschutz)}</Link>
          <Link to="/agb">{t(FUSS.agb)}</Link>
        </nav>
        <p>© {new Date().getFullYear()} Staplero. {t(FUSS.rechte)}</p>
        <p className="fuss-dev">
          {t(FUSS.entwickelt)}{" "}
          <a href="https://devlopen.pl" target="_blank" rel="noopener noreferrer">devlopen.pl</a>
        </p>
        {startseite && <p className="entwurf">{t(FUSS.bildHinweis)}</p>}
      </footer>
    </div>
  );
};

export default Fuss;
