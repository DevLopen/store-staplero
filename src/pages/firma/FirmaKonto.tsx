/**
 * Panel firmy z linku (/firma/:token) + konto osoby kontaktowej (decyzja właściciela 7.12.2026).
 * Ważny link = dostęp do skrzynki contact.email. Stany (odpowiedź POST /api/firmen/panel/konto):
 *  a) zalogowana osoba kontaktowa: backend łączy firmę z kontem, tu krótka informacja i link do konta,
 *  b) konto z tym adresem istnieje, nikt nie jest zalogowany: prośba o zalogowanie (adres wpisany, tylko hasło),
 *  c) zalogowany ktoś inny: informacja bez danych i „Abmelden”,
 *  d) konta nie ma: „Konto anlegen” z wpisanym adresem, tylko imię, nazwisko i hasło.
 * Panel działa dalej bez konta; ta karta jest tylko dodatkiem nad faktami firmy.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { PwFeld } from "@/components/staplero/Kasse";
import { getToken, saveUserSession } from "@/utils/auth";
import type { Language } from "@/i18n/translations";
import { FIRMA, tr } from "@/i18n/firmen.i18n";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
type Status =
    | { viewer: "linked"; newly: boolean }
    | { viewer: "other" }
    | { viewer: "anonymous"; accountExists: boolean; email: string; firstName: string; lastName: string };
type K = keyof typeof FIRMA;

const ERR: Record<string, K> = {
    LOGIN_FAILED: "kErrLogin", MISSING_FIELDS: "kErrMissing", PASSWORD_LENGTH: "kErrPw", NAME_TOO_LONG: "kErrName",
    RATE_LIMITED: "kErrRate", ACCOUNT_EXISTS: "kErrExists",
};

export default function FirmaKonto({ token, lang }: { token: string; lang: Language }) {
    const auth = useAuth();
    const T = (k: K, v: Record<string, string | number> = {}) => tr(FIRMA, k, lang, v);
    const [st, setSt] = useState<Status | null>(null);
    const [offen, setOffen] = useState(false);
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState<K | null>(null);
    const [sent, setSent] = useState(false);
    const [f, setF] = useState({ firstName: "", lastName: "", password: "" });
    const pwRef = useRef<HTMLInputElement>(null);
    const firstRef = useRef<HTMLInputElement>(null);

    const post = async (path: string, body: object, session = false) => {
        const tk = getToken();
        const r = await fetch(`${API}/firmen/panel/${path}`, {
            method: "POST",
            headers: { "Content-Type": "application/json", ...(session && tk && localStorage.getItem("isLoggedIn") === "true" ? { Authorization: `Bearer ${tk}` } : {}) },
            body: JSON.stringify({ token, ...body }),
        });
        return { ok: r.ok, status: r.status, data: await r.json().catch(() => ({})) };
    };

    const load = useCallback(async () => {
        try {
            const r = await post("konto", {}, true);
            if (!r.ok) { setSt(null); return; }
            // połączone: nowy token sesji (backend wpuszcza do panelu firmy z konta tylko tokeny wydane po połączeniu)
            if (r.data.viewer === "linked" && r.data.token && r.data.user) saveUserSession(r.data.user, r.data.token);
            setSt(r.data);
            if (r.data.viewer === "anonymous") setF((x) => ({ ...x, firstName: x.firstName || r.data.firstName || "", lastName: x.lastName || r.data.lastName || "" }));
        } catch { setSt(null); }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [token]);
    useEffect(() => { load(); }, [load, auth.isLoggedIn]);
    useEffect(() => { if (offen) (st?.viewer === "anonymous" && st.accountExists ? pwRef : firstRef).current?.focus(); }, [offen]); // eslint-disable-line react-hooks/exhaustive-deps

    if (!st) return null;

    if (st.viewer === "linked") return (
        <section className="blatt f-konto f-konto-ok" aria-labelledby="f-konto-t" role={st.newly ? "status" : undefined}>
            <div><h2 id="f-konto-t">{T("kLinked")}</h2><p className="k-hilfe">{T("kLinkedText")}</p></div>
            <Link className="knopf knopf-rand" to="/dashboard">{T("kToAccount")}</Link>
        </section>
    );

    if (st.viewer === "other") return (
        <section className="blatt f-konto" aria-labelledby="f-konto-t">
            <div><h2 id="f-konto-t">{T("kTitle")}</h2><p className="k-hilfe">{T("kOther")}</p></div>
            <button type="button" className="knopf knopf-rand" onClick={() => { auth.logout(); setErr(null); }}>{T("kLogout")}</button>
        </section>
    );

    const login = st.accountExists;
    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (busy) return;
        setErr(null);
        if (login ? !f.password : !f.firstName.trim() || !f.lastName.trim() || !f.password) return setErr("kErrMissing");
        if (!login && f.password.length < 6) return setErr("kErrPw");
        setBusy(true);
        try {
            const r = login
                ? await post("anmelden", { password: f.password })
                : await post("registrieren", { firstName: f.firstName.trim(), lastName: f.lastName.trim(), password: f.password, language: lang });
            if (!r.ok) {
                const code = r.data?.code || (r.status === 429 ? "RATE_LIMITED" : "");
                setErr(ERR[code] || "kErrServer");
                if (code === "ACCOUNT_EXISTS") await load();
                pwRef.current?.focus();
                return;
            }
            // sesja jak po zwykłym logowaniu; status przeładuje się przez auth.isLoggedIn i pokaże „verbunden”
            auth.login(r.data.user, r.data.token);
            setOffen(false);
            setF({ firstName: "", lastName: "", password: "" });
        } catch { setErr("kErrServer"); }
        finally { setBusy(false); }
    };
    const forgot = async () => {
        setErr(null);
        const r = await post("passwort", {}).catch(() => null);
        if (r?.ok) setSent(true); else setErr(r?.status === 429 ? "kErrRate" : "kErrServer");
    };

    const fehler = err ? { "aria-invalid": true as const, "aria-describedby": "f-konto-err" } : {};
    const legal = T("kLegal").split(/(\{terms\}|\{privacy\})/).map((part, i) =>
        part === "{terms}" ? <Link key={i} to="/agb" target="_blank">{T("kTerms")}</Link>
            : part === "{privacy}" ? <Link key={i} to="/datenschutz" target="_blank">{T("kPrivacy")}</Link> : part);

    return (
        <section className={`blatt f-konto${offen ? " f-konto-offen" : ""}`} aria-labelledby="f-konto-t">
            <div><h2 id="f-konto-t">{T("kTitle")}</h2><p className="k-hilfe">{T(login ? "kLogin" : "kNew", { email: st.email })}</p></div>
            {!offen && <button type="button" className="knopf knopf-signal" aria-expanded={false} aria-controls="f-konto-form" onClick={() => setOffen(true)}>{T(login ? "kLoginBtn" : "kNewBtn")}</button>}
            {offen && <form id="f-konto-form" className="f-konto-form" onSubmit={submit} noValidate>
                <div className="k-felder d-felder konto-felder">
                    <label className="d-voll">
                        {T("kEmail")}
                        <input name="email" type="email" autoComplete="username" value={st.email} readOnly aria-readonly="true" className="fest" aria-describedby="f-konto-fest" />
                        <span id="f-konto-fest" className="k-hilfe">{T("kEmailFixed")}</span>
                    </label>
                    {!login && <>
                        <label>{T("kFirst")}
                            <input ref={firstRef} name="firstName" autoComplete="given-name" autoCapitalize="words" maxLength={50} value={f.firstName} onChange={(e) => setF({ ...f, firstName: e.target.value })} />
                        </label>
                        <label>{T("kLast")}
                            <input name="lastName" autoComplete="family-name" autoCapitalize="words" maxLength={50} value={f.lastName} onChange={(e) => setF({ ...f, lastName: e.target.value })} />
                        </label>
                    </>}
                    <label className="d-voll">
                        {T("kPassword")}
                        <PwFeld ref={pwRef} name="password" autoComplete={login ? "current-password" : "new-password"} maxLength={128} value={f.password}
                            onChange={(e) => setF({ ...f, password: e.target.value })} {...fehler} />
                        {!login && <span className="k-hilfe">{T("kPwHint")}</span>}
                    </label>
                </div>
                {login && <p className="konto-neben"><button type="button" className="textlink d-textknopf" onClick={forgot}>{T("kForgot")}</button></p>}
                {sent && <p className="k-status" role="status">{T("kForgotSent", { email: st.email })}</p>}
                {err && <p id="f-konto-err" className="k-fehler" role="alert">{T(err)}</p>}
                <div className="f-konto-knoepfe">
                    <button type="submit" className="knopf knopf-signal" disabled={busy} aria-busy={busy || undefined}>{busy ? T("kBusy") : T(login ? "kLoginSubmit" : "kNewSubmit")}</button>
                    <button type="button" className="knopf knopf-rand" onClick={() => { setOffen(false); setErr(null); }}>{T("kCancel")}</button>
                </div>
                {!login && <p className="k-hilfe konto-recht">{legal}</p>}
            </form>}
        </section>
    );
}
