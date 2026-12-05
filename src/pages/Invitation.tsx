import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { KasseSeite, PwFeld } from "@/components/staplero/Kasse";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { Language } from "@/i18n/translations";
import { getToken } from "@/utils/auth";
import { fill, fmtDate } from "@/components/dashboard/panelUtils";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// Strona zaproszenia na miejsce: /einladung/:token. Warianty: nowe konto, logowanie, zalogowany
// właściwą osobą, zalogowany kimś innym, link nieważny. Pełny e-mail nie trafia do przeglądarki.
// Nowy wygląd (makieta, runda 20); stany, endpointy i komunikaty bez zmian.

type Info =
    | { status: "valid"; kind: "online" | "practical"; course: string; buyer: { name: string; company?: string; label: string };
        maskedEmail: string; language: Language; accountExists: boolean; viewer: "anonymous" | "match" | "other";
        practical: { startDate: string; endDate: string; location: string; address: string } | null;
        onlineExpiresAt: string | null; linkExpiresAt: string }
    | { status: "used"; mine: boolean }
    | { status: "expired" | "invalid" };

const T = {
    title:       { de: "Ihr Platz bei STAPLERO", en: "Your place at STAPLERO", uk: "Ваше місце в STAPLERO", pl: "Twoje miejsce w STAPLERO" },
    bookedBy:    { de: "{buyer} hat für Sie einen Platz gebucht.", en: "{buyer} has booked a place for you.", uk: "{buyer} має для вас місце на курсі.", pl: "{buyer} ma dla Ciebie miejsce na kursie." },
    course:      { de: "Kurs", en: "Course", uk: "Курс", pl: "Kurs" },
    date:        { de: "Termin", en: "Date", uk: "Дата", pl: "Termin" },
    place:       { de: "Ort", en: "Location", uk: "Місце", pl: "Miejsce" },
    access:      { de: "Online-Zugang", en: "Online access", uk: "Онлайн-доступ", pl: "Dostęp online" },
    until:       { de: "bis {d}", en: "until {d}", uk: "до {d}", pl: "do {d}" },
    accessNote:  { de: "Der Zugang läuft seit dem Kauf. Aktivieren Sie ihn jetzt, dann bleibt Ihnen die volle Lernzeit.", en: "Access started with the purchase. Activate it now to keep the full learning time.", uk: "Доступ діє з моменту покупки. Активуйте його зараз, щоб мати весь час на навчання.", pl: "Dostęp liczy się od zakupu. Aktywuj go teraz, żeby mieć cały czas na naukę." },
    linkValid:   { de: "Dieser Link ist bis {d} gültig und funktioniert einmal.", en: "This link is valid until {d} and works once.", uk: "Це посилання дійсне до {d} і спрацьовує один раз.", pl: "Ten link jest ważny do {d} i działa jeden raz." },
    forEmail:    { de: "Einladung für", en: "Invitation for", uk: "Запрошення для", pl: "Zaproszenie dla" },
    newTitle:    { de: "Konto anlegen und Zugang aktivieren", en: "Create an account and activate access", uk: "Створіть акаунт і активуйте доступ", pl: "Załóż konto i aktywuj dostęp" },
    newSub:      { de: "Ein Schritt: Name und Passwort. Die E-Mail-Adresse steht schon fest.", en: "One step: name and password. The email address is already set.", uk: "Один крок: ім’я та пароль. Електронна адреса вже вказана.", pl: "Jeden krok: imię i hasło. Adres e-mail jest już ustawiony." },
    newSubmit:   { de: "Konto anlegen und aktivieren", en: "Create account and activate", uk: "Створити акаунт і активувати", pl: "Załóż konto i aktywuj" },
    loginTitle:  { de: "Anmelden und Zugang aktivieren", en: "Log in and activate access", uk: "Увійдіть і активуйте доступ", pl: "Zaloguj się i aktywuj dostęp" },
    loginSub:    { de: "Zu dieser E-Mail-Adresse gibt es schon ein Konto.", en: "There is already an account for this email address.", uk: "Для цієї адреси вже є акаунт.", pl: "Dla tego adresu e-mail istnieje już konto." },
    loginSubmit: { de: "Anmelden und aktivieren", en: "Log in and activate", uk: "Увійти й активувати", pl: "Zaloguj się i aktywuj" },
    forgotSent:  { de: "Wir haben einen Link zum Zurücksetzen an {e} geschickt. Danach öffnen Sie diese Einladung erneut.", en: "We sent a reset link to {e}. Afterwards, open this invitation again.", uk: "Ми надіслали посилання для скидання на {e}. Після цього знову відкрийте це запрошення.", pl: "Wysłaliśmy link do zmiany hasła na {e}. Potem otwórz to zaproszenie ponownie." },
    matchTitle:  { de: "Zugang aktivieren", en: "Activate access", uk: "Активувати доступ", pl: "Aktywuj dostęp" },
    matchSub:    { de: "Sie sind mit der eingeladenen E-Mail-Adresse angemeldet.", en: "You are logged in with the invited email address.", uk: "Ви увійшли з адресою, на яку надіслано запрошення.", pl: "Jesteś zalogowany adresem, na który wysłano zaproszenie." },
    otherTitle:  { de: "Andere Anmeldung", en: "Different account", uk: "Інший акаунт", pl: "Inne konto" },
    otherSub:    { de: "Diese Einladung ist für {e}. Sie sind gerade mit {me} angemeldet. Melden Sie sich ab und öffnen Sie die Einladung mit der richtigen E-Mail-Adresse.", en: "This invitation is for {e}. You are logged in as {me}. Log out and open the invitation with the right email address.", uk: "Це запрошення для {e}. Зараз ви увійшли як {me}. Вийдіть і відкрийте запрошення з правильною адресою.", pl: "To zaproszenie jest dla {e}. Jesteś zalogowany jako {me}. Wyloguj się i otwórz zaproszenie właściwym adresem." },
    logout:      { de: "Abmelden", en: "Log out", uk: "Вийти", pl: "Wyloguj się" },
    activated:   { de: "Zugang aktiviert", en: "Access activated", uk: "Доступ активовано", pl: "Dostęp aktywowany" },
    activatedTx: { de: "Ihr Platz ist jetzt in Ihrem Kundenkonto.", en: "Your place is now in your account.", uk: "Ваше місце тепер у вашому кабінеті.", pl: "Twoje miejsce jest teraz w Twoim panelu." },
    toAccount:   { de: "Zum Kundenkonto", en: "Go to my account", uk: "До кабінету", pl: "Do panelu" },
    usedTitle:   { de: "Einladung bereits angenommen", en: "Invitation already accepted", uk: "Запрошення вже прийнято", pl: "Zaproszenie zostało już przyjęte" },
    usedTx:      { de: "Dieser Link wurde schon verwendet. Melden Sie sich mit dem Konto an, mit dem Sie die Einladung angenommen haben.", en: "This link has already been used. Log in with the account you used to accept the invitation.", uk: "Це посилання вже використано. Увійдіть з акаунтом, яким ви прийняли запрошення.", pl: "Ten link został już użyty. Zaloguj się kontem, którym przyjęto zaproszenie." },
    toLogin:     { de: "Zur Anmeldung", en: "Go to login", uk: "До входу", pl: "Do logowania" },
    badTitle:    { de: "Dieser Link funktioniert nicht mehr", en: "This link no longer works", uk: "Це посилання більше не працює", pl: "Ten link już nie działa" },
    expiredTx:   { de: "Die Einladung ist abgelaufen. Bitten Sie die Person, die gebucht hat, Ihnen eine neue Einladung zu schicken.", en: "The invitation has expired. Ask the person who booked to send you a new invitation.", uk: "Термін дії запрошення минув. Попросіть особу, яка бронювала, надіслати нове запрошення.", pl: "Zaproszenie wygasło. Poproś osobę, która dokonała rezerwacji, o nowe zaproszenie." },
    invalidTx:   { de: "Der Link ist ungültig oder wurde durch eine neuere Einladung ersetzt. Nutzen Sie den Link aus der neuesten E-Mail oder fragen Sie die Person, die gebucht hat.", en: "The link is invalid or has been replaced by a newer invitation. Use the link from the latest email or ask the person who booked.", uk: "Посилання недійсне або його замінило новіше запрошення. Скористайтеся посиланням з останнього листа або зверніться до особи, яка бронювала.", pl: "Link jest nieprawidłowy albo zastąpiło go nowsze zaproszenie. Użyj linku z najnowszej wiadomości albo zapytaj osobę, która dokonała rezerwacji." },
    contact:     { de: "Fragen? Schreiben Sie uns an", en: "Questions? Write to us at", uk: "Є питання? Напишіть нам на", pl: "Masz pytania? Napisz do nas na" },
    errWrong:    { de: "Diese Einladung ist für eine andere E-Mail-Adresse.", en: "This invitation is for a different email address.", uk: "Це запрошення для іншої адреси.", pl: "To zaproszenie jest dla innego adresu e-mail." },
    errExists:   { de: "Zu dieser E-Mail-Adresse gibt es schon ein Konto. Bitte melden Sie sich an.", en: "An account already exists for this email address. Please log in.", uk: "Для цієї адреси вже є акаунт. Будь ласка, увійдіть.", pl: "Dla tego adresu istnieje już konto. Zaloguj się." },
} as const;
type Key = keyof typeof T;

