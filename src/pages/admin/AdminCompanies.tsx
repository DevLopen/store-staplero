/**
 * Firmen (Firmenzugang, 3.12): firmy umówione poza stroną. Lista + panel z prawej (AdmSheet), adres /admin?firma=<id>#firmen.
 * Admin zakłada firmę (osoba kontaktowa: Vorname i Nachname osobno), system tworzy po jednym kodzie na miejsce,
 * osoba kontaktowa dostaje mail z linkiem do panelu firmy (bez kodów). W panelu z prawej: kody i miejsca z akcjami wg Q3–Q5:
 * nowy kod tylko dla wolnego miejsca, zwolnienie tylko miejsca w trakcie, ukończone zablokowane, mniej miejsc = usunięte wolne kody.
 * Backend: /api/firmen/admin (tylko admin).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Search, RefreshCw, Loader2, Plus, Download, Mail, Link2Off, Pencil, KeyRound, RotateCcw, UserMinus, Copy, Eye, Unlink } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useConfirm } from "@/components/ConfirmDialog";
import AdmSheet, { KV, SheetSection, useSheetParam } from "./AdmSheet";
import { Tile, useSearchHandoff } from "./adminUi";
import { ADM_NEW, I, Ico } from "./AdminShell";
import "@/components/admin/admin-orders.css";
import "./admin-companies.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const authH = () => ({ "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem("token")}` });

type State = "active" | "planned" | "inactive" | "expired";
type SeatStatus = "free" | "not_started" | "in_progress" | "done";
type Row = { id: string; name: string; contactName: string; contactEmail: string; courseTitle: string; seats: number; used: number; done: number;
    validFrom: string; validTo: string; active: boolean; state: State; invoiceNumber: string };
type Seat = { id: string; code: string; status: SeatStatus; firstName: string; lastName: string; startedAt: string | null; codeCreatedAt: string;
    pinSet: boolean; locked: boolean; lastLoginAt: string | null; released: number };
type Company = { id: string; name: string; contact: { firstName: string; lastName: string; email: string; phone?: string }; courseId: string; courseTitle: string;
    seats: number; validFrom: string; validTo: string; language: Lang; active: boolean; state: State; invoiceNumber: string; note: string;
    panelLinkSentAt: string | null; panelLinkActive: boolean; createdAt: string; counts: { total: number; free: number; used: number; done: number }; seatList: Seat[];
    linkedAccounts?: Linked[] };
// 7.12: Kundenkonten der Ansprechperson, die mit dem Firmenbereich verbunden sind
type Linked = { userId: string; name: string; email: string; linkedAt: string; via: "link" | "login" | "register"; exists: boolean; emailMatches: boolean };
const VIA: Record<Linked["via"], string> = { link: "angemeldet Link geöffnet", login: "im Firmenbereich angemeldet", register: "Konto im Firmenbereich angelegt" };
type Lang = "de" | "en" | "pl" | "uk";

const LANGS: { id: Lang; label: string }[] = [{ id: "de", label: "Deutsch" }, { id: "en", label: "English" }, { id: "pl", label: "Polski" }, { id: "uk", label: "Українська" }];
const STATE: Record<State, [string, string]> = { active: ["Aktiv", ""], planned: ["Geplant", "warn"], inactive: ["Inaktiv", "none"], expired: ["Abgelaufen", "bad"] };
const SEAT: Record<SeatStatus, string> = { free: "Frei", not_started: "Nicht begonnen", in_progress: "In Bearbeitung", done: "Abgeschlossen" };
const FILTERS: { id: "all" | State; label: string }[] = [{ id: "all", label: "Alle" }, { id: "active", label: "Aktiv" }, { id: "planned", label: "Geplant" }, { id: "inactive", label: "Inaktiv" }, { id: "expired", label: "Abgelaufen" }];
const d = (s?: string | null) => (s ? (/^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(`${s}T12:00:00`) : new Date(s)).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" }) : "");
const dt = (s?: string | null) => (s ? new Date(s).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "");
const today = () => new Date().toLocaleDateString("en-CA");
const plusDays = (n: number) => { const x = new Date(); x.setDate(x.getDate() + n); return x.toLocaleDateString("en-CA"); };
const Chevron = () => <svg className="adm-sh-go" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>;
const St = ({ s }: { s: State }) => <span className={`adm-st ${STATE[s][1]}`}>{STATE[s][0]}</span>;
function SeatMark({ s }: { s: SeatStatus }) {
    if (s === "free") return <span className="afz-free">Frei</span>;
    return <span className={`adm-st ${s === "done" ? "" : s === "in_progress" ? "warn" : "none"}`}>{SEAT[s]}</span>;
}

async function api(path: string, init: RequestInit = {}) {
    const r = await fetch(`${API}/firmen/admin${path}`, { ...init, headers: authH() });
    const body = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(body.message || "Fehler"), { field: body.field });
    return body;
}
async function downloadPdf(id: string, name: string, seatId?: string) {
    const r = await fetch(`${API}/firmen/admin/${id}/pdf${seatId ? `?seat=${seatId}` : ""}`, { headers: authH() });
    if (!r.ok) throw new Error("PDF konnte nicht erstellt werden");
    const url = URL.createObjectURL(await r.blob());
    const a = document.createElement("a");
    a.href = url; a.download = `Zugangskarten-${name.replace(/[^\w-]+/g, "-")}.pdf`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export default function AdminCompanies() {
    const [rows, setRows] = useState<Row[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [filter, setFilter] = useState<"all" | State>("all");
    const [openId, openSheet, closeSheet] = useSheetParam("firma");
    useSearchHandoff("firmen", setSearch);

    const load = useCallback(async () => {
        setLoading(true);
        try { setRows((await api("")).companies || []); } catch { /* leer */ } finally { setLoading(false); }
    }, []);
    useEffect(() => { load(); }, [load]);
    useEffect(() => {
        const n = () => openSheet("neu");
        window.addEventListener(ADM_NEW, n);
        return () => window.removeEventListener(ADM_NEW, n);
    }, [openSheet]);

    const low = search.trim().toLowerCase();
    const shown = rows.filter(r => (filter === "all" || r.state === filter)
        && (!low || [r.name, r.contactName, r.contactEmail, r.invoiceNumber].some(x => x?.toLowerCase().includes(low))));
    const count = (f: "all" | State) => rows.filter(r => f === "all" || r.state === f).length;
    const freeActive = rows.filter(r => r.state === "active").reduce((n, r) => n + (r.seats - r.used), 0);
    const onSaved = (c: Company) => setRows(prev => {
        const row: Row = { id: c.id, name: c.name, contactName: `${c.contact.firstName} ${c.contact.lastName}`, contactEmail: c.contact.email, courseTitle: c.courseTitle,
            seats: c.counts.total, used: c.counts.used, done: c.counts.done, validFrom: c.validFrom, validTo: c.validTo, active: c.active, state: c.state, invoiceNumber: c.invoiceNumber };
        return prev.some(x => x.id === c.id) ? prev.map(x => (x.id === c.id ? row : x)) : [row, ...prev];
    });

    return <div className="ao afz">
        <div className="adm-ph afz-ph">
            <div><h1>Firmen</h1>
                <p><b>{rows.length}</b> {rows.length === 1 ? "Firma" : "Firmen"} · <b>{freeActive}</b> freie Plätze in aktiven Zugängen</p></div>
            <button type="button" className="adm-btn p" onClick={() => openSheet("neu")} aria-keyshortcuts="N"><Plus />Firma anlegen</button>
        </div>

        <div className="ao-bar">
            <div className="adm-seg" role="group" aria-label="Status filtern">
                {FILTERS.map(f => <button key={f.id} type="button" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>{f.label}<span className="n">{count(f.id)}</span></button>)}
            </div>
            <label className="ao-search">
                <Search aria-hidden="true" />
                <input type="search" placeholder="Firma, Ansprechperson oder Rechnungsnummer" value={search} onChange={e => setSearch(e.target.value)} aria-label="Firmen durchsuchen" />
            </label>
            <button type="button" className="adm-btn o ico" onClick={load} aria-label="Aktualisieren" title="Aktualisieren"><RefreshCw /></button>
        </div>

        <div className="adm-card ao-list" aria-busy={loading || undefined}>
            <div className="ao-head afz-head" aria-hidden="true"><span>Firma</span><span>Kurs</span><span>Plätze</span><span>Gültigkeit</span><span>Status</span><span /></div>
            {loading && rows.length === 0
                ? [0, 1, 2].map(i => <div key={i} className="ao-row sk"><span className="adm-sk" style={{ height: 14, width: "70%" }} /><span className="adm-sk" style={{ height: 14, width: "60%" }} /></div>)
                : shown.length === 0
                    ? <div className="adm-empty">
                        <span className="adm-empty-ic"><Ico d={I.firm} /></span>
                        <b>{rows.length ? "Keine Treffer" : "Noch keine Firmen"}</b>
                        <p>{rows.length ? "Für diese Suche oder diesen Filter gibt es keine Firma." : "Legen Sie eine Firma an: Das System erstellt die Zugangscodes und schickt der Ansprechperson den Link zum Firmenbereich."}</p>
                        {!rows.length && <button type="button" className="adm-btn p" onClick={() => openSheet("neu")}><Plus />Firma anlegen</button>}
                    </div>
                    : shown.map(r => <button key={r.id} type="button" className="ao-row afz-row" aria-current={openId === r.id || undefined} onClick={() => openSheet(r.id)}>
                        <span className="ao-who"><Tile color="orange" size={34}><Ico d={I.firm} /></Tile><span><b>{r.name}</b><small>{r.contactName}</small></span></span>
                        <span className="afz-course">{r.courseTitle}</span>
                        <span className="afz-seats"><span><b>{r.used}</b> von {r.seats} belegt</span><span className="afz-track" aria-hidden="true"><i style={{ width: `${r.seats ? Math.round(r.used / r.seats * 100) : 0}%` }} /></span></span>
                        <span className="afz-valid"><span className="afz-vf">{d(r.validFrom)} </span>bis {d(r.validTo)}</span>
                        <span className="ao-st"><St s={r.state} /></span>
                        <Chevron />
                    </button>)}
        </div>

        {openId === "neu" && <CompanyFormSheet onClose={closeSheet} onSaved={c => { onSaved(c); openSheet(c.id); }} />}
        {openId && openId !== "neu" && <CompanySheet key={openId} id={openId} onClose={closeSheet} onSaved={onSaved} />}
    </div>;
}

