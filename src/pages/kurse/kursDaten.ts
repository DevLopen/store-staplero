// Wspólne dla listy kursów i karty kursu: grafiki wózków z makiety, formaty ceny i daty, najbliższy termin.
import type { Language } from "@/i18n/translations";
import { KURSE as KTX } from "@/i18n/startseite.i18n";
import type { CourseLanguage, Product, ProductLocation, ProductLocationDate } from "@/types/product.types";

const B = "/img/start/";
type Tx = Record<Language, string>;

/** Rendery wózków z makiety (przezroczyste tło) według rodzaju kursu z src/seo/kurse.seo.ts */
export const BILD: Record<"front" | "reach" | "duo", { src: string; srcSet?: string; w: number; h: number; alt: Tx }> = {
  front: { src: `${B}front-480.webp`, srcSet: `${B}front-240.webp 240w, ${B}front-480.webp 480w, ${B}front.webp 1100w`, w: 1100, h: 614, alt: KTX.altFront },
  reach: { src: `${B}reach-480.webp`, srcSet: `${B}reach-240.webp 240w, ${B}reach-480.webp 480w, ${B}reach.webp 900w`, w: 900, h: 847, alt: KTX.altReach },
  duo: { src: `${B}kurse-duo.webp`, srcSet: `${B}kurse-duo-240.webp 240w, ${B}kurse-duo-750.webp 750w, ${B}kurse-duo.webp 1500w`, w: 1500, h: 999, alt: KTX.altDuo },
};

const LOCALE: Record<string, string> = { de: "de-DE", en: "en-GB", pl: "pl-PL", uk: "uk-UA" };
export const geldFormat = (l: string) => (v: number) => new Intl.NumberFormat(LOCALE[l] ?? "de-DE", { style: "currency", currency: "EUR" }).format(v);
export const datumFormat = (l: string) => (s: string) => new Date(s).toLocaleDateString(LOCALE[l] ?? "de-DE", { weekday: "short", day: "numeric", month: "short" });

const heute = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

/** Najbliższy wolny termin (w wybranym języku). Bez danych z karty kursu: nextDate z listy (jak produkcja). */
export function naechsterTermin(p: Product, orte: ProductLocation[] | undefined, sprache: CourseLanguage | "alle"):
  { date: Pick<ProductLocationDate, "startDate" | "availableSpots">; location: Pick<ProductLocation, "city" | "place"> } | null {
  if (!orte) return p.nextDate && (sprache === "alle" || p.nextDate.languages?.includes(sprache))
    ? { date: { startDate: p.nextDate.startDate, availableSpots: -1 }, location: { city: p.nextDate.city } } : null;
  const t = heute();
  const alle = orte.flatMap((location) => location.dates.map((date) => ({ date, location })))
    .filter(({ date }) => (date.endDate || date.startDate) >= t && date.availableSpots > 0 && (sprache === "alle" || date.languages?.includes(sprache)))
    .sort((a, b) => a.date.startDate.localeCompare(b.date.startDate));
  return alle[0] ?? null;
}

/** Tekst wolnych miejsc jak na produkcji (products.spotsLeft / fewSpots); -1 = brak danych */
export const freiText = (t: (k: string) => string, n: number) =>
  n < 0 ? "" : (n < 5 ? t("products.fewSpots") : t("products.spotsLeft")).replace("{n}", String(n));
