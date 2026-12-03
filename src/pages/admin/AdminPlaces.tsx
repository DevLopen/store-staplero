/**
 * Orte & Termine: miejsce → terminy (szkolenie, języki, wolne miejsca) → uczestnicy.
 * Te same dane i endpointy co dotąd (/locations, /admin/practical-courses, /products/admin).
 * Nowe tylko opcjonalne pola: termin.productIds (przy jakich szkoleniach jest w sklepie) i produkt.durationDays.
 * Termin bez productIds działa jak dawniej: widać go przy każdym produkcie tego miejsca.
 * Edycja w szerokim panelu z boku, nie w wąskich okienkach.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { useToast } from "@/hooks/use-toast";
import ParticipantsListDialog from "@/components/ParticipantsListDialog";
import { Ico } from "./AdminShell";
import TerminForm from "./TerminForm";
import AdmSheet, { useSheetParam } from "./AdmSheet";
import { CDate, Place, Prod, LANGS, LANG, NONE, today, fmt, days, short, toneOf as tone, noProduct, fetchPlaces, fetchCounts } from "./termine";
import "./admin-places.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const auth = () => ({ "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem("token")}` });
const P = {
    pin: "M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5",
    plus: "M12 5v14M5 12h14",
    cal: "M3.5 7a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2zM3.5 10h17M8 3v4M16 3v4",
    chev: "m9 6 6 6-6 6",
    x: "M6 6l12 12M18 6 6 18",
    gear: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6",
};

type Panel = { kind: "date"; placeId: string; dateId: string | null } | { kind: "place"; placeId: string | null } | null;

export default function AdminPlaces({ onChanged }: { onChanged?: () => void }) {
    const { toast } = useToast();
    const [places, setPlaces] = useState<Place[]>([]);
    const [prods, setProds] = useState<Prod[]>([]);
    const [counts, setCounts] = useState<Record<string, number>>({});
    const [loading, setLoading] = useState(true);
    const [cur, setCur] = useState<string>(() => sessionStorage.getItem("adm-place") ?? "");
    const [when, setWhen] = useState<"next" | "past">("next");
    const [tf, setTf] = useState("");
    const [lf, setLf] = useState<string[]>([]);
    // panel z prawej (AdmSheet) w adresie: ?termin=<ort>.<termin|neu> albo ?ort=<id|neu>, żeby odświeżenie i Wstecz działały
    const [terminQ, openTermin, closeTermin] = useSheetParam("termin");
    const [ortQ, openOrt, closeOrt] = useSheetParam("ort");
    const panel: Panel = terminQ ? { kind: "date", placeId: terminQ.split(".")[0], dateId: terminQ.split(".")[1] === "neu" ? null : terminQ.split(".")[1] ?? null }
        : ortQ ? { kind: "place", placeId: ortQ === "neu" ? null : ortQ } : null;
    const setPanel = (p: Panel) => {
        if (!p) { if (terminQ) closeTermin(); else if (ortQ) closeOrt(); return; }
        if (p.kind === "date") openTermin(`${p.placeId}.${p.dateId ?? "neu"}`); else openOrt(p.placeId ?? "neu");
    };

    const load = useCallback(async () => {
        try {
            const [pl, pr, c] = await Promise.all([
                fetchPlaces(),
                fetch(`${API}/products/admin`, { headers: auth() }).then(r => r.json()).then(d => d.products ?? []).catch(() => []),
                fetchCounts(),
            ]);
            setPlaces(pl);
            setProds(pr.filter((p: Prod) => p.type === "normal"));
            setCounts(c);
            setCur(c0 => (pl.some((p: Place) => p._id === c0) ? c0 : pl.find((p: Place) => p.isActive && !/^test/i.test(p.city))?._id ?? pl[0]?._id ?? ""));
        } catch (e: any) { toast({ title: "Fehler", description: e.message, variant: "destructive" }); }
        finally { setLoading(false); }
    }, [toast]);
    useEffect(() => { load(); }, [load]);
    useEffect(() => { try { sessionStorage.setItem("adm-place", cur); } catch { /* egal */ } }, [cur]);

    const place = places.find(p => p._id === cur);
    const shopProds = (pid: string) => prods.filter(p => p.locationIds?.includes(pid));
    const prodName = (id: string) => short(prods.find(p => p._id === id)?.title.de);
    const toneOf = (id: string) => tone(prods, id);
    const people = (pid: string, d: CDate) => counts[`${pid}|${d.id}`] ?? 0;
    const upcoming = (p: Place) => p.dates.filter(d => (d.endDate || d.startDate) >= today());

    const list = useMemo(() => {
        if (!place) return [];
        return place.dates
            .filter(d => (when === "next" ? (d.endDate || d.startDate) >= today() : (d.endDate || d.startDate) < today()))
            .filter(d => !tf || (tf === "_none" ? noProduct(d) : !d.productIds?.length || d.productIds.includes(tf)))
            .filter(d => !lf.length || (d.languages ?? []).some(l => lf.includes(l)))
            .sort((a, b) => (when === "next" ? a.startDate.localeCompare(b.startDate) : b.startDate.localeCompare(a.startDate)));
    }, [place, when, tf, lf]);
    const months = useMemo(() => {
        const m: [string, CDate[]][] = [];
        list.forEach(d => { const k = fmt(d.startDate, { month: "long", year: "numeric" }); const e = m.find(x => x[0] === k); if (e) e[1].push(d); else m.push([k, [d]]); });
        return m;
    }, [list]);

    if (loading) return <p className="ap-muted">Lädt …</p>;

    return <div className="ap">
        <div className="ap-places" role="group" aria-label="Ort wählen">
            {places.map(p => <button key={p._id} type="button" className={`ap-place ${p.isActive ? "" : "off"}`} aria-pressed={p._id === cur} onClick={() => { setCur(p._id); setTf(""); setLf([]); }}>
                <span className="adm-tile t-graphite"><Ico d={P.pin} /></span>
                <span><b>{p.city}</b><small>{p.isActive ? `${upcoming(p).length} kommende Termine` : "nicht buchbar"}</small></span>
            </button>)}
            <button type="button" className="ap-place add" onClick={() => setPanel({ kind: "place", placeId: null })}><span className="adm-tile"><Ico d={P.plus} /></span>Neuer Ort</button>
        </div>

        {place && <>
            <section className="ap-card ap-head">
                <span className="adm-tile t-orange ap-big"><Ico d={P.pin} /></span>
                <div>
                    <h2>{place.city}</h2>
                    <div className="ap-facts">
                        <span>{place.address}</span>
                        <span><b>{upcoming(place).length}</b> kommende Termine</span>
                        <span><b>{upcoming(place).reduce((n, d) => n + d.availableSpots, 0)}</b> freie Plätze</span>
                        <span>Im Shop: {shopProds(place._id).length
                            ? <b>{shopProds(place._id).map(p => short(p.title.de)).join(", ")}</b>
                            : <b className="ap-warn">in keinem Produkt</b>}</span>
                    </div>
                </div>
                <div className="ap-acts">
                    <span className={`ap-st ${place.isActive ? "ok" : "none"}`}>{place.isActive ? "Buchbar" : "Nicht buchbar"}</span>
                    <button type="button" className="adm-btn o" onClick={() => setPanel({ kind: "place", placeId: place._id })}><Ico d={P.gear} />Ort bearbeiten</button>
                    <button type="button" className="adm-btn p" onClick={() => setPanel({ kind: "date", placeId: place._id, dateId: null })}><Ico d={P.plus} />Termin</button>
                </div>
            </section>

            <div className="ap-bar">
                <div className="ap-seg">
                    {[["", "Alle Schulungen"], ...shopProds(place._id).map(p => [p._id, short(p.title.de)]), ...(place.dates.some(noProduct) ? [["_none", "Ohne Produkt"]] : [])].map(([k, l]) =>
                        <button key={k} type="button" aria-pressed={tf === k} onClick={() => setTf(k)}>{l}</button>)}
                </div>
                <div className="ap-seg">
                    <button type="button" aria-pressed={when === "next"} onClick={() => setWhen("next")}>Kommende</button>
                    <button type="button" aria-pressed={when === "past"} onClick={() => setWhen("past")}>Vergangene</button>
                </div>
                <span className="ap-sp" />
                <div className="ap-langs">{LANGS.filter(([c]) => place.dates.some(d => d.languages?.includes(c))).map(([c, n]) =>
                    <button key={c} type="button" className="ap-lchip" aria-pressed={lf.includes(c)} onClick={() => setLf(x => (x.includes(c) ? x.filter(y => y !== c) : [...x, c]))}><span className="ap-lc">{c.toUpperCase()}</span>{n}</button>)}
                </div>
            </div>

            {!months.length ? <section className="ap-card ap-empty">
                <span className="adm-tile t-graphite ap-big"><Ico d={P.cal} /></span>
                <b>{place.dates.length ? "Keine Termine für diese Auswahl" : `Noch keine Termine in ${place.city}`}</b>
                <span>{place.dates.length ? "Ändern Sie den Filter oder legen Sie einen Termin an." : "Legen Sie den ersten Termin an. Schulung, Sprache und freie Plätze wählen Sie direkt dabei."}</span>
                <button type="button" className="adm-btn p" onClick={() => setPanel({ kind: "date", placeId: place._id, dateId: null })}><Ico d={P.plus} />Termin in {place.city}</button>
            </section> : months.map(([m, arr]) => <div key={m}>
                <p className="ap-month">{m}</p>
                <section className="ap-card">{arr.map(d => {
                    const n = people(place._id, d), multi = (d.endDate || d.startDate) !== d.startDate;
                    const sel = panel?.kind === "date" && panel.dateId === d.id;
                    return <button key={d.id} type="button" className="ap-row" aria-pressed={sel} onClick={() => setPanel({ kind: "date", placeId: place._id, dateId: d.id })}>
                        <span className="ap-dtile"><small>{fmt(d.startDate, { month: "short" }).replace(".", "")}</small><b>{fmt(d.startDate, { day: "2-digit" })}</b><em>{fmt(d.startDate, { weekday: "short" })}</em></span>
                        <span className="ap-t">
                            <b>{multi ? `${fmt(d.startDate, { weekday: "short", day: "numeric", month: "short" })} – ${fmt(d.endDate, { weekday: "short", day: "numeric", month: "short" })}` : fmt(d.startDate, { weekday: "long", day: "numeric", month: "long" })}</b>
                            <span className="ap-meta">{noProduct(d) ? <span className="adm-st warn ap-noprod">Kein Produkt, nicht im Shop</span>
                                : d.productIds?.length ? d.productIds.filter(id => id !== NONE).map(id => <span key={id} className={`ap-trc tone-${toneOf(id)}`}>{prodName(id)}</span>)
                                : shopProds(place._id).length ? shopProds(place._id).map(p => <span key={p._id} className={`ap-trc tone-${toneOf(p._id)}`}>{short(p.title.de)}</span>)
                                : <span className="adm-st warn ap-noprod">Ort in keinem Produkt</span>}<span className="ap-dot">·</span>{d.time} · {days(d)} {days(d) === 1 ? "Tag" : "Tage"} · {n} Teilnehmer</span>
                            <span className="ap-langline">{d.languages?.length ? d.languages.map(l => <span key={l} className="ap-lt"><span className="ap-lc">{l.toUpperCase()}</span>{LANG[l]}</span>) : <span className="ap-free warn">Sprache fehlt</span>}</span>
                        </span>
                        <span className={`ap-free ${d.availableSpots === 0 ? "bad" : d.availableSpots <= 3 ? "warn" : ""}`}>{d.availableSpots === 0 ? "Ausgebucht" : <><b>{d.availableSpots}</b> frei</>}</span>
                        <Ico d={P.chev} className="ic ap-chev" />
                    </button>;
                })}</section>
            </div>)}
        </>}

        {panel?.kind === "date" && places.some(p => p._id === panel.placeId) && <DatePanel key={`${panel.placeId}|${panel.dateId}`} places={places} prods={prods} placeId={panel.placeId} dateId={panel.dateId} peopleCount={(pid, d) => people(pid, d)}
            onClose={() => setPanel(null)} onSaved={async () => { await load(); onChanged?.(); setPanel(null); }} onParticipantsChanged={() => { load(); onChanged?.(); }} />}
        {panel?.kind === "place" && !loading && <PlacePanel key={String(panel.placeId)} place={places.find(p => p._id === panel.placeId) ?? null} prods={prods} onClose={() => setPanel(null)} toast={toast}
            onSaved={async id => { await load(); if (id) setCur(id); onChanged?.(); setPanel(null); }} />}
    </div>;
}

