/**
 * Strony, których Google nie ma indeksować (decyzja właściciela 7.12.2026): kasa i strony po płatności,
 * logowanie, rejestracja, reset hasła, zaproszenie, konto, /start, /firma/:token i /verify/<numer> (dane osoby),
 * a od 7.12.2026 także kurs online /lernen/... (przegląd, lekcje, testy, katalog pytań; tylko po zalogowaniu).
 * Publiczne strony zostają indeksowane, także /verify bez numeru.
 * Jedno źródło dla: <RobotsMeta /> w App.tsx (meta robots w aplikacji), vite.config.ts (statyczny index.html
 * z meta robots dla stałych adresów) i docs/nginx-noindex.conf (nagłówek X-Robots-Tag na serwerze, lista ręczna, ta sama).
 * Plik używa też vite.config.ts, więc bez importów przez „@/”.
 * robots.txt celowo NIE blokuje tych adresów: Google musi wejść na stronę, żeby zobaczyć noindex.
 */

export const ROBOTS_NOINDEX = "noindex, nofollow";

/** Stałe adresy: dostają też własny statyczny index.html z meta robots */
export const NOINDEX_STATISCH = [
    "/checkout",
    "/checkout/success",
    "/checkout/cancel",
    "/login",
    "/register",
    "/forgot-password",
    "/dashboard",
    "/start",
];

/** Adresy z tokenem lub numerem (sam przedrostek bez dalszej części nie jest noindex, np. /verify) */
export const NOINDEX_PRAEFIXE = ["/reset-password/", "/einladung/", "/firma/", "/verify/", "/lernen/"];

export const istNoindex = (pfad: string): boolean => {
    const p = (pfad.replace(/\/+$/, "") || "/").toLowerCase();
    return NOINDEX_STATISCH.includes(p) || NOINDEX_PRAEFIXE.some((pre) => p.startsWith(pre) && p.length > pre.length);
};
