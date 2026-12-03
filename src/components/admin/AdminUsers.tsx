/**
 * Benutzer (panel z prawej, 3.12): lista od najnowszych (createdAt malejąco, sortuje backend), wiersz otwiera edycję z prawej.
 * Edycja: Vorname, Nachname, E-Mail, Telefon, Adresse, Sprache. Hasło i rola NIE są edytowalne (rola tylko widoczna).
 * Backend: GET/PATCH /api/auth/users/:id (tylko admin). Adres: /admin?benutzer=<id>#users.
 */
import { useSearchHandoff, Avatar } from "@/pages/admin/adminUi";
import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Search, ChevronLeft, ChevronRight, RefreshCw, Loader2, ShieldCheck, User } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import AdmSheet, { KV, SheetSection, useSheetParam } from "@/pages/admin/AdmSheet";
import "./admin-orders.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const fmtDate = (s?: string) => (s ? new Date(s).toLocaleDateString("de-DE") : "");
const fmtEur = (n: number) => (n || 0).toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
const fullName = (u: any) => u.name || [u.firstName, u.lastName].filter(Boolean).join(" ") || u.email;
const ORDER_STATUS: Record<string, [string, string]> = {
    pending: ["Ausstehend", "warn"], paid: ["Bezahlt", ""], cancelled: ["Storniert", "bad"], expired: ["Abgelaufen", "none"], completed: ["Abgeschlossen", ""],
};
const LANGS: { id: string; label: string }[] = [
    { id: "de", label: "Deutsch" }, { id: "en", label: "English" }, { id: "pl", label: "Polski" }, { id: "uk", label: "Українська" },
];
const ROLES = [{ id: "", label: "Alle" }, { id: "user", label: "Kunden" }, { id: "admin", label: "Admins" }];

