import { useRef, useState } from "react";
import { AlertCircle, Camera, CheckCircle, Loader2, Trash2 } from "lucide-react";
import AdmSheet, { SheetSection } from "@/pages/admin/AdmSheet";
import { Avatar } from "@/pages/admin/adminUi";
import "./admin-participants.css";
import { useConfirm, confirmDelete } from "@/components/ConfirmDialog";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

export interface EditableParticipant {
    _id: string;
    userName: string;
    firstName?: string;
    lastName?: string;
    userEmail: string;
    userPhone?: string;
    notes?: string;
    photoUrl?: string;
    status?: string;
    /** „JJJJ-MM-TT” (7.12.2026) */
    birthDate?: string;
}

interface Props {
    participant: EditableParticipant;
    onClose: () => void;
    /** Wywoływane po każdej zmianie (zapis danych, wgranie lub usunięcie zdjęcia), żeby odświeżyć listę */
    onSaved: () => void;
}

// Dla starych wpisów bez firstName/lastName rozbijamy pełne imię i nazwisko
const splitName = (p: EditableParticipant) => {
    if (p.firstName || p.lastName) return { first: p.firstName || "", last: p.lastName || "" };
    const parts = (p.userName || "").trim().split(/\s+/);
    return { first: parts[0] || "", last: parts.slice(1).join(" ") };
};

