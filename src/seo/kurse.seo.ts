/**
 * SEO listy kursów i kart kursów (etap 2 wdrożenia makiety, 5.12.2026).
 * Do 5.12 te adresy miały title, description i canonical strony głównej (canonical „/”), więc nie mogły rankować samodzielnie.
 * Teraz: własny title, description, canonical, Course / ItemList i BreadcrumbList.
 * Plik używa też vite.config.ts (statyczny index.html z meta dla każdego adresu), więc bez importów przez „@/”.
 * Ceny i terminy w JSON-LD dokłada strona po pobraniu danych z API (Seo.tsx), tu tylko stałe dane.
 */

export const SITE_URL = "https://staplero.de";
const OG = `${SITE_URL}/og-image.jpg`;
const organization = { "@type": "EducationalOrganization", "@id": `${SITE_URL}/#organization`, name: "STAPLERO", url: `${SITE_URL}/` };
const BERLIN = { "@type": "Place", name: "Staplero Berlin", address: "Neuköllnische Allee 80, 12057 Berlin" };

export interface KursSeo {
  slug: string;
  name: string;
  title: string;
  description: string;
  /** Rodzaj wózka do grafiki z makiety */
  bild: "front" | "reach" | "duo";
}

/** Teksty title i description z makiety (kurs.html, kurs-stufe2.html, kurs-kombipro.html); fakty z opisów kursów w API */
export const KURSE: KursSeo[] = [
  {
    slug: "staplerschein-stufe-1-theorie-praxis",
    name: "Staplerschein Stufe 1: Theorie & Praxis",
    title: "Staplerschein Stufe 1: Theorie & Praxis in 2 Tagen | STAPLERO",
    description: "Staplerschein Kurs Stufe 1 in Berlin: 2 Tage Theorie und Praxis am Frontgabelstapler nach DGUV Vorschrift 68, mit Prüfung und Zertifikat. Termin und Sprache online wählen.",
    bild: "front",
  },
  {
    slug: "stufe2-schubmaststapler",
    name: "Schubmaststapler Ausbildung Stufe 2",
    title: "Schubmaststapler Ausbildung Stufe 2 in Berlin (1 Tag) | STAPLERO",
    description: "Schubmaststapler Ausbildung Stufe 2 in Berlin: Zusatzqualifikation in 1 Tag für Inhaber des Staplerscheins Stufe 1. Theorie, Praxis, Prüfung und Zertifikat nach DGUV Vorschrift 68.",
    bild: "reach",
  },
  {
    slug: "staplero-kombipro",
    name: "Staplero KombiPro",
    title: "Staplero KombiPro: Frontstapler und Schubmaststapler in 3 Tagen | STAPLERO",
    description: "Staplero KombiPro in Berlin: Staplerschein für Frontstapler und Schubmaststapler in 3 Tagen, kleine Gruppen mit maximal 6 Teilnehmern, Theorie, Praxis und Prüfungen nach DGUV Vorschrift 68.",
    bild: "duo",
  },
];

export const LISTE = {
  path: "/schulungen",
  title: "Staplerschein Kurse und Preise in Berlin | STAPLERO",
  description: "Alle Staplerschein Kurse von Staplero in Berlin mit Preis, nächstem Termin und Kurssprachen: Staplerschein Stufe 1, Schubmaststapler Stufe 2 und KombiPro.",
};

export const kursUrl = (slug: string) => `${SITE_URL}/schulungen/${slug}`;
export const kursSeo = (slug?: string) => KURSE.find((k) => k.slug === slug);

const breadcrumb = (items: [string, string][]) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: items.map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })),
});

export interface KursDaten {
  preis?: number;
  termine?: { startDate: string; endDate?: string; languages?: string[] }[];
  sprachen?: string[];
}

/** Course + BreadcrumbList; z danymi z API dochodzą cena (Offer) i terminy (CourseInstance) */
export const kursJsonLd = (k: KursSeo, d: KursDaten = {}): object[] => [
  {
    "@context": "https://schema.org",
    "@type": "Course",
    "@id": `${kursUrl(k.slug)}#course`,
    name: k.name,
    description: k.description,
    url: kursUrl(k.slug),
    provider: organization,
    ...(d.sprachen && d.sprachen.length ? { inLanguage: d.sprachen } : {}),
    ...(d.preis != null ? { offers: { "@type": "Offer", price: d.preis.toFixed(2), priceCurrency: "EUR", category: "Paid", url: kursUrl(k.slug) } } : {}),
    ...(d.termine && d.termine.length
      ? { hasCourseInstance: d.termine.slice(0, 10).map((t) => ({ "@type": "CourseInstance", courseMode: "Onsite", startDate: t.startDate, endDate: t.endDate || t.startDate, ...(t.languages?.length ? { inLanguage: t.languages } : {}), location: BERLIN })) }
      : {}),
  },
  breadcrumb([["Startseite", `${SITE_URL}/`], ["Kurse", `${SITE_URL}${LISTE.path}`], [k.name, kursUrl(k.slug)]]),
];

export const listeJsonLd = (): object[] => [
  {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Staplerschein Kurse",
    itemListElement: KURSE.map((k, i) => ({ "@type": "ListItem", position: i + 1, name: k.name, url: kursUrl(k.slug) })),
  },
  breadcrumb([["Startseite", `${SITE_URL}/`], ["Kurse", `${SITE_URL}${LISTE.path}`]]),
];

/** Strony dla pluginu prerenderPageMeta w vite.config.ts (ten sam kształt co firmenschulung.seo.ts) */
export const SEITEN = [
  { SEO: { title: LISTE.title, description: LISTE.description }, PAGE_PATH: LISTE.path, PAGE_URL: `${SITE_URL}${LISTE.path}`, OG_IMAGE: OG, buildJsonLd: listeJsonLd },
  ...KURSE.map((k) => ({ SEO: { title: k.title, description: k.description }, PAGE_PATH: `/schulungen/${k.slug}`, PAGE_URL: kursUrl(k.slug), OG_IMAGE: OG, buildJsonLd: () => kursJsonLd(k) })),
];