function DatePanel({ places, prods, placeId, dateId, peopleCount, onClose, onSaved, onParticipantsChanged }: {
    places: Place[]; prods: Prod[]; placeId: string; dateId: string | null; peopleCount: (pid: string, d: CDate) => number;
    onClose: () => void; onSaved: () => void | Promise<void>; onParticipantsChanged: () => void;
}) {
    const place = places.find(p => p._id === placeId)!;
    const d0 = dateId ? place.dates.find(d => d.id === dateId) : undefined;
    return <AdmSheet open onClose={onClose} size="xl" label={d0 ? "Termin bearbeiten" : "Neuer Termin"}
        lead={d0 ? <span className="ap-dtile"><small>{fmt(d0.startDate, { month: "short" }).replace(".", "")}</small><b>{fmt(d0.startDate, { day: "2-digit" })}</b><em>{fmt(d0.startDate, { weekday: "short" })}</em></span>
            : <span className="adm-tile t-graphite ap-big"><Ico d={P.cal} /></span>}
        title={d0 ? fmt(d0.startDate, { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : "Neuer Termin"}
        sub={`${place.city}${d0 ? ` · ${d0.time}` : ""}`}>
        <div className="ap-pb ap-in-sheet">
            <div className="ap-cols">
                <section className="ap-grp">
                    <h3>Termin</h3>
                    <div className="ap-box ap-form">
                        <TerminForm places={places} prods={prods} placeId={placeId} date={d0} people={d0 ? peopleCount(placeId, d0) : 0} onCancel={onClose} onDone={() => onSaved()} />
                    </div>
                </section>
                {d0 && <section className="ap-grp ap-people">
                    <h3>Teilnehmer</h3>
                    <div className="ap-box ap-pl">
                        <ParticipantsListDialog embedded open locationId={placeId} dateId={d0.id} locationName={place.city}
                            dateInfo={`${fmt(d0.startDate, { day: "numeric", month: "numeric", year: "numeric" })} • ${d0.time}`} onClose={onClose} onChanged={onParticipantsChanged} />
                    </div>
                </section>}
            </div>
        </div>
    </AdmSheet>;
}

function PlacePanel({ place, prods, onClose, onSaved, toast }: { place: Place | null; prods: Prod[]; onClose: () => void; onSaved: (id?: string) => void; toast: any }) {
    const [f, setF] = useState(() => ({ city: place?.city ?? "", address: place?.address ?? "", price: String(place?.price ?? 299), isActive: place?.isActive ?? true }));
    const [inShop, setInShop] = useState<string[]>(() => (place ? prods.filter(p => p.locationIds?.includes(place._id)).map(p => p._id) : []));
    const [busy, setBusy] = useState(false);
    const [confirmDel, setConfirmDel] = useState(false);
    const [base] = useState(() => JSON.stringify({ f, inShop }));
    const dirty = JSON.stringify({ f, inShop }) !== base;
    const save = async () => {
        if (f.city.trim().length < 2 || f.address.trim().length < 5) return toast({ title: "Bitte Stadt und vollständige Adresse angeben", variant: "destructive" });
        setBusy(true);
        try {
            const body = { city: f.city.trim(), address: f.address.trim(), price: Number(f.price) || 0, isActive: f.isActive };
            const res = await fetch(`${API}/locations${place ? `/${place._id}` : ""}`, { method: place ? "PUT" : "POST", headers: auth(), body: JSON.stringify(place ? body : { ...body, dates: [] }) });
            const saved = await res.json();
            if (!res.ok) throw new Error(saved.errors?.join(" ") || saved.message || "Speichern fehlgeschlagen");
            const id = saved._id as string;
            // Zuordnung zu Produkten: nur geänderte Produkte, nur das Feld locationIds
            for (const p of prods) {
                const has = p.locationIds?.includes(id), want = inShop.includes(p._id);
                if (has === want) continue;
                const locationIds = want ? [...(p.locationIds ?? []), id] : (p.locationIds ?? []).filter(x => x !== id);
                const r = await fetch(`${API}/products/admin/${p._id}`, { method: "PUT", headers: auth(), body: JSON.stringify({ locationIds }) });
                if (!r.ok) throw new Error(`Produkt „${short(p.title.de)}“ konnte nicht aktualisiert werden`);
            }
            toast({ title: place ? "Ort gespeichert" : `${body.city} angelegt` });
            onSaved(id);
        } catch (e: any) { toast({ title: "Fehler", description: e.message, variant: "destructive" }); }
        finally { setBusy(false); }
    };
    const del = async () => {
        setBusy(true);
        try {
            const r = await fetch(`${API}/locations/${place!._id}`, { method: "DELETE", headers: auth() });
            if (!r.ok) throw new Error("Löschen fehlgeschlagen");
            toast({ title: "Ort gelöscht" }); onSaved();
        } catch (e: any) { toast({ title: "Fehler", description: e.message, variant: "destructive" }); }
        finally { setBusy(false); }
    };
    const toggle = (id: string) => setInShop(x => (x.includes(id) ? x.filter(y => y !== id) : [...x, id]));
    return <AdmSheet open onClose={onClose} size="m" dirty={dirty} busy={busy}
        lead={<span className="adm-tile t-orange ap-big"><Ico d={P.pin} /></span>}
        title={place ? place.city : "Ort anlegen"} sub={place ? "Ort bearbeiten" : "Neuer Ort"}
        footer={<><button type="button" className="adm-btn o" onClick={onClose}>Abbrechen</button><button type="button" className="adm-btn p" disabled={busy || (!!place && !dirty)} onClick={save}>{busy ? "Speichert …" : place ? "Speichern" : "Ort anlegen"}</button></>}>
        <div className="ap-pb ap-in-sheet">
            <section className="ap-grp"><h3>Ort</h3><div className="ap-box ap-form tf">
                <div className="tf-grid">
                    <div className="adm-f"><label htmlFor="ap-city">Stadt</label><input id="ap-city" className="tf-in" value={f.city} onChange={e => setF(x => ({ ...x, city: e.target.value }))} placeholder="z. B. München" /></div>
                    <div className="adm-f"><label htmlFor="ap-price">Preis (€)</label><input id="ap-price" className="tf-in" type="number" min={0} step="0.01" value={f.price} onChange={e => setF(x => ({ ...x, price: e.target.value }))} /></div>
                    <div className="adm-f w"><label htmlFor="ap-addr">Adresse</label><input id="ap-addr" className="tf-in" value={f.address} onChange={e => setF(x => ({ ...x, address: e.target.value }))} placeholder="Straße Nr., PLZ Stadt" />
                        <small>Der Preis des Ortes gilt nur bei Buchung ohne Produkt. Im Shop zählt der Preis des Produkts.</small></div>
                </div>
                <label className="ap-toggle"><span>Ort buchbar</span><button type="button" role="switch" aria-checked={f.isActive} className="ap-sw" onClick={() => setF(x => ({ ...x, isActive: !x.isActive }))} /></label>
            </div></section>
            <section className="ap-grp"><h3>Schulungen an diesem Ort</h3><div className="ap-box ap-form tf">
                <div className="adm-f" role="group" aria-label="Schulungen an diesem Ort">
                    {prods.length ? <div className="tf-chips">{prods.map(p => <button key={p._id} type="button" className={`tf-chip tone-${tone(prods, p._id)}`} aria-pressed={inShop.includes(p._id)} onClick={() => toggle(p._id)}>
                        <i className="tf-sq" aria-hidden="true" />{short(p.title.de)}{p.status !== "active" ? <em>Entwurf</em> : p.durationDays ? <em>{p.durationDays} {p.durationDays === 1 ? "Tag" : "Tage"}</em> : null}</button>)}</div>
                        : <small>Noch keine Präsenz-Produkte angelegt.</small>}
                    <small className={inShop.length || !prods.length ? undefined : "tf-warn"}>{inShop.length
                        ? "Kunden können diesen Ort bei den gewählten Schulungen im Shop wählen. Welcher Termin zu welcher Schulung gehört, legen Sie am Termin oder im Produkt unter „Termine“ fest."
                        : "Ohne Schulung erscheint dieser Ort nicht im Shop."}</small>
                </div>
            </div></section>
            {place && <div className="ap-danger">{confirmDel
                ? (place.dates.length ? <span>{place.city} hat noch {place.dates.length} Termine. Schalten Sie den Ort lieber auf „nicht buchbar“.</span>
                    : <><span>Ort wirklich löschen?</span><button type="button" className="adm-btn d" disabled={busy} onClick={del}>Ja, löschen</button><button type="button" className="adm-btn q" onClick={() => setConfirmDel(false)}>Abbrechen</button></>)
                : <button type="button" className="adm-btn d" onClick={() => setConfirmDel(true)}>Ort löschen</button>}</div>}
        </div>
    </AdmSheet>;
}