/* ──────────── formularz (nowa firma i edycja) ──────────── */

type Form = { name: string; firstName: string; lastName: string; email: string; phone: string; courseId: string; seats: string;
    validFrom: string; validTo: string; language: Lang; active: boolean; invoiceNumber: string; note: string; sendMail: boolean };
const emptyForm = (): Form => ({ name: "", firstName: "", lastName: "", email: "", phone: "", courseId: "", seats: "10", validFrom: today(), validTo: plusDays(90),
    language: "de", active: true, invoiceNumber: "", note: "", sendMail: true });
const formOf = (c: Company): Form => ({ name: c.name, firstName: c.contact.firstName, lastName: c.contact.lastName, email: c.contact.email, phone: c.contact.phone || "",
    courseId: c.courseId, seats: String(c.seats), validFrom: c.validFrom, validTo: c.validTo, language: c.language, active: c.active,
    invoiceNumber: c.invoiceNumber, note: c.note, sendMail: false });
const FIELD_OF: Record<string, keyof Form> = { name: "name", firstName: "firstName", lastName: "lastName", email: "email", courseId: "courseId", seats: "seats", validFrom: "validFrom", validTo: "validTo", language: "language" };

function useCourses() {
    const [courses, setCourses] = useState<{ id: string; title: string }[]>([]);
    useEffect(() => { api("/courses").then(r => setCourses(r.courses || [])).catch(() => {}); }, []);
    return courses;
}

