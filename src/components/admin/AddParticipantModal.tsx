import { useState, useEffect } from "react";
import { Loader2, UserPlus, AlertCircle } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import AdmSheet, { SheetSection } from "@/pages/admin/AdmSheet";
import "./admin-participants.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const STUFEN_LABELS: Record<string, string> = {
    stufe1:       "Stufe 1: Frontgabelstapler / Mitgänger",
    stufe2:       "Stufe 2: Schubmaststapler / Teleskopstapler",
    stufe2_anbau: "Stufe 2: Zusatzqualifizierung Anbaugeräte",
};

const fmtDate = (s: string) => new Date(s).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });

interface LocationDate { id: string; startDate: string; endDate: string; time: string; availableSpots: number; trainingTruck?: string }
interface LocationOption { _id: string; city: string; address: string; dates: LocationDate[] }

interface Props {
    onClose: () => void;
    onDone: () => void;
    /** Wstępnie wybrany termin (np. po kliknięciu "Kursant hinzufügen" na liście danego terminu) */
    presetLocationId?: string;
    presetDateId?: string;
}

/**
 * Ręczne dopisanie kursanta (np. rezerwacja telefoniczna).
 *  - "Termin aus Kalender": kursant trafia na listę wybranego terminu i zajmuje miejsce,
 *    opcjonalnie dostaje mail z potwierdzeniem.
 *  - "Archiv": wpis archiwalny bez wpływu na kalendarz (dawny tryb).
 */
