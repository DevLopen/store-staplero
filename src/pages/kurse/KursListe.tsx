import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQueries, useQuery } from "@tanstack/react-query";
import Kopf from "@/components/staplero/Kopf";
import Fuss from "@/components/staplero/Fuss";
import Seo from "@/components/Seo";
import OnlineBand from "@/components/staplero/OnlineBand";
import { ENDONYM } from "@/components/staplero/sprache";
import { useLanguage } from "@/contexts/LanguageContext";
import { HERO, KURSE as KTX, KURSSEITE, fill } from "@/i18n/startseite.i18n";
import { getProductBySlug, getProducts } from "@/api/product.api";
import { COURSE_LANGUAGES, CourseLanguage, Product, ProductLocation, currentPrice, grossOf, localize, localizeList } from "@/types/product.types";
import { LISTE, SITE_URL, kursSeo, listeJsonLd } from "@/seo/kurse.seo";
import { BILD, geldFormat, datumFormat, naechsterTermin, freiText } from "./kursDaten";
import "@/styles/staplero/makieta-kurs.css";
import "@/styles/staplero/kurse-uklad.css";

/**
 * /schulungen: wszystkie kursy z API (jak produkcja: getProducts()), jako zwarta lista do porównania (jeden kurs = jeden wiersz).
 * Filtr języka kursu: przy każdym kursie najbliższy wolny termin w tym języku (terminy z karty kursu, to samo API).
 */
const KursListe = () => {
  const { language, t } = useLanguage();
  const tr = (o: Record<string, string>) => o[language] ?? o.de;
  // Lista zawsze zaczyna od „Alle Sprachen”: język kursu z flag w hero (sessionStorage) niczego tu sam nie zaznacza.
  // Wybór na tej stronie działa do jej opuszczenia.
  const [sprache, setSprache] = useState<CourseLanguage | "alle">("alle");

  const { data, isLoading } = useQuery({ queryKey: ["products", "alle"], queryFn: async () => (await getProducts()).products });
  const kurse = useMemo(() => (data ?? []).filter((p) => p.status !== "draft").sort((a, b) => Number(!a.nextDate) - Number(!b.nextDate) || a.order - b.order), [data]);
  const details = useQueries({
    queries: kurse.filter((p) => p.type === "normal").map((p) => ({ queryKey: ["product", p.slug], queryFn: () => getProductBySlug(p.slug), staleTime: 120000 })),
  });
  const orte: Record<string, ProductLocation[]> = {};
  details.forEach((q) => { if (q.data) orte[q.data.product.slug] = q.data.locations; });

  const sprachen = COURSE_LANGUAGES.filter((s) => kurse.some((p) => p.languages?.includes(s)));
  const gewaehlt = sprache !== "alle" && !sprachen.includes(sprache) ? "alle" : sprache;
  const geld = geldFormat(language);
  const datum = datumFormat(language);

  return (
    <div className="stp kursseite kurseseite">
      <Seo title={LISTE.title} description={LISTE.description} url={`${SITE_URL}${LISTE.path}`} image={`${SITE_URL}/og-image.jpg`} jsonLd={listeJsonLd()} />
      <Kopf />
      <main id="inhalt" className="strecke">
        <section className="kl kz" id="top">
          <div className="kz-kopf">
            <div>
              <h1>{t("products.title")}</h1>
              <p className="kz-lead">{t("products.subtitle")} {(isLoading || sprachen.length > 1) && tr(KURSSEITE.listeText)}</p>
            </div>
            {(isLoading || sprachen.length > 1) && (
              <form className="kz-filter" onSubmit={(e) => e.preventDefault()}>
                <fieldset className="kauf-feld">
                  <legend>{t("products.courseLanguage")}</legend>
                  {/* Same flagi (jak w hero), nazwa języka w title i w tekście dla czytników; pod spodem linia z wybranym językiem */}
                  <div className="chips kz-flaggen">
                    <label className="chip kz-alle"><input type="radio" name="klsprache" value="alle" checked={gewaehlt === "alle"} onChange={() => setSprache("alle")} /><span>{tr(KURSSEITE.alleSprachen)}</span></label>
                    {sprachen.map((s) => (
                      <label className="kz-flagge" key={s} title={ENDONYM[s]}>
                        <input type="radio" name="klsprache" value={s} aria-label={ENDONYM[s]} checked={gewaehlt === s} onChange={() => setSprache(s)} />
                        <i className={`fl fl-${s}`} aria-hidden="true" />
                        <span className="kz-fl-name" lang={s}>{ENDONYM[s]}</span>
                      </label>
                    ))}
                  </div>
                  <p className="kz-gewaehlt" aria-live="polite">
                    {gewaehlt !== "alle" && <>{tr(HERO.kurssprache)} <strong lang={gewaehlt}>{ENDONYM[gewaehlt]}</strong></>}
                  </p>
                </fieldset>
              </form>
            )}
          </div>
          <ul className="kz-liste blatt" aria-busy={isLoading}>
            {isLoading && <li className="kurse-laden">{tr(KTX.laden)}</li>}
            {kurse.map((p, i) => (
              <KursZeile key={p._id} p={p} haupt={i === 0 && !!p.nextDate} sprache={gewaehlt} orte={orte[p.slug]} geld={geld} datum={datum} />
            ))}
          </ul>
        </section>
      </main>
      <Fuss />
    </div>
  );
};

