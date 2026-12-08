import { useRef } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useLanguage } from "@/contexts/LanguageContext";
import { KURSE, fill } from "@/i18n/startseite.i18n";
import { getProducts } from "@/api/product.api";
import { Product, currentPrice, grossOf, localize } from "@/types/product.types";
import OnlineBand from "@/components/staplero/OnlineBand";
import { Wp } from "./Hero";
import { WischHinweis } from "./Sektionen";
import UploadBild from "@/components/UploadBild";

const B = "/img/start/";
const LOCALE: Record<string, string> = { de: "de-DE", en: "en-GB", pl: "pl-PL", uk: "uk-UA" };

/** Grafiki wózków z makiety (rendery) według rodzaju kursu; inne kursy pokazują miniaturę z panelu albo nic */
const bildFuer = (p: Product) => {
  if (p.slug.includes("kombi")) return { src: `${B}kurse-duo-750.webp`, srcSet: `${B}kurse-duo-240.webp 240w, ${B}kurse-duo-750.webp 750w, ${B}kurse-duo.webp 1500w`, w: 1500, h: 999, alt: KURSE.altDuo };
  if (p.slug.includes("schubmast") || p.slug.includes("stufe2")) return { src: `${B}reach-480.webp`, srcSet: `${B}reach-240.webp 240w, ${B}reach-480.webp 480w, ${B}reach.webp 900w`, w: 900, h: 847, alt: KURSE.altReach };
  if (p.slug.includes("stufe-1") || p.slug.includes("staplerschein")) return { src: `${B}front-480.webp`, srcSet: `${B}front-240.webp 240w, ${B}front-480.webp 480w, ${B}front.webp 1100w`, w: 1100, h: 614, alt: KURSE.altFront };
  return null;
};

/** **pogrubienie** z opisu w panelu: na liście zwykły tekst */
const klar = (s: string) => s.replace(/\*\*([^*]+)\*\*/g, "$1").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");

/**
 * Kursy i ceny z API (te same dane co na produkcji: getProducts({ featured: true })).
 * Kolejność: najpierw kurs z najbliższym terminem jako główny (Stufe 1), potem kursy z terminem, na końcu „auf Anfrage”.
 */
const Kurse = ({ onGeladen }: { onGeladen?: () => void }) => {
  const { language, t } = useLanguage();
  const tr = (o: Record<string, string>) => o[language] ?? o.de;
  const band = useRef<HTMLDivElement>(null);
  const { data, isLoading } = useQuery({
    queryKey: ["products", "featured"],
    queryFn: async () => { const r = await getProducts({ featured: true }); onGeladen?.(); return r.products; },
  });

  const geld = (v: number) => new Intl.NumberFormat(LOCALE[language] ?? "de-DE", { style: "currency", currency: "EUR" }).format(v);
  const datum = (s: string) => new Date(s).toLocaleDateString(LOCALE[language] ?? "de-DE", { weekday: "short", day: "numeric", month: "short" });

  const kurse = (data ?? []).filter((p) => p.status !== "draft");
  const mitTermin = kurse.filter((p) => p.type === "normal" && p.nextDate).sort((a, b) => a.order - b.order);
  const rest = kurse.filter((p) => !mitTermin.includes(p)).sort((a, b) => a.order - b.order);
  const liste = [...mitTermin, ...rest];

  return (
    <section className="kurse beton" id="kurse">
      <span id="pricing" className="anker-alt" aria-hidden="true" />
      <Wp x="58%" y="50%" /><Wp x="30%" y="100%" />
      <div className="kurse-kopf">
        <h2>{tr(KURSE.titel)}</h2>
        <p>{tr(KURSE.text)}</p>
      </div>
      <div className="blatt kurs-blatt" ref={band} aria-busy={isLoading}>
        {isLoading && <p className="kurse-laden">{tr(KURSE.laden)}</p>}
        {!isLoading && liste.length === 0 && <p className="kurse-laden">{t("pricing.comingSoon")}</p>}
        {liste.map((p, i) => {
          const bild = bildFuer(p);
          const promo = p.isPromoActive && p.promoPrice != null;
          const titel = localize(p.title, language);
          const ziel = `/schulungen/${p.slug}`;
          return (
            <article className={`kurs${i === 0 && p.nextDate ? " kurs-haupt" : ""}`} key={p._id}>
              {bild
                ? <img className="kurs-bild" src={bild.src} srcSet={bild.srcSet} sizes={bild.srcSet ? "(max-width: 860px) 200px, 330px" : undefined}
                    alt={tr(bild.alt)} width={bild.w} height={bild.h} loading="lazy" decoding="async" />
                : p.thumbnailUrl ? <UploadBild className="kurs-bild" url={p.thumbnailUrl} breiten={[320, 480, 640]} sizes="(max-width: 860px) 200px, 330px" alt="" loading="lazy" decoding="async" /> : <span className="kurs-bild" aria-hidden="true" />}
              <div className="kurs-text">
                <h3><Link to={ziel} className="kurs-titel">{titel}</Link></h3>
                <p>{klar(localize(p.shortDescription, language))}</p>
                <OnlineBand product={p} className="kurs-online" />
              </div>
              {p.type === "online"
                ? <p className="kurs-termin"><span>{t("products.onlineAnytime")}</span></p>
                : p.nextDate
                  ? <p className="kurs-termin"><span>{tr(KURSE.naechster)}</span><strong>{fill(tr(KURSE.inStadt), { datum: datum(p.nextDate.startDate), stadt: p.nextDate.city })}</strong></p>
                  : <p className="kurs-termin"><span>{tr(KURSE.termine)}</span><strong>{tr(KURSE.aufAnfrage)}</strong></p>}
              <p className="kurs-preis">
                {promo && <s>{geld(grossOf(p.price))}</s>}
                <strong>{geld(grossOf(currentPrice(p)))}</strong>
              </p>
              <Link className={`knopf ${p.nextDate ? "knopf-signal" : "knopf-dunkel"}`} to={ziel}
                aria-label={`${p.nextDate ? tr(KURSE.terminKurs) : tr(KURSE.anfragen)}: ${titel}`}>
                {p.nextDate ? tr(KURSE.terminKurs) : tr(KURSE.anfragen)}
              </Link>
            </article>
          );
        })}
      </div>
      <WischHinweis band={band} />
      <p className="kurse-fuss"><Link className="textlink" to="/schulungen">{tr(KURSE.alle)}</Link></p>
    </section>
  );
};

export default Kurse;