const AddParticipantModal = ({ onClose, onDone, presetLocationId, presetDateId }: Props) => {
    const locked = !!(presetLocationId && presetDateId);
    const [mode, setMode] = useState<"calendar" | "archive">("calendar");
    const [locations, setLocations] = useState<LocationOption[]>([]);
    const [locationId, setLocationId] = useState(presetLocationId || "");
    const [dateId, setDateId] = useState(presetDateId || "");
    const [force, setForce] = useState(false);
    const [sendConfirmation, setSendConfirmation] = useState(true);
    const [form, setForm] = useState({
        firstName: "", lastName: "", userEmail: "", userPhone: "",
        locationName: "", startDate: "", instructorName: "",
        stufen: ["stufe1"], notes: "", issueNow: false, birthDate: "", trainingTruck: "",
    });
    const [loading, setLoading] = useState(false);
    const [done, setDone] = useState<null | { confirmationSent?: boolean }>(null);
    const [error, setError] = useState("");

    const authH = () => ({
        "Content-Type": "application/json",
        Authorization: `Bearer ${localStorage.getItem("token")}`,
    });

    useEffect(() => {
        fetch(`${API}/locations`)
            .then(r => (r.ok ? r.json() : []))
            .then((data: LocationOption[]) => setLocations(Array.isArray(data) ? data : []))
            .catch(() => {});
    }, []);

    const location = locations.find(l => l._id === locationId);
    const selectedDate = location?.dates.find(d => d.id === dateId);
    const dateFull = !!selectedDate && selectedDate.availableSpots <= 0;

    const changeMode = (m: "calendar" | "archive") => {
        setMode(m);
        setError("");
        setForm(f => ({ ...f, issueNow: m === "archive" }));
    };

    const toggleStufe = (s: string) =>
        setForm(f => ({ ...f, stufen: f.stufen.includes(s) ? f.stufen.filter(x => x !== s) : [...f.stufen, s] }));

    const submit = async () => {
        if (!form.firstName.trim() || !form.lastName.trim() || !form.userEmail.trim()) {
            setError("Vorname, Nachname und E-Mail sind Pflichtfelder."); return;
        }
        if (mode === "calendar" && (!locationId || !dateId)) {
            setError("Bitte Standort und Termin auswählen."); return;
        }
        if (mode === "archive" && !form.startDate) {
            setError("Kursdatum ist ein Pflichtfeld."); return;
        }
        if (form.issueNow && !form.instructorName.trim()) {
            setError("Bitte den Namen des Ausbilders eintragen. Er steht auf dem Zertifikat."); document.getElementById("ap-ins")?.focus(); return;
        }
        setLoading(true); setError("");
        try {
            // Schulungsgerät: Eingabe oder Vorschlag aus dem Termin (Backend nimmt sonst ebenfalls den Termin)
            const base = { ...form, trainingTruck: form.trainingTruck.trim() || undefined, birthDate: form.birthDate || undefined };
            const body = mode === "calendar"
                ? { ...base, locationId, dateId, force, sendConfirmation }
                : { ...base };
            const res = await fetch(`${API}/admin/practical-courses/participants/manual`, {
                method: "POST",
                headers: authH(),
                body: JSON.stringify(body),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.message || "Fehler");
            setDone({ confirmationSent: data.confirmationSent });
            onDone();
        } catch (e: any) { setError(e.message); }
        finally { setLoading(false); }
    };

    const dirty = !done && (!!(form.firstName || form.lastName || form.userEmail || form.userPhone || form.notes || form.startDate || form.locationName) || (!locked && !!dateId));
    const chk = (checked: boolean, onChange: (v: boolean) => void, title: string, hint?: string) =>
        <label className="adm-chk"><input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} />
            <span><b>{title}</b>{hint && <small>{hint}</small>}</span></label>;
    const inp = (id: string, label: string, k: keyof typeof form, props: React.InputHTMLAttributes<HTMLInputElement> = {}, wide = false) =>
        <div className={`adm-f ${wide ? "w" : ""}`}><label htmlFor={id}>{label}</label>
            <input id={id} className="border-input" value={form[k] as string} autoComplete="off" onChange={e => setForm(f => ({ ...f, [k]: e.target.value }))} {...props} /></div>;
    const dates = (location?.dates || []).slice().sort((a, b) => a.startDate.localeCompare(b.startDate));

    return (
        <AdmSheet open onClose={onClose} dirty={dirty} busy={loading}
            title={done ? "Teilnehmer hinzugefügt" : "Teilnehmer hinzufügen"}
            sub={done ? [form.firstName, form.lastName].filter(Boolean).join(" ") : locked && location && selectedDate ? `${location.city} · ${fmtDate(selectedDate.startDate)}` : "z. B. bei telefonischer Reservierung"}
            footer={done ? <button type="button" className="adm-btn o" onClick={onClose}>Schließen</button> : <>
                <button type="button" className="adm-btn o" onClick={onClose} disabled={loading}>Abbrechen</button>
                <button type="button" className="adm-btn p" onClick={submit} disabled={loading || (dateFull && !force)} aria-busy={loading || undefined}>
                    {loading ? <Loader2 className="ep-spin" /> : <UserPlus />}Hinzufügen
                </button>
            </>}>
            {done ? (
                <SheetSection>
                    <div className="ep-done">
                        <span className="adm-st">Gespeichert</span>
                        {mode === "calendar" && selectedDate && location && <p className="adm-sh-note">{location.city} · {fmtDate(selectedDate.startDate)}: Platz wurde reserviert.</p>}
                        {done.confirmationSent === true && <p className="adm-sh-msg ok">Bestätigungs-E-Mail wurde gesendet.</p>}
                        {done.confirmationSent === false && <p className="adm-sh-msg bad">Die Bestätigungs-E-Mail konnte nicht gesendet werden.</p>}
                        {form.issueNow && <p className="adm-sh-note">Zertifikat ausgestellt und per E-Mail gesendet.</p>}
                    </div>
                </SheetSection>
            ) : <>
                {error && <p className="adm-sh-msg bad" role="alert"><AlertCircle className="ep-i" /> {error}</p>}
                {!locked && <div className="adm-seg" role="group" aria-label="Art des Eintrags">
                    {([["calendar", "Termin aus Kalender"], ["archive", "Archiv (freie Eingabe)"]] as const).map(([m, label]) =>
                        <button key={m} type="button" aria-pressed={mode === m} onClick={() => changeMode(m)}>{label}</button>)}
                </div>}

                <SheetSection title="Person">
                    <div className="adm-sh-fg">
                        {inp("ap-fn", "Vorname", "firstName")}
                        {inp("ap-ln", "Nachname", "lastName")}
                        {inp("ap-em", "E-Mail", "userEmail", { type: "email", inputMode: "email" }, true)}
                        {inp("ap-ph", "Telefon", "userPhone", { type: "tel" }, true)}
                        {inp("ap-geb", "Geburtsdatum (wie im Ausweis)", "birthDate", { type: "date", min: "1900-01-01", max: new Date().toISOString().slice(0, 10) })}
                    </div>
                </SheetSection>

                <SheetSection title={mode === "calendar" ? "Termin" : "Kurs (Archiv)"}>
                    {mode === "calendar" ? <div className="adm-sh-fg">
                        <div className="adm-f"><label htmlFor="ap-loc">Standort</label>
                            <Select value={locationId || undefined} disabled={locked} onValueChange={v => { setLocationId(v); setDateId(""); setForce(false); }}>
                                <SelectTrigger id="ap-loc"><SelectValue placeholder="Wählen" /></SelectTrigger>
                                <SelectContent>{locations.map(l => <SelectItem key={l._id} value={l._id}>{l.city}</SelectItem>)}</SelectContent>
                            </Select></div>
                        <div className="adm-f"><label htmlFor="ap-date">Termin</label>
                            <Select value={dateId || undefined} disabled={!location || locked} onValueChange={v => { setDateId(v); setForce(false); }}>
                                <SelectTrigger id="ap-date"><SelectValue placeholder="Wählen" /></SelectTrigger>
                                <SelectContent>{dates.map(d => <SelectItem key={d.id} value={d.id}>{fmtDate(d.startDate)} · {d.availableSpots} frei</SelectItem>)}</SelectContent>
                            </Select></div>
                        {dateFull && <div className="w">{chk(force, setForce, "Termin ist voll, trotzdem hinzufügen")}</div>}
                        <div className="w">{chk(sendConfirmation, setSendConfirmation, "Bestätigungs-E-Mail senden", "Termine, Anreise und Ablauf gehen an die angegebene E-Mail.")}</div>
                    </div> : <div className="adm-sh-fg">
                        {inp("ap-sd", "Kursdatum", "startDate", { type: "date" })}
                        {inp("ap-ort", "Ausbildungsort", "locationName", { placeholder: "Berlin" })}
                    </div>}
                </SheetSection>

                <SheetSection title="Zertifikat">
                    <div className="adm-sh-fg">
                        <div className="w">{chk(form.issueNow, v => setForm(f => ({ ...f, issueNow: v })), "Zertifikat sofort ausstellen", "Kurs als abgeschlossen markieren, Zertifikat per E-Mail senden.")}</div>
                        {form.issueNow && <>
                            {inp("ap-ins", "Ausbilder", "instructorName", { placeholder: "Name des Ausbilders", required: true, "aria-required": true }, true)}
                            {inp("ap-ger", "Schulungsgerät mit Tragfähigkeit", "trainingTruck", { placeholder: selectedDate?.trainingTruck || "Frontstapler, 2,5 t", maxLength: 120 }, true)}
                            <div className="adm-f w"><label>Qualifizierungsstufen</label>
                                <div className="ep-list">{Object.entries(STUFEN_LABELS).map(([key, label]) =>
                                    <div key={key}>{chk(form.stufen.includes(key), () => toggleStufe(key), label)}</div>)}</div></div>
                        </>}
                    </div>
                </SheetSection>

                <SheetSection title="Notizen (intern)">
                    <div className="adm-f"><textarea aria-label="Notizen (intern)" className="border-input" rows={3} value={form.notes}
                        placeholder="z. B. telefonisch reserviert am …" onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} /></div>
                </SheetSection>
            </>}
        </AdmSheet>
    );
};

export default AddParticipantModal;
