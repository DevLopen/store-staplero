/**
 * Bestellungen (krok „panel z prawej”, 3.12): lista domyślnie „Bezahlt”, od najnowszych, z licznikiem oczekujących na płatność.
 * Szczegóły zamówienia w panelu z prawej (AdmSheet), adres /admin?bestellung=<Nr>#orders.
 * Logika akcji bez zmian: status, Kursdetails erneut senden, fehlende Teilnehmer eintragen, Platz freigeben, Zugang entziehen.
 */
import { useSearchHandoff, Avatar } from "@/pages/admin/adminUi";
import { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Search, ChevronLeft, ChevronRight, RefreshCw, Loader2, Mail, User as UserIcon } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
    AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
    AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useConfirm } from "@/components/ConfirmDialog";
import AdmSheet, { KV, SheetSection, useSheetParam } from "@/pages/admin/AdmSheet";
import "./admin-orders.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// Statusy jak w modelu Order (pending | paid | cancelled | expired); „completed” tylko dla starych rekordów
const STATUS_LABELS: Record<string, string> = {
    pending:   "Ausstehend",
    paid:      "Bezahlt",
    cancelled: "Storniert",
    expired:   "Abgelaufen",
    completed: "Abgeschlossen",
};
const STATUS_TONE: Record<string, string> = { pending: "warn", paid: "", completed: "", cancelled: "bad", expired: "none" };
const EDITABLE_STATUS = ["pending", "paid", "cancelled", "expired"];
const LANG_LABEL: Record<string, string> = { de: "Deutsch", en: "Englisch", pl: "Polnisch", uk: "Ukrainisch" };

const FILTERS: { id: string; label: string }[] = [
    { id: "paid", label: "Bezahlt" },
    { id: "pending", label: "Ausstehend" },
    { id: "cancelled", label: "Storniert" },
    { id: "", label: "Alle" },
];

