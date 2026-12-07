/**
 * Dane zmienne dla asystenta czatu: kursy, ceny, terminy, wolne miejsca, języki, miejsca.
 * Zawsze z bazy (Product + Location), tak samo jak strona (productController: getPublicProducts / getPublicProductBySlug):
 * - tylko produkty `status: "active"`, tylko aktywne lokalizacje,
 * - termin przy produkcie wg `productIds` (puste = przy każdym produkcie miejsca),
 * - języki terminu: z terminu, a gdy brak, z nazwy lokalizacji (effectiveLanguages),
 * - cena: netto z bazy (promocja, gdy aktywna), brutto = netto × 1,19 zaokrąglone jak na stronie (grossOf),
 * - terminy: od dziś w strefie Europe/Berlin, tylko z wolnymi miejscami, od najbliższego.
 * Wynik jest trzymany w pamięci przez CACHE_MS, żeby czat nie pytał bazy przy każdej wiadomości.
 */
import Product from "../models/Product";
import Location from "../models/Location";
import { effectiveLanguages, placeName } from "../utils/courseLocation";

export const VAT_RATE = 0.19;
/** Ile najbliższych terminów na kurs trafia do promptu (reszta: link do karty kursu) */
export const MAX_TERMINE = 6;
const CACHE_MS = 60_000;
const MAX_BESCHREIBUNG = 900;

const LANGUAGE_ORDER = ["de", "en", "pl", "uk", "ru", "ro"];
const SPRACHE_DE: Record<string, string> = {
    de: "Deutsch", en: "Englisch", pl: "Polnisch", uk: "Ukrainisch", ru: "Russisch", ro: "Rumänisch",
};

/** Minimalny kształt danych, których potrzebujemy (pozwala podać atrapę w teście bez bazy) */
export interface ProduktRoh {
    _id: unknown;
    slug: string;
    type: "online" | "normal";
    status?: string;
    title?: Record<string, string>;
    shortDescription?: Record<string, string>;
    description?: Record<string, string>;
    benefits?: Record<string, string[]>;
    price: number;
    promoPrice?: number;
    isPromoActive?: boolean;
    priceUnit?: "person" | "monthly";
    order?: number;
    locationIds?: string[];
    includesOnlineAccess?: boolean;
    onlineAccessDays?: number;
    durationDays?: number;
}
export interface TerminRoh {
    id: string;
    startDate: string;
    endDate?: string;
    time?: string;
    availableSpots: number;
    languages?: string[];
    productIds?: string[];
}
export interface OrtRoh {
    _id: unknown;
    city: string;
    address?: string;
    isActive?: boolean;
    dates: TerminRoh[];
}
export interface KursQuelle {
    produkte(): Promise<ProduktRoh[]>;
    orte(ids: string[]): Promise<OrtRoh[]>;
}

export const mongoQuelle: KursQuelle = {
    produkte: async () => (await Product.find({ status: "active" }).sort({ order: 1, createdAt: -1 }).lean()) as unknown as ProduktRoh[],
    orte: async (ids) => (ids.length ? ((await Location.find({ _id: { $in: ids }, isActive: true }).lean()) as unknown as OrtRoh[]) : []),
};

// ─── Pomocnicze ────────────────────────────────────────────────────────────────

/** Dzisiejsza data w Berlinie jako RRRR-MM-DD (serwer może stać w UTC) */
export const heuteBerlin = (jetzt: Date = new Date()): string =>
    new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(jetzt);

/** „Mo., 15.12.2026” dla daty RRRR-MM-DD (południe UTC, żeby strefa nie przesunęła dnia) */
export const datumDe = (iso: string): string => {
    const d = new Date(`${iso.slice(0, 10)}T12:00:00Z`);
    if (Number.isNaN(d.getTime())) return iso;
    return new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", weekday: "short", day: "2-digit", month: "2-digit", year: "numeric" }).format(d);
};

export const euro = (v: number): string =>
    new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }).format(v).replace(/\u00a0/g, " ");

export const bruttoAus = (netto: number) => Math.round(netto * (1 + VAT_RATE) * 100) / 100;

