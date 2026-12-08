/**
 * Po wdrożeniu nowej wersji stare pliki JS/CSS (assets/*-<hash>.js) mogą zniknąć z serwera.
 * Kursant z otwartą kartą dostałby wtedy pusty ekran przy przejściu na stronę ładowaną leniwie.
 * Rozwiązanie: przy błędzie ładowania pliku strona przeładowuje się RAZ (nowy index.html zna nowe pliki).
 * Zabezpieczenie przed pętlą: znacznik czasu w sessionStorage, drugie przeładowanie najwcześniej po 30 s.
 */

const KLUCZ = "staplero:przeladowanie-po-wdrozeniu";
const ODSTEP_MS = 30_000;
let trwa = false;

/** true, gdy przeładowanie już ruszyło (wtedy nie pokazujemy komunikatu o błędzie) */
export const przeladowanieTrwa = (): boolean => trwa;

/** Błąd typowy dla brakującego pliku przy import() (Chrome, Firefox, Safari) albo preloadu CSS */
export const czyBladLadowaniaPliku = (err: unknown): boolean => {
    const e = err as { name?: string; message?: string } | null;
    const tekst = `${e?.name ?? ""} ${e?.message ?? String(err ?? "")}`;
    return /ChunkLoadError|dynamically imported module|Importing a module script failed|Unable to preload CSS|error loading dynamically/i.test(tekst);
};

/** Przeładowuje stronę, jeśli w ostatnich 30 s jeszcze tego nie robiliśmy. Zwraca true, gdy przeładowanie ruszyło. */
export const sprobujPrzeladowac = (): boolean => {
    try {
        const ostatnio = Number(sessionStorage.getItem(KLUCZ) || 0);
        if (Date.now() - ostatnio < ODSTEP_MS) return false;
        sessionStorage.setItem(KLUCZ, String(Date.now()));
    } catch {
        return false; // bez sessionStorage nie ryzykujemy pętli
    }
    trwa = true;
    window.location.reload();
    return true;
};

/** Vite wysyła vite:preloadError, gdy nie wczyta zależności leniwego modułu (JS lub CSS) */
export const nasluchujBleduPreloadu = (): void => {
    window.addEventListener("vite:preloadError", (event) => {
        if (sprobujPrzeladowac()) event.preventDefault();
    });
};
