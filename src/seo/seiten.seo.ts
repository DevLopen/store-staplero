/**
 * SEO stron bez własnego pliku *.seo.ts: /verify (formularz bez numeru) i strony prawne.
 * Do 7.12.2026 miały title, description i canonical strony głównej (z index.html).
 * Ten sam mechanizm co karty kursów: komponent <Seo /> w aplikacji i statyczny index.html z meta (vite.config.ts).
 * Plik używa też vite.config.ts, więc bez importów przez „@/”. Strony są po niemiecku (jak treść prawna i /verify).
 */

export const SITE_URL = "https://staplero.de";
const OG = `${SITE_URL}/og-image.jpg`;

export interface SeitenSeo {
    path: string;
    title: string;
    description: string;
}

export const VERIFY: SeitenSeo = {
    path: "/verify",
    title: "Zertifikat prüfen: Echtheit des Staplerscheins | STAPLERO",
    description: "Arbeitgeber und Behörden prüfen hier kostenlos und ohne Anmeldung, ob ein Staplerschein oder Theorienachweis von STAPLERO ausgestellt wurde und wozu er berechtigt.",
};

export const seitenUrl = (s: SeitenSeo) => `${SITE_URL}${s.path}`;

/** Strony dla pluginu prerenderPageMeta w vite.config.ts (ten sam kształt co firmenschulung.seo.ts) */
export const SEITEN = [VERIFY].map((s) => ({
    SEO: { title: s.title, description: s.description },
    PAGE_PATH: s.path,
    PAGE_URL: seitenUrl(s),
    OG_IMAGE: OG,
    buildJsonLd: (): object[] => [],
}));
