import { useEffect, useState } from "react";
import { CheckCircle, Mail, Loader2, Award } from "lucide-react";
import { Button } from "@/components/ui/button";
import AdmSheet, { SheetSection } from "@/pages/admin/AdmSheet";
import "./admin-participants.css";

interface CompleteParticipantButtonProps {
    participantId: string;
    participantName: string;
    participantEmail: string;
    currentStatus: "confirmed" | "cancelled" | "completed";
    onCompleted: () => void;
}

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const CompleteParticipantButton = ({
                                       participantId,
                                       participantName,
                                       participantEmail,
                                       currentStatus,
                                       onCompleted,
                                   }: CompleteParticipantButtonProps) => {
    const [showModal, setShowModal] = useState(false);
    const [instructorName, setInstructorName] = useState("");
    const [stufen, setStufen] = useState(["stufe1"]);
    const [loading, setLoading] = useState(false);

    const STUFEN_LABELS: Record<string, string> = {
        stufe1:       "Stufe 1 – Frontgabelstapler / Mitgänger",
        stufe2:       "Stufe 2 – Schubmaststapler / Teleskopstapler",
        stufe2_anbau: "Stufe 2 – Zusatzqualifizierung Anbaugeräte",
    };
    const toggleStufe = (s: string) =>
        setStufen(prev => prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s]);
    const [resendLoading, setResendLoading] = useState(false);
    const [done, setDone] = useState(false);
    const [error, setError] = useState("");

    const authHeaders = () => ({
        "Content-Type": "application/json",
        Authorization: `Bearer ${localStorage.getItem("token")}`,
    });

    const handleComplete = async () => {
        setLoading(true);
        setError("");
        try {
            const res = await fetch(
                `${API_URL}/admin/practical-courses/participants/${participantId}/complete`,
                {
                    method: "POST",
                    headers: authHeaders(),
                    body: JSON.stringify({ instructorName: instructorName.trim(), stufen }),
                }
            );
            const data = await res.json();
            if (!res.ok) throw new Error(data.message || "Fehler");
            setDone(true);
            onCompleted();
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleResend = async () => {
        setResendLoading(true);
        setError("");
        try {
            const res = await fetch(
                `${API_URL}/admin/practical-courses/participants/${participantId}/resend-certificate`,
                { method: "POST", headers: authHeaders() }
            );
            const data = await res.json();
            if (!res.ok) throw new Error(data.message || "Fehler");
            alert(`E-Mail erneut gesendet an ${participantEmail}`);
        } catch (err: any) {
            setError(err.message);
        } finally {
            setResendLoading(false);
        }
    };

    if (currentStatus === "cancelled") {
        return (
            <span className="text-xs text-muted-foreground italic">Storniert</span>
        );
    }

    if (currentStatus === "completed") {
        return (
            <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5 text-green-500 text-xs font-semibold">
                    <CheckCircle className="w-3.5 h-3.5" />
                    Abgeschlossen
                </div>
                <button
                    onClick={handleResend}
                    disabled={resendLoading}
                    className="text-xs text-blue-500 hover:underline flex items-center gap-1"
                    title="Zertifikats-E-Mail erneut senden"
                >
                    {resendLoading ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                        <Mail className="w-3 h-3" />
                    )}
                    Erneut senden
                </button>
            </div>
        );
    }

    // confirmed state
    return (
        <>
            <Button
                size="sm"
                onClick={() => setShowModal(true)}
                className="bg-green-600 hover:bg-green-500 text-white text-xs h-8 px-3"
            >
                <Award className="w-3.5 h-3.5 mr-1.5" />
                Abschließen
            </Button>

            {showModal && <CompleteSheet participantId={participantId} participantName={participantName} participantEmail={participantEmail}
                onClose={() => setShowModal(false)} onDone={onCompleted} />}
        </>
    );
};

export default CompleteParticipantButton;

/**
 * Kurs abschließen (Zertifikat ausstellen) w panelu z prawej. Wspólne dla Teilnehmer-Archiv i listy terminu.
 */
