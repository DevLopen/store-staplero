/**
 * Formularz terminu: jeden dla „Standorte & Termine” (panel terminu) i dla sekcji „Termine” w edycji produktu.
 * Jedna logika: walidacja przy polach, data końca z czasu trwania szkolenia, co najmniej jeden język, zapis przez termine.saveDates
 * (świeży stan miejsca). Usuwanie z potwierdzeniem; termin z uczestnikami nie daje się usunąć (liczba sprawdzana ponownie przed usunięciem).
 * W kontekście produktu (prop product) wyboru szkoleń nie ma: nowy termin dostaje ten produkt, przy edycji productIds zostają bez zmian
 * (inne produkty tylko jako tekst „Auch bei”). W „Standorte & Termine” pole „Termin buchbar bei”; gdy miejsce ma jeden produkt, zwykły tekst.
 * Schulungen: chipy pokazują faktyczny stan w sklepie. Termin „dla wszystkich” (puste productIds) ma zaznaczone wszystkie szkolenia miejsca
 * i zostaje pusty, dopóki wybór nie zostanie zmieniony; pusty wybór zapisuje „-” (termin w żadnym produkcie, niewidoczny w sklepie).
 */
import { useId, useMemo, useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { CDate, Place, Prod, LANGS, NONE, addDays, fetchCounts, saveDates, setPlaceInProduct, toneOf } from "./termine";
import "./admin-termin.css";

export interface TerminContext { id: string; name: string; durationDays?: number; locationIds: string[] }

export default function TerminForm({ places, prods, placeId: fixedPlace, date, product, people = 0, primary = "p", onDone, onCancel }: {
    places: Place[]; prods: Prod[];
    /** miejsce z góry ustalone (widok miejsca albo edycja); bez niego formularz pokazuje wybór „Ort” */
    placeId?: string;
    date?: CDate;
    /** kontekst produktu: nowy termin jest od razu przypisany do tego produktu */
    product?: TerminContext;
    people?: number;
    /** wygląd przycisku zapisu: p = główny (pomarańcz), k = grafit (gdy na ekranie jest już główny przycisk) */
    primary?: "p" | "k";
    onDone: (what: "created" | "saved" | "deleted", placeId: string) => void | Promise<void>;
    onCancel: () => void;
}) {
    const { toast } = useToast();
    const uid = useId();
    const usable = useMemo(() => places.filter(p => p.isActive || p._id === fixedPlace), [places, fixedPlace]);
    const [placeId, setPlaceId] = useState(() => fixedPlace ?? (product ? usable.find(p => product.locationIds.includes(p._id))?._id : undefined) ?? (usable.length === 1 ? usable[0]._id : ""));
    const shopOf = (pid: string) => prods.filter(p => p.locationIds?.includes(pid) || p._id === product?.id);
    const shop = shopOf(placeId);
    const [f, setF] = useState(() => ({
        startDate: date?.startDate ?? "", endDate: date?.endDate ?? "", time: date?.time ?? "08:00 - 16:00",
        availableSpots: String(date?.availableSpots ?? 10), languages: date?.languages ?? ["de"], trainingTruck: date?.trainingTruck ?? "",
    }));
    const [sel, setSel] = useState<string[]>(() => {
        if (!date) return product ? [product.id] : shop.length === 1 ? [shop[0]._id] : [];
        const ids = (date.productIds ?? []).filter(x => x !== NONE);
        return date.productIds?.length ? ids.filter(x => prods.some(p => p._id === x)) : shop.map(p => p._id);
    });
    const [touched, setTouched] = useState(false);       // wybór szkoleń zmieniony przez użytkownika
    const [err, setErr] = useState<Record<string, string>>({});
    const [busy, setBusy] = useState(false);
    const [confirmDel, setConfirmDel] = useState(false);
    const [blocked, setBlocked] = useState(people);

    const durOf = (ids: string[]) => {
        if (product && ids.includes(product.id) && product.durationDays) return product.durationDays;
        return ids.length === 1 ? prods.find(p => p._id === ids[0])?.durationDays : undefined;
    };
    const dur = durOf(sel);
    const setStart = (s: string) => { setErr(e => ({ ...e, start: "", end: "" })); setF(x => ({ ...x, startDate: s, endDate: dur && s ? addDays(s, dur - 1) : x.endDate && x.endDate >= s ? x.endDate : s })); };
    const toggleProd = (id: string) => {
        const next = sel.includes(id) ? sel.filter(y => y !== id) : [...sel, id];
        const dd = durOf(next);
        setSel(next); setTouched(true);
        if (dd && f.startDate) setF(x => ({ ...x, endDate: addDays(x.startDate, dd - 1) }));
    };
    const changePlace = (id: string) => {
        setPlaceId(id); setErr(e => ({ ...e, place: "" }));
        const ids = shopOf(id).map(p => p._id);
        setSel(s => s.filter(x => ids.includes(x)));
    };
    const toggleLang = (c: string) => { setErr(e => ({ ...e, langs: "" })); setF(x => ({ ...x, languages: x.languages.includes(c) ? x.languages.filter(y => y !== c) : [...x.languages, c] })); };

    const save = async () => {
        const e: Record<string, string> = {};
        if (!placeId) e.place = "Bitte einen Ort wählen";
        if (!f.startDate) e.start = "Bitte ein Startdatum wählen";
        if (f.startDate && f.endDate && f.endDate < f.startDate) e.end = "Das Enddatum liegt vor dem Start";
        if (!f.languages.length) e.langs = "Bitte mindestens eine Sprache wählen";
        setErr(e);
        if (Object.keys(e).length) return;
        setBusy(true);
        try {
            const productIds = date && !touched ? date.productIds ?? [] : sel.length ? sel : [NONE];
            const vals = { startDate: f.startDate, endDate: f.endDate || f.startDate, time: f.time.trim(), availableSpots: Math.max(0, parseInt(f.availableSpots) || 0), languages: f.languages, productIds, trainingTruck: f.trainingTruck.trim() };
            // termin w produkcie przy miejscu, którego produkt jeszcze nie oferuje: najpierw miejsce do produktu, inaczej sklep by go nie pokazał
            if (product && sel.includes(product.id) && !product.locationIds.includes(placeId)) await setPlaceInProduct(product.id, placeId, true);
            await saveDates(placeId, dates => (date ? dates.map(d => (d.id === date.id ? { ...d, ...vals } : d)) : [...dates, { id: `d${Date.now()}`, ...vals }]));
            toast({ title: date ? "Termin gespeichert" : "Termin angelegt" });
            await onDone(date ? "saved" : "created", placeId);
        } catch (x: any) { toast({ title: "Fehler", description: x.message, variant: "destructive" }); }
        finally { setBusy(false); }
    };
    const askDelete = async () => {
        setConfirmDel(true);
        // świeża liczba uczestników: ktoś mógł zarezerwować po wczytaniu listy
        const c = await fetchCounts().catch(() => null);
        if (c && date) setBlocked(c[`${placeId}|${date.id}`] ?? 0);
    };
    const del = async () => {
        if (!date) return;
        setBusy(true);
        try {
            const c = await fetchCounts();
            const n = c[`${placeId}|${date.id}`] ?? 0;
            if (n > 0) { setBlocked(n); return; }
            await saveDates(placeId, dates => dates.filter(d => d.id !== date.id));
            toast({ title: "Termin gelöscht" });
            await onDone("deleted", placeId);
        } catch (x: any) { toast({ title: "Fehler", description: x.message, variant: "destructive" }); }
        finally { setBusy(false); }
    };

    // w tym formularzu pełne nazwy produktów (bez obcinania „Staplerschein”)
    const nameOf = (id: string) => prods.find(p => p._id === id)?.title.de || "Schulung";
    // inne produkty terminu; stary termin „dla wszystkich” (puste productIds) = pozostałe szkolenia miejsca
    const others = !date ? [] : (date.productIds?.length ? date.productIds.filter(x => x !== NONE && x !== product?.id && prods.some(p => p._id === x))
        : shop.map(p => p._id).filter(x => x !== product?.id)).map(nameOf);
    const one = !product && shop.length === 1 && sel.includes(shop[0]._id) ? shop[0] : null;   // jedyny produkt miejsca: tekst zamiast chipa
    const shopHint = !placeId ? "" : !shop.length ? "" : !sel.length ? "Ohne Schulung erscheint der Termin nicht im Shop."
        : sel.length === shop.length && shop.length > 1 ? "Der Termin erscheint bei allen Schulungen dieses Ortes."
        : `Der Termin erscheint im Shop bei: ${sel.map(nameOf).join(", ")}.`;
    const durTxt = (n?: number) => (n ? <em>{n} {n === 1 ? "Tag" : "Tage"}</em> : null);

    return <form className="tf" onSubmit={e => { e.preventDefault(); save(); }} noValidate>
        <div className="tf-grid">
            {!fixedPlace && !date && <div className="adm-f w">
                <label htmlFor={`${uid}o`}>Ort</label>
                <select id={`${uid}o`} className="tf-in" value={placeId} aria-invalid={!!err.place || undefined} onChange={e => changePlace(e.target.value)}>
                    {!placeId && <option value="">Ort wählen</option>}
                    {usable.map(p => <option key={p._id} value={p._id}>{p.city}{p.address ? `, ${p.address}` : ""}</option>)}
                </select>
                {err.place ? <small className="tf-err" role="alert">{err.place}</small>
                    : product && placeId && !product.locationIds.includes(placeId) ? <small>Dieser Ort wird beim Speichern zu „{product.name}“ hinzugefügt.</small> : null}
            </div>}

            {product ? (others.length > 0 && <p className="adm-f w tf-also">Auch bei: {others.join(", ")}</p>)
            : one ? <div className="adm-f w">
                <span className="tf-lbl">Termin buchbar bei</span>
                <p className="tf-one"><i className={`tf-sq tone-${toneOf(prods, one._id)}`} aria-hidden="true" />{nameOf(one._id)}{durTxt(one.durationDays)}</p>
                <small>Einzige Schulung an diesem Ort. Der Termin gehört automatisch dazu.</small>
            </div>
            : <div className="adm-f w" role="group" aria-labelledby={`${uid}p`}>
                <label id={`${uid}p`}>Termin buchbar bei</label>
                {shop.length ? <div className="tf-chips">{shop.map(p => <button key={p._id} type="button" className={`tf-chip tone-${toneOf(prods, p._id)}`} aria-pressed={sel.includes(p._id)} onClick={() => toggleProd(p._id)}>
                    <i className="tf-sq" aria-hidden="true" />{nameOf(p._id)}{durTxt(p.durationDays)}</button>)}</div>
                    : <small className="tf-warn">{placeId ? "Dieser Ort ist noch in keinem Produkt. Fügen Sie ihn unter „Ort bearbeiten“ einem Produkt hinzu." : "Wählen Sie zuerst einen Ort."}</small>}
                {shopHint && <small className={sel.length ? undefined : "tf-warn"}>{shopHint}</small>}
            </div>}

            <div className="adm-f">
                <label htmlFor={`${uid}s`}>Von</label>
                <input id={`${uid}s`} className="tf-in" type="date" value={f.startDate} aria-invalid={!!err.start || undefined} onChange={e => setStart(e.target.value)} />
                {err.start && <small className="tf-err" role="alert">{err.start}</small>}
            </div>
            <div className="adm-f">
                <label htmlFor={`${uid}e`}>Bis</label>
                <input id={`${uid}e`} className="tf-in" type="date" value={f.endDate} min={f.startDate} aria-invalid={!!err.end || undefined} onChange={e => { setErr(x => ({ ...x, end: "" })); setF(x => ({ ...x, endDate: e.target.value })); }} />
                {err.end ? <small className="tf-err" role="alert">{err.end}</small> : dur ? <small>aus der Dauer der Schulung ({dur} {dur === 1 ? "Tag" : "Tage"})</small> : null}
            </div>
            <div className="adm-f">
                <label htmlFor={`${uid}t`}>Uhrzeit</label>
                <input id={`${uid}t`} className="tf-in" value={f.time} onChange={e => setF(x => ({ ...x, time: e.target.value }))} placeholder="08:00 - 16:00" />
            </div>
            <div className="adm-f">
                <label htmlFor={`${uid}n`}>Freie Plätze</label>
                <input id={`${uid}n`} className="tf-in" type="number" min={0} inputMode="numeric" value={f.availableSpots} onChange={e => setF(x => ({ ...x, availableSpots: e.target.value }))} />
                <small>wird bei jeder Buchung um 1 kleiner</small>
            </div>

            <div className="adm-f w">
                <label htmlFor={`${uid}g`}>Schulungsgerät mit Tragfähigkeit</label>
                <input id={`${uid}g`} className="tf-in" value={f.trainingTruck} maxLength={120} autoComplete="off" onChange={e => setF(x => ({ ...x, trainingTruck: e.target.value }))} placeholder="Frontstapler, 2,5 t" />
                <small>Steht auf dem Zertifikat (Karte, PDF, Wallet). Bei Stufe 1 + 2 mit Semikolon trennen: „Frontstapler, 2,5 t; Schubmaststapler, 1,6 t“. Beim Ausstellen änderbar.</small>
            </div>

            <div className="adm-f w" role="group" aria-labelledby={`${uid}l`}>
                <label id={`${uid}l`}>Sprache des Termins</label>
                <div className="tf-chips" data-invalid={!!err.langs || undefined}>{LANGS.map(([c, nm]) =>
                    <button key={c} type="button" className="tf-chip" aria-pressed={f.languages.includes(c)} onClick={() => toggleLang(c)}><span className="tf-lc" aria-hidden="true">{c.toUpperCase()}</span>{nm}</button>)}</div>
                {err.langs ? <small className="tf-err" role="alert">{err.langs}</small> : <small>Mindestens eine. Kunden sehen die Sprache bei der Terminwahl im Shop.</small>}
            </div>
        </div>

        <div className="tf-foot">
            {date && !confirmDel && <button type="button" className="adm-btn d" onClick={askDelete}>Termin löschen</button>}
            {date && confirmDel && (blocked > 0
                ? <p className="tf-del" role="alert"><span>Dieser Termin hat {blocked} Teilnehmer. Bitte zuerst umbuchen oder entfernen.</span><button type="button" className="adm-btn q" onClick={() => setConfirmDel(false)}>Verstanden</button></p>
                : <p className="tf-del" role="alert"><span>Termin wirklich löschen?{others.length ? ` Er wird auch bei ${others.join(", ")} entfernt.` : ""}</span>
                    <button type="button" className="adm-btn d" disabled={busy} onClick={del}>Ja, löschen</button><button type="button" className="adm-btn q" onClick={() => setConfirmDel(false)}>Abbrechen</button></p>)}
            {/* w trakcie potwierdzania usunięcia stopka pokazuje tylko to pytanie (bez drugiego „Abbrechen”) */}
            {!confirmDel && <>
                <span className="tf-sp" />
                <button type="button" className="adm-btn q" onClick={onCancel}>Abbrechen</button>
                <button type="submit" className={`adm-btn ${primary}`} disabled={busy} aria-busy={busy || undefined}>{busy ? "Speichert …" : date ? "Termin speichern" : "Termin anlegen"}</button>
            </>}
        </div>
    </form>;
}
