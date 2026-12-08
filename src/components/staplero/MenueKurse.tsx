import { useMemo, useSyncExternalStore } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { getProducts } from "@/api/product.api";
import { KOPF, KURSSEITE, fill } from "@/i18n/startseite.i18n";
import { MENUE_KURSE as MK } from "@/i18n/menue.i18n";
import { KURSE as SEO_KURSE, kursSeo } from "@/seo/kurse.seo";
import { localize, type Product } from "@/types/product.types";
import "@/styles/staplero/menue-kurse.css";
import UploadBild from "@/components/UploadBild";

/** Ten sam klucz i to samo zapytanie co lista /schulungen (KursListe.tsx), więc dane są wspólne w pamięci podręcznej */
export const KURSE_QUERY = { queryKey: ["products", "alle"], queryFn: async () => (await getProducts()).products } as const;

/** Ile kursów widać w menu, zanim pojawi się „Alle … Kurse und Termine” */
const LIMIT = { hoch: 4, niedrig: 3 };

/** Miniatury wózków z listy kursów (te same rendery, zmniejszone do 176x120) według rodzaju kursu z kurse.seo.ts */
const MINI: Record<"front" | "reach" | "duo", string> = {
  front: "/img/start/menue-front.webp",
  reach: "/img/start/menue-reach.webp",
  duo: "/img/start/menue-duo.webp",
};

/** Krótkie nazwy dla znanych kursów, zanim przyjdą dane z API (ten sam tekst co dotąd w menu) */
const ERSATZ: Record<string, Record<string, string>> = {
  "staplerschein-stufe-1-theorie-praxis": KOPF.stufe1,
  "stufe2-schubmaststapler": KOPF.stufe2,
  "staplero-kombipro": KOPF.kombi,
};

/** Nazwa do menu z tytułu kursu w API: bez dopisków w nawiasach i bez części po dwukropku */
const kurzName = (titel: string) =>
  titel.replace(/\s*\([^)]*\)/g, "").split(": ")[0].replace(/\s+,/g, ",").trim() || titel;

/** Telefon albo niski ekran komputera (np. 1024x768): 3 kursy, żeby menu mieściło się bez przewijania. Wysoki ekran: 4.
 *  Na telefonie tytuły grup są ukryte (CSS), więc tam nie zabierają miejsca kursu. */
const HOCH = "(min-width: 861px) and (min-height: 860px)";
const TELEFON = "(max-width: 860px)";
const abonniere = (cb: () => void) => {
  const m = [matchMedia(HOCH), matchMedia(TELEFON)];
  m.forEach((q) => q.addEventListener("change", cb));
  return () => m.forEach((q) => q.removeEventListener("change", cb));
};
const ekran = () => (matchMedia(TELEFON).matches ? "telefon" : matchMedia(HOCH).matches ? "hoch" : "niedrig");

const LOCALE: Record<string, string> = { de: "de-DE", en: "en-GB", pl: "pl-PL", uk: "uk-UA" };
const datum = (l: string, s: string) => new Date(s).toLocaleDateString(LOCALE[l] ?? "de-DE", { weekday: "short", day: "numeric", month: "short" });

interface Zeile {
  slug: string;
  name: string;
  online: boolean;
  tage?: number | null;
  zugangTage?: number | null;
  mitOnline: boolean;
  termin?: string | null;
  bild?: string;
  foto?: string;
  geladen: boolean;
}

const ausProdukt = (p: Product, l: string): Zeile => {
  const seo = kursSeo(p.slug);
  return {
    slug: p.slug,
    name: kurzName(localize(p.title, l)),
    online: p.type === "online",
    tage: p.durationDays,
    zugangTage: p.onlineAccessDays,
    mitOnline: p.type !== "online" && !!p.includesOnlineAccess,
    termin: p.nextDate?.startDate ?? null,
    bild: seo ? MINI[seo.bild] : undefined,
    foto: seo ? undefined : p.thumbnailUrl,
    geladen: true,
  };
};

/**
 * Kursy w menu pod „Kurse und Termine”: lista z API (to samo źródło co /schulungen), pobierana leniwie
 * dopiero przy pierwszym otwarciu menu (aktiv). Do tego czasu stoją znane kursy z kurse.seo.ts bez szczegółów.
 * Przy wielu kursach: najwyżej 4 pozycje na wysokim ekranie komputera i 3 na telefonie lub niskim ekranie, grupy „w hali” i „online”, gdy są oba rodzaje,
 * na końcu „Alle N Kurse und Termine”. Bez cen: porównanie cen zostaje na liście kursów.
 */
