/**
 * Zdjęcia wgrane w panelu admina (np. miniatura kursu) leżą w /uploads jako oryginał (często JPG/PNG
 * z telefonu, 2000-3000 px). Backend wydaje z nich mniejsze wersje WebP pod /api/bild/<szerokość>/<plik>
 * (generowane raz i trzymane w pamięci podręcznej na dysku, patrz backend/src/routes/bild.routes.ts).
 * Tu budujemy z adresu oryginału src i srcset. Inne adresy (np. zewnętrzne) zostają bez zmian.
 */

const API_BASE = (import.meta.env.VITE_API_URL || "http://localhost:5000/api").replace(/\/+$/, "");

/** Te same szerokości co BILD_BREITEN w backendzie */
export const BILD_BREITEN = [320, 480, 640, 960, 1280] as const;
export type BildBreite = (typeof BILD_BREITEN)[number];

const UPLOAD_PFAD = /^\/uploads\/([A-Za-z0-9_-]+\.(?:jpe?g|png|webp))$/i;

/** Nazwa pliku z adresu /uploads/<plik> (pełny URL albo ścieżka) albo null */
export const uploadDatei = (url: string | undefined | null): string | null => {
    if (!url) return null;
    try {
        const u = new URL(url, window.location.origin);
        return u.pathname.match(UPLOAD_PFAD)?.[1] ?? null;
    } catch {
        return null;
    }
};

export interface UploadBildQuelle {
    src: string;
    srcSet?: string;
    /** Oryginał: zapasowy adres, gdy wariant się nie wczyta */
    original: string;
}

/**
 * src i srcset dla zdjęcia z /uploads. `breiten` ogranicza warianty do potrzebnych (np. miniatura 88 px
 * potrzebuje tylko 320). Gdy adres nie jest z /uploads, zwraca sam oryginał.
 */
export const uploadBild = (url: string, breiten: readonly BildBreite[] = BILD_BREITEN): UploadBildQuelle => {
    const datei = uploadDatei(url);
    if (!datei || breiten.length === 0) return { src: url, original: url };
    const wariant = (w: number) => `${API_BASE}/bild/${w}/${encodeURIComponent(datei)}`;
    const srcSet = breiten.map((w) => `${wariant(w)} ${w}w`).join(", ");
    // src dla przeglądarek bez srcset: średni wariant
    const mitte = breiten[Math.min(1, breiten.length - 1)];
    return { src: wariant(mitte), srcSet: breiten.length > 1 ? srcSet : undefined, original: url };
};