function CompanyFields({ f, set, err, used, courses, edit }: {
    f: Form; set: <K extends keyof Form>(k: K, v: Form[K]) => void; err: Partial<Record<keyof Form, string>>; used: number;
    courses: { id: string; title: string }[]; edit: boolean;
}) {
    const field = (k: keyof Form, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, wide = false, hint?: string) =>
        <div className={`adm-f ${wide ? "w" : ""}`}>
            <label htmlFor={`fz-${k}`}>{label}</label>
            <input id={`fz-${k}`} className="border-input" value={String(f[k])} onChange={e => set(k, e.target.value as any)} aria-invalid={!!err[k] || undefined}
                aria-describedby={err[k] ? `fz-${k}-e` : hint ? `fz-${k}-h` : undefined} {...props} />
            {err[k] ? <small id={`fz-${k}-e`} className="err">{err[k]}</small> : hint && <small id={`fz-${k}-h`}>{hint}</small>}
        </div>;
    return <>
        <SheetSection title="Firma">
            <div className="adm-sh-fg">
                {field("name", "Firmenname", { autoComplete: "off", maxLength: 120 }, true)}
                {field("invoiceNumber", "Rechnungsnummer", { autoComplete: "off", maxLength: 60 }, false, "Optional")}
                <div className="adm-f">
                    <label id="fz-lang">Sprache</label>
                    <div className="adm-seg afz-langs" role="group" aria-labelledby="fz-lang">
                        {LANGS.map(l => <button key={l.id} type="button" aria-pressed={f.language === l.id} onClick={() => set("language", l.id)}>{l.label}</button>)}
                    </div>
                    <small>E-Mail, Firmenbereich und Karten</small>
                </div>
            </div>
        </SheetSection>
        <SheetSection title="Ansprechperson">
            <div className="adm-sh-fg">
                {field("firstName", "Vorname", { autoComplete: "off", maxLength: 50 })}
                {field("lastName", "Nachname", { autoComplete: "off", maxLength: 50 })}
                {field("email", "E-Mail", { type: "email", inputMode: "email", autoComplete: "off", maxLength: 254 }, false, edit ? "Neuer Link nur über „Link senden“" : undefined)}
                {field("phone", "Telefon", { type: "tel", autoComplete: "off", maxLength: 40 }, false, "Optional")}
            </div>
        </SheetSection>
        <SheetSection title="Zugang">
            <div className="adm-sh-fg">
                <div className="adm-f w">
                    <label htmlFor="fz-courseId">Online-Kurs</label>
                    <Select value={f.courseId} onValueChange={v => set("courseId", v)} disabled={edit && used > 0}>
                        <SelectTrigger id="fz-courseId" aria-invalid={!!err.courseId || undefined}><SelectValue placeholder="Kurs wählen" /></SelectTrigger>
                        <SelectContent>{courses.map(c => <SelectItem key={c.id} value={c.id}>{c.title}</SelectItem>)}</SelectContent>
                    </Select>
                    {err.courseId ? <small className="err">{err.courseId}</small> : edit && used > 0 && <small>Nicht mehr änderbar: Codes sind eingelöst.</small>}
                </div>
                {field("seats", "Plätze", { type: "number", min: Math.max(1, used), max: 500, inputMode: "numeric" }, false,
                    edit ? `Ein Code pro Platz. Mindestens ${Math.max(1, used)} (eingelöst).` : "Ein Code pro Platz")}
                <div />
                {field("validFrom", "Gültig ab", { type: "date" })}
                {field("validTo", "Gültig bis", { type: "date", min: f.validFrom })}
                <label className="adm-tg w">
                    <span><b>Zugang aktiv</b><small>Aus: Codes, Firmenbereich und Kurszugang der Mitarbeiter sind gesperrt.</small></span>
                    <Switch checked={f.active} onCheckedChange={v => set("active", v)} aria-label="Zugang aktiv" />
                </label>
                {!edit && <label className="adm-chk w">
                    <input type="checkbox" checked={f.sendMail} onChange={e => set("sendMail", e.target.checked)} />
                    <span><b>Zugangs-Mail sofort senden</b><small>Mit persönlichem Link zum Firmenbereich, ohne Codes. Sonst später über „Link senden“.</small></span>
                </label>}
            </div>
        </SheetSection>
        <SheetSection title="Notiz">
            <div className="adm-f">
                <label htmlFor="fz-note" className="sr-only">Notiz</label>
                <textarea id="fz-note" className="border-input" value={f.note} onChange={e => set("note", e.target.value)} maxLength={2000} placeholder="Nur intern, z. B. Absprache, Zahlungsweg" />
            </div>
        </SheetSection>
    </>;
}

