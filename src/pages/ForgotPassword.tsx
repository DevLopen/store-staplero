import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Seo from "@/components/Seo";
import { KasseSeite } from "@/components/staplero/Kasse";
import { KASSE, tx } from "@/i18n/kasse.i18n";
import { useLanguage } from "@/contexts/LanguageContext";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// „Passwort vergessen?” w nowym wyglądzie (makieta, runda 20). Ten sam endpoint i te same stany co produkcja;
// komunikat błędu stoi w karcie zamiast w dymku, teksty także po angielsku, polsku i ukraińsku.
const ForgotPassword = () => {
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const { language, t } = useLanguage();
  const L = (o: Parameters<typeof tx>[0]) => tx(o, language);
  const gesendet = useRef<HTMLDivElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);

  useEffect(() => { if (sent) gesendet.current?.focus(); }, [sent]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");

    try {
      const res = await fetch(`${API_URL}/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data.message || L(KASSE.fehlerSenden));
      } else {
        // Der Server antwortet immer gleich, egal ob das Konto existiert.
        setSent(true);
      }
    } catch {
      setError(t("login.serverError"));
    }

    setIsLoading(false);
  };

  const [vor, nach] = L(KASSE.gesendetText).split("{dauer}");

  return (
    <KasseSeite art="konto">
      <Seo
        title="Passwort vergessen | STAPLERO"
        description="Setzen Sie Ihr STAPLERO Passwort zurück. Wir senden Ihnen einen Link per E-Mail."
        url="https://staplero.de/forgot-password"
      />
      <main id="inhalt" className="kasse2 konto">
        <div className="konto-karte blatt">
          {sent ? (
            <div ref={gesendet} tabIndex={-1}>
              <h1>{L(KASSE.gesendetTitel)}</h1>
              <p className="konto-lead">{L(KASSE.gesendetLead)}</p>
              <p>{vor}<strong>{L(KASSE.eineStunde)}</strong>{nach}</p>
              <div className="konto-knoepfe">
                <button
                  className="knopf knopf-rand"
                  type="button"
                  onClick={() => { setSent(false); setEmail(""); setTimeout(() => emailRef.current?.focus(), 0); }}
                >
                  {L(KASSE.andereMail)}
                </button>
              </div>
            </div>
          ) : (
            <div>
              <h1>{t("login.forgot")}</h1>
              <p className="konto-lead">{L(KASSE.vergessenLead)}</p>
              <form onSubmit={handleSubmit}>
                <div className="k-felder d-felder konto-felder">
                  <label className="d-voll">
                    {t("login.email")}
                    <input
                      id="email"
                      ref={emailRef}
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      autoCapitalize="none"
                      spellCheck={false}
                      placeholder={t("login.emailPlaceholder")}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      aria-invalid={!!error || undefined}
                      aria-describedby={error ? "pv-fehler" : undefined}
                    />
                  </label>
                </div>
                {error && <p id="pv-fehler" className="k-fehler" role="alert">{error}</p>}
                <button className="knopf knopf-signal" type="submit" disabled={isLoading}>
                  {isLoading ? L(KASSE.wirdGesendet) : L(KASSE.linkAnfordern)}
                </button>
              </form>
            </div>
          )}
          <p className="konto-wechsel"><Link to="/login">{L(KASSE.zurAnmeldung)}</Link></p>
        </div>
      </main>
    </KasseSeite>
  );
};

export default ForgotPassword;