const authH = () => ({ "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem("token")}` });
const Chevron = () => <svg className="adm-sh-go" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>;
const Role = ({ admin }: { admin: boolean }) => admin
    ? <span className="adm-role admin"><ShieldCheck aria-hidden="true" /> Admin</span>
    : <span className="adm-role"><User aria-hidden="true" /> Kunde</span>;

const AdminUsers = () => {
    const [users,      setUsers]      = useState<any[]>([]);
    const [loading,    setLoading]    = useState(true);
    const [search,     setSearch]     = useState("");
    useSearchHandoff("users", setSearch);
    const [roleFilter, setRoleFilter] = useState("");
    const [page,       setPage]       = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [total,      setTotal]      = useState(0);
    const [openId, openSheet, closeSheet] = useSheetParam("benutzer");

    const fetch_ = useCallback(async () => {
        setLoading(true);
        try {
            const p = new URLSearchParams({ page: String(page), limit: "20", ...(search && { search }), ...(roleFilter && { role: roleFilter }) });
            const res = await fetch(`${API}/auth/users?${p}`, { headers: authH() });
            if (res.ok) {
                const d = await res.json();
                setUsers(d.users || []);
                setTotal(d.total || d.users?.length || 0);
                setTotalPages(d.totalPages || 1);
            }
        } catch { /* leer */ } finally { setLoading(false); }
    }, [page, search, roleFilter]);

    useEffect(() => { fetch_(); }, [fetch_]);
    useEffect(() => { setPage(1); }, [search, roleFilter]);

    return (
        <div className="ao">
            <div className="adm-ph">
                <h1>Benutzer</h1>
                <p><b>{total}</b> {roleFilter === "admin" ? "Admins" : roleFilter === "user" ? "Kunden" : "Konten"} · neueste zuerst</p>
            </div>

            <div className="ao-bar">
                <div className="adm-seg" role="group" aria-label="Rolle filtern">
                    {ROLES.map(r => <button key={r.id || "all"} type="button" aria-pressed={roleFilter === r.id} onClick={() => setRoleFilter(r.id)}>{r.label}</button>)}
                </div>
                <label className="ao-search">
                    <Search aria-hidden="true" />
                    <input type="search" placeholder="Name oder E-Mail" value={search} onChange={e => setSearch(e.target.value)} aria-label="Benutzer durchsuchen" />
                </label>
                <button type="button" className="adm-btn o ico" onClick={fetch_} aria-label="Aktualisieren" title="Aktualisieren"><RefreshCw /></button>
            </div>

            <div className="adm-card ao-list" aria-busy={loading || undefined}>
                <div className="ao-head au-head" aria-hidden="true">
                    <span>Name</span><span>E-Mail</span><span>Online-Kurse</span><span>Registriert</span><span>Rolle</span><span />
                </div>
                {loading && users.length === 0 ? (
                    [0, 1, 2, 3].map(i => <div key={i} className="ao-row sk"><span className="adm-sk" style={{ height: 14, width: "70%" }} /><span className="adm-sk" style={{ height: 14, width: "80%" }} /></div>)
                ) : users.length === 0 ? (
                    <div className="adm-empty"><p>{search ? "Keine Treffer für diese Suche." : "Keine Benutzer."}</p></div>
                ) : users.map(u => {
                    const id = String(u._id || u.id);
                    return <button key={id} type="button" className="ao-row au-row" aria-current={openId === id || undefined} onClick={() => openSheet(id)}>
                        <span className="ao-who"><Avatar name={fullName(u)} /><span><b>{fullName(u)}</b><small>{u.email}</small></span></span>
                        <span className="ao-nr au-mail"><small>{u.email}</small></span>
                        <span className="ao-ppl ao-mute">{u.activeCourses ?? 0} aktiv{(u.purchasedCoursesCount ?? 0) > 0 ? ` / ${u.purchasedCoursesCount}` : ""}</span>
                        <span className="ao-sum au-date">{fmtDate(u.createdAt)}</span>
                        <span className="ao-st"><Role admin={!!u.isAdmin} /></span>
                        <Chevron />
                    </button>;
                })}
            </div>

            {totalPages > 1 && (
                <div className="ao-pages">
                    <span>Seite {page} von {totalPages} · {total} Benutzer</span>
                    <div>
                        <button type="button" className="adm-btn o ico s" onClick={() => setPage(p => p - 1)} disabled={page <= 1} aria-label="Vorherige Seite"><ChevronLeft /></button>
                        <button type="button" className="adm-btn o ico s" onClick={() => setPage(p => p + 1)} disabled={page >= totalPages} aria-label="Nächste Seite"><ChevronRight /></button>
                    </div>
                </div>
            )}

            {openId && <UserSheet key={openId} id={openId} onClose={closeSheet}
                onSaved={u => setUsers(prev => prev.map(x => String(x._id || x.id) === u.id ? { ...x, ...u } : x))} />}
        </div>
    );
};

type Form = { firstName: string; lastName: string; email: string; phone: string; address: string; postalCode: string; city: string; language: string };
const EMPTY: Form = { firstName: "", lastName: "", email: "", phone: "", address: "", postalCode: "", city: "", language: "" };
const pick = (u: any): Form => ({ firstName: u.firstName || "", lastName: u.lastName || "", email: u.email || "", phone: u.phone || "",
    address: u.address || "", postalCode: u.postalCode || "", city: u.city || "", language: u.language || "" });

function UserSheet({ id, onClose, onSaved }: { id: string; onClose: () => void; onSaved: (u: any) => void }) {
    const navigate = useNavigate();
    const { toast } = useToast();
    const [data, setData] = useState<any | null>(null);
    const [err, setErr] = useState("");
    const [f, setF] = useState<Form>(EMPTY);
    const base = useRef<string>(JSON.stringify(EMPTY));
    const [busy, setBusy] = useState(false);
    const [fieldErr, setFieldErr] = useState<Partial<Record<keyof Form, string>>>({});

    useEffect(() => {
        let off = false;
        fetch(`${API}/auth/users/${id}`, { headers: authH() })
            .then(async r => { const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.message || "Benutzer nicht gefunden"); return d; })
            .then(d => { if (off) return; setData(d); const v = pick(d.user); setF(v); base.current = JSON.stringify(v); })
            .catch(e => { if (!off) setErr(e.message); });
        return () => { off = true; };
    }, [id]);

    const dirty = !!data && JSON.stringify(f) !== base.current;
    const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement>) => { setF(p => ({ ...p, [k]: e.target.value })); setFieldErr(p => ({ ...p, [k]: undefined })); };

    const save = async () => {
        const fe: typeof fieldErr = {};
        if (!f.firstName.trim()) fe.firstName = "Bitte den Vornamen angeben.";
        if (!f.lastName.trim()) fe.lastName = "Bitte den Nachnamen angeben.";
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) fe.email = "Bitte eine gültige E-Mail-Adresse angeben.";
        setFieldErr(fe);
        if (Object.keys(fe).length) return;
        setBusy(true);
        try {
            const res = await fetch(`${API}/auth/users/${id}`, { method: "PATCH", headers: authH(), body: JSON.stringify(f) });
            const d = await res.json().catch(() => ({}));
            if (!res.ok) {
                if (d.field) setFieldErr({ [d.field]: d.message });
                else toast({ title: d.message || "Speichern fehlgeschlagen", variant: "destructive" });
                return;
            }
            const v = pick(d.user);
            setF(v); base.current = JSON.stringify(v);
            setData((p: any) => ({ ...p, user: d.user }));
            onSaved(d.user);
            toast({ title: "Benutzer gespeichert" });
        } catch { toast({ title: "Speichern fehlgeschlagen", variant: "destructive" }); }
        finally { setBusy(false); }
    };

    const u = data?.user;
    const name = u ? [f.firstName, f.lastName].filter(Boolean).join(" ") || u.email : "";
    const field = (k: keyof Form, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, wide = false) =>
        <div className={`adm-f ${wide ? "w" : ""}`}>
            <label htmlFor={`au-${k}`}>{label}</label>
            <input id={`au-${k}`} className="border-input" value={f[k]} onChange={set(k)} aria-invalid={!!fieldErr[k] || undefined}
                aria-describedby={fieldErr[k] ? `au-${k}-e` : undefined} {...props} />
            {fieldErr[k] && <small id={`au-${k}-e`} className="err">{fieldErr[k]}</small>}
        </div>;

    return <AdmSheet open onClose={onClose} dirty={dirty} busy={busy}
        title={u ? name : err ? "Benutzer" : "Lädt …"} sub={u ? `${u.email} · seit ${fmtDate(u.createdAt)}` : undefined}
        lead={u ? <Avatar name={name} size={40} /> : undefined} aside={u ? <Role admin={u.isAdmin} /> : undefined}
        footer={u && <>
            <button type="button" className="adm-btn o" onClick={onClose} disabled={busy}>{dirty ? "Abbrechen" : "Schließen"}</button>
            <button type="button" className="adm-btn p" onClick={save} disabled={!dirty || busy} aria-busy={busy || undefined}>{busy && <Loader2 className="ao-spin" />}Speichern</button>
        </>}>
        {err ? <p className="adm-sh-msg bad">{err}</p> : !u ? <span className="adm-sk" style={{ height: 220 }} /> : <>
            <form className="adm-sh-sec" onSubmit={e => { e.preventDefault(); save(); }}>
                <div className="adm-sh-sec-hd"><h3>Kontaktdaten</h3></div>
                <div className="adm-sh-box adm-sh-fg">
                    {field("firstName", "Vorname", { autoComplete: "off", maxLength: 50 })}
                    {field("lastName", "Nachname", { autoComplete: "off", maxLength: 50 })}
                    {field("email", "E-Mail", { type: "email", autoComplete: "off", inputMode: "email", maxLength: 254 }, true)}
                    {field("phone", "Telefon", { type: "tel", autoComplete: "off", maxLength: 40 }, true)}
                    {field("address", "Straße und Hausnummer", { autoComplete: "off", maxLength: 120 }, true)}
                    {field("postalCode", "PLZ", { autoComplete: "off", inputMode: "numeric", maxLength: 12 })}
                    {field("city", "Ort", { autoComplete: "off", maxLength: 80 })}
                    <div className="adm-f w">
                        <label id="au-lang">Sprache der E-Mails</label>
                        <div className="adm-seg" role="group" aria-labelledby="au-lang">
                            {LANGS.map(l => <button key={l.id} type="button" aria-pressed={f.language === l.id} onClick={() => setF(p => ({ ...p, language: p.language === l.id ? "" : l.id }))}>{l.label}</button>)}
                        </div>
                        {!f.language && <small>Nicht gesetzt: E-Mails gehen auf Deutsch.</small>}
                    </div>
                    {f.email.trim().toLowerCase() !== (u.email || "").toLowerCase() && <p className="adm-sh-note w">
                        Die neue Adresse gilt für die Anmeldung und künftige E-Mails. Bestehende Bestellungen und Rechnungen behalten die alte Adresse.
                    </p>}
                    <button type="submit" hidden />
                </div>
            </form>

            <SheetSection title="Konto">
                <KV rows={[
                    ["Rolle", <><Role admin={u.isAdmin} /><span className="ao-mute"> · nur per Skript änderbar</span></>],
                    ["Registriert", fmtDate(u.createdAt)],
                    ["Zuletzt geändert", fmtDate(u.updatedAt)],
                    ["Passwort", <span className="ao-mute">Ändert der Benutzer selbst über „Passwort vergessen“.</span>],
                ]} />
            </SheetSection>

            <SheetSection flush title={<>Bestellungen<span className="ao-mute"> · {data.orders.length}</span></>}>
                {data.orders.length === 0 ? <p className="adm-sh-note ao-pad">Keine Bestellungen.</p> : <ul className="adm-sh-list">
                    {data.orders.map((o: any) => {
                        const [lbl, tone] = ORDER_STATUS[o.status] || [o.status, "none"];
                        return <li key={o.id}><button type="button" className="adm-sh-li" onClick={() => navigate(`/admin?bestellung=${encodeURIComponent(o.orderNumber)}#orders`)}>
                            <span className="adm-sh-li-t"><b>#{o.orderNumber}</b><small>{fmtDate(o.createdAt)} · {o.items.join(", ")}</small></span>
                            <span className={`adm-st ${tone}`}>{lbl}</span>
                            <span className="adm-sh-li-v">{fmtEur(o.total)}</span>
                            <Chevron />
                        </button></li>;
                    })}
                </ul>}
            </SheetSection>

            <SheetSection flush title={<>Online-Kurse<span className="ao-mute"> · {data.courses.length}</span></>}>
                {data.courses.length === 0 ? <p className="adm-sh-note ao-pad">Keine Online-Zugänge.</p> : <ul className="adm-sh-list">
                    {data.courses.map((c: any) => {
                        const active = c.status === "active" && new Date(c.expiresAt) > new Date();
                        return <li key={c.id}>
                            <span className="adm-sh-li-t"><b>{c.title}</b><small>{c.orderNumber && c.orderNumber !== "MANUELL" ? `Bestellung #${c.orderNumber}` : "Manuell freigeschaltet"} · seit {fmtDate(c.purchaseDate)}</small></span>
                            <span className={`adm-st ${active ? "" : c.revokedAt ? "bad" : "none"}`}>{active ? `bis ${fmtDate(c.expiresAt)}` : c.revokedAt ? "Entzogen" : `Abgelaufen ${fmtDate(c.expiresAt)}`}</span>
                        </li>;
                    })}
                </ul>}
            </SheetSection>
        </>}
    </AdmSheet>;
}

export default AdminUsers;