export function CompleteSheet({ participantId, participantName, participantEmail, onClose, onDone }: {
    participantId: string; participantName: string; participantEmail: string; onClose: () => void; onDone: () => void;
}) {
    const [instructorName, setInstructorName] = useState("");
    const [stufen, setStufen] = useState(["stufe1"]);
    // 7.12.2026: Schulungsgerät (Vorschlag aus dem Termin) und Geburtsdatum (aus den Teilnehmerdaten)
    const [trainingTruck, setTrainingTruck] = useState("");
    const [birthDate, setBirthDate] = useState("");
    const [loading, setLoading] = useState(false);
    const [done, setDone] = useState(false);
    const [error, setError] = useState("");
    const [insErr, setInsErr] = useState(false);
    const toggle = (k: string) => setStufen(p => (p.includes(k) ? p.filter(x => x !== k) : [...p, k]));
    useEffect(() => {
        let off = false;
        fetch(`${API_URL}/admin/practical-courses/participants/${participantId}/certificate-defaults`, { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } })
            .then(r => (r.ok ? r.json() : null))
            .then(d => { if (!off && d) { setTrainingTruck(t => t || d.trainingTruck || ""); setBirthDate(b => b || d.birthDate || ""); } })
            .catch(() => {});
        return () => { off = true; };
    }, [participantId]);
    const submit = async () => {
        // Ausbilder ist Pflicht (auch im Backend geprüft)
        if (!instructorName.trim()) { setInsErr(true); document.getElementById("cp-ins")?.focus(); return; }
        setLoading(true); setError("");
        try {
            const res = await fetch(`${API_URL}/admin/practical-courses/participants/${participantId}/complete`, {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem("token")}` },
                body: JSON.stringify({ instructorName: instructorName.trim(), stufen, trainingTruck: trainingTruck.trim() || undefined, birthDate: birthDate || undefined }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.message || "Fehler");
            setDone(true);
            onDone();
        } catch (e: any) { setError(e.message); } finally { setLoading(false); }
    };
    return <AdmSheet open onClose={onClose} busy={loading} dirty={!done && !!instructorName.trim()}
        title={done ? "Zertifikat ausgestellt" : "Kurs abschließen"} sub={participantName}
        footer={done ? <button type="button" className="adm-btn o" onClick={onClose}>Schließen</button> : <>
            <button type="button" className="adm-btn o" onClick={onClose} disabled={loading}>Abbrechen</button>
            <button type="button" className="adm-btn p" onClick={submit} disabled={loading || stufen.length === 0} aria-busy={loading || undefined}>
                {loading ? <Loader2 className="ep-spin" /> : <Award />}Zertifikat ausstellen
            </button>
        </>}>
        {done ? <SheetSection><div className="ep-done">
            <span className="adm-st">Abgeschlossen</span>
            <p className="adm-sh-note">E-Mail mit PDF und Apple/Google-Wallet-Links gesendet an <b className="ao-ink">{participantEmail}</b>.</p>
        </div></SheetSection> : <>
            {error && <p className="adm-sh-msg bad" role="alert">{error}</p>}
            <SheetSection title="Was passiert">
                <ul className="ep-steps">
                    <li>Der Teilnehmer wird als abgeschlossen markiert.</li>
                    <li>Das Zertifikat nach DGUV G 308-001 wird ausgestellt.</li>
                    <li>E-Mail mit PDF und Apple/Google Wallet an <b className="ao-ink">{participantEmail}</b>.</li>
                </ul>
            </SheetSection>
            <SheetSection title="Qualifizierungsstufen">
                <div className="ep-list">{Object.entries(STUFEN).map(([k, label]) =>
                    <label key={k} className="adm-chk"><input type="checkbox" checked={stufen.includes(k)} onChange={() => toggle(k)} /><span><b>{label}</b></span></label>)}</div>
            </SheetSection>
            <SheetSection title="Angaben auf dem Zertifikat">
                <div className="adm-f"><label htmlFor="cp-ins">Name des Ausbilders</label>
                    <input id="cp-ins" className="border-input" value={instructorName} autoComplete="off" required aria-required="true"
                        aria-invalid={insErr || undefined} aria-describedby={insErr ? "cp-ins-err" : undefined}
                        onChange={e => { setInstructorName(e.target.value); setInsErr(false); }} />
                    {insErr && <small id="cp-ins-err" className="cp-err" role="alert">Bitte den Namen des Ausbilders eintragen. Er steht auf dem Zertifikat.</small>}</div>
                <div className="adm-f"><label htmlFor="cp-ger">Schulungsgerät mit Tragfähigkeit</label>
                    <input id="cp-ger" className="border-input" value={trainingTruck} maxLength={120} autoComplete="off" placeholder="Frontstapler, 2,5 t" onChange={e => setTrainingTruck(e.target.value)} />
                    <small>Vorschlag aus dem Termin. Bei Stufe 1 + 2 mit Semikolon trennen.</small></div>
                <div className="adm-f"><label htmlFor="cp-geb">Geburtsdatum</label>
                    <input id="cp-geb" type="date" className="border-input" value={birthDate} max={new Date().toISOString().slice(0, 10)} min="1900-01-01" onChange={e => setBirthDate(e.target.value)} />
                    <small>Wie im Ausweis. Steht auf der Karte im Kundenkonto und im PDF, nicht auf der öffentlichen Prüfseite.</small></div>
            </SheetSection>
        </>}
    </AdmSheet>;
}
const STUFEN: Record<string, string> = {
    stufe1:       "Stufe 1: Frontgabelstapler / Mitgänger",
    stufe2:       "Stufe 2: Schubmaststapler / Teleskopstapler",
    stufe2_anbau: "Stufe 2: Zusatzqualifizierung Anbaugeräte",
};
