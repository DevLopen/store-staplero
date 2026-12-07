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

// Strony prawne: tytuł strony z treści (bez zmian treści), opis z nagłówków sekcji
export const IMPRESSUM: SeitenSeo = {
    path: "/impressum",
    title: "Impressum | STAPLERO",
    description: "Impressum von STAPLERO, Inh. Bohdan Kutko, Jakobstr. 13, 02826 Görlitz: Angaben gemäß § 5 TMG, Kontakt und Umsatzsteuer-Identifikationsnummer.",
};

export const DATENSCHUTZ: SeitenSeo = {
    path: "/datenschutz",
    title: "Datenschutzerklärung | STAPLERO",
    description: "Datenschutzerklärung von STAPLERO: Verantwortlicher, erhobene Daten, Rechtsgrundlagen, Speicherdauer, Weitergabe an Dritte, Cookies und Ihre Rechte.",
};

export const AGB: SeitenSeo = {
    path: "/agb",
    title: "Allgemeine Geschäftsbedingungen (AGB) | STAPLERO",
    description: "AGB von STAPLERO für Staplerschein Kurse: Leistungen, Vertragsschluss, Preise und Zahlung, Widerrufsrecht, Prüfung und Zertifikat, Haftung.",
};

export const seitenUrl = (s: SeitenSeo) => `${SITE_URL}${s.path}`;

/** Strony dla pluginu prerenderPageMeta w vite.config.ts (ten sam kształt co firmenschulung.seo.ts) */
export const SEITEN = [VERIFY, IMPRESSUM, DATENSCHUTZ, AGB].map((s) => ({
    SEO: { title: s.title, description: s.description },
    PAGE_PATH: s.path,
    PAGE_URL: seitenUrl(s),
    OG_IMAGE: OG,
    buildJsonLd: (): object[] => [],
}));
