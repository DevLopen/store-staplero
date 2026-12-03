/**
 * Sekcja „Termine” w edycji produktu: terminy są tym, co się w produkcie zmienia (produkt jest stały).
 * Lista terminów tego produktu (nadchodzące / minione) z miejscem, językami, wolnymi miejscami i liczbą uczestników;
 * „Termin” tworzy termin od razu dla tego produktu, wiersz otwiera edycję w tym samym miejscu (TerminForm),
 * „Vorhandenen zuordnen” dopisuje produkt do terminu, który już istnieje przy innym produkcie.
 * Zmiany terminów zapisują się od razu (jak w „Standorte & Termine”), niezależnie od przycisku „Speichern” produktu.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, ChevronDown, Link2, CalendarDays } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { Product } from "@/types/product.types";
import { applyDateSelection, dateKey } from "./productDates";
import TerminForm from "./TerminForm";
import { CDate, Place, Prod, LANG, NONE, fetchCounts, fetchPlaces, inProduct, isPast, range, short, days } from "./termine";

type Row = CDate & { loc: Place };

export default function ProductTermine({ productId, name, durationDays, locationIds, savedLocationIds, products, onChanged, onPlaceAdded }: {
    productId: string | null; name: string; durationDays?: number; products: Product[];
    /** miejsca zaznaczone w formularzu produktu (lista) i zapisane na serwerze (od nich zależy, czy sklep pokaże termin) */
    locationIds: string[]; savedLocationIds: string[];
    /** po każdej zmianie terminów: rodzic odświeża swoje miejsca (podgląd sklepu, karty) */
    onChanged: () => void;
    /** termin powstał przy miejscu spoza produktu: miejsce zostało dopisane do produktu na serwerze */
    onPlaceAdded: (placeId: string) => void;
}) {
    const { toast } = useToast();
    const [places, setPlaces] = useState<Place[] | null>(null);
    const [counts, setCounts] = useState<Record<string, number>>({});
    const [when, setWhen] = useState<"next" | "past">("next");
    const [open, setOpen] = useState<string | null>(null);     // klucz edytowanego terminu, "new" = nowy, "link" = przypisywanie
    const [busyKey, setBusyKey] = useState("");

    const load = useCallback(async () => {
        try { const [pl, c] = await Promise.all([fetchPlaces(), fetchCounts()]); setPlaces(pl); setCounts(c); }
        catch (e: any) { setPlaces([]); toast({ title: "Fehler", description: e.message, variant: "destructive" }); }
    }, [toast]);
    useEffect(() => { load(); }, [load]);

    const prods = products.filter(p => p.type === "normal") as unknown as Prod[];
    const all: Row[] = useMemo(() => (places ?? []).filter(l => locationIds.includes(l._id)).flatMap(l => l.dates.map(d => ({ ...d, loc: l }))), [places, locationIds]);
    const mine = useMemo(() => (productId ? all.filter(d => inProduct(d, productId)) : []), [all, productId]);
    const next = mine.filter(d => !isPast(d)).sort((a, b) => a.startDate.localeCompare(b.startDate));
    const past = mine.filter(isPast).sort((a, b) => b.startDate.localeCompare(a.startDate));
    const rows = when === "next" ? next : past;
    const linkable = productId ? all.filter(d => !isPast(d) && !inProduct(d, productId)).sort((a, b) => a.startDate.localeCompare(b.startDate)) : [];
    const ctx = productId ? { id: productId, name, durationDays, locationIds: savedLocationIds } : undefined;
    const n = (r: Row) => counts[dateKey(r.loc._id, r.id)] ?? 0;
    const othersOf = (r: Row) => (r.productIds ?? []).filter(x => x !== productId && x !== NONE).map(x => short(prods.find(p => p._id === x)?.title.de));
    const free = next.reduce((s, d) => s + d.availableSpots, 0);

    const done = async (placeId: string) => {
        if (!locationIds.includes(placeId) || !savedLocationIds.includes(placeId)) onPlaceAdded(placeId);
        setOpen(null); await load(); onChanged();
    };
    const link = async (r: Row) => {
        if (!productId) return;
        const k = dateKey(r.loc._id, r.id);
        setBusyKey(k);
        try {
            await applyDateSelection(productId, { [k]: true }, products);
            toast({ title: "Termin zugeordnet", description: `${range(r)} erscheint jetzt bei „${name}“.` });
            await load(); onChanged();
        } catch (e: any) { toast({ title: "Fehler", description: e.message, variant: "destructive" }); }
        finally { setBusyKey(""); }
    };
    useEffect(() => { if (open === "link" && !linkable.length) setOpen(null); }, [open, linkable.length]);

    const langs = (r: Row) => (r.languages?.length
        ? <span className="tm-langs">{r.languages.map(l => <span key={l} className="tf-lc" title={LANG[l]}>{l.toUpperCase()}</span>)}</span>
        : <span className="adm-st warn">Sprache fehlt</span>);
    const freeLabel = (r: Row) => <span className={`pd-free ${r.availableSpots === 0 ? "bad" : r.availableSpots <= 3 ? "warn" : ""}`}>{r.availableSpots === 0 ? "ausgebucht" : `${r.availableSpots} frei`}</span>;

    return <section className="adm-card pr-sec tm" aria-labelledby="tm-h">
        <div className="pr-sec-hd">
            <div>
                <h2 id="tm-h">Termine</h2>
                <p>{!productId ? "Termine gehören zum gespeicherten Produkt."
                    : <><b>{next.length}</b> {next.length === 1 ? "kommender Termin" : "kommende Termine"}{next.length ? <>, <b>{free}</b> freie Plätze</> : null}. Änderungen an Terminen werden sofort gespeichert.</>}</p>
            </div>
            {productId && <div className="tm-acts">
                <div className="adm-seg" role="group" aria-label="Zeitraum">
                    <button type="button" aria-pressed={when === "next"} onClick={() => setWhen("next")}>Kommende <span className="n">{next.length}</span></button>
                    <button type="button" aria-pressed={when === "past"} onClick={() => setWhen("past")}>Vergangene <span className="n">{past.length}</span></button>
                </div>
                {linkable.length > 0 && <button type="button" className="adm-btn q" aria-expanded={open === "link"} onClick={() => setOpen(o => (o === "link" ? null : "link"))}><Link2 aria-hidden="true" />Vorhandenen zuordnen</button>}
                <button type="button" className="adm-btn o" aria-expanded={open === "new"} onClick={() => setOpen(o => (o === "new" ? null : "new"))}><Plus aria-hidden="true" />Termin</button>
            </div>}
        </div>

        {!productId ? <p className="pr-note">Speichern Sie das Produkt zuerst. Danach legen Sie hier Termine mit Ort und Sprache an.</p>
            : places === null ? <div className="tm-list" aria-busy="true"><span className="adm-sk tm-sk" /><span className="adm-sk tm-sk" /></div>
            : <>
                {open === "new" && <div className="tm-edit tm-new">
                    <h3>Neuer Termin für „{name}“</h3>
                    <TerminForm places={places} prods={prods} product={ctx} primary="k" onCancel={() => setOpen(null)} onDone={(_w, pid) => done(pid)} />
                </div>}

                {open === "link" && <div className="tm-edit tm-link">
                    <h3>Vorhandenen Termin zuordnen</h3>
                    <p>Diese Termine gibt es schon an den Orten des Produkts. Ein Termin kann bei mehreren Schulungen stehen; die freien Plätze werden geteilt.</p>
                    <div className="tm-linklist">{linkable.map(r => {
                        const o = othersOf(r), k = dateKey(r.loc._id, r.id);
                        return <div key={k} className="tm-lrow">
                            <span className="tm-when"><b>{range(r)}</b><small>{[r.loc.city, r.time, o.length ? `bei: ${o.join(", ")}` : "in keinem Produkt"].join(" · ")}</small></span>
                            {langs(r)}{freeLabel(r)}
                            <button type="button" className="adm-btn o s" disabled={busyKey === k} onClick={() => link(r)}>{busyKey === k ? "Speichert …" : "Zuordnen"}</button>
                        </div>;
                    })}</div>
                </div>}

                {!rows.length ? <div className="tm-none">
                    <span className="adm-empty-ic"><CalendarDays aria-hidden="true" /></span>
                    <p>{when === "next" ? "Noch kein kommender Termin. Ohne Termin kann die Schulung im Shop nicht gebucht werden." : "Keine vergangenen Termine."}</p>
                    {when === "next" && open !== "new" && <button type="button" className="adm-btn o" onClick={() => setOpen("new")}><Plus aria-hidden="true" />Ersten Termin anlegen</button>}
                </div> : <div className="tm-list">{rows.map(r => {
                    const k = dateKey(r.loc._id, r.id), isOpen = open === k, o = othersOf(r), people = n(r);
                    return <div key={k} className={`tm-item ${isOpen ? "open" : ""}`}>
                        <button type="button" className="tm-row" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : k)}>
                            <span className="tm-day" aria-hidden="true"><small>{new Date(`${r.startDate}T12:00`).toLocaleDateString("de-DE", { month: "short" }).replace(".", "")}</small><b>{new Date(`${r.startDate}T12:00`).getDate()}</b></span>
                            <span className="tm-when">
                                <b>{range(r)}</b>
                                <small>{[r.loc.city, r.time, `${days(r)} ${days(r) === 1 ? "Tag" : "Tage"}`, o.length ? `auch bei: ${o.join(", ")}` : !r.productIds?.length && prods.filter(p => p.locationIds?.includes(r.loc._id)).length > 1 ? "bei allen Schulungen des Ortes" : ""].filter(Boolean).join(" · ")}</small>
                            </span>
                            {langs(r)}
                            {freeLabel(r)}
                            <span className="tm-people"><b>{people}</b> Teilnehmer</span>
                            <ChevronDown className="tm-chev" aria-hidden="true" />
                        </button>
                        {isOpen && <div className="tm-edit">
                            <TerminForm places={places} prods={prods} placeId={r.loc._id} date={r} product={ctx} people={people} primary="k" onCancel={() => setOpen(null)} onDone={(_w, pid) => done(pid)} />
                        </div>}
                    </div>;
                })}</div>}
            </>}
    </section>;
}