function useCompanyForm(initial: Form) {
    const [f, setF] = useState<Form>(initial);
    const base = useRef(JSON.stringify(initial));
    const [err, setErr] = useState<Partial<Record<keyof Form, string>>>({});
    const set = <K extends keyof Form>(k: K, v: Form[K]) => { setF(p => ({ ...p, [k]: v })); setErr(p => ({ ...p, [k]: undefined })); };
    const reset = (v: Form) => { setF(v); base.current = JSON.stringify(v); setErr({}); };
    const validate = () => {
        const e: typeof err = {};
        if (!f.name.trim()) e.name = "Bitte den Firmennamen angeben.";
        if (!f.firstName.trim()) e.firstName = "Bitte den Vornamen angeben.";
        if (!f.lastName.trim()) e.lastName = "Bitte den Nachnamen angeben.";
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = "Bitte eine gültige E-Mail-Adresse angeben.";
        if (!f.courseId) e.courseId = "Bitte einen Kurs wählen.";
        const n = Number(f.seats);
        if (!Number.isInteger(n) || n < 1 || n > 500) e.seats = "Bitte 1 bis 500 Plätze angeben.";
        if (!f.validFrom) e.validFrom = "Bitte ein Datum angeben.";
        if (!f.validTo) e.validTo = "Bitte ein Datum angeben.";
        else if (f.validFrom && f.validTo < f.validFrom) e.validTo = "Das Ende darf nicht vor dem Beginn liegen.";
        setErr(e);
        return !Object.keys(e).length;
    };
    const payload = () => ({
        name: f.name, contact: { firstName: f.firstName, lastName: f.lastName, email: f.email, phone: f.phone }, courseId: f.courseId, seats: Number(f.seats),
        validFrom: f.validFrom, validTo: f.validTo, language: f.language, active: f.active, invoiceNumber: f.invoiceNumber, note: f.note,
    });
    const fail = (e: any) => { const k = FIELD_OF[e.field]; if (k) { setErr(p => ({ ...p, [k]: e.message })); return true; } return false; };
    return { f, set, err, reset, validate, payload, fail, dirty: JSON.stringify(f) !== base.current };
}

