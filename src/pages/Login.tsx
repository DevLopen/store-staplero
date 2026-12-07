import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { KasseSeite, PwFeld } from "@/components/staplero/Kasse";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// kod błędu z backendu → tekst w języku strony
const ERRORS: Record<string, string> = {
  MISSING_FIELDS: "login.errMissing",
  LOGIN_FAILED: "login.errFailed",
  RATE_LIMITED: "login.errRate",
  NETWORK: "login.serverError",
};

// Logowanie w nowym wyglądzie (makieta, runda 20): wąski nagłówek, jedna karta. Logika i komunikaty jak na produkcji.
const Login = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { toast } = useToast();
  const { login } = useAuth();
  const { t } = useLanguage();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    setError(null);
    if (!email.trim() || !password) {
      setError(ERRORS.MISSING_FIELDS);
      (email.trim() ? passwordRef : emailRef).current?.focus();
      return;
    }
    setIsLoading(true);

    try {
      const res = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        const code = data.code || (res.status === 429 ? "RATE_LIMITED" : "");
        setError(ERRORS[code] || "login.errFailed");
        setIsLoading(false);
        passwordRef.current?.focus();
        return; // bez tego login() dalej byłby wywołany
      }

      login(data.user, data.token);
      toast({ title: t("login.successTitle"), description: t("login.successDesc") });
      // konto admina trafia od razu do panelu admina; /dashboard dalej działa po wejściu wprost
      navigate(data.user?.isAdmin ? "/admin" : "/dashboard");
    } catch (err) {
      console.error(err);
      setError(ERRORS.NETWORK);
      setIsLoading(false);
    }
  };

  const fehler = error ? { "aria-invalid": true as const, "aria-describedby": "login-error" } : {};

  return (
    <KasseSeite art="konto">
      <main id="inhalt" className="kasse2 konto">
        <div className="konto-karte blatt">
          <h1>{t("login.title")}</h1>
          <p className="konto-lead">{t("login.subtitle")}</p>
          <form onSubmit={handleSubmit} noValidate>
            <div className="k-felder d-felder konto-felder">
              <label className="d-voll">
                {t("login.email")}
                <input
                  id="email"
                  ref={emailRef}
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder={t("login.emailPlaceholder")}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  {...fehler}
                />
              </label>
              <label className="d-voll">
                {t("login.password")}
                <PwFeld
                  id="password"
                  ref={passwordRef}
                  name="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  {...fehler}
                />
              </label>
            </div>
            <p className="konto-neben"><Link className="textlink" to="/forgot-password">{t("login.forgot")}</Link></p>
            {error && <p id="login-error" className="k-fehler" role="alert">{t(error)}</p>}
            <button className="knopf knopf-signal" type="submit" disabled={isLoading} aria-busy={isLoading}>
              {isLoading ? t("login.loading") : t("login.submit")}
            </button>
          </form>
          <p className="konto-wechsel">
            {t("login.noAccount")} <Link to="/register">{t("login.register")}</Link>
          </p>
        </div>
      </main>
    </KasseSeite>
  );
};

export default Login;