// kod błędu z backendu → tekst (wspólne klucze z logowaniem i rejestracją)
const ERR: Record<string, string> = {
    MISSING_FIELDS: "register.errMissing",
    NAME_TOO_LONG: "register.errName",
    PASSWORD_LENGTH: "register.errPassword",
    LOGIN_FAILED: "login.errFailed",
    RATE_LIMITED: "login.errRate",
};

const Invitation = () => {
    const { token = "" } = useParams();
    const navigate = useNavigate();
    const { toast } = useToast();
    const auth = useAuth();
    const { t, language, setLanguage } = useLanguage();
    const L = (k: Key, v: Record<string, string | number> = {}) => fill(T[k][language] ?? T[k].de, v);

    const [info, setInfo] = useState<Info | null>(null);
    const [loadFailed, setLoadFailed] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [forgotSent, setForgotSent] = useState(false);
    const [done, setDone] = useState(false);
    const [form, setForm] = useState({ firstName: "", lastName: "", password: "" });
    const passwordRef = useRef<HTMLInputElement>(null);
    const langApplied = useRef(false);

    const load = useCallback(async () => {
        setLoadFailed(false);
        try {
            const tk = getToken();
            const res = await fetch(`${API_URL}/invitations/${encodeURIComponent(token)}`, {
                headers: tk && localStorage.getItem("isLoggedIn") === "true" ? { Authorization: `Bearer ${tk}` } : {},
            });
            if (res.status === 429) { setError("login.errRate"); setLoadFailed(true); return; }
            const data = await res.json();
            setInfo(data);
            // Język zaproszenia przy pierwszym otwarciu; potem działa przełącznik języka strony
            if (data.status === "valid" && !langApplied.current) {
                langApplied.current = true;
                const flag = `invite-lang-${token.slice(0, 12)}`;
                try {
                    if (!sessionStorage.getItem(flag)) {
                        sessionStorage.setItem(flag, "1");
                        if (data.language && data.language !== language) setLanguage(data.language);
                    }
                } catch { /* prywatne okno */ }
            }
        } catch {
            setLoadFailed(true);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [token]);

    useEffect(() => { load(); }, [load]);

    const finish = (data: any) => {
        if (data?.token && data?.user) auth.login(data.user, data.token);
        setDone(true);
        toast({ title: L("activated"), description: L("activatedTx") });
        navigate(data?.redirect || "/dashboard#kurse");
    };

    const fail = (code?: string) => {
        if (code === "EXPIRED") return setInfo({ status: "expired" });
        if (code === "INVALID") return setInfo({ status: "invalid" });
        if (code === "USED") return setInfo({ status: "used", mine: false });
        if (code === "WRONG_ACCOUNT") return setError("__wrong");
        if (code === "ACCOUNT_EXISTS") { setError("__exists"); load(); return; }
        setError(ERR[code || ""] || "register.errServer");
    };

    const post = async (path: string, body?: object, withAuth = false) => {
        const tk = getToken();
        const res = await fetch(`${API_URL}/invitations/${encodeURIComponent(token)}/${path}`, {
            method: "POST",
            headers: { "Content-Type": "application/json", ...(withAuth && tk ? { Authorization: `Bearer ${tk}` } : {}) },
            body: JSON.stringify(body || {}),
        });
        const data = await res.json().catch(() => ({}));
        return { ok: res.ok, status: res.status, data };
    };

    const submit = async (e: React.FormEvent, mode: "register" | "login" | "claim") => {
        e.preventDefault();
        if (busy) return;
        setError(null);
        if (mode === "register" && (!form.firstName.trim() || !form.lastName.trim() || !form.password)) return setError("register.errMissing");
        if (mode === "register" && form.password.length < 6) return setError("register.errPassword");
        if (mode === "login" && !form.password) return setError("login.errMissing");
        setBusy(true);
        try {
            const r = mode === "register"
                ? await post("register", { firstName: form.firstName.trim(), lastName: form.lastName.trim(), password: form.password, language })
                : mode === "login"
                    ? await post("login", { password: form.password })
                    : await post("claim", {}, true);
            if (!r.ok) {
                fail(r.data?.code || (r.status === 429 ? "RATE_LIMITED" : ""));
                if (mode === "login") passwordRef.current?.focus();
                return;
            }
            finish(r.data);
        } catch {
            setError("register.errServer");
        } finally {
            setBusy(false);
        }
    };

    const forgot = async () => {
        setError(null);
        const r = await post("forgot").catch(() => null);
        if (r?.ok) setForgotSent(true);
        else fail(r?.data?.code || (r?.status === 429 ? "RATE_LIMITED" : ""));
    };

    const logout = () => {
        auth.logout();
        setError(null);
        load();
    };

    const errorText = error === "__wrong" ? L("errWrong") : error === "__exists" ? L("errExists") : error ? t(error) : "";
    const errorBox = error && <p id="invite-error" role="alert" className="k-fehler">{errorText}</p>;
    const contactLine = (
        <p className="konto-kontakt">
            {L("contact")} <a href="mailto:info@staplero.de">info@staplero.de</a>
        </p>
    );

    const shell = (children: React.ReactNode) => (
        <KasseSeite art="konto">
            <main id="inhalt" className="kasse2 konto">{children}</main>
        </KasseSeite>
    );

    if (!info) {
        return shell(loadFailed
            ? (
                <div className="konto-karte blatt">
                    <p role="alert">{error ? t(error) : t("register.errServer")}</p>
                    <div className="konto-knoepfe"><button className="knopf knopf-signal" type="button" onClick={load}>OK</button></div>
                </div>
            )
            : <p className="ko-laden" role="status">{t("checkoutSuccess.loading").replace(/\.\.\.$/, "")}</p>);
    }

    // ── Nieważny / wygasły / już użyty link ─────────────────────────────────
    if (info.status !== "valid") {
        const used = info.status === "used";
        const mine = used && info.mine;
        return shell(
            <div className="konto-karte blatt">
                <h1>{mine ? L("activated") : used ? L("usedTitle") : L("badTitle")}</h1>
                <p className="konto-lead">{mine ? L("activatedTx") : used ? L("usedTx") : info.status === "expired" ? L("expiredTx") : L("invalidTx")}</p>
                {(mine || used) && (
                    <div className="konto-knoepfe">
                        <Link className="knopf knopf-signal" to={mine ? "/dashboard#kurse" : "/login"}>{mine ? L("toAccount") : L("toLogin")}</Link>
                    </div>
                )}
                {contactLine}
            </div>
        );
    }

    // ── Ważne zaproszenie ───────────────────────────────────────────────────
    const lang = language as Language;
    const p = info.practical;
    const courseDate = p
        ? p.endDate && p.endDate !== p.startDate
            ? `${fmtDate(p.startDate, lang, { day: "numeric", month: "long" })} - ${fmtDate(p.endDate, lang, { day: "numeric", month: "long", year: "numeric" })}`
            : fmtDate(p.startDate, lang, { weekday: "long", day: "numeric", month: "long", year: "numeric" })
        : "";
    const viewer = auth.isLoggedIn ? info.viewer : "anonymous";

    const lockedEmail = (
        <label className="d-voll">
            {t("login.email")}
            <input id="invite-email" value={info.maskedEmail} readOnly aria-readonly="true" tabIndex={-1} className="fest" />
        </label>
    );

    const legal = t("register.legal").split(/(\{terms\}|\{privacy\})/).map((part, i) =>
        part === "{terms}" ? <Link key={i} to="/agb" target="_blank">{t("register.terms")}</Link>
            : part === "{privacy}" ? <Link key={i} to="/datenschutz" target="_blank">{t("register.privacy")}</Link>
                : part);

    let action: React.ReactNode;
    if (viewer === "match") {
        action = (
            <form onSubmit={(e) => submit(e, "claim")} noValidate>
                <h2>{L("matchTitle")}</h2>
                <p className="k-hilfe">{L("matchSub")}</p>
                {errorBox}
                <button className="knopf knopf-signal" type="submit" disabled={busy || done} aria-busy={busy}>{L("matchTitle")}</button>
            </form>
        );
    } else if (viewer === "other") {
        action = (
            <div>
                <h2>{L("otherTitle")}</h2>
                <p className="k-hilfe">{L("otherSub", { e: info.maskedEmail, me: auth.userEmail })}</p>
                <div className="konto-knoepfe"><button className="knopf knopf-rand" type="button" onClick={logout}>{L("logout")}</button></div>
            </div>
        );
    } else if (info.accountExists) {
        action = (
            <form onSubmit={(e) => submit(e, "login")} noValidate>
                <h2>{L("loginTitle")}</h2>
                <p className="k-hilfe">{L("loginSub")}</p>
                <div className="k-felder d-felder konto-felder">
                    {lockedEmail}
                    <label className="d-voll">
                        {t("login.password")}
                        <PwFeld id="invite-password" ref={passwordRef} autoComplete="current-password" value={form.password}
                            onChange={(e) => setForm({ ...form, password: e.target.value })}
                            aria-invalid={!!error || undefined} aria-describedby={error ? "invite-error" : undefined} />
                    </label>
                </div>
                <p className="konto-neben"><button type="button" onClick={forgot} className="textlink d-textknopf">{t("login.forgot")}</button></p>
                {forgotSent && <p role="status" className="k-status">{L("forgotSent", { e: info.maskedEmail })}</p>}
                {errorBox}
                <button className="knopf knopf-signal" type="submit" disabled={busy || done} aria-busy={busy}>
                    {busy ? t("login.loading") : L("loginSubmit")}
                </button>
            </form>
        );
    } else {
        action = (
            <form onSubmit={(e) => submit(e, "register")} noValidate>
                <h2>{L("newTitle")}</h2>
                <p className="k-hilfe">{L("newSub")}</p>
                <div className="k-felder d-felder konto-felder">
                    {lockedEmail}
                    <label>
                        {t("register.firstName")}
                        <input id="invite-first" autoComplete="given-name" autoCapitalize="words" value={form.firstName} maxLength={50}
                            onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
                    </label>
                    <label>
                        {t("register.lastName")}
                        <input id="invite-last" autoComplete="family-name" autoCapitalize="words" value={form.lastName} maxLength={50}
                            onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
                    </label>
                    <label className="d-voll">
                        {t("register.password")}
                        <PwFeld id="invite-new-password" autoComplete="new-password" value={form.password} minLength={6}
                            onChange={(e) => setForm({ ...form, password: e.target.value })} aria-describedby="invite-pw-hint" />
                        <span id="invite-pw-hint" className="k-hilfe">{t("register.passwordHint")}</span>
                    </label>
                </div>
                {errorBox}
                <button className="knopf knopf-signal" type="submit" disabled={busy || done} aria-busy={busy}>
                    {busy ? t("register.loading") : L("newSubmit")}
                </button>
                <p className="k-hilfe konto-recht">{legal}</p>
            </form>
        );
    }

    return shell(
        <div className="konto-karte konto-breit blatt">
            <div>
                <h1>{L("title")}</h1>
                <p className="konto-lead">{L("bookedBy", { buyer: info.buyer.label })}</p>
            </div>
            <dl className="ku-daten einl-daten">
                <div><dt>{L("course")}</dt><dd>{info.course}</dd></div>
                {p && <>
                    <div><dt>{L("date")}</dt><dd>{courseDate}</dd></div>
                    <div><dt>{L("place")}</dt><dd>{p.location}{p.address && <span className="ka-adresse">{p.address}</span>}</dd></div>
                </>}
                {info.onlineExpiresAt && (
                    <div><dt>{L("access")}</dt><dd>{L("until", { d: fmtDate(info.onlineExpiresAt, lang, { day: "numeric", month: "long", year: "numeric" }) })}</dd></div>
                )}
                <div><dt>{L("forEmail")}</dt><dd>{info.maskedEmail}</dd></div>
            </dl>
            {info.onlineExpiresAt && <p className="k-hilfe">{L("accessNote")}</p>}

            {action}

            <p className="k-hilfe einl-gueltig">
                {L("linkValid", { d: fmtDate(info.linkExpiresAt, lang, { day: "numeric", month: "long", year: "numeric" }) })}
            </p>
            {contactLine}
        </div>
    );
};

export default Invitation;