function CompanyFormSheet({ onClose, onSaved }: { onClose: () => void; onSaved: (c: Company) => void }) {
    const { toast } = useToast();
    const courses = useCourses();
    const form = useCompanyForm(emptyForm());
    const [busy, setBusy] = useState(false);
    useEffect(() => { if (courses.length === 1 && !form.f.courseId) form.set("courseId", courses[0].id); }, [courses]); // eslint-disable-line react-hooks/exhaustive-deps

    const save = async () => {
        if (!form.validate()) return;
        setBusy(true);
        try {
            const r = await api("", { method: "POST", body: JSON.stringify({ ...form.payload(), sendMail: form.f.sendMail }) });
            form.reset(form.f);
            toast({ title: "Firma angelegt", description: r.mailError ? `E-Mail nicht gesendet: ${r.mailError}` : form.f.sendMail && form.f.active ? `Link an ${form.f.email} gesendet` : `${r.company.counts.total} Codes erstellt` });
            onSaved(r.company);
        } catch (e: any) { if (!form.fail(e)) toast({ title: e.message || "Speichern fehlgeschlagen", variant: "destructive" }); }
        finally { setBusy(false); }
    };
    return <AdmSheet open onClose={onClose} size="l" dirty={form.dirty} busy={busy} title="Firma anlegen" sub="Codes entstehen beim Speichern, ein Code pro Platz"
        lead={<Tile color="orange" size={40}><Ico d={I.firm} /></Tile>}
        footer={<>
            <button type="button" className="adm-btn o" onClick={onClose} disabled={busy}>Abbrechen</button>
            <button type="button" className="adm-btn p" onClick={save} disabled={busy} aria-busy={busy || undefined}>{busy && <Loader2 className="ao-spin" />}Firma anlegen</button>
        </>}>
        <form onSubmit={e => { e.preventDefault(); save(); }} className="afz-form">
            <CompanyFields f={form.f} set={form.set} err={form.err} used={0} courses={courses} edit={false} />
            <button type="submit" hidden />
        </form>
    </AdmSheet>;
}

/* ──────────── szczegóły firmy ──────────── */

