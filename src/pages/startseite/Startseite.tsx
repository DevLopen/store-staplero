import { useMemo, useRef } from "react";
import { useLocation } from "react-router-dom";
import Kopf from "@/components/staplero/Kopf";
import Fuss from "@/components/staplero/Fuss";
import Seo from "@/components/Seo";
import { useKurssprache } from "@/components/staplero/sprache";
import { FAQ } from "@/i18n/startseite.i18n";
import Hero from "./Hero";
import Kurse from "./Kurse";
import Kontakt from "./Kontakt";
import Bewertungen from "./Bewertungen";
import { Ablauf, Firmen, Fragen, Inhalte, Test, Theorie } from "./Sektionen";
import { ohneLinks } from "./text";
import { useLeitlinie, useSprungZiel, useTelefonZu } from "./bewegung";

// Title i description jak na produkcji (decyzja właściciela 5.12.2026); te same są w index.html
const SEO = {
  title: "STAPLERO | Staplerschein in 48h - DGUV zertifizierte Ausbildung",
  description: "Erhalten Sie Ihren Staplerschein in nur 48h bei STAPLERO. DGUV Vorschrift 68 konforme Ausbildung, Theorie online oder vor Ort. Inhouse-Schulungen für Unternehmen.",
  url: "https://staplero.de/",
};

/**
 * Strona główna w nowym wyglądzie (makieta design/makieta-2026-12-04, zaakceptowana).
 * Kolejność: hero, teoria online, pytania z testu, przebieg z filmem, usługi i program, kursy, firmy, opinie Google, FAQ, kontakt.
 */
const Startseite = () => {
  const { kurssprache, waehle } = useKurssprache();
  const { hash } = useLocation();
  const strecke = useRef<HTMLElement>(null);
  const linie = useRef<SVGPathElement>(null);
  const ziel = useRef<HTMLAnchorElement>(null);
  useLeitlinie(strecke, linie, ziel, null);
  useTelefonZu(strecke);
  useSprungZiel(hash);

  // FAQPage po niemiecku (adres kanoniczny jest niemiecki); pytania i odpowiedzi takie same jak widoczne na stronie
  const jsonLd = useMemo(() => [{
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ.map((q) => ({ "@type": "Question", name: q.f.de, acceptedAnswer: { "@type": "Answer", text: ohneLinks(q.a.de) } })),
  }], []);

  return (
    <div className="stp stp-start">
      <Seo title={SEO.title} description={SEO.description} url={SEO.url} image="https://staplero.de/og-image.jpg" jsonLd={jsonLd} />
      <Kopf variante="start" />
      <main id="inhalt" className="strecke" ref={strecke}>
        <svg className="spur" aria-hidden="true"><path className="spur-linie" ref={linie} /></svg>
        <Hero kurssprache={kurssprache} onSprache={waehle} />
        <Theorie />
        <Test />
        <Ablauf />
        <Inhalte />
        <Kurse />
        <Firmen />
        <Bewertungen kurssprache={kurssprache} />
        <Fragen />
        <Kontakt kurssprache={kurssprache} ref={ziel} />
      </main>
      <Fuss startseite />
    </div>
  );
};

export default Startseite;