const fmtDate = (s?: string) => (s ? new Date(s).toLocaleDateString("de-DE") : "");
const fmtDateTime = (s?: string) => (s ? new Date(s).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" }) : "");
const fmtEur = (n: number) => n.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";

// Miejsca (OrderSeat) zamówienia
const SEAT_STATUS: Record<string, { label: string; tone: string }> = {
    open:    { label: "Frei",       tone: "none" },
    invited: { label: "Eingeladen", tone: "warn" },
    claimed: { label: "Belegt",     tone: "" },
    revoked: { label: "Widerrufen", tone: "bad" },
    expired: { label: "Abgelaufen", tone: "bad" },
};
type Seat = {
    id: string; seatIndex: number; kind: "online" | "practical"; status: string;
    email: string | null; firstName: string | null; lastName: string | null;
    expiresAt: string | null; claimedByUserId: string | null;
};
const SEAT_ERR: Record<string, string> = {
    SEAT_STATE: "Der Platz ist nicht mehr belegt. Bitte neu laden.",
    ORDER_NOT_PAID: "Nur bei bezahlten Bestellungen möglich.",
    NOT_FOUND: "Nicht gefunden.",
};
const oid = (o: any) => String(o?._id || o?.id || "");
const isPaid = (o: any) => o?.status === "paid" || o?.status === "completed";
const buyerName = (o: any) => [o.customerInfo?.firstName, o.customerInfo?.lastName].filter(Boolean).join(" ") || o.userName || o.user?.name || "–";

const Chevron = () => <svg className="adm-sh-go" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>;
const St = ({ s }: { s: string }) => <span className={`adm-st ${STATUS_TONE[s] ?? "none"}`}>{STATUS_LABELS[s] || s}</span>;

const AdminOrders = () => {
    const navigate = useNavigate();
    const confirmAsk = useConfirm();
    const [orders,      setOrders]      = useState<any[]>([]);
    const [loading,     setLoading]     = useState(true);
    const [search,      setSearch]      = useState("");
    useSearchHandoff("orders", setSearch);
    // domyślnie opłacone (decyzja właściciela 3.12); „Alle” jednym kliknięciem, oczekujące z licznikiem
    const [status,      setStatus]      = useState("paid");
    const [counts,      setCounts]      = useState<Record<string, number>>({});
    const [page,        setPage]        = useState(1);
    const [totalPages,  setTotalPages]  = useState(1);
    const [total,       setTotal]       = useState(0);
    const [updating,    setUpdating]    = useState(false);
    const [syncing,     setSyncing]     = useState(false);
    const [syncMsg,     setSyncMsg]     = useState<{ ok: boolean; text: string } | null>(null);
    const [resending,   setResending]   = useState(false);
    const [resendMsg,   setResendMsg]   = useState<{ ok: boolean; text: string } | null>(null);
    const [seats,       setSeats]       = useState<Seat[] | null>(null);
    const [seatsError,  setSeatsError]  = useState(false);
    const [confirm,     setConfirm]     = useState<{ kind: "revoke" } | { kind: "reset"; seat: Seat } | null>(null);
    const [acting,      setActing]      = useState(false);
    const [actionMsg,   setActionMsg]   = useState<{ ok: boolean; text: string } | null>(null);

    // otwarte zamówienie w adresie (numer zamówienia), żeby odświeżenie i Wstecz działały
    const [openNr, openSheet, closeSheet] = useSheetParam("bestellung");
    const [extra, setExtra] = useState<any | null>(null);   // zamówienie spoza bieżącej strony listy
    const [notFound, setNotFound] = useState(false);

    const authH = () => ({
        "Content-Type": "application/json",
        Authorization: `Bearer ${localStorage.getItem("token")}`,
    });

    const listUrl = useCallback((p: number) => {
        const q = new URLSearchParams({ page: String(p), limit: "20", ...(search && { search }), ...(status && { status }) });
        return `${API}/orders?${q}`;
    }, [search, status]);

    const fetch_ = useCallback(async () => {
        setLoading(true);
        try {
            const res = await fetch(listUrl(page), { headers: authH() });
            if (res.ok) {
                const d = await res.json();
                setOrders(d.orders || []);
                setTotal(d.total || 0);
                setTotalPages(d.totalPages || 1);
                setCounts(d.counts || {});
            }
        } catch { /* leer */ } finally { setLoading(false); }
    }, [listUrl, page]);

    useEffect(() => { fetch_(); }, [fetch_]);
    useEffect(() => { setPage(1); }, [search, status]);

    const detail = useMemo(() => {
        if (!openNr) return null;
        return orders.find(o => String(o.orderNumber) === openNr) || (extra && String(extra.orderNumber) === openNr ? extra : null);
    }, [openNr, orders, extra]);

    // link z odświeżenia / z innej sekcji: zamówienia nie ma na tej stronie listy → dociągnij po numerze (bez filtra statusu)
    useEffect(() => {
        setNotFound(false);
        if (!openNr || loading || orders.some(o => String(o.orderNumber) === openNr) || (extra && String(extra.orderNumber) === openNr)) return;
        let off = false;
        fetch(`${API}/orders?${new URLSearchParams({ search: openNr, limit: "10" })}`, { headers: authH() })
            .then(r => (r.ok ? r.json() : Promise.reject()))
            .then(d => { if (off) return; const hit = (d.orders || []).find((o: any) => String(o.orderNumber) === openNr); if (hit) setExtra(hit); else setNotFound(true); })
            .catch(() => { if (!off) setNotFound(true); });
        return () => { off = true; };
    }, [openNr, loading]); // eslint-disable-line react-hooks/exhaustive-deps

    // Miejsca ładujemy przy otwarciu szczegółów zamówienia
    const detailId = detail ? oid(detail) : null;
    const [seatsReload, setSeatsReload] = useState(0);
    useEffect(() => {
        setSeats(null);
        setSeatsError(false);
        if (!detailId) return;
        let cancelled = false;
        fetch(`${API}/orders/${detailId}/seats`, { headers: authH() })
            .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
            .then((d) => { if (!cancelled) setSeats(d.seats || []); })
            .catch(() => { if (!cancelled) setSeatsError(true); });
        return () => { cancelled = true; };
    }, [detailId, seatsReload]);
    useEffect(() => { setActionMsg(null); setConfirm(null); setSyncMsg(null); setResendMsg(null); }, [detailId]);

    const patchOrder = (id: string, patch: Record<string, any>) => {
        setOrders((prev) => prev.map((o) => (oid(o) === id ? { ...o, ...patch } : o)));
        setExtra((d: any) => (d && oid(d) === id ? { ...d, ...patch } : d));
    };

    // Zugang entziehen / belegten Platz freigeben (Erstattungen macht der Inhaber selbst in Stripe)
    const runConfirmed = async () => {
        if (!confirm || !detailId) return;
        setActing(true);
        setActionMsg(null);
        try {
            const url = confirm.kind === "revoke"
                ? `${API}/orders/${detailId}/revoke-access`
                : `${API}/orders/${detailId}/seats/${confirm.seat.id}/reset`;
            const res = await fetch(url, { method: "POST", headers: authH() });
            const d = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(SEAT_ERR[d.code] || d.message || "Aktion fehlgeschlagen");
            if (confirm.kind === "revoke") {
                patchOrder(detailId, { status: "cancelled", accessRevokedAt: d.accessRevokedAt, accessRevokedBy: d.accessRevokedBy ?? "admin" });
                const r = d.result || {};
                setActionMsg({ ok: true, text: `Zugänge entzogen: ${r.seatsRevoked ?? 0} Plätze widerrufen, ${r.accessesRevoked ?? 0} Online-Zugänge beendet, ${r.participantsCancelled ?? 0} Teilnehmer storniert.` });
            } else {
                setActionMsg({ ok: true, text: `Platz ${confirm.seat.seatIndex + 1} ist wieder frei. Der Käufer kann jetzt eine andere Person einladen.` });
            }
            setSeatsReload((n) => n + 1);
            setConfirm(null);
        } catch (e: any) {
            setActionMsg({ ok: false, text: e.message });
        } finally {
            setActing(false);
        }
    };

    // Ręczna zmiana statusu (bez Stripe i bez maili) — z pytaniem, bo wpływa na listy i liczniki
    const updateStatus = async (o: any, newStatus: string) => {
        if (newStatus === o.status) return;
        const ok = await confirmAsk({
            title: `Status auf „${STATUS_LABELS[newStatus]}“ setzen?`,
            description: "Nur die Anzeige im Panel ändert sich. Es wird keine Zahlung ausgelöst, keine E-Mail gesendet und kein Zugang vergeben oder entzogen.",
            confirmLabel: "Status ändern", cancelLabel: "Abbrechen", destructive: false,
        });
        if (!ok) return;
        setUpdating(true);
        try {
            const res = await fetch(`${API}/orders/${oid(o)}/status`, { method: "PUT", headers: authH(), body: JSON.stringify({ status: newStatus }) });
            // zamówienie zostaje otwarte, nawet jeśli po zmianie wypada z bieżącego filtra listy
            if (res.ok) { setExtra({ ...o, status: newStatus }); patchOrder(oid(o), { status: newStatus }); fetch_(); }
        } catch { /* leer */ } finally { setUpdating(false); }
    };

    // Dopisuje brakujących uczestników do opłaconego zamówienia (idempotentne) i odświeża listę
    const syncParticipants = async (order: any) => {
        setSyncing(true); setSyncMsg(null);
        try {
            const res = await fetch(`${API}/orders/${oid(order)}/sync-participants`, { method: "POST", headers: authH() });
            const d = await res.json();
            if (!res.ok) throw new Error(d.message || "Fehler");
            setSyncMsg({ ok: true, text: d.message });
            const listRes = await fetch(`${API}/orders?${new URLSearchParams({ search: String(order.orderNumber), limit: "10" })}`, { headers: authH() });
            if (listRes.ok) {
                const fresh = ((await listRes.json()).orders || []).find((x: any) => oid(x) === oid(order));
                if (fresh) patchOrder(oid(order), fresh);
            }
        } catch (e: any) {
            setSyncMsg({ ok: false, text: e.message });
        } finally { setSyncing(false); }
    };

    // Ponownie wysyła klientowi mail z informacjami o kursie (termin, dojazd / dostęp online)
    const resendConfirmation = async (order: any) => {
        setResending(true); setResendMsg(null);
        try {
            const res = await fetch(`${API}/orders/${oid(order)}/resend-confirmation`, { method: "POST", headers: authH() });
            const d = await res.json();
            if (!res.ok) throw new Error(d.message || "Fehler");
            setResendMsg({ ok: true, text: d.message });
            patchOrder(oid(order), { confirmationEmailSentAt: d.confirmationEmailSentAt, confirmationEmailError: undefined });
        } catch (e: any) {
            setResendMsg({ ok: false, text: e.message });
        } finally { setResending(false); }
    };

    // Kontrola zapisu uczestników: ile powinno być vs ile faktycznie jest w kursie
    const people = (o: any) => {
        if (o.type !== "practical") return <span className="ao-mute">Online</span>;
        const expected = o.expectedParticipants || 0;
        const registered = o.registeredParticipants || 0;
        if (!isPaid(o)) return <span className="ao-mute">{expected} {expected === 1 ? "Person" : "Personen"}</span>;
        return registered < expected
            ? <span className="adm-st bad">{registered}/{expected} eingetragen</span>
            : <span className="ao-mute">{registered}/{expected} eingetragen</span>;
    };

    const pending = counts.pending || 0;

    return (
        <div className="ao">
            <div className="adm-ph">
                <h1>Bestellungen</h1>
                <p>
                    <b>{counts.paid ?? 0}</b> bezahlt
                    {" · "}
                    {pending > 0
                        ? <button type="button" className="ao-pend" onClick={() => setStatus("pending")}><b>{pending}</b> warten auf Zahlung</button>
                        : <>keine offenen Zahlungen</>}
                    {" · "}<b>{counts.all ?? 0}</b> gesamt
                </p>
            </div>

            <div className="ao-bar">
                <div className="adm-seg" role="group" aria-label="Status filtern">
                    {FILTERS.map(f => {
                        const n = f.id ? counts[f.id] : counts.all;
                        return <button key={f.id || "all"} type="button" aria-pressed={status === f.id} onClick={() => setStatus(f.id)}>
                            {f.label}{n !== undefined && <span className="n">{n}</span>}
                        </button>;
                    })}
                </div>
                <label className="ao-search">
                    <Search aria-hidden="true" />
                    <input type="search" placeholder="Name, E-Mail oder Bestellnr." value={search} onChange={e => setSearch(e.target.value)} aria-label="Bestellungen durchsuchen" />
                </label>
                <button type="button" className="adm-btn o ico" onClick={fetch_} aria-label="Aktualisieren" title="Aktualisieren">
                    <RefreshCw />
                </button>
            </div>

            <div className="adm-card ao-list" aria-busy={loading || undefined}>
                <div className="ao-head" aria-hidden="true">
                    <span>Bestellung</span><span>Kunde</span><span>Teilnehmer</span><span className="r">Betrag</span><span>Status</span><span />
                </div>
                {loading && orders.length === 0 ? (
                    [0, 1, 2, 3].map(i => <div key={i} className="ao-row sk"><span className="adm-sk" style={{ height: 14, width: "70%" }} /><span className="adm-sk" style={{ height: 14, width: "80%" }} /></div>)
                ) : orders.length === 0 ? (
                    <div className="adm-empty">
                        <p>{search ? "Keine Treffer für diese Suche" : status === "paid" ? "Keine bezahlten Bestellungen" : status === "pending" ? "Keine Bestellung wartet auf Zahlung" : status === "cancelled" ? "Keine stornierten Bestellungen" : "Keine Bestellungen"}{status ? " in diesem Filter." : "."}</p>
                        {status && <button type="button" className="adm-btn o" onClick={() => setStatus("")}>Alle Bestellungen zeigen</button>}
                    </div>
                ) : orders.map(o => {
                    const sel = openNr === String(o.orderNumber);
                    return <button key={oid(o)} type="button" className="ao-row" aria-current={sel || undefined} onClick={() => openSheet(String(o.orderNumber))}>
                        <span className="ao-nr"><b>#{o.orderNumber || o.id}</b><small>{fmtDate(o.createdAt)}</small></span>
                        <span className="ao-who">
                            <Avatar name={buyerName(o)} />
                            <span><b>{buyerName(o)}</b><small>{o.userEmail || o.customerInfo?.email}</small></span>
                        </span>
                        <span className="ao-ppl">{people(o)}</span>
                        <span className="ao-sum">{fmtEur(o.totalAmount || o.total || 0)}</span>
                        <span className="ao-st"><St s={o.status} /></span>
                        <Chevron />
                    </button>;
                })}
            </div>

            {totalPages > 1 && (
                <div className="ao-pages">
                    <span>Seite {page} von {totalPages} · {total} Bestellungen</span>
                    <div>
                        <button type="button" className="adm-btn o ico s" onClick={() => setPage(p => p - 1)} disabled={page <= 1} aria-label="Vorherige Seite"><ChevronLeft /></button>
                        <button type="button" className="adm-btn o ico s" onClick={() => setPage(p => p + 1)} disabled={page >= totalPages} aria-label="Nächste Seite"><ChevronRight /></button>
                    </div>
                </div>
            )}

            {/* ── Szczegóły zamówienia: panel z prawej ── */}
            <AdmSheet open={!!openNr && (!!detail || notFound)} onClose={closeSheet} size="l"
                title={detail ? `Bestellung #${detail.orderNumber}` : "Bestellung"}
                sub={detail ? `${buyerName(detail)} · ${fmtDateTime(detail.createdAt)}` : undefined}
                aside={detail ? <St s={detail.status} /> : undefined}
                footer={<>
                    {detail && isPaid(detail) && (
                        <button type="button" className="adm-btn o" onClick={() => resendConfirmation(detail)} disabled={resending} aria-busy={resending || undefined}>
                            {resending ? <Loader2 className="ao-spin" /> : <Mail />}{detail.confirmationEmailSentAt ? "Kursdetails erneut senden" : "Kursdetails senden"}
                        </button>
                    )}
                    <button type="button" className="adm-btn o" onClick={closeSheet}>Schließen</button>
                </>}>
                {notFound && !detail ? <p className="adm-sh-note">Bestellung #{openNr} wurde nicht gefunden.</p> : detail && <OrderBody
                    o={detail} seats={seats} seatsError={seatsError} updating={updating} syncing={syncing} syncMsg={syncMsg} resendMsg={resendMsg} actionMsg={actionMsg}
                    onStatus={v => updateStatus(detail, v)} onSync={() => syncParticipants(detail)} onConfirm={setConfirm}
                    onUser={() => navigate(`/admin?benutzer=${detail.userId}#users`)} />}
            </AdmSheet>

            <AlertDialog open={!!confirm} onOpenChange={(o) => { if (!o && !acting) setConfirm(null); }}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>{confirm?.kind === "reset" ? `Platz ${confirm.seat.seatIndex + 1} freigeben?` : "Alle Zugänge entziehen?"}</AlertDialogTitle>
                        <AlertDialogDescription>
                            {confirm?.kind === "reset" ? (
                                <><strong>{[confirm.seat.firstName, confirm.seat.lastName].filter(Boolean).join(" ") || confirm.seat.email || "Diese Person"}</strong> verliert den Zugang aus diesem Platz. Der Platz ist danach wieder offen und der Käufer kann eine andere Person einladen.{confirm.seat.kind === "practical" ? " Name auf der Teilnehmerliste bleibt, bis der Käufer ihn ändert." : ""}</>
                            ) : (
                                <>Bestellung <strong>#{detail?.orderNumber}</strong>: alle Plätze werden widerrufen, offene Einladungen funktionieren nicht mehr, Online-Zugänge enden sofort und Teilnehmer werden storniert. Die Bestellung erhält den Status „Storniert“. Das lässt sich nicht automatisch rückgängig machen.</>
                            )}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={acting}>Abbrechen</AlertDialogCancel>
                        <AlertDialogAction
                            onClick={(e) => { e.preventDefault(); runConfirmed(); }}
                            disabled={acting}
                            className="bg-destructive text-destructive-foreground">
                            {acting && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                            {confirm?.kind === "reset" ? "Platz freigeben" : "Zugang entziehen"}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
};

type Msg = { ok: boolean; text: string } | null;
function OrderBody({ o, seats, seatsError, updating, syncing, syncMsg, resendMsg, actionMsg, onStatus, onSync, onConfirm, onUser }: {
    o: any; seats: Seat[] | null; seatsError: boolean; updating: boolean; syncing: boolean; syncMsg: Msg; resendMsg: Msg; actionMsg: Msg;
    onStatus: (s: string) => void; onSync: () => void; onConfirm: (c: { kind: "revoke" } | { kind: "reset"; seat: Seat }) => void; onUser: () => void;
}) {
    const ci = o.customerInfo || {};
    const paid = isPaid(o);
    const pcd = o.practicalCourseDetails;
    const ba = o.billingAddressDifferent ? o.billingAddress : null;
    const addr = [ci.address, [ci.postalCode, ci.city].filter(Boolean).join(" ")].filter(Boolean).join(", ");
    const claimed = seats ? seats.filter(s => s.status === "claimed").length : 0;

    return <>
        {actionMsg && <p className={`adm-sh-msg ${actionMsg.ok ? "ok" : "bad"}`} role="status">{actionMsg.text}</p>}

        <SheetSection title="Zahlung">
            <div className="ao-pay">
                <div className="ao-pay-sum"><small>Betrag</small><b>{fmtEur(o.totalAmount || o.total || 0)}</b></div>
                <div className="adm-f ao-pay-st">
                    <label htmlFor="ao-status">Status</label>
                    <Select value={EDITABLE_STATUS.includes(o.status) ? o.status : undefined} onValueChange={onStatus} disabled={updating}>
                        <SelectTrigger id="ao-status"><SelectValue placeholder={STATUS_LABELS[o.status] || o.status} /></SelectTrigger>
                        <SelectContent>{EDITABLE_STATUS.map(v => <SelectItem key={v} value={v}>{STATUS_LABELS[v]}</SelectItem>)}</SelectContent>
                    </Select>
                </div>
            </div>
            <KV rows={[
                ["Bestellt am", fmtDateTime(o.createdAt)],
                ["Bezahlt am", o.paidAt ? fmtDateTime(o.paidAt) : ""],
                ...(o.paymentFailedAt && !paid ? [["Zahlung fehlgeschlagen", fmtDateTime(o.paymentFailedAt)] as [string, string]] : []),
                ...(o.invoiceNumber ? [["Rechnung", <>{o.invoiceNumber}{o.invoiceCreatedAt && <span className="ao-mute"> · {fmtDate(o.invoiceCreatedAt)}</span>}</>] as [string, JSX.Element]] : []),
                ...(o.expiresAt ? [["Online-Zugang bis", fmtDate(o.expiresAt)] as [string, string]] : []),
                ...(o.accessRevokedAt ? [["Zugang entzogen", `${fmtDateTime(o.accessRevokedAt)}${o.accessRevokedBy ? ` · ${o.accessRevokedBy}` : ""}`] as [string, string]] : []),
            ]} />
        </SheetSection>

        <SheetSection title="Kunde" action={o.userId && <button type="button" className="adm-btn q s" onClick={onUser}><UserIcon />Benutzerkonto</button>}>
            <KV rows={[
                ["Vorname", ci.firstName],
                ["Nachname", ci.lastName],
                ["E-Mail", (o.userEmail || ci.email) && <a href={`mailto:${o.userEmail || ci.email}`}>{o.userEmail || ci.email}</a>],
                ["Telefon", ci.phone && <a href={`tel:${String(ci.phone).replace(/\s+/g, "")}`}>{ci.phone}</a>],
                ["Adresse", addr],
                ["Sprache", LANG_LABEL[o.language] || o.language],
            ]} />
        </SheetSection>

        {ba && <SheetSection title="Rechnungsadresse">
            <KV rows={[
                ...(ba.isCompany ? [["Firma", ba.company] as [string, string]] : []),
                [ba.isCompany ? "Ansprechpartner" : "Name", ba.name],
                ...(ba.vatId ? [["USt-IdNr.", ba.vatId] as [string, string]] : []),
                ["Adresse", [ba.address, [ba.postalCode, ba.city].filter(Boolean).join(" ")].filter(Boolean).join(", ")],
            ]} />
        </SheetSection>}

        {o.items?.length > 0 && <SheetSection title="Positionen" flush>
            <ul className="adm-sh-list">
                {o.items.map((it: any, i: number) => {
                    const qty = it.quantity || 1;
                    return <li key={i}>
                        <span className="adm-sh-li-t"><b>{it.name || it.courseName}</b>{qty > 1 && <small>{qty} × {fmtEur(it.price || 0)}</small>}</span>
                        <span className="adm-sh-li-v">{fmtEur((it.price || 0) * qty)}</span>
                    </li>;
                })}
            </ul>
            <div className="adm-sh-sum"><span>Summe</span><b>{fmtEur(o.totalAmount || o.total || 0)}</b></div>
        </SheetSection>}

        {o.type === "practical" && pcd && <SheetSection title="Termin">
            <KV rows={[
                ["Ort", <>{pcd.locationName}{pcd.locationAddress && <span className="ao-mute"> · {pcd.locationAddress}</span>}</>],
                ["Datum", `${fmtDate(pcd.startDate)}${pcd.endDate && pcd.endDate !== pcd.startDate ? ` – ${fmtDate(pcd.endDate)}` : ""}`],
                ["Uhrzeit", pcd.time],
            ]} />
        </SheetSection>}

        <SheetSection flush title={<>Plätze{seats && seats.length > 0 && <span className="ao-mute"> · {claimed} von {seats.length} belegt</span>}</>}>
            {o.buyerParticipates === false && <p className="adm-sh-note ao-pad">Der Käufer nimmt nicht selbst teil.</p>}
            {seatsError ? <p className="adm-sh-msg bad ao-pad">Plätze konnten nicht geladen werden.</p>
                : seats === null ? <p className="adm-sh-note ao-pad"><Loader2 className="ao-spin" /> Lädt …</p>
                : seats.length === 0 ? <p className="adm-sh-note ao-pad">{o.status === "pending" ? "Plätze entstehen nach der Zahlung." : "Keine Plätze (Bestellung vor dem Update)."}</p>
                : <ul className="adm-sh-list">
                    {seats.map(s => {
                        const st = SEAT_STATUS[s.status] || { label: s.status, tone: "none" };
                        const name = [s.firstName, s.lastName].filter(Boolean).join(" ");
                        return <li key={s.id}>
                            <span className="ao-seat">Platz {s.seatIndex + 1}</span>
                            <span className="adm-sh-li-t">
                                <b>{name || <span className="ao-mute">Ohne Namen</span>}{s.claimedByUserId && s.claimedByUserId === String(o.userId) && <span className="ao-mute"> (Käufer)</span>}</b>
                                <small>{s.email || "Keine E-Mail"} · {s.kind === "online" ? "Online" : "Praxis"}{s.expiresAt && ` · bis ${fmtDate(s.expiresAt)}`}</small>
                            </span>
                            <span className={`adm-st ${st.tone}`}>{st.label}</span>
                            {s.status === "claimed" && o.status === "paid" && (
                                <button type="button" className="adm-btn o s" onClick={() => onConfirm({ kind: "reset", seat: s })} aria-label={`Platz ${s.seatIndex + 1} freigeben`}>Freigeben</button>
                            )}
                        </li>;
                    })}
                </ul>}
        </SheetSection>

        {o.type === "practical" && <SheetSection flush
            title={<>Teilnehmerliste<span className="ao-mute"> · {o.registeredParticipants ?? 0} von {o.expectedParticipants ?? 0} eingetragen</span></>}
            action={paid && (o.registeredParticipants ?? 0) < (o.expectedParticipants ?? 0) && (
                <button type="button" className="adm-btn o s" onClick={onSync} disabled={syncing} aria-busy={syncing || undefined}>
                    {syncing ? <Loader2 className="ao-spin" /> : <RefreshCw />}Fehlende eintragen
                </button>
            )}>
            {syncMsg && <p className={`adm-sh-msg ao-pad ${syncMsg.ok ? "ok" : "bad"}`}>{syncMsg.text}</p>}
            {o.status === "pending" && <p className="adm-sh-note ao-pad">Die Teilnehmer werden nach erfolgreicher Zahlung automatisch in den Kurs eingetragen.</p>}
            {(o.participants || []).length > 0 && <ul className="adm-sh-list">
                {(o.participants || []).map((p: any) => <li key={p.seatIndex}>
                    <span className="adm-sh-li-t"><b>{[p.firstName, p.lastName].filter(Boolean).join(" ") || p.name}{p.isBuyer && <span className="ao-mute"> (Käufer)</span>}</b></span>
                    {p.registered ? <span className="adm-st">Eingetragen</span>
                        : paid ? <span className="adm-st bad">Nicht eingetragen</span>
                        : <span className="adm-st none">Ausstehend</span>}
                </li>)}
            </ul>}
        </SheetSection>}

        {paid && <SheetSection title="Kursdetails per E-Mail">
            {o.confirmationEmailSentAt ? <p className="adm-sh-note">An den Kunden gesendet am <b className="ao-ink">{fmtDateTime(o.confirmationEmailSentAt)}</b> (Termin, Uhrzeit, Anfahrt oder Online-Zugang).</p>
                : o.confirmationEmailError ? <p className="adm-sh-msg bad">Fehlgeschlagen: {o.confirmationEmailError}</p>
                : <p className="adm-sh-note">Keine Angabe (Bestellung vor dem Update).</p>}
            {resendMsg && <p className={`adm-sh-msg ${resendMsg.ok ? "ok" : "bad"}`} role="status">{resendMsg.text}</p>}
        </SheetSection>}

        {["paid", "expired", "cancelled"].includes(o.status) && !!o.paidAt && !o.accessRevokedAt && <SheetSection title="Zugang entziehen">
            <div className="ao-danger">
                <p className="adm-sh-note">Alle Plätze und Einladungen werden ungültig, Online-Zugänge enden, Teilnehmer werden storniert. Zum Beispiel nach einer Erstattung in Stripe.</p>
                <button type="button" className="adm-btn d" onClick={() => onConfirm({ kind: "revoke" })}>Zugang entziehen</button>
            </div>
        </SheetSection>}
    </>;
}

export default AdminOrders;
