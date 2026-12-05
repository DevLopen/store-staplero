import { Link, useNavigate } from "react-router-dom";
import { KasseSeite } from "@/components/staplero/Kasse";
import { KASSE, tx } from "@/i18n/kasse.i18n";
import { useLanguage } from "@/contexts/LanguageContext";

// Przerwana płatność (Stripe wraca na /checkout/cancel bez parametrów). Nowy wygląd z makiety (runda 20).
// „Zurück” jak na produkcji: krok wstecz w historii, czyli z powrotem do płatności Stripe.
const CheckoutCancel = () => {
  const navigate = useNavigate();
  const { language } = useLanguage();
  const L = (o: Parameters<typeof tx>[0]) => tx(o, language);

  return (
    <KasseSeite art="konto">
      <main id="inhalt" className="kasse2 konto">
        <div className="konto-karte blatt">
          <h1>{L(KASSE.abbruchTitel)}</h1>
          <p className="konto-lead">{L(KASSE.abbruchLead)}</p>
          <p>{L(KASSE.abbruchText)}</p>
          <div className="konto-knoepfe">
            <button className="knopf knopf-signal" type="button" onClick={() => navigate(-1)}>{L(KASSE.zurueck)}</button>
            <Link className="knopf knopf-rand" to="/schulungen">{L(KASSE.andererKurs)}</Link>
          </div>
          <p className="konto-kontakt">
            {L(KASSE.hilfe)} <a href="tel:+4916092490070">+49 160 92490070</a>, <a href="mailto:info@staplero.de">info@staplero.de</a>
          </p>
        </div>
      </main>
    </KasseSeite>
  );
};

export default CheckoutCancel;