function CompanySheet({ id, onClose, onSaved }: { id: string; onClose: () => void; onSaved: (c: Company) => void }) {
    const { toast } = useToast();
    const confirm = useConfirm();
    const courses = useCourses();
    const [c, setC] = useState<Company | null>(null);
    const [err, setErr] = useState("");
    const [edit, setEdit] = useState(false);
    const [busy, setBusy] = useState<string | null>(null);
    const [seatFilter, setSeatFilter] = useState<"all" | SeatStatus>("all");
    const form = useCompanyForm(emptyForm());

    useEffect(() => {
        let off = false;
        api(`/${id}`).then(r => { if (!off) { setC(r.company); form.reset(formOf(r.company)); } }).catch(e => { if (!off) setErr(e.message); });
        return () => { off = true; };
    }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

    const apply = (co: Company, msg?: string) => { setC(co); form.reset(formOf(co)); onSaved(co); if (msg) toast({ title: msg }); };
    const run = async (key: string, fn: () => Promise<any>, msg: string) => {
        setBusy(key);
        try { const r = await fn(); if (r?.company) apply(r.company, msg); else toast({ title: msg }); }
        catch (e: any) { toast({ title: e.message || "Aktion fehlgeschlagen", variant: "destructive" }); }
        finally { setBusy(null); }
    };

    const save = async () => {
        if (!c || !form.validate()) return;
        const p = form.payload();
        if (p.seats < c.counts.total) {
            const n = c.counts.total - p.seats;
            if (!(await confirm({ title: `${n} ${n === 1 ? "freien Code" : "freie Codes"} löschen?`, description: "Beim Verringern werden nur freie, noch nicht eingelöste Codes entfernt. Bereits gedruckte Karten mit diesen Codes funktionieren danach nicht mehr.", confirmLabel: "Plätze verringern", destructive: true }))) return;
        }
        if (c.active && !p.active && !(await confirm({ title: "Zugang deaktivieren?", description: "Codes, Firmenbereich und der Kurszugang aller Mitarbeiter dieser Firma sind sofort gesperrt. Sie können den Zugang später wieder einschalten.", confirmLabel: "Deaktivieren", destructive: true }))) return;
        setBusy("save");
        try { const r = await api(`/${c.id}`, { method: "PATCH", body: JSON.stringify(p) }); apply(r.company, "Firma gespeichert"); setEdit(false); }
        catch (e: any) { if (!form.fail(e)) toast({ title: e.message || "Speichern fehlgeschlagen", variant: "destructive" }); }
        finally { setBusy(null); }
    };
    const toggleActive = async (v: boolean) => {
        if (!c) return;
        if (!v && !(await confirm({ title: "Zugang deaktivieren?", description: "Codes, Firmenbereich und der Kurszugang aller Mitarbeiter dieser Firma sind sofort gesperrt. Sie können den Zugang später wieder einschalten.", confirmLabel: "Deaktivieren", destructive: true }))) return;
        run("active", () => api(`/${c.id}`, { method: "PATCH", body: JSON.stringify({ active: v }) }), v ? "Zugang aktiviert" : "Zugang deaktiviert");
    };
    const sendLink = async () => {
        if (!c) return;
        if (c.panelLinkActive && !(await confirm({ title: "Neuen Link senden?", description: `${c.contact.firstName} ${c.contact.lastName} bekommt eine E-Mail mit einem neuen Link zum Firmenbereich. Der bisherige Link funktioniert danach nicht mehr.`, confirmLabel: "Link senden" }))) return;
        run("link", () => api(`/${c.id}/link`, { method: "POST" }), `Link an ${c.contact.email} gesendet`);
    };
    const revokeLink = async () => {
        if (!c || !(await confirm({ title: "Link sperren?", description: "Der Firmenbereich ist mit dem bisherigen Link nicht mehr erreichbar, bis Sie einen neuen Link senden. Codes und Kurs funktionieren weiter.", confirmLabel: "Link sperren", destructive: true }))) return;
        run("revoke", () => api(`/${c.id}/link`, { method: "DELETE" }), "Link gesperrt");
    };
    const unlink = async (a: Linked) => {
        if (!c || !(await confirm({ title: "Verbindung trennen?", description: `Der Firmenbereich verschwindet aus dem Kundenkonto ${a.email || ""}. Das Konto selbst bleibt bestehen. Mit dem bisherigen Link aus der E-Mail kann es sich wieder verbinden: Senden Sie einen neuen Link, wenn der alte nicht mehr gelten soll.`, confirmLabel: "Verbindung trennen", destructive: true }))) return;
        run(`unl-${a.userId}`, () => api(`/${c.id}/konten/${encodeURIComponent(a.userId)}`, { method: "DELETE" }), "Verbindung getrennt");
    };
    const pdf = async (seatId?: string) => {
        if (!c) return;
        setBusy(seatId ? `pdf-${seatId}` : "pdf");
        try { await downloadPdf(c.id, c.name, seatId); } catch (e: any) { toast({ title: e.message, variant: "destructive" }); } finally { setBusy(null); }
    };
    const resetCode = async (s: Seat) => {
        if (!c || !(await confirm({ title: `Code ${s.code} ersetzen?`, description: "Der Platz bekommt einen neuen Code. Eine schon gedruckte Karte mit dem alten Code funktioniert danach nicht mehr.", confirmLabel: "Code ersetzen" }))) return;
        run(`code-${s.id}`, () => api(`/${c.id}/seats/${s.id}/code`, { method: "POST" }), "Neuer Code erstellt");
    };
    const release = async (s: Seat) => {
        const who = `${s.firstName} ${s.lastName}`.trim();
        if (!c || !(await confirm({ title: `Platz von ${who} freigeben?`, description: `${who} verliert sofort den Zugang zum Kurs. Der Platz wird wieder frei und bekommt einen neuen Code. Der Fortschritt bleibt gespeichert, ist aber nicht mehr erreichbar.`, confirmLabel: "Platz freigeben", destructive: true }))) return;
        run(`rel-${s.id}`, () => api(`/${c.id}/seats/${s.id}/release`, { method: "POST" }), "Platz freigegeben, neuer Code erstellt");
    };
    const resetPin = async (s: Seat) => {
        const who = `${s.firstName} ${s.lastName}`.trim();
        if (!c || !(await confirm({ title: `PIN von ${who} zurücksetzen?`, description: `Beim nächsten Öffnen von /start mit dem Code ${s.code} wählt ${who} eine neue PIN. Der Fortschritt bleibt erhalten.`, confirmLabel: "PIN zurücksetzen" }))) return;
        run(`pin-${s.id}`, () => api(`/${c.id}/seats/${s.id}/pin`, { method: "POST" }), "PIN zurückgesetzt");
    };

    const seats = useMemo(() => (c?.seatList ?? []).filter(s => seatFilter === "all" || s.status === seatFilter), [c, seatFilter]);
    const n = (k: SeatStatus) => (c?.seatList ?? []).filter(s => s.status === k).length;
    const contact = c ? `${c.contact.firstName} ${c.contact.lastName}` : "";

    return <AdmSheet open onClose={onClose} size="l" dirty={edit && form.dirty} busy={busy === "save"}
        title={c ? c.name : err ? "Firma" : "Lädt …"} sub={c ? `${c.courseTitle} · ${contact}` : undefined}
        lead={<Tile color="orange" size={40}><Ico d={I.firm} /></Tile>} aside={c ? <St s={c.state} /> : undefined}
        footer={c && (edit
            ? <><button type="button" className="adm-btn o" onClick={() => { form.reset(formOf(c)); setEdit(false); }} disabled={busy === "save"}>Abbrechen</button>
                <button type="button" className="adm-btn p" onClick={save} disabled={!form.dirty || busy === "save"} aria-busy={busy === "save" || undefined}>{busy === "save" && <Loader2 className="ao-spin" />}Speichern</button></>
            : <button type="button" className="adm-btn o" onClick={onClose}>Schließen</button>)}>
        {err ? <p className="adm-sh-msg bad">{err}</p> : !c ? <span className="adm-sk" style={{ height: 260 }} /> : edit ? <>
            <form onSubmit={e => { e.preventDefault(); save(); }} className="afz-form">
                <CompanyFields f={form.f} set={form.set} err={form.err} used={c.counts.used} courses={courses} edit />
                <button type="submit" hidden />
            </form>
        </> : <>
            <div className="afz-acts">
                <button type="button" className="adm-btn p" onClick={() => pdf()} disabled={!c.counts.free || !!busy} aria-busy={busy === "pdf" || undefined}>
                    {busy === "pdf" ? <Loader2 className="ao-spin" /> : <Download />}Karten-PDF ({c.counts.free})</button>
                <button type="button" className="adm-btn o" onClick={sendLink} disabled={!!busy || c.state === "inactive" || c.state === "expired"} aria-busy={busy === "link" || undefined}>
                    {busy === "link" ? <Loader2 className="ao-spin" /> : <Mail />}{c.panelLinkSentAt ? "Link erneut senden" : "Link senden"}</button>
                <button type="button" className="adm-btn o" onClick={() => setEdit(true)} disabled={!!busy}><Pencil />Bearbeiten</button>
                <a className="adm-btn o" href={`/firma/vorschau/${encodeURIComponent(c.id)}`}><Eye />Firmenbereich öffnen</a>
            </div>

            <div className="afz-stats">
                <div className="adm-card afz-stat"><small>Plätze</small><b>{c.counts.used} <span>von {c.counts.total} belegt</span></b>
                    <span className="afz-track" aria-hidden="true"><i style={{ width: `${c.counts.total ? Math.round(c.counts.used / c.counts.total * 100) : 0}%` }} /></span>
                    <span className="afz-s">{c.counts.free} frei · {n("not_started")} nicht begonnen · {n("in_progress")} in Bearbeitung · {c.counts.done} abgeschlossen</span></div>
                <div className="adm-card afz-stat"><small>Gültigkeit</small><b>{d(c.validFrom)} <span>bis</span> {d(c.validTo)}</b>
                    <span className="afz-s">{c.state === "planned" ? "Codes gelten ab dem Startdatum" : c.state === "expired" ? "Abgelaufen: Codes und Firmenbereich gesperrt" : c.state === "inactive" ? "Deaktiviert: Codes und Firmenbereich gesperrt" : `Sprache: ${LANGS.find(l => l.id === c.language)?.label}`}</span></div>
            </div>

            <SheetSection>
                <label className="adm-tg">
                    <span><b>Zugang aktiv</b><small>Aus: Codes, Firmenbereich und Kurszugang der Mitarbeiter sind sofort gesperrt.</small></span>
                    <Switch checked={c.active} disabled={busy === "active"} onCheckedChange={toggleActive} aria-label="Zugang aktiv" />
                </label>
            </SheetSection>

            <SheetSection title="Firmenbereich" action={c.panelLinkActive ? <button type="button" className="adm-btn q s" onClick={revokeLink} disabled={!!busy}><Link2Off />Link sperren</button> : undefined}>
                <KV rows={[
                    ["Ansprechperson", <>{contact}<span className="ao-mute"> · {c.contact.email}{c.contact.phone ? ` · ${c.contact.phone}` : ""}</span></>],
                    ["Link", c.panelLinkActive ? <span className="adm-st afz-wrap">Aktiv, gesendet am {dt(c.panelLinkSentAt)}</span>
                        : <span className="adm-st none afz-wrap">{c.panelLinkSentAt ? "Gesperrt. Mit „Link erneut senden“ gibt es einen neuen." : "Noch nicht gesendet"}</span>],
                    ["Gültig", "Bis zum Ende der Gültigkeit. Ein neuer Link ersetzt den alten."],
                    ["Kundenkonto", (c.linkedAccounts ?? []).length === 0
                        ? <span className="ao-mute afz-wrap">Noch nicht verbunden. Die Ansprechperson verbindet ihr Konto über den Link aus der E-Mail.</span>
                        : <ul className="afz-konten">{(c.linkedAccounts ?? []).map(a => <li key={a.userId}>
                            <span className="afz-wrap"><b>{a.name || "Konto gelöscht"}</b>{a.email && <span className="ao-mute"> · {a.email}</span>}
                                <small>Verbunden am {dt(a.linkedAt)}, {VIA[a.via]}{a.exists && !a.emailMatches ? " · E-Mail passt nicht mehr zur Ansprechperson, kein Zugriff" : ""}</small></span>
                            <button type="button" className="adm-btn q s" onClick={() => unlink(a)} disabled={!!busy} aria-busy={busy === `unl-${a.userId}` || undefined}><Unlink />Verbindung trennen</button>
                        </li>)}</ul>],
                ]} />
            </SheetSection>

            <SheetSection flush title="Zugangscodes"
                action={<div className="adm-seg afz-sf" role="group" aria-label="Codes filtern">
                    {([["all", "Alle", c.seatList.length], ["free", "Frei", n("free")], ["not_started", "Nicht begonnen", n("not_started")], ["in_progress", "In Bearbeitung", n("in_progress")], ["done", "Abgeschlossen", n("done")]] as const)
                        .map(([k, l, cnt]) => <button key={k} type="button" aria-pressed={seatFilter === k} onClick={() => setSeatFilter(k)}>{l}<span className="n">{cnt}</span></button>)}
                </div>}>
                {seats.length === 0 ? <p className="adm-sh-note ao-pad">In dieser Ansicht gibt es keine Codes.</p> : <ul className="adm-sh-list afz-seats-list">
                    {seats.map(s => <li key={s.id} className={s.status === "free" ? "" : "used"}>
                        <span className="afz-code">{s.code}</span>
                        <span className="afz-sst"><SeatMark s={s.status} /></span>
                        <span className="adm-sh-li-t">{s.status === "free"
                            ? <><b className="ao-mute afz-nb">Noch nicht eingelöst</b>{s.released > 0 && <small>Platz {s.released === 1 ? "einmal" : `${s.released}×`} freigegeben</small>}</>
                            : <><b>{`${s.firstName} ${s.lastName}`}</b><small><span className="afz-nw">Eingelöst am {d(s.startedAt)}</span>{!s.pinSet && <> · <span className="afz-nw">PIN zurückgesetzt</span></>}{s.locked ? " · PIN gesperrt (zu viele Fehlversuche)" : ""}</small></>}</span>
                        <span className="afz-sa">
                            {s.status === "free" && <>
                                <button type="button" className="adm-btn q s ico" onClick={() => { navigator.clipboard?.writeText(s.code); toast({ title: `${s.code} kopiert` }); }} aria-label={`Code ${s.code} kopieren`} title="Kopieren"><Copy /></button>
                                <button type="button" className="adm-btn q s ico" onClick={() => pdf(s.id)} disabled={!!busy} aria-label={`Karte für ${s.code} herunterladen`} title="Karte als PDF"><Download /></button>
                                <button type="button" className="adm-btn o s" onClick={() => resetCode(s)} disabled={!!busy}><RotateCcw />Code ersetzen</button>
                            </>}
                            {(s.status === "not_started" || s.status === "in_progress") && <>
                                <button type="button" className="adm-btn o s" onClick={() => resetPin(s)} disabled={!!busy || !s.pinSet && !s.locked}><KeyRound />PIN zurücksetzen</button>
                                <button type="button" className="adm-btn d s" onClick={() => release(s)} disabled={!!busy}><UserMinus />Platz freigeben</button>
                            </>}
                            {s.status === "done" && <span className="afz-lock">Abgeschlossen, nicht änderbar</span>}
                        </span>
                    </li>)}
                </ul>}
            </SheetSection>

            <SheetSection title="Daten" action={<button type="button" className="adm-btn q s" onClick={() => setEdit(true)}><Pencil />Bearbeiten</button>}>
                <KV rows={[
                    ["Firma", c.name],
                    ["Vorname", c.contact.firstName],
                    ["Nachname", c.contact.lastName],
                    ["E-Mail", c.contact.email],
                    ["Telefon", c.contact.phone],
                    ["Kurs", c.courseTitle],
                    ["Sprache", LANGS.find(l => l.id === c.language)?.label],
                    ["Rechnung", c.invoiceNumber],
                    ["Notiz", c.note ? <span className="afz-note">{c.note}</span> : ""],
                    ["Angelegt", d(c.createdAt)],
                ]} />
            </SheetSection>
        </>}
    </AdmSheet>;
}
