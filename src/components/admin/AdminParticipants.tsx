import { useSearchHandoff } from "@/pages/admin/adminUi";
import { Avatar, Tile } from "@/pages/admin/adminUi";
import { useState, useEffect, useCallback } from "react";
import {
    Users, Search, Plus, CheckCircle, Mail, Loader2, Award,
    ChevronLeft, ChevronRight, RefreshCw, UserPlus, X,
    MapPin, Calendar, Filter, Download, AlertCircle, Pencil, Camera
, CheckCircle2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import AddParticipantModal from "@/components/admin/AddParticipantModal";
import EditParticipantModal, { EditableParticipant } from "@/components/admin/EditParticipantModal";
import RemoveParticipantButton from "@/components/admin/RemoveParticipantButton";
import { CompleteSheet } from "@/components/admin/CompleteParticipantButton";
import { useSheetParam } from "@/pages/admin/AdmSheet";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

interface Participant {
    _id: string;
    orderNumber: string;
    firstName?: string;
    lastName?: string;
    photoUrl?: string;
    seatIndex?: number;
    userName: string;
    userEmail: string;
    userPhone?: string;
    locationName: string;
    locationAddress: string;
    startDate: string;
    endDate: string;
    status: "confirmed" | "cancelled" | "completed";
    paidAt: string;
    createdAt: string;
    // manual entries
    isManual?: boolean;
    notes?: string;
}

interface CertificateInfo {
    verificationCode: string;
    issuedAt: string;
    stufen?: string[];
}

const STUFEN_LABELS: Record<string, string> = {
    stufe1:       "Stufe 1 – Frontgabelstapler / Mitgänger",
    stufe2:       "Stufe 2 – Schubmaststapler / Teleskopstapler",
    stufe2_anbau: "Stufe 2 – Zusatzqualifizierung Anbaugeräte",
};

const statusBadge = (s: string) => {
    if (s === "completed") return <Badge className="bg-green-500/15 text-green-600 border-green-200 text-xs">Abgeschlossen</Badge>;
    if (s === "cancelled") return <Badge className="bg-red-500/15 text-red-600 border-red-200 text-xs">Storniert</Badge>;
    return <Badge className="bg-blue-500/15 text-blue-600 border-blue-200 text-xs">Bestätigt</Badge>;
};

const fmtDate = (s: string) => new Date(s).toLocaleDateString("de-DE", {
    day: "2-digit", month: "2-digit", year: "numeric"
});

// ── Main component ────────────────────────────────────────────────────────────
const AdminParticipants = () => {
    const [participants, setParticipants] = useState<Participant[]>([]);
    const [loading, setLoading]           = useState(true);
    const [search, setSearch]             = useState("");
    useSearchHandoff("participants", setSearch);
    const [statusFilter, setStatusFilter] = useState<""|"confirmed"|"completed"|"cancelled">("");
    const [page, setPage]                 = useState(1);
    const [totalPages, setTotalPages]     = useState(1);
    const [total, setTotal]               = useState(0);
    const [completeModal, setCompleteModal] = useState<Participant | null>(null);
    const [addModal, setAddModal]           = useState(false);
    // edycja w panelu z prawej, otwarty uczestnik w adresie (?teilnehmer=<id>)
    const [editId, openEdit, closeEdit]     = useSheetParam("teilnehmer");
    const editModal: EditableParticipant | null = editId ? participants.find(p => p._id === editId) ?? null : null;
    const [resendLoading, setResendLoading] = useState<string | null>(null);

    const authH = () => ({
        "Content-Type": "application/json",
        Authorization: `Bearer ${localStorage.getItem("token")}`,
    });

    const fetchParticipants = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams({
                page: String(page), limit: "20",
                ...(search && { search }),
                ...(statusFilter && { status: statusFilter }),
            });
            const res = await fetch(`${API}/admin/practical-courses/participants/all?${params}`, {
                headers: authH(),
            });
            if (res.ok) {
                const data = await res.json();
                setParticipants(data.participants || []);
                setTotalPages(data.totalPages || 1);
                setTotal(data.total || 0);
            }
        } catch {}
        finally { setLoading(false); }
    }, [page, search, statusFilter]);

    useEffect(() => { fetchParticipants(); }, [fetchParticipants]);
    useEffect(() => { setPage(1); }, [search, statusFilter]);

    const resend = async (participantId: string, email: string) => {
        setResendLoading(participantId);
        try {
            const res = await fetch(
                `${API}/admin/practical-courses/participants/${participantId}/resend-certificate`,
                { method: "POST", headers: authH() }
            );
            if (res.ok) alert(`E-Mail erneut gesendet an ${email}`);
            else { const d = await res.json(); alert(d.message); }
        } catch {} finally { setResendLoading(null); }
    };

    const stats = {
        total,
        confirmed:  participants.filter(p => p.status === "confirmed").length,
        completed:  participants.filter(p => p.status === "completed").length,
        cancelled:  participants.filter(p => p.status === "cancelled").length,
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                    <h2 className="text-2xl font-bold">Kursanten-Archiv</h2>
                    <p className="text-sm text-muted-foreground mt-0.5">
                        Alle Teilnehmer archivalisch · {total} gesamt
                    </p>
                </div>
                <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={fetchParticipants}>
                        <RefreshCw className="w-3.5 h-3.5 mr-1.5" /> Aktualisieren
                    </Button>
                    <Button size="sm" className="bg-amber-500 hover:bg-amber-400 text-black"
                            onClick={() => setAddModal(true)}>
                        <UserPlus className="w-3.5 h-3.5 mr-1.5" /> Manuell hinzufügen
                    </Button>
                </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                    { label: "Gesamt", value: total, color: "teal" as const, icon: <Users /> },
                    { label: "Bestätigt", value: stats.confirmed, color: "blue" as const, icon: <CheckCircle2 /> },
                    { label: "Abgeschlossen", value: stats.completed, color: "green" as const, icon: <Award /> },
                    { label: "Storniert", value: stats.cancelled, color: "red" as const, icon: <XCircle /> },
                ].map(s => (
                    <div key={s.label} className="bg-card border border-border rounded-xl p-4">
                        <div className="flex items-center gap-2 mb-2"><Tile color={s.color} size={26}>{s.icon}</Tile><p className="text-xs text-muted-foreground">{s.label}</p></div>
                        <p className="text-2xl font-bold text-foreground">{s.value}</p>
                    </div>
                ))}
            </div>

            {/* Filters */}
            <div className="flex flex-wrap gap-3">
                <div className="relative flex-1 min-w-[200px]">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input
                        type="text" placeholder="Name oder E-Mail suchen…"
                        value={search} onChange={e => setSearch(e.target.value)}
                        className="w-full bg-background border border-border rounded-xl pl-9 pr-4 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                </div>
                <select
                    value={statusFilter}
                    onChange={e => setStatusFilter(e.target.value as any)}
                    className="bg-background border border-border rounded-xl px-3 py-2.5 text-sm focus:outline-none"
                >
                    <option value="">Alle Status</option>
                    <option value="confirmed">Bestätigt</option>
                    <option value="completed">Abgeschlossen</option>
                    <option value="cancelled">Storniert</option>
                </select>
            </div>

            {/* Table */}
            <div className="bg-card border border-border rounded-2xl overflow-hidden">
                {loading ? (
                    <div className="flex justify-center py-12">
                        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                    </div>
                ) : participants.length === 0 ? (
                    <div className="text-center py-12 text-muted-foreground">
                        <Users className="w-10 h-10 mx-auto mb-3 opacity-30" />
                        <p className="text-sm">Keine Teilnehmer gefunden</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead>
                            <tr className="border-b border-border bg-muted/30">
                                {["Teilnehmer", "Kurs", "Datum", "Status", "Aktionen"].map(h => (
                                    <th key={h} className="text-left text-xs font-bold text-muted-foreground uppercase tracking-wide px-4 py-3">
                                        {h}
                                    </th>
                                ))}
                            </tr>
                            </thead>
                            <tbody>
                            {participants.map((p, i) => (
                                <tr key={p._id}
                                    className={`border-b border-border last:border-0 hover:bg-muted/20 transition-colors ${i % 2 === 0 ? "" : "bg-muted/10"}`}>
                                    {/* Teilnehmer */}
                                    <td className="px-4 py-3">
                                        <div className="flex items-start gap-2.5">
                                        <span title={p.photoUrl ? "Foto vorhanden" : "Kein Foto"}><Avatar name={p.userName} src={p.photoUrl} size={36} /></span>
                                        <div>
                                            <p className="font-semibold text-sm">{p.userName}</p>
                                            <p className="text-xs text-muted-foreground">{p.userEmail}</p>
                                            {p.userPhone && <p className="text-xs text-muted-foreground">{p.userPhone}</p>}
                                            {(p.seatIndex ?? 0) > 0 && (
                                                <span className="text-[10px] bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded font-medium mr-1">Zusatzperson</span>
                                            )}
                                            {p.isManual && (
                                                <span className="text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded font-medium">Manuell</span>
                                            )}
                                        </div>
                                        </div>
                                    </td>
                                    {/* Kurs */}
                                    <td className="px-4 py-3">
                                        <div className="flex items-start gap-1.5">
                                            <MapPin className="w-3 h-3 text-muted-foreground mt-0.5 flex-shrink-0" />
                                            <div>
                                                <p className="text-sm font-medium">{p.locationName}</p>
                                                <p className="text-xs text-muted-foreground">{p.locationAddress}</p>
                                                <p className="text-xs text-muted-foreground">Bestellung: {p.orderNumber}</p>
                                            </div>
                                        </div>
                                    </td>
                                    {/* Datum */}
                                    <td className="px-4 py-3">
                                        <div className="flex items-center gap-1.5 text-sm">
                                            <Calendar className="w-3.5 h-3.5 text-muted-foreground" />
                                            {fmtDate(p.startDate)}
                                        </div>
                                        <p className="text-xs text-muted-foreground mt-0.5">
                                            Registriert: {fmtDate(p.createdAt)}
                                        </p>
                                    </td>
                                    {/* Status */}
                                    <td className="px-4 py-3">
                                        {statusBadge(p.status)}
                                    </td>
                                    {/* Aktionen */}
                                    <td className="px-4 py-3">
                                        <div className="flex flex-wrap gap-1.5">
                                            <Button size="sm" variant="outline" className="text-xs h-7 px-2.5" onClick={() => openEdit(p._id)}>
                                                <Pencil className="w-3 h-3 mr-1" />
                                                Bearbeiten
                                            </Button>
                                            {p.status === "confirmed" && (
                                                <RemoveParticipantButton
                                                    participantId={p._id}
                                                    participantName={p.userName}
                                                    onRemoved={fetchParticipants}
                                                />
                                            )}
                                            {p.status === "confirmed" && (
                                                <Button size="sm"
                                                        className="bg-green-600 hover:bg-green-500 text-white text-xs h-7 px-2.5"
                                                        onClick={() => setCompleteModal(p)}>
                                                    <Award className="w-3 h-3 mr-1" />
                                                    Bestehen
                                                </Button>
                                            )}
                                            {p.status === "completed" && (
                                                <button
                                                    onClick={() => resend(p._id, p.userEmail)}
                                                    disabled={resendLoading === p._id}
                                                    className="text-xs text-blue-500 hover:underline flex items-center gap-1 h-7"
                                                >
                                                    {resendLoading === p._id
                                                        ? <Loader2 className="w-3 h-3 animate-spin" />
                                                        : <Mail className="w-3 h-3" />}
                                                    Email senden
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
                <div className="flex items-center justify-between">
                    <p className="text-xs text-muted-foreground">
                        Seite {page} von {totalPages} · {total} Teilnehmer
                    </p>
                    <div className="flex gap-2">
                        <Button variant="outline" size="sm" onClick={() => setPage(p => p-1)} disabled={page <= 1}>
                            <ChevronLeft className="w-4 h-4" />
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => setPage(p => p+1)} disabled={page >= totalPages}>
                            <ChevronRight className="w-4 h-4" />
                        </Button>
                    </div>
                </div>
            )}

            {/* Modals */}
            {completeModal && (
                <CompleteSheet
                    participantId={completeModal._id} participantName={completeModal.userName} participantEmail={completeModal.userEmail}
                    onClose={() => setCompleteModal(null)}
                    onDone={fetchParticipants}
                />
            )}
            {addModal && (
                <AddParticipantModal
                    onClose={() => { setAddModal(false); fetchParticipants(); }}
                    onDone={fetchParticipants}
                />
            )}
            {editModal && (
                <EditParticipantModal
                    participant={editModal}
                    key={editModal._id}
                    onClose={closeEdit}
                    onSaved={fetchParticipants}
                />
            )}
        </div>
    );
};

export default AdminParticipants;