/**
 * Termine: wspólne dane i zapis dla „Standorte & Termine” (AdminPlaces) i sekcji „Termine” w edycji produktu (ProductTermine).
 * Model bez zmian: Location.dates[] = termin; termin.productIds: puste = wszystkie produkty miejsca (jak dawniej), ["-"] = żaden produkt.
 * Każdy zapis idzie przez PUT /locations/:id z całą listą dates, zawsze na świeżym stanie miejsca z serwera,
 * żeby nie nadpisać wolnych miejsc zmienionych w międzyczasie przez rezerwacje.
 */
const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const auth = () => ({ "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem("token")}` });

export interface CDate { id: string; startDate: string; endDate: string; time: string; availableSpots: number; languages?: string[]; productIds?: string[]; _id?: string;
    /** Schulungsgerät mit Tragfähigkeit (7.12), z. B. „Frontstapler, 2,5 t”; Vorschlag beim Ausstellen des Zertifikats */
    trainingTruck?: string }
export interface Place { _id: string; city: string; address: string; price: number; isActive: boolean; dates: CDate[] }
export interface Prod { _id: string; title: { de?: string }; type: string; status: string; locationIds: string[]; durationDays?: number }

export const LANGS: [string, string][] = [["de", "Deutsch"], ["en", "Englisch"], ["pl", "Polnisch"], ["uk", "Ukrainisch"], ["ru", "Russisch"], ["ro", "Rumänisch"]];
export const LANG: Record<string, string> = Object.fromEntries(LANGS);
export const NONE = "-";

export const today = () => new Date().toISOString().slice(0, 10);
export const addDays = (s: string, n: number) => { const d = new Date(`${s}T12:00`); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
export const fmt = (s: string, o: Intl.DateTimeFormatOptions) => new Date(`${s}T12:00`).toLocaleDateString("de-DE", o);
export const days = (d: Pick<CDate, "startDate" | "endDate">) => Math.round((+new Date(`${d.endDate || d.startDate}T12:00`) - +new Date(`${d.startDate}T12:00`)) / 864e5) + 1;
export const short = (t?: string) => (t ?? "").replace(/^Staplerschein\s*/i, "") || "Schulung";
export const isPast = (d: CDate) => (d.endDate || d.startDate) < today();
/** „Sa., 9. Jan. bis So., 10. Jan. 2027” */
export const range = (d: Pick<CDate, "startDate" | "endDate">) => {
    const multi = d.endDate && d.endDate !== d.startDate;
    return multi
        ? `${fmt(d.startDate, { weekday: "short", day: "numeric", month: "short" })} bis ${fmt(d.endDate, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}`
        : fmt(d.startDate, { weekday: "short", day: "numeric", month: "long", year: "numeric" });
};

/** Czy klient widzi termin przy tym produkcie (ta sama reguła co w sklepie: backend productController.dateForProduct). */
export const inProduct = (d: Pick<CDate, "productIds">, productId: string) => !d.productIds?.length || d.productIds.includes(productId);
export const noProduct = (d: Pick<CDate, "productIds">) => !!d.productIds?.includes(NONE);

/* stały, delikatny kolor szkolenia (kolejność produktów): mały kwadrat przy nazwie */
const TONES = ["blue", "violet", "teal", "green", "pink", "brown"];
export const toneOf = (prods: { _id: string }[], id: string) => (id === NONE ? "none" : TONES[Math.max(0, prods.findIndex(p => p._id === id)) % TONES.length]);

export async function fetchPlaces(): Promise<Place[]> {
    const r = await fetch(`${API}/locations/admin/all`, { headers: auth() });
    if (!r.ok) throw new Error("Orte konnten nicht geladen werden");
    return r.json();
}

/** Liczba uczestników na termin: klucz „miejsce|termin”. */
export async function fetchCounts(): Promise<Record<string, number>> {
    const wc = await fetch(`${API}/admin/practical-courses/locations-with-participants`, { headers: auth() }).then(r => (r.ok ? r.json() : null)).catch(() => null);
    const c: Record<string, number> = {};
    (Array.isArray(wc) ? wc : wc?.locations ?? []).forEach((l: any) => (l.dates ?? []).forEach((d: any) => { c[`${l._id}|${d.id}`] = d.participantsCount ?? 0; }));
    return c;
}

/** Zapis terminów jednego miejsca: świeży stan z serwera → fn zmienia tylko to, co trzeba → PUT. */
export async function saveDates(placeId: string, fn: (dates: CDate[]) => CDate[]): Promise<void> {
    const loc = (await fetchPlaces()).find(p => p._id === placeId);
    if (!loc) throw new Error("Ort nicht gefunden");
    const res = await fetch(`${API}/locations/${placeId}`, { method: "PUT", headers: auth(), body: JSON.stringify({ dates: fn(loc.dates) }) });
    if (!res.ok) { const b = await res.json().catch(() => ({})); throw new Error(b.errors?.join(" ") || b.message || "Speichern fehlgeschlagen"); }
}

/** Miejsce oferowane w produkcie (pole produktu locationIds): tylko to jedno pole, na świeżym stanie produktu. */
export async function setPlaceInProduct(productId: string, placeId: string, want: boolean): Promise<void> {
    const list = await fetch(`${API}/products/admin`, { headers: auth() }).then(r => r.json()).then(d => d.products ?? []);
    const p = list.find((x: Prod) => x._id === productId);
    if (!p) throw new Error("Produkt nicht gefunden");
    const has = (p.locationIds ?? []).includes(placeId);
    if (has === want) return;
    const locationIds = want ? [...(p.locationIds ?? []), placeId] : (p.locationIds ?? []).filter((x: string) => x !== placeId);
    const r = await fetch(`${API}/products/admin/${productId}`, { method: "PUT", headers: auth(), body: JSON.stringify({ locationIds }) });
    if (!r.ok) throw new Error(`Produkt „${short(p.title?.de)}“ konnte nicht aktualisiert werden`);
}
