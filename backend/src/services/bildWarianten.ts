import fs from "fs";
import path from "path";
import sharp from "sharp";

/**
 * Mniejsze wersje WebP zdjęć z /uploads (miniatury kursów itp.) dla srcset na stronie.
 *
 * - tylko pliki z GŁÓWNEGO katalogu uploads (nazwa bez ukośnika); podkatalogi, np. participants
 *   (zdjęcia kursantów do certyfikatów), są nieosiągalne
 * - tylko stałe szerokości (BILD_BREITEN), więc nie da się zamówić tysięcy wariantów
 * - wariant powstaje raz i leży w UPLOADS_DIR/.warianty/<szerokość>/<nazwa>.webp
 *   (katalog z kropką: express.static z /uploads go nie wydaje); nowszy oryginał = nowy wariant
 * - obrót według EXIF, metadane usuwane, bez powiększania małych zdjęć, przezroczystość zostaje
 * - najwyżej 2 konwersje naraz, ten sam wariant zamawiany równocześnie liczy się raz
 */

export const UPLOADS_DIR = path.resolve(process.env.UPLOADS_DIR || path.join(process.cwd(), "uploads"));
export const WARIANTY_DIR = path.join(UPLOADS_DIR, ".warianty");

/** Te same szerokości co BILD_BREITEN we froncie (src/lib/uploadBild.ts) */
export const BILD_BREITEN = [320, 480, 640, 960, 1280] as const;
export const BILD_QUALITY = 78;

const DATEI = /^[A-Za-z0-9_-]+\.(jpe?g|png|webp)$/i;
const MAX_GLEICHZEITIG = 2;

export const istBreite = (w: number): boolean => (BILD_BREITEN as readonly number[]).includes(w);
export const istDatei = (name: string): boolean => DATEI.test(name) && path.basename(name) === name;

export const quellPfad = (datei: string) => path.join(UPLOADS_DIR, datei);
export const wariantPfad = (breite: number, datei: string) =>
    path.join(WARIANTY_DIR, String(breite), `${path.parse(datei).name}.webp`);

/** Aktualny wariant istnieje (nie starszy niż oryginał) */
export function wariantAktuell(breite: number, datei: string): boolean {
    try {
        const q = fs.statSync(quellPfad(datei));
        const w = fs.statSync(wariantPfad(breite, datei));
        return w.mtimeMs >= q.mtimeMs;
    } catch {
        return false;
    }
}

let laufend = 0;
const warteschlange: (() => void)[] = [];
const inArbeit = new Map<string, Promise<string>>();

async function mitPlatz<T>(f: () => Promise<T>): Promise<T> {
    if (laufend >= MAX_GLEICHZEITIG) await new Promise<void>((ok) => warteschlange.push(ok));
    laufend++;
    try {
        return await f();
    } finally {
        laufend--;
        warteschlange.shift()?.();
    }
}

/** Zwraca ścieżkę wariantu (tworzy go, gdy trzeba). Rzuca ENOENT, gdy nie ma oryginału. */
export async function wariant(breite: number, datei: string): Promise<string> {
    if (!istBreite(breite) || !istDatei(datei)) throw Object.assign(new Error("Ungültige Anfrage"), { code: "EINVAL" });
    const quelle = quellPfad(datei);
    if (!fs.statSync(quelle).isFile()) throw Object.assign(new Error("Keine Datei"), { code: "ENOENT" });
    const ziel = wariantPfad(breite, datei);
    if (wariantAktuell(breite, datei)) return ziel;

    const schluessel = `${breite}/${datei}`;
    const offen = inArbeit.get(schluessel);
    if (offen) return offen;

    const job = mitPlatz(async () => {
        await fs.promises.mkdir(path.dirname(ziel), { recursive: true });
        const tmp = `${ziel}.${process.pid}.${Date.now()}.tmp`;
        try {
            await sharp(quelle, { failOn: "none", limitInputPixels: 60_000_000 })
                .rotate()
                .resize({ width: breite, withoutEnlargement: true })
                .webp({ quality: BILD_QUALITY, alphaQuality: 90, effort: 4, smartSubsample: true })
                .toFile(tmp);
            await fs.promises.rename(tmp, ziel);
        } catch (err) {
            await fs.promises.rm(tmp, { force: true });
            throw err;
        }
        return ziel;
    }).finally(() => inArbeit.delete(schluessel));
    inArbeit.set(schluessel, job);
    return job;
}

/** Wszystkie warianty jednego pliku (po wgraniu w panelu); błędy tylko w logu */
export async function warianteVorbereiten(datei: string): Promise<void> {
    if (!istDatei(datei)) return;
    for (const w of BILD_BREITEN) {
        try {
            await wariant(w, datei);
        } catch (err) {
            console.warn("[bild] Variante fehlgeschlagen:", w, datei, (err as Error).message);
            return;
        }
    }
}

/** Usuwa warianty pliku (po usunięciu oryginału w panelu) */
export function warianteLoeschen(datei: string): void {
    if (!istDatei(datei)) return;
    for (const w of BILD_BREITEN) fs.rmSync(wariantPfad(w, datei), { force: true });
}