const EditParticipantModal = ({ participant, onClose, onSaved }: Props) => {
    const confirm = useConfirm();
    const initial = splitName(participant);
    const [form, setForm] = useState({
        firstName: initial.first,
        lastName: initial.last,
        userEmail: participant.userEmail || "",
        userPhone: participant.userPhone || "",
        notes: participant.notes || "",
        birthDate: participant.birthDate || "",
    });
    const baseline = useRef(JSON.stringify(form));
    const [photoUrl, setPhotoUrl] = useState<string | undefined>(participant.photoUrl);
    const [saving, setSaving] = useState(false);
    const [photoBusy, setPhotoBusy] = useState(false);
    const [error, setError] = useState("");
    const [savedMsg, setSavedMsg] = useState("");
    const fileRef = useRef<HTMLInputElement>(null);

    const authOnly = () => ({ Authorization: `Bearer ${localStorage.getItem("token")}` });
    const base = `${API}/admin/practical-courses/participants/${participant._id}`;

    const save = async () => {
        if (!form.firstName.trim() || !form.lastName.trim() || !form.userEmail.trim()) {
            setError("Vorname, Nachname und E-Mail sind Pflichtfelder."); return;
        }
        setSaving(true); setError(""); setSavedMsg("");
        try {
            const res = await fetch(base, {
                method: "PUT",
                headers: { ...authOnly(), "Content-Type": "application/json" },
                body: JSON.stringify(form),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.message || "Fehler beim Speichern");
            setSavedMsg("Gespeichert.");
            baseline.current = JSON.stringify(form);
            onSaved();
        } catch (e: any) { setError(e.message); }
        finally { setSaving(false); }
    };

    const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = ""; // dozwól ponowny wybór tego samego pliku
        if (!file) return;
        if (!["image/jpeg", "image/png"].includes(file.type)) {
            setError("Nur JPG- und PNG-Dateien sind erlaubt."); return;
        }
        if (file.size > MAX_PHOTO_BYTES) {
            setError("Das Foto ist zu groß (max. 5 MB)."); return;
        }
        setPhotoBusy(true); setError(""); setSavedMsg("");
        try {
            const fd = new FormData();
            fd.append("photo", file);
            const res = await fetch(`${base}/photo`, { method: "POST", headers: authOnly(), body: fd });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.message || "Upload fehlgeschlagen");
            setPhotoUrl(data.participant?.photoUrl);
            setSavedMsg("Foto gespeichert.");
            onSaved();
        } catch (err: any) { setError(err.message); }
        finally { setPhotoBusy(false); }
    };

    const removePhoto = async () => {
        if (!(await confirmDelete(confirm, "Foto", "Das Foto wird entfernt und erscheint nicht mehr auf dem Zertifikat."))) return;
        setPhotoBusy(true); setError(""); setSavedMsg("");
        try {
            const res = await fetch(`${base}/photo`, { method: "DELETE", headers: authOnly() });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.message || "Fehler beim Entfernen");
            setPhotoUrl(undefined);
            setSavedMsg("Foto entfernt.");
            onSaved();
        } catch (err: any) { setError(err.message); }
        finally { setPhotoBusy(false); }
    };

    const dirty = JSON.stringify(form) !== baseline.current;
    const fieldsDisabled = saving;

    return (
        <AdmSheet open onClose={onClose} dirty={dirty} busy={saving}
            title={[form.firstName, form.lastName].filter(Boolean).join(" ") || participant.userName || "Teilnehmer"}
            sub={participant.userEmail ? `Teilnehmer bearbeiten · ${participant.userEmail}` : "Teilnehmer bearbeiten"}
            lead={<Avatar name={participant.userName || form.firstName} src={photoUrl} size={40} />}
            footer={<>
                <button type="button" className="adm-btn o" onClick={onClose} disabled={saving}>{dirty ? "Abbrechen" : "Schließen"}</button>
                <button type="button" className="adm-btn p" onClick={save} disabled={!dirty || saving || photoBusy} aria-busy={saving || undefined}>
                    {saving && <Loader2 className="ep-spin" />}Speichern
                </button>
            </>}>
            {error && <p className="adm-sh-msg bad" role="alert"><AlertCircle className="ep-i" /> {error}</p>}
            {savedMsg && !error && <p className="adm-sh-msg ok" role="status"><CheckCircle className="ep-i" /> {savedMsg}</p>}

            <form className="adm-sh-sec" onSubmit={e => { e.preventDefault(); if (dirty) save(); }}>
                <div className="adm-sh-sec-hd"><h3>Kontaktdaten</h3></div>
                <div className="adm-sh-box adm-sh-fg">
                    <div className="adm-f"><label htmlFor="ep-fn">Vorname</label>
                        <input id="ep-fn" className="border-input" value={form.firstName} disabled={fieldsDisabled} autoComplete="off" onChange={e => setForm(f => ({ ...f, firstName: e.target.value }))} /></div>
                    <div className="adm-f"><label htmlFor="ep-ln">Nachname</label>
                        <input id="ep-ln" className="border-input" value={form.lastName} disabled={fieldsDisabled} autoComplete="off" onChange={e => setForm(f => ({ ...f, lastName: e.target.value }))} /></div>
                    <div className="adm-f w"><label htmlFor="ep-em">E-Mail</label>
                        <input id="ep-em" type="email" inputMode="email" className="border-input" value={form.userEmail} disabled={fieldsDisabled} autoComplete="off" onChange={e => setForm(f => ({ ...f, userEmail: e.target.value }))} /></div>
                    <div className="adm-f w"><label htmlFor="ep-ph">Telefon</label>
                        <input id="ep-ph" type="tel" className="border-input" value={form.userPhone} disabled={fieldsDisabled} autoComplete="off" onChange={e => setForm(f => ({ ...f, userPhone: e.target.value }))} /></div>
                    <div className="adm-f"><label htmlFor="ep-geb">Geburtsdatum</label>
                        <input id="ep-geb" type="date" className="border-input" value={form.birthDate} min="1900-01-01" max={new Date().toISOString().slice(0, 10)} disabled={fieldsDisabled} onChange={e => setForm(f => ({ ...f, birthDate: e.target.value }))} />
                        <small>Wie im Ausweis. Auf der Karte im Kundenkonto und im PDF, nicht auf der öffentlichen Prüfseite.</small></div>
                    <div className="adm-f w"><label htmlFor="ep-no">Notizen (intern)</label>
                        <textarea id="ep-no" className="border-input" rows={3} value={form.notes} disabled={fieldsDisabled} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} /></div>
                    {participant.status === "completed" && <p className="adm-sh-note w">
                        Ein bereits ausgestelltes Zertifikat übernimmt Namensänderungen nicht. Geburtsdatum und Foto werden beim erneuten Senden bzw. Herunterladen des Zertifikats aktualisiert.
                    </p>}
                    <button type="submit" hidden />
                </div>
            </form>

            {/* Foto: wykorzystywane na certyfikacie; zapisuje się od razu (niezależnie od formularza) */}
            <SheetSection title="Foto für das Zertifikat">
                <div className="ep-photo">
                    <div className="ep-pic">{photoUrl ? <img src={photoUrl} alt={`Foto ${participant.userName}`} /> : <Camera aria-hidden="true" />}</div>
                    <div className="ep-photo-t">
                        <p className="adm-sh-note">JPG oder PNG, max. 5 MB. Ideal: Passfoto im Hochformat (35 × 45 mm). Es wird auf dem Zertifikat abgedruckt und sofort gespeichert.</p>
                        <div className="ep-photo-a">
                            <input ref={fileRef} type="file" accept="image/jpeg,image/png" hidden onChange={onFile} />
                            <button type="button" className="adm-btn o s" onClick={() => fileRef.current?.click()} disabled={photoBusy} aria-busy={photoBusy || undefined}>
                                {photoBusy ? <Loader2 className="ep-spin" /> : <Camera />}{photoUrl ? "Foto ersetzen" : "Foto hochladen"}
                            </button>
                            {photoUrl && <button type="button" className="adm-btn d s" onClick={removePhoto} disabled={photoBusy}><Trash2 />Entfernen</button>}
                        </div>
                    </div>
                </div>
            </SheetSection>
        </AdmSheet>
    );
};

export default EditParticipantModal;
