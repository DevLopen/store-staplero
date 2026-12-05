import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQueries, useQuery } from "@tanstack/react-query";
import Kopf from "@/components/staplero/Kopf";
import Fuss from "@/components/staplero/Fuss";
import Seo from "@/components/Seo";
import OnlineBand from "@/components/staplero/OnlineBand";
import { ENDONYM, leseKurssprache } from "@/components/staplero/sprache";
import { useLanguage } from "@/contexts/LanguageContext";
import { KOPF, KURSE as KTX, KURSSEITE, fill } from "@/i18n/startseite.i18n";
import { getProductBySlug, getProducts } from "@/api/product.api";
import { COURSE_LANGUAGES, CourseLanguage, Product, ProductLocation, currentPrice, grossOf, localize, localizeList } from "@/types/product.types";
import { LISTE, SITE_URL, kursSeo, listeJsonLd } from "@/seo/kurse.seo";
import { BILD, geldFormat, datumFormat, naechsterTermin, freiText } from "./kursDaten";
import "@/styles/staplero/makieta-kurs.css";

/**
 * /schulungen: wszystkie kursy z API (jak produkcja: getProducts()), w układzie makiety kurse.html.
 * Filtr języka kursu: przy każdym kursie najbliższy wolny termin w tym języku (terminy z karty kursu, to samo API).
 */
const KursListe = () => {
  const { language, t } = useLanguage();
  const tr = (o: Record<string, string>) => o[language] ?? o.de;
  const [sprache, setSprache] = useState<CourseLanguage | "alle">(() => leseKurssprache() ?? "alle");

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
        <section className="kl" id="top">
          <div className="kl-kopf">
            <h1>{t("products.title")}</h1>
            <p className="gross">{t("products.subtitle")} {(isLoading || sprachen.length > 1) && tr(KURSSEITE.listeText)}</p>
          </div>
          {(isLoading || sprachen.length > 1) && (
            <form className="kl-filter" onSubmit={(e) => e.preventDefault()}>
              <fieldset className="kauf-feld">
                <legend>{t("products.courseLanguage")}</legend>
                <div className="chips">
                  <label className="chip"><input type="radio" name="klsprache" value="alle" checked={gewaehlt === "alle"} onChange={() => setSprache("alle")} /><span>{t("products.filterAll")}</span></label>
                  {sprachen.map((s) => (
                    <label className="chip" key={s}>
                      <input type="radio" name="klsprache" value={s} checked={gewaehlt === s} onChange={() => setSprache(s)} />
                      <span lang={s}><i className={`sw-fl fl-${s}`} aria-hidden="true" />{ENDONYM[s]}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            </form>
          )}
          <ul className="kl-liste blatt" aria-busy={isLoading}>
            {isLoading && <li className="kl-kurs kurse-laden">{tr(KTX.laden)}</li>}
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

  return (
    <li className={`kl-kurs${haupt ? " kl-haupt" : ""}${passt ? "" : " kl-aus"}`}>
      {bild
        ? <img className="kl-bild" src={bild.src} srcSet={bild.srcSet} sizes={bild.srcSet ? "(max-width: 860px) 70vw, 20vw" : undefined} alt={tr(bild.alt)} width={bild.w} height={bild.h} loading="lazy" decoding="async" />
        : p.thumbnailUrl ? <img className="kl-bild" src={p.thumbnailUrl} alt="" loading="lazy" decoding="async" /> : <span className="kl-bild" aria-hidden="true" />}
      <div className="kl-text">
        <h2><Link to={ziel}>{titel}</Link></h2>
        <p>{localize(p.shortDescription, language).replace(/\*\*([^*]+)\*\*/g, "$1")}</p>
        {localizeList(p.benefits, language).filter(Boolean).length > 0 && (
          <ul className="kl-punkte">{localizeList(p.benefits, language).filter(Boolean).slice(0, 4).map((b, i) => <li key={i}>{b.replace(/\*\*([^*]+)\*\*/g, "$1")}</li>)}</ul>
        )}
      </div>
      <dl className="kl-daten">
        {p.durationDays ? <div><dt>{tr(KURSSEITE.dauer)}</dt><dd>{fill(tr(p.durationDays === 1 ? KURSSEITE.tag : KURSSEITE.tage), { n: p.durationDays })}</dd></div> : null}
        {(p.languages ?? []).length > 0 && (
          <div><dt>{tr(KURSSEITE.sprachen)}</dt><dd>{(p.languages ?? []).map((s, i) => <span key={s}>{i > 0 && ", "}<span lang={s}>{ENDONYM[s]}</span></span>)}</dd></div>
        )}
      </dl>
      {p.type === "online"
        ? <p className="kl-termin"><strong className="kl-datum">{t("products.onlineAnytime")}</strong></p>
        : termin
          ? <p className="kl-termin"><span className="kl-label">{tr(KTX.naechster)}</span><strong className="kl-datum">{datum(termin.date.startDate)}</strong><span className="kl-frei">{freiText(t, termin.date.availableSpots) ? fill(tr(KURSSEITE.frei), { frei: freiText(t, termin.date.availableSpots), ort: termin.location.place || termin.location.city }) : termin.location.place || termin.location.city}</span></p>
          : <p className="kl-termin"><span className="kl-label">{tr(KTX.termine)}</span><strong className="kl-datum">{sprache !== "alle" && orte ? tr(KURSSEITE.keinTermin) : tr(KTX.aufAnfrage)}</strong></p>}
      <p className="kl-preis">{promo && <s>{geld(grossOf(p.price))}</s>}<strong>{geld(grossOf(currentPrice(p)))}</strong><span>{t("products.perPersonGross")}</span></p>
      <OnlineBand product={p} className="kl-online" />
      <Link className={`knopf ${haupt ? "knopf-signal" : "knopf-dunkel"}`} to={ziel} aria-label={`${p.nextDate ? tr(KOPF.termin) : tr(KTX.anfragen)}: ${titel}`}>
        {p.nextDate ? tr(KOPF.termin) : tr(KTX.anfragen)}
      </Link>
    </li>
  );
};

export default KursListe;
