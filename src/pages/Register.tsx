import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { KasseSeite, PwFeld } from "@/components/staplero/Kasse";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";

const MIN_PASSWORD = 6; // jak w backendzie (authController.register)
const MAX_NAME = 50;    // na pole, jak w backendzie
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Field = "firstName" | "lastName" | "email" | "password";
// kod błędu z backendu → tekst i pole, na które przenosimy fokus
const ERRORS: Record<string, { key: string; field?: Field }> = {
  MISSING_FIELDS: { key: "register.errMissing" },
  NAME_TOO_LONG: { key: "register.errName" },
  INVALID_EMAIL: { key: "register.errEmail", field: "email" },
  PASSWORD_LENGTH: { key: "register.errPassword", field: "password" },
  REGISTER_NOT_POSSIBLE: { key: "register.errExists", field: "email" },
  RATE_LIMITED: { key: "register.errRate" },
  NETWORK: { key: "register.errServer" },
  SERVER_ERROR: { key: "register.errServer" },
};

const Register = () => {
  // Vorname + Nachname zawsze osobno (jeden standard w całym systemie, jak w Checkout)
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<{ code: string; field?: Field } | null>(null);
  const refs = { firstName: useRef<HTMLInputElement>(null), lastName: useRef<HTMLInputElement>(null), email: useRef<HTMLInputElement>(null), password: useRef<HTMLInputElement>(null) };
  const { register } = useAuth();
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const { toast } = useToast();

  const passwordOk = password.length >= MIN_PASSWORD;

  const fail = (code: string) => {
    const e = ERRORS[code] || ERRORS.SERVER_ERROR;
    const field = e.field ?? (code === "NAME_TOO_LONG"
      ? (firstName.trim().length > MAX_NAME ? "firstName" : "lastName")
      : !firstName.trim() ? "firstName" : !lastName.trim() ? "lastName" : !email.trim() ? "email" : !password ? "password" : undefined);
    setError({ code: ERRORS[code] ? code : "SERVER_ERROR", field });
    if (field) refs[field].current?.focus();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    if (!firstName.trim() || !lastName.trim() || !email.trim() || !password) return fail("MISSING_FIELDS");
    if (firstName.trim().length > MAX_NAME || lastName.trim().length > MAX_NAME) return fail("NAME_TOO_LONG");
    if (!EMAIL_RE.test(email.trim())) return fail("INVALID_EMAIL");
    if (!passwordOk) return fail("PASSWORD_LENGTH");

    setSubmitting(true);
    try {
      await register(firstName.trim(), lastName.trim(), email.trim(), password, language);
      toast({ title: t("register.successTitle"), description: t("register.successDesc") });
      navigate("/dashboard");
    } catch (err: any) {
      fail(err?.code || "SERVER_ERROR");
      setSubmitting(false);
    }
  };

  const invalid = (f: Field) => (error?.field === f ? { "aria-invalid": true, "aria-describedby": "register-error" } : {});

  // „Es gelten unsere {terms} und unsere {privacy}.” → tekst z dwoma linkami
  const legal = t("register.legal").split(/(\{terms\}|\{privacy\})/).map((part, i) =>
    part === "{terms}" ? <Link key={i} to="/agb" target="_blank">{t("register.terms")}</Link>
      : part === "{privacy}" ? <Link key={i} to="/datenschutz" target="_blank">{t("register.privacy")}</Link>
        : part);

  return (
    <KasseSeite art="konto">
      <main id="inhalt" className="kasse2 konto">
        <div className="konto-zwei">
          <div className="konto-karte blatt">
            <h1>{t("register.title")}</h1>
            <p className="konto-lead">{t("register.subtitle")}</p>
            <form onSubmit={handleSubmit} noValidate>
              <div className="k-felder d-felder konto-felder">
                <label>
                  {t("register.firstName")}
                  <input id="firstName" ref={refs.firstName} name="firstName" autoComplete="given-name" autoCapitalize="words" maxLength={MAX_NAME} value={firstName}
                    onChange={(e) => setFirstName(e.target.value)} {...invalid("firstName")} />
                </label>
                <label>
                  {t("register.lastName")}
                  <input id="lastName" ref={refs.lastName} name="lastName" autoComplete="family-name" autoCapitalize="words" maxLength={MAX_NAME} value={lastName}
                    onChange={(e) => setLastName(e.target.value)} {...invalid("lastName")} />
                </label>
                <label className="d-voll">
                  {t("register.email")}
                  <input id="email" ref={refs.email} name="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false}
                    value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t("register.emailPlaceholder")} {...invalid("email")} />
                </label>
                <label className="d-voll">
                  {t("register.password")}
                  <PwFeld id="password" ref={refs.password} name="password" autoComplete="new-password" minLength={MIN_PASSWORD} maxLength={128}
                    value={password} onChange={(e) => setPassword(e.target.value)}
                    aria-describedby={error?.field === "password" ? "register-error password-hint" : "password-hint"} aria-invalid={error?.field === "password" || undefined} />
                  <span id="password-hint" className={`k-hilfe${passwordOk ? " ko-hinweis-ok" : ""}`}>{t("register.passwordHint")}</span>
                </label>
              </div>

              {error && (
                <div id="register-error" role="alert" className="k-fehler">
                  <p>{t(ERRORS[error.code].key)}</p>
                  {error.code === "REGISTER_NOT_POSSIBLE" && (
                    <p className="ko-fehler-links">
                      <Link to="/login">{t("register.loginLink")}</Link>
                      <Link to="/forgot-password">{t("register.resetLink")}</Link>
                    </p>
                  )}
                </div>
              )}

              <button className="knopf knopf-signal" type="submit" disabled={submitting} aria-busy={submitting}>
                {submitting ? t("register.loading") : t("register.submit")}
              </button>
              <p className="k-hilfe konto-recht">{legal}</p>
            </form>
            <p className="konto-wechsel">
              {t("register.hasAccount")} <Link to="/login">{t("register.loginLink")}</Link>
            </p>
          </div>

          {/* Co daje konto: na komputerze obok formularza, na telefonie pod nim */}
          <aside className="konto-nutzen" aria-labelledby="nutzen-titel">
            <h2 id="nutzen-titel">{t("register.sideTitle")}</h2>
            <ul>
              {["benefit1", "benefit2", "benefit3", "benefit4"].map((k) => (
                <li key={k}>{t(`register.${k}`)}</li>
              ))}
            </ul>
          </aside>
        </div>
      </main>
    </KasseSeite>
  );
};

export default Register;