const sortSprachen = (codes: string[]) =>
    [...new Set(codes)].sort((a, b) => LANGUAGE_ORDER.indexOf(a) - LANGUAGE_ORDER.indexOf(b));

const terminFuerProdukt = (d: TerminRoh, produktId: unknown) =>
    !d.productIds?.length || d.productIds.includes(String(produktId));

/** Tekst z bazy do promptu: bez znaczników, bez półpauz, w jednej linii, przycięty */
export const saeubern = (s: string | undefined, max = MAX_BESCHREIBUNG): string => {
    const t = (s || "")
        .replace(/<[^>]+>/g, " ")
        .replace(/[*_#>`]+/g, "")
        .replace(/\s*[–—]\s*/g, ", ")
        .replace(/\s+/g, " ")
        .trim();
    return t.length > max ? `${t.slice(0, max).replace(/\s+\S*$/, "")} …` : t;
};

// ─── Model danych dla promptu ─────────────────────────────────────────────────

export interface KursTermin {
    start: string;
    ende: string;
    zeit: string;
    ort: string;
    adresse: string;
    frei: number;
    sprachen: string[];
}
export interface Kurs {
    slug: string;
    titel: string;
    typ: "online" | "normal";
    nettoPreis: number;
    bruttoPreis: number;
    regulaerBrutto?: number;
    proMonat: boolean;
    dauerTage?: number;
    onlineInklusive: boolean;
    onlineTage?: number;
    kurz: string;
    beschreibung: string;
    leistungen: string[];
    termine: KursTermin[];
    weitereTermine: number;
    sprachenAlle: string[];
}

export async function ladeKurse(quelle: KursQuelle = mongoQuelle, jetzt: Date = new Date()): Promise<Kurs[]> {
    const produkte = await quelle.produkte();
    const ids = [...new Set(produkte.flatMap((p) => p.locationIds || []))];
    const orte = (await quelle.orte(ids)).filter((o) => o.isActive !== false);
    const heute = heuteBerlin(jetzt);

    return produkte
        .filter((p) => !p.status || p.status === "active")
        .map((p) => {
            const netto = p.isPromoActive && p.promoPrice != null ? p.promoPrice : p.price;
            const alle: KursTermin[] = p.type !== "normal" ? [] : orte
                .filter((o) => (p.locationIds || []).includes(String(o._id)))
                .flatMap((o) => (o.dates || [])
                    .filter((d) => terminFuerProdukt(d, p._id) && d.availableSpots > 0 && String(d.startDate).slice(0, 10) >= heute)
                    .map((d) => ({
                        start: String(d.startDate).slice(0, 10),
                        ende: String(d.endDate || d.startDate).slice(0, 10),
                        zeit: d.time || "",
                        ort: placeName(o.address, o.city),
                        adresse: o.address || "",
                        frei: d.availableSpots,
                        sprachen: sortSprachen(effectiveLanguages(d.languages, o.city)),
                    })))
                .sort((a, b) => a.start.localeCompare(b.start));
            return {
                slug: p.slug,
                titel: p.title?.de || p.title?.en || p.slug,
                typ: p.type,
                nettoPreis: netto,
                bruttoPreis: bruttoAus(netto),
                regulaerBrutto: p.isPromoActive && p.promoPrice != null ? bruttoAus(p.price) : undefined,
                proMonat: p.priceUnit === "monthly",
                dauerTage: p.durationDays,
                onlineInklusive: p.type === "online" || !!p.includesOnlineAccess,
                onlineTage: p.type === "normal" && p.includesOnlineAccess ? p.onlineAccessDays || 30 : undefined,
                kurz: saeubern(p.shortDescription?.de, 200),
                beschreibung: saeubern(p.description?.de),
                leistungen: (p.benefits?.de || []).map((b) => saeubern(b, 120)).filter(Boolean).slice(0, 8),
                termine: alle.slice(0, MAX_TERMINE),
                weitereTermine: Math.max(0, alle.length - MAX_TERMINE),
                sprachenAlle: sortSprachen(alle.flatMap((t) => t.sprachen)),
            };
        });
}

const sprachListe = (codes: string[]) => codes.map((c) => SPRACHE_DE[c] || c).join(", ");

const terminZeile = (t: KursTermin) => {
    const datum = t.ende && t.ende !== t.start ? `${datumDe(t.start)} bis ${datumDe(t.ende)}` : datumDe(t.start);
    return `  - ${datum}${t.zeit ? `, ${t.zeit} Uhr` : ""}, ${t.ort}${t.adresse ? ` (${t.adresse})` : ""}, Sprache: ${sprachListe(t.sprachen) || "siehe Kursseite"}, ${t.frei} ${t.frei === 1 ? "Platz" : "Plätze"} frei`;
};

/** Blok tekstu do promptu z aktualnymi kursami */
export function kurseAlsText(kurse: Kurs[], heute: string): string {
    if (!kurse.length) return `Stand ${datumDe(heute)}: Zurzeit sind keine Kurse online buchbar. Für Termine bitte Kontakt aufnehmen.`;
    const teile = kurse.map((k) => {
        const z: string[] = [];
        z.push(`## ${k.titel}`);
        z.push(`- Link: [${k.titel}](/schulungen/${k.slug})`);
        z.push(`- Art: ${k.typ === "online" ? "Online-Kurs (ohne Termin)" : "Kurs mit Termin vor Ort"}`);
        const preis = `${euro(k.bruttoPreis)} ${k.proMonat ? "pro Monat" : "pro Person"} inkl. 19 % MwSt. (netto ${euro(k.nettoPreis)})`;
        z.push(`- Preis: ${preis}${k.regulaerBrutto ? `, Aktionspreis statt ${euro(k.regulaerBrutto)}` : ""}`);
        if (k.dauerTage) z.push(`- Dauer: ${k.dauerTage} ${k.dauerTage === 1 ? "Tag" : "Tage"}`);
        if (k.typ === "normal") z.push(k.onlineInklusive
            ? `- Inkl. Online-Theoriekurs: ${k.onlineTage} Tage Zugang direkt nach der Buchung, schriftliche Prüfung dann online`
            : "- Ohne Online-Theoriekurs: Theorie und schriftliche Prüfung vor Ort");
        if (k.kurz) z.push(`- Kurz: ${k.kurz}`);
        if (k.leistungen.length) z.push(`- Im Preis enthalten: ${k.leistungen.join("; ")}`);
        if (k.beschreibung) z.push(`- Beschreibung: ${k.beschreibung}`);
        if (k.typ === "normal") {
            if (k.termine.length) {
                z.push(`- Nächste freie Termine (Sprachen gesamt: ${sprachListe(k.sprachenAlle)}):`);
                z.push(...k.termine.map(terminZeile));
                if (k.weitereTermine) z.push(`  - und ${k.weitereTermine} weitere Termine auf der Kursseite`);
            } else {
                z.push("- Zurzeit kein freier Termin eingetragen. Auf der Kursseite kann man sich per E-Mail über neue Termine informieren lassen.");
            }
        }
        return z.join("\n");
    });
    return `Stand ${datumDe(heute)} (heute, Zeitzone Berlin). Nur diese Kurse und Termine sind buchbar:\n\n${teile.join("\n\n")}`;
}

// ─── Cache ────────────────────────────────────────────────────────────────────

let cache: { bis: number; kurse: Kurs[] } | null = null;

/** Kursy z bazy z pamięcią podręczną. Błąd bazy: ostatni stan albo pusta lista (asystent odsyła wtedy na /schulungen). */
export async function aktuelleKurse(quelle: KursQuelle = mongoQuelle, jetztDatum: Date = new Date()): Promise<{ kurse: Kurs[]; fehler: boolean }> {
    const jetzt = Date.now();
    if (cache && cache.bis > jetzt && quelle === mongoQuelle) return { kurse: cache.kurse, fehler: false };
    try {
        const kurse = await ladeKurse(quelle, jetztDatum);
        if (quelle === mongoQuelle) cache = { bis: jetzt + CACHE_MS, kurse };
        return { kurse, fehler: false };
    } catch (err) {
        console.error("Chat: Kursdaten konnten nicht geladen werden:", err);
        return { kurse: cache?.kurse ?? [], fehler: !cache };
    }
}