const MenueKurse = ({ aktiv, sprache, onClick }: { aktiv: boolean; sprache: string; onClick: () => void }) => {
  const tr = (o: Record<string, string>) => o[sprache] ?? o.de;
  const groesse = useSyncExternalStore(abonniere, ekran, () => "hoch" as const);
  const { data } = useQuery({ ...KURSE_QUERY, enabled: aktiv });

  const alle: Zeile[] = useMemo(() => {
    if (!data) return SEO_KURSE.map((k) => ({ slug: k.slug, name: tr(ERSATZ[k.slug] ?? { de: k.name }), online: false, mitOnline: false, bild: MINI[k.bild], geladen: false }));
    // Kolejność jak na liście kursów: najpierw kursy z terminem, potem według kolejności z panelu; kursy online na końcu
    return data.filter((p) => p.status !== "draft")
      .sort((a, b) => Number(a.type === "online") - Number(b.type === "online") || Number(!a.nextDate) - Number(!b.nextDate) || a.order - b.order)
      .map((p) => ausProdukt(p, sprache));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, sprache]);

  // Gdy są kursy online, jeden z nich zawsze ma miejsce w menu (inaczej grupa online nigdy by się nie pokazała).
  // Dwa tytuły grup zajmują miejsce jednego kursu, więc wtedy w menu jest o jeden kurs mniej.
  const halle = alle.filter((z) => !z.online);
  const online = alle.filter((z) => z.online);
  const limit = groesse === "hoch" ? LIMIT.hoch - (halle.length && online.length ? 1 : 0) : LIMIT.niedrig;
  const nHalle = Math.min(halle.length, limit - (online.length ? 1 : 0));
  const sichtbar = [...halle.slice(0, nHalle), ...online.slice(0, limit - nHalle)];
  const gruppen = [
    { id: "halle", titel: tr(MK.halle), zeilen: sichtbar.filter((z) => !z.online) },
    { id: "online", titel: tr(MK.online), zeilen: sichtbar.filter((z) => z.online) },
  ].filter((g) => g.zeilen.length > 0);
  const mitTiteln = gruppen.length > 1;
  const mehr = alle.length > sichtbar.length;

  return (
    <div className="mk" data-geladen={data ? "ja" : "nein"}>
      {gruppen.map((g) => (
        <div className="mk-gruppe" key={g.id}>
          {mitTiteln && <p className="mk-gtitel" id={`mk-${g.id}`}>{g.titel}</p>}
          <ul className="mk-liste" aria-label={mitTiteln ? undefined : tr(MK.liste)} aria-labelledby={mitTiteln ? `mk-${g.id}` : undefined}>
            {g.zeilen.map((z) => <KursZeile key={z.slug} z={z} tr={tr} sprache={sprache} aktiv={aktiv} onClick={onClick} />)}
          </ul>
        </div>
      ))}
      {mehr && (
        <Link className="mk-alle" to="/schulungen" onClick={onClick}>
          <span>{fill(tr(MK.alle), { n: alle.length })}</span>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
        </Link>
      )}
    </div>
  );
};

const KursZeile = ({ z, tr, sprache, aktiv, onClick }: {
  z: Zeile; tr: (o: Record<string, string>) => string; sprache: string; aktiv: boolean; onClick: () => void;
}) => {
  const dauer = z.tage ? fill(tr(z.tage === 1 ? KURSSEITE.tag : KURSSEITE.tage), { n: z.tage }) : null;
  const termin = z.online
    ? (z.zugangTage ? fill(tr(MK.zugang), { n: z.zugangTage }) : tr(MK.onlineKurs))
    : z.termin ? datum(sprache, z.termin) : tr(MK.anfrage);
  return (
    <li>
      <Link className="mk-kurs" to={`/schulungen/${z.slug}`} onClick={onClick}>
        <span className={`mk-bild${z.online ? " mk-bild-online" : ""}`} aria-hidden="true">
          {/* Obrazy dopiero po pierwszym otwarciu menu, żeby nie ładowały się razem ze stroną */}
          {aktiv && z.bild && <img src={z.bild} alt="" width={88} height={60} decoding="async" />}
          {aktiv && !z.bild && z.foto && <UploadBild url={z.foto} breiten={[320]} alt="" width={88} height={60} decoding="async" className="mk-foto" />}
          {!z.bild && !z.foto && (z.online ? <IconSchirm /> : <IconStapler />)}
        </span>
        <span className="mk-name">{z.name}</span>
        <span className="mk-daten">
          {z.geladen && dauer && <span className="mk-dauer">{dauer}</span>}
          {z.geladen && termin && (
            z.termin && !z.online
              ? <span className="mk-termin"><IconKalender />{fill(tr(MK.naechster), { datum: termin })}</span>
              : <span className="mk-termin mk-termin-leise">{termin}</span>
          )}
        </span>
        {z.geladen && z.mitOnline && <span className="mk-online"><IconSchirm />{tr(MK.mitOnline)}</span>}
      </Link>
    </li>
  );
};

const IconKalender = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="1.5" /><path d="M3.5 10h17M8 3v4M16 3v4" /></svg>
);
/** Neutralny znak kursu w hali, gdy kurs nie ma własnej grafiki ani zdjęcia */
const IconStapler = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 18V8h6l3 6v4M4 13h9" /><circle cx="7" cy="18.5" r="1.8" /><circle cx="13" cy="18.5" r="1.8" /><path d="M17 4v15h4" /></svg>
);
const IconSchirm = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="1.5" /><path d="M8 20h8M12 16v4" /></svg>
);

export default MenueKurse;
