import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Seo from "@/components/Seo";
import { KasseSeite, PwFeld } from "@/components/staplero/Kasse";
import { KASSE, tx } from "@/i18n/kasse.i18n";
import { useLanguage } from "@/contexts/LanguageContext";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const MIN_PASSWORD_LENGTH = 6;

type Status = "checking" | "invalid" | "form" | "done";

// „Neues Passwort” w nowym wyglądzie (makieta, runda 20). Sprawdzenie linku, warunki hasła, endpointy i przejście
// do logowania po 3,5 s jak na produkcji; komunikaty błędów stoją w karcie zamiast w dymku.
const ResetPassword = () => {
  const { token = "" } = useParams();
  const navigate = useNavigate();
  const { language, t } = useLanguage();
  const L = (o: Parameters<typeof tx>[0]) => tx(o, language);

  const [status, setStatus] = useState<Status>("checking");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<{ text: string; feld?: "password" | "confirm" } | null>(null);

  // Beim Öffnen prüfen, ob der Link noch gültig ist
  useEffect(() => {
    let cancelled = false;
    fetch(`${API_URL}/auth/reset-password/${encodeURIComponent(token)}`)
      .then((res) => { if (!cancelled) setStatus(res.ok ? "form" : "invalid"); })
      .catch(() => { if (!cancelled) setStatus("invalid"); });
    return () => { cancelled = true; };
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password.length < MIN_PASSWORD_LENGTH) {
      setError({ text: t("register.errPassword"), feld: "password" });
      document.getElementById("password")?.focus();
      return;
    }
    if (password !== confirm) {
      setError({ text: L(KASSE.ungleich), feld: "confirm" });
      document.getElementById("confirm")?.focus();
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch(`${API_URL}/auth/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        // Link inzwischen abgelaufen oder bereits benutzt
        if (res.status === 400 && /link/i.test(data.message || "")) {
          setStatus("invalid");
        } else {
          setError({ text: data.message || L(KASSE.nichtGeaendert) });
        }
      } else {
        setStatus("done");
        setTimeout(() => navigate("/login"), 3500);
      }
    } catch {
      setError({ text: t("login.serverError") });
    }
    setIsLoading(false);
  };

  const kopf = {
    checking: { title: L(KASSE.pruefTitel), desc: L(KASSE.pruefLead) },
    invalid: { title: L(KASSE.ungueltigTitel), desc: L(KASSE.ungueltigLead) },
    form: { title: L(KASSE.neuTitel), desc: L(KASSE.neuLead) },
    done: { title: L(KASSE.geaendertTitel), desc: L(KASSE.geaendertLead) },
  }[status];
  const fehlerAn = (f: "password" | "confirm") =>
    error && (error.feld === f || !error.feld) ? { "aria-invalid": true as const, "aria-describedby": "np-fehler" } : {};

  return (
    <KasseSeite art="konto">
      <Seo
        title="Neues Passwort festlegen | STAPLERO"
        description="Legen Sie ein neues Passwort für Ihr STAPLERO Konto fest."
        url="https://staplero.de/reset-password"
      />
      <main id="inhalt" className="kasse2 konto">
        <div className="konto-karte blatt">
          <div role={status === "checking" ? "status" : undefined}>
            <h1>{kopf.title}</h1>
            <p className="konto-lead">{kopf.desc}</p>
          </div>

          {status === "form" && (
            <form onSubmit={handleSubmit}>
              <div className="k-felder d-felder konto-felder">
                <label className="d-voll">
                  {L(KASSE.neuesPasswort)}
                  <PwFeld
                    id="password"
                    autoComplete="new-password"
                    placeholder={t("register.passwordHint")}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    minLength={MIN_PASSWORD_LENGTH}
                    required
                    {...fehlerAn("password")}
                  />
                </label>
                <label className="d-voll">
                  {L(KASSE.wiederholen)}
                  <PwFeld
                    id="confirm"
                    autoComplete="new-password"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    required
                    {...fehlerAn("confirm")}
                  />
                </label>
              </div>
              {error && <p id="np-fehler" className="k-fehler" role="alert">{error.text}</p>}
              <button className="knopf knopf-signal" type="submit" disabled={isLoading}>
                {isLoading ? L(KASSE.wirdGespeichert) : L(KASSE.speichern)}
              </button>
            </form>
          )}

          {status === "invalid" && (
            <div className="konto-knoepfe">
              <Link className="knopf knopf-signal" to="/forgot-password">{L(KASSE.neuerLink)}</Link>
            </div>
          )}

          {status === "done" && (
            <div className="konto-knoepfe">
              <Link className="knopf knopf-signal" to="/login">{L(KASSE.zurAnmeldungKnopf)}</Link>
            </div>
          )}

          {status !== "done" && (
            <p className="konto-wechsel"><Link to="/login">{L(KASSE.zurAnmeldung)}</Link></p>
          )}
        </div>
      </main>
    </KasseSeite>
  );
};

export default ResetPassword;