const KursZeile = ({ p, haupt, sprache, orte, geld, datum }: {
  p: Product; haupt: boolean; sprache: CourseLanguage | "alle"; orte?: ProductLocation[];
  geld: (v: number) => string; datum: (s: string) => string;
}) => {
  const { language, t } = useLanguage();
  const tr = (o: Record<string, string>) => o[language] ?? o.de;
  const seo = kursSeo(p.slug);
  const bild = seo ? BILD[seo.bild] : null;
  const titel = localize(p.title, language);
  const ziel = `/schulungen/${p.slug}`;
  const promo = p.isPromoActive && p.promoPrice != null;
  const termin = naechsterTermin(p, orte, sprache);
  const passt = sprache === "alle" || (p.languages ?? []).includes(sprache);

  const punkte = localizeList(p.benefits, language).filter(Boolean).slice(0, 4);

  // Jeden kurs to jeden wiersz: grafika, nazwa z opisem, czas i języki, najbliższy termin, cena, przycisk.
  // Punkty kursu i oznaczenie teorii online stoją w drugiej linii wiersza (układ w kurse-uklad.css).
  return (
    <li className={`kz-kurs${haupt ? " kz-haupt" : ""}${passt ? "" : " kz-aus"}`}>
      {bild
        ? <img className="kz-bild" src={bild.src} srcSet={bild.srcSet} sizes={bild.srcSet ? "(max-width: 860px) 30vw, 130px" : undefined} alt={tr(bild.alt)} width={bild.w} height={bild.h} loading="lazy" decoding="async" />
        : p.thumbnailUrl ? <img className="kz-bild kz-foto" src={p.thumbnailUrl} alt="" loading="lazy" decoding="async" /> : <span className="kz-bild" aria-hidden="true" />}
      <div className="kz-text">
        <h2><Link to={ziel}>{titel}</Link></h2>
        <p>{localize(p.shortDescription, language).replace(/\*\*([^*]+)\*\*/g, "$1")}</p>
      </div>
      <dl className="kz-daten">
        {p.durationDays ? <div><dt>{tr(KURSSEITE.dauer)}</dt><dd>{fill(tr(p.durationDays === 1 ? KURSSEITE.tag : KURSSEITE.tage), { n: p.durationDays })}</dd></div> : null}
        {(p.languages ?? []).length > 0 && (
          <div className="kz-sprachen"><dt>{tr(KURSSEITE.sprachen)}</dt><dd>{(p.languages ?? []).map((s, i) => <span key={s}>{i > 0 && ", "}<span lang={s}>{ENDONYM[s]}</span></span>)}</dd></div>
        )}
      </dl>
      {p.type === "online"
        ? <p className="kz-termin"><strong className="kz-datum">{t("products.onlineAnytime")}</strong></p>
        : termin
          ? <p className="kz-termin"><span className="kz-label">{tr(KTX.naechster)}</span><strong className="kz-datum">{datum(termin.date.startDate)}</strong><span className="kz-frei">{freiText(t, termin.date.availableSpots) ? fill(tr(KURSSEITE.frei), { frei: freiText(t, termin.date.availableSpots), ort: termin.location.place || termin.location.city }) : termin.location.place || termin.location.city}</span></p>
          : <p className="kz-termin"><span className="kz-label">{tr(KTX.termine)}</span><strong className="kz-datum">{sprache !== "alle" && orte ? tr(KURSSEITE.keinTermin) : tr(KTX.aufAnfrage)}</strong></p>}
      <p className="kz-preis">{promo && <s>{geld(grossOf(p.price))}</s>}<strong>{geld(grossOf(currentPrice(p)))}</strong><span>{t("products.perPersonGross")}</span></p>
      <Link className={`knopf ${haupt ? "knopf-signal" : "knopf-dunkel"}`} to={ziel} aria-label={`${p.nextDate ? tr(KTX.terminKurs) : tr(KTX.anfragen)}: ${titel}`}>
        {p.nextDate ? tr(KTX.terminKurs) : tr(KTX.anfragen)}
      </Link>
      {punkte.length > 0 && (
        <ul className="kz-punkte">{punkte.map((b, i) => <li key={i}>{b.replace(/\*\*([^*]+)\*\*/g, "$1")}</li>)}</ul>
      )}
      <OnlineBand product={p} className="kz-online" />
    </li>
  );
};

export default KursListe;
