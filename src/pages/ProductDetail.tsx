import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import {
  Loader2, MapPin, CalendarDays, Clock, CreditCard, Award,
  CheckCircle, ArrowLeft, Check, BellRing, Mail, Plus, Minus, ChevronDown, ShieldCheck, MonitorPlay,
} from "lucide-react";
import RichText, { renderInline } from "@/components/RichText";
import Seo from "@/components/Seo";
import OnlineBand from "@/components/staplero/OnlineBand";
import KursspracheWahl from "@/components/staplero/KursspracheWahl";
import { ENDONYM } from "@/components/staplero/sprache";
import { FAQ, FRAGEN, KURSSEITE, fill } from "@/i18n/startseite.i18n";
import { SITE_URL, kursJsonLd, kursSeo, kursUrl } from "@/seo/kurse.seo";
import { BILD, geldFormat } from "@/pages/kurse/kursDaten";
import "@/styles/staplero/makieta-kurs.css";
import "@/styles/staplero/kurse-uklad.css";
import { Blob } from "@/components/SectionDecor";
import CourseLanguageFlags from "@/components/CourseLanguageFlags";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/contexts/LanguageContext";
import { getProductBySlug, createNotifyRequest } from "@/api/product.api";
import { cn } from "@/lib/utils";
import {
  Product, ProductLocation, ProductLocationDate, CourseLanguage, COURSE_LANGUAGES,
  localize, localizeList, currentPrice, formatCourseDate, grossOf, formatEuro,
} from "@/types/product.types";
import UploadBild from "@/components/UploadBild";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_ADDITIONAL_PARTICIPANTS = 5;
// Kurs online: maks. tyle dostępów w jednym zamówieniu (decyzja właściciela, jak w kursie praktycznym)
const MAX_ONLINE_QUANTITY = 6;
/** Kod pod flagą; Ukraina jako UA, żeby nie myliło się z Wielką Brytanią */
const LANGUAGE_CODE_LABEL: Record<CourseLanguage, string> = {
  de: "DE", en: "EN", pl: "PL", uk: "UA", ru: "RU", ro: "RO",
};
/** Ile terminów widać od razu, reszta pod „Alle Termine anzeigen” */
const INITIAL_DATES = 5;

interface DateOption {
  date: ProductLocationDate;
  location: ProductLocation;
}

/**
 * Lokalizacja w panelu to wariant kursu (np. „Berlin (auf Polnisch) Stufe 1 …”), a kilka wariantów
 * dzieli ten sam adres. Klientowi pokazujemy miejsce: krótką nazwę z API i adres, pogrupowane po adresie.
 */
const placeOf = (l: ProductLocation) => l.place || l.city;
const placeKey = (l: ProductLocation) => (l.address || placeOf(l)).trim().toLowerCase();

const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

interface NotifyFormProps {
  slug: string;
  locationId?: string;
  locationCity?: string;
}

const NotifyForm = ({ slug, locationId, locationCity }: NotifyFormProps) => {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDone, setIsDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!EMAIL_REGEX.test(email)) {
      toast({
        title: t("common.error"),
        description: t("products.notifyInvalidEmail"),
        variant: "destructive",
      });
      return;
    }
    setIsSubmitting(true);
    try {
      await createNotifyRequest(slug, { email, locationId, locationCity });
      setIsDone(true);
    } catch (err: any) {
      toast({
        title: t("common.error"),
        description: err.message || t("products.notifyError"),
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isDone) {
    return (
      <div className="flex items-center gap-2 text-sm text-success bg-success/10 rounded-lg p-4">
        <CheckCircle className="w-4 h-4 shrink-0" />
        <span>{t("products.notifySuccess")}</span>
      </div>
    );
  }

  return (
    <div className="p-4 rounded-lg bg-muted/70">
      <div className="flex items-center gap-2 mb-1">
        <BellRing className="w-4 h-4 text-primary" />
        <p className="font-medium text-foreground text-sm">{t("products.notifyTitle")}</p>
      </div>
      <p className="text-xs text-muted-foreground mb-3">{t("products.notifyDesc")}</p>
      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t("products.notifyPlaceholder")}
            className="pl-9 h-11"
            required
          />
        </div>
        <Button type="submit" variant="outline" className="bg-background h-11" disabled={isSubmitting}>
          {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : t("products.notifyButton")}
        </Button>
      </form>
    </div>
  );
};

/** Opis kursu: na start kilka linijek, reszta po kliknięciu „Mehr lesen” */
const ExpandableText = ({ text, expanded, onToggle }: { text: string; expanded: boolean; onToggle: () => void }) => {
  const { t } = useLanguage();
  const ref = useRef<HTMLDivElement>(null);
  const [overflows, setOverflows] = useState(false);

  useLayoutEffect(() => {
    const el = ref.current;
    if (el && !expanded) setOverflows(el.scrollHeight > el.clientHeight + 1);
  }, [text, expanded]);

  return (
    <div>
      <div ref={ref} className={cn("text-muted-foreground", !expanded && "max-h-36 overflow-hidden [mask-image:linear-gradient(to_bottom,black_60%,transparent)]")}>
        <RichText text={text} />
      </div>
      {(overflows || expanded) && (
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          className="mt-1 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary hover:underline"
        >
          {expanded ? t("products.readLess") : t("products.readMore")}
          <ChevronDown className={cn("w-4 h-4 transition-transform", expanded && "rotate-180")} />
        </button>
      )}
    </div>
  );
};

/** Zakładka lokalizacji, pokazywana tylko gdy kurs ma więcej niż jedno miasto */
const LocationTab = ({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={active}
    className={cn(
      "-mb-px border-b-2 px-1 pb-1.5 text-sm font-medium transition-colors",
      active ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
    )}
  >
    {children}
  </button>
);

/**
 * Pasek z ceną i przyciskiem na dole ekranu. Na telefonie, gdy jest widoczny, belka „Menü / Anrufen” chowa się
 * (dwa paski naraz zasłaniały za dużo ekranu). W pasku tylko cena i przycisk zakupu (właściciel, 7.12.2026);
 * menu jest w górnym nagłówku tej strony (Kopf menueOben), a po przewinięciu w górę wraca też dolna belka.
 * Klasy na <html>, wygląd w kurse-uklad.css.
 */
const PfeilRunter = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v15M6 13l6 6 6-6" /></svg>
);

/** Kotwica do sekcji: płynnie (bez animacji przy ograniczonym ruchu), potem fokus na nagłówku sekcji */
const zuSektion = (e: React.MouseEvent<HTMLAnchorElement>) => {
  const id = e.currentTarget.getAttribute("href")?.slice(1);
  const ziel = id ? document.getElementById(id) : null;
  if (!ziel) return;
  e.preventDefault();
  const ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;
  ziel.scrollIntoView({ behavior: ruhig ? "auto" : "smooth", block: "start" });
  ziel.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
  history.replaceState(null, "", `#${id}`);
};

const KaufLeiste = ({ children }: { children: React.ReactNode }) => {
  useEffect(() => {
    const html = document.documentElement;
    html.classList.add("stp-kaufleiste");
    let letzte = window.scrollY;
    let anker = letzte;
    const f = () => {
      const y = window.scrollY;
      if (y > letzte) { anker = y; html.classList.remove("stp-leiste-zeigen"); }
      else if (anker - y > 48) html.classList.add("stp-leiste-zeigen");
      letzte = y;
    };
    window.addEventListener("scroll", f, { passive: true });
    return () => {
      window.removeEventListener("scroll", f);
      html.classList.remove("stp-kaufleiste", "stp-leiste-zeigen");
    };
  }, []);
  return (
    <div className="kauf-leiste">
      {children}
    </div>
  );
};

const ProductDetail = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { language, t } = useLanguage();

  const [product, setProduct] = useState<Product | null>(null);
  const [locations, setLocations] = useState<ProductLocation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selected, setSelected] = useState<DateOption | null>(null);
  const [locationFilter, setLocationFilter] = useState<string>("all");
  const [languageFilter, setLanguageFilter] = useState<CourseLanguage | "all">("all");
  const [showAllDates, setShowAllDates] = useState(false);
  const [showNotify, setShowNotify] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [participantCount, setParticipantCount] = useState(1);
  const [descriptionOpen, setDescriptionOpen] = useState(false);

  // Pasek z przyciskiem na dole ekranu (mobile) chowa się, gdy główny przycisk jest widoczny
  const ctaRef = useRef<HTMLDivElement>(null);
  const [ctaVisible, setCtaVisible] = useState(true);

  useEffect(() => {
    if (!slug) return;
    let cancelled = false;
    setIsLoading(true);
    getProductBySlug(slug)
      .then((data) => {
        if (cancelled) return;
        setProduct(data.product);
        setLocations(data.locations);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || "Kurs nicht gefunden");
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  useEffect(() => {
    const el = ctaRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => setCtaVisible(entry.isIntersecting));
    observer.observe(el);
    return () => observer.disconnect();
  }, [product, isLoading]);

  const showStickyBar = !!product && !ctaVisible;
  useEffect(() => {
    // Czat (prawy dolny róg) przesuwa się nad pasek, żeby go nie zasłaniał
    document.documentElement.style.setProperty("--cta-bar-h", showStickyBar ? "4.5rem" : "0px");
    return () => {
      document.documentElement.style.removeProperty("--cta-bar-h");
    };
  }, [showStickyBar]);

  // Wszystkie przyszłe terminy ze wszystkich lokalizacji, od najbliższego
  const allDates = useMemo<DateOption[]>(() => {
    const today = localToday();
    return locations
      .flatMap((location) =>
        location.dates
          .filter((date) => (date.endDate || date.startDate) >= today)
          .map((date) => ({ date, location }))
      )
      // Najpierw terminy z wolnymi miejscami, wyprzedane na końcu, w obu grupach od najbliższego
      .sort(
        (a, b) =>
          Number(a.date.availableSpots === 0) - Number(b.date.availableSpots === 0) ||
          a.date.startDate.localeCompare(b.date.startDate)
      );
  }, [locations]);

  const availableLanguages = useMemo(
    () => COURSE_LANGUAGES.filter((code) => allDates.some(({ date }) => date.languages?.includes(code))),
    [allDates]
  );

  // Filtr języka terminów startuje od „Alle”: język kursu z flag w hero (sessionStorage) niczego tu sam nie zaznacza (właściciel, 7.12.2026)

  // Telefon: przycisk czatu chowa się, gdy lista terminów jest na ekranie (zasłaniał miejsca i języki); klasa na <html>, wygląd w kurse-uklad.css
  useEffect(() => {
    const html = document.documentElement;
    const liste = document.getElementById("booking-dates");
    if (!liste || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver((e) => html.classList.toggle("stp-termine-sichtbar", e[0].isIntersecting), { rootMargin: "0px 0px -80px 0px" });
    io.observe(liste);
    return () => { io.disconnect(); html.classList.remove("stp-termine-sichtbar"); };
  }, [isLoading, product?._id]);

  const filteredDates = allDates.filter(
    ({ date, location }) =>
      (locationFilter === "all" || placeKey(location) === locationFilter) &&
      (languageFilter === "all" || date.languages?.includes(languageFilter))
  );

  // Wybrany termin znika z listy po zmianie filtra, więc wybór też się kasuje
  useEffect(() => {
    if (selected && !filteredDates.some(({ date }) => date.id === selected.date.id)) setSelected(null);
  }, [filteredDates, selected]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <Navbar />
        {/* Bez stopki w czasie ładowania: inaczej stopka widoczna na ekranie przesuwa się po wczytaniu kursu (CLS) */}
        <main className="flex-1 flex items-center justify-center pt-24 min-h-[120vh]">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </main>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <Navbar />
        <main className="flex-1 flex flex-col items-center justify-center pt-24 gap-4 text-center px-4">
          <p className="text-muted-foreground">{error || "Dieser Kurs existiert nicht (mehr)."}</p>
          <Link to="/schulungen">
            <Button variant="outline">
              <ArrowLeft className="w-4 h-4 mr-2" />
              {t("products.backToList") || "Zurück zur Übersicht"}
            </Button>
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  const isOnline = product.type === "online";
  const title = localize(product.title, language);
  const description = localize(product.description, language);
  const shortDescription = localize(product.shortDescription, language);
  const benefits = localizeList(product.benefits, language).filter(Boolean);

  const netPrice = currentPrice(product);
  const grossPrice = grossOf(netPrice);
  const hasPromo = product.isPromoActive && product.promoPrice != null;

  const bookableDates = allDates.filter(({ date }) => date.availableSpots > 0);
  const visibleDates = showAllDates ? filteredDates : filteredDates.slice(0, INITIAL_DATES);
  // Przy jednej lokalizacji miasto nic nie mówi klientowi, więc go nie pokazujemy
  const places = locations
    .map((l) => ({ key: placeKey(l), name: placeOf(l), address: l.address }))
    .filter((p, i, all) => all.findIndex((q) => q.key === p.key) === i);
  const multiplePlaces = places.length > 1;
  const filterPlace = places.find((p) => p.key === locationFilter);

  // Maksymalna liczba uczestników łącznie: mniejsza z (1 + limit 5) i (dostępnych miejsc)
  // Kurs online: limit 6 dostępów (backend sprawdza to samo)
  const maxTotalParticipants = isOnline
    ? MAX_ONLINE_QUANTITY
    : selected
      ? Math.max(1, Math.min(1 + MAX_ADDITIONAL_PARTICIPANTS, selected.date.availableSpots))
      : 1;
  const total = Math.round(grossPrice * participantCount * 100) / 100;

  const handleDateSelect = (option: DateOption) => {
    if (option.date.availableSpots === 0) return;
    setSelected(option);
    setParticipantCount(1);
  };

  const openCourseInfo = () => {
    setDescriptionOpen(true);
    document.getElementById("kursinfo")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const scrollToDates = () => {
    document.getElementById("booking-dates")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleOnlineCheckout = () => {
    setIsProcessing(true);
    navigate("/checkout", {
      state: {
        type: "online",
        productId: product._id,
        courseId: product.courseId,
        courseName: title,
        price: total,
        unitPrice: grossPrice,
        netPrice,
        quantity: participantCount,
      },
    });
  };

  const handlePracticalCheckout = () => {
    if (!selected) {
      toast({
        title: t("common.error") || "Fehler",
        description: t("practical.selectDateWarn"),
        variant: "destructive",
      });
      scrollToDates();
      return;
    }

    const { location, date } = selected;
    setIsProcessing(true);
    navigate("/checkout", {
      state: {
        type: "practical",
        productId: product._id,
        courseName: title,
        includesOnlineAccess: !!product.includesOnlineAccess,
        price: total,
        // Tylko do podsumowania kasy (nie idzie do /checkout/create-session): języki terminu,
        // a gdy klient wybrał język w filtrze, ten jeden język
        courseLanguages:
          languageFilter !== "all" && date.languages?.includes(languageFilter) ? [languageFilter] : date.languages ?? [],
        practicalCourse: {
          locationId: location._id,
          locationName: location.city,
          locationAddress: location.address,
          dateId: date.id,
          startDate: date.startDate,
          endDate: date.endDate,
          time: date.time,
          availableSpots: date.availableSpots,
          basePrice: netPrice,
          price: total,
          participantCount,
        },
      },
    });
  };

  const spotsLabel = (spots: number) =>
    spots === 0
      ? t("products.soldOut")
      : (spots < 5 ? t("products.fewSpots") : t("products.spotsLeft")).replace("{n}", String(spots));

  const geld = geldFormat(language);
  const tr = (o: Record<string, string>) => o[language] ?? o.de;
  const seo = kursSeo(product.slug);
  const bild = seo ? BILD[seo.bild] : null;
  const ort = !isOnline && locations.length > 0 ? (multiplePlaces ? places.map((p) => p.name).join(", ") : places[0].address || places[0].name) : null;
  const faq = [1, 2, 12, 3].map((i) => FAQ[i]);
  // Języki kursu jak na liście kursów (pole kursu), bez niego języki z terminów
  const kursSprachen = product.languages?.length ? product.languages : availableLanguages;

  return (
    <div className="stp kursseite">
      {seo && <Seo title={seo.title} description={seo.description} url={kursUrl(seo.slug)} image={`${SITE_URL}/og-image.jpg`} jsonLd={kursJsonLd(seo, {
        preis: grossPrice,
        sprachen: availableLanguages,
        termine: allDates.filter(({ date }) => date.availableSpots > 0).map(({ date }) => ({ startDate: date.startDate, endDate: date.endDate, languages: date.languages })),
      })} />}
      <Navbar cta={false} menueOben />
      <main id="inhalt" className="strecke">
        {/* Karta kursu jak karta produktu: z lewej treść (nagłówek, zdjęcie, co zawiera, opis, pytania),
            z prawej blok zakupu, który na komputerze stoi w miejscu przy przewijaniu. Na telefonie blok zakupu zaraz po nagłówku. */}
        <section className="karte kp" id="top">
          <div className="kp-kopf">
            <p className="zurueck"><Link to="/schulungen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H5M11 6l-6 6 6 6" /></svg>{t("products.backToList")}</Link></p>
            <h1>{title}</h1>
            {shortDescription && <p className="gross kp-lead">{renderInline(shortDescription)}</p>}
            <div className="kp-fakten">
              <OnlineBand product={product} className="kp-online" />
              {(product.durationDays || kursSprachen.length > 0) && (
                <dl className="kp-daten">
                  {product.durationDays ? <div><dt>{tr(KURSSEITE.dauer)}</dt><dd>{fill(tr(product.durationDays === 1 ? KURSSEITE.tag : KURSSEITE.tage), { n: product.durationDays })}</dd></div> : null}
                  {kursSprachen.length > 0 && (
                    <div><dt>{tr(KURSSEITE.sprachen)}</dt><dd>{kursSprachen.map((l, i) => <span key={l}>{i > 0 && ", "}<span lang={l}>{ENDONYM[l]}</span></span>)}</dd></div>
                  )}
                </dl>
              )}
            </div>
            {/* Kotwice do szczegółów niżej na stronie (nie każdy wie, że opis i pytania są pod blokiem zakupu) */}
            <p className="kp-sprung">
              {(benefits.length > 0 || description) && (
                <a href={benefits.length > 0 ? "#enthalten" : "#kursinfo"} onClick={zuSektion}><PfeilRunter />{tr(KURSSEITE.zumKurs)}</a>
              )}
              <a href="#fragen" onClick={zuSektion}><PfeilRunter />{tr(FRAGEN.titel)}</a>
            </p>
          </div>

          <div className="kauf blatt" id="kauf">
            <div className="kauf-kopf">
              <p className="kauf-preis">
                {hasPromo && <s>{geld(grossOf(product.price))}</s>}
                <strong>{geld(grossPrice)}</strong>
                <span>{product.priceUnit === "monthly" ? t("pricing.perMonth") : t("products.perPersonGross")} · {t("practical.courseNet") || "Netto"} {geld(netPrice)}</span>
              </p>
            </div>

            {!isOnline && (
              <section id="booking-dates" className="kauf-termine">
                <div className="kauf-titelzeile">
                  <h2 className="kauf-titel" id="kauf-titel">{t("products.datesTitle")}</h2>
                  {ort && <p className="kauf-ort"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.5" /></svg>{ort}</p>}
                </div>
                {bookableDates.length === 0 ? (
                  <>
                    <p className="kauf-leer">{locations.length === 0 ? t("products.noLocations") : t("products.noDates")}</p>
                    <NotifyForm slug={product.slug} />
                  </>
                ) : (
                  <>
                    {multiplePlaces && (
                      <fieldset className="kauf-feld">
                        <legend>{t("products.courseLocation")}</legend>
                        <div className="chips">
                          <label className="chip"><input type="radio" name="kaufort" checked={locationFilter === "all"} onChange={() => setLocationFilter("all")} /><span>{t("products.allLocations")}</span></label>
                          {places.map((p) => (
                            <label className="chip" key={p.key}><input type="radio" name="kaufort" checked={locationFilter === p.key} onChange={() => setLocationFilter(p.key)} /><span>{p.name}</span></label>
                          ))}
                        </div>
                      </fieldset>
                    )}
                    {availableLanguages.length > 1 && (
                      <fieldset className="kauf-feld">
                        <legend>{t("products.courseLanguage")}</legend>
                        <KursspracheWahl name="kaufsprache" sprachen={availableLanguages} wert={languageFilter} alle="all" onWahl={(v) => setLanguageFilter(v as CourseLanguage | "all")} />
                      </fieldset>
                    )}
                    <div className="kauf-wahl" role="radiogroup" aria-labelledby="kauf-titel">
                      {filteredDates.length === 0 ? (
                        <p className="kauf-leer">{t("products.noDatesFilter")}</p>
                      ) : (
                        <div className="termin-liste">
                          {visibleDates.map((option) => {
                            const { date, location } = option;
                            const soldOut = date.availableSpots === 0;
                            return (
                              <label key={`${location._id}-${date.id}`} className={cn("termin-opt", soldOut && "aus")}>
                                <input type="radio" name="termin" value={date.id} disabled={soldOut}
                                  checked={selected?.date.id === date.id} onChange={() => handleDateSelect(option)} />
                                <span className="to-datum">
                                  <strong>{formatCourseDate(date.startDate, date.endDate, language).replace(" – ", " - ")}</strong>
                                  <span>{multiplePlaces ? `${placeOf(location)}, ` : ""}{date.time}</span>
                                </span>
                                <span className="to-rechts">
                                  <span className="to-sprache">{(date.languages ?? []).map((l, i) => <span key={l}>{i > 0 && ", "}<span lang={l}>{ENDONYM[l]}</span></span>)}</span>
                                  <span className={cn("to-frei", !soldOut && date.availableSpots < 5 && "knapp")}>{spotsLabel(date.availableSpots)}</span>
                                </span>
                              </label>
                            );
                          })}
                          {!showAllDates && filteredDates.length > INITIAL_DATES && (
                            <button type="button" className="textlink kauf-mehr" onClick={() => setShowAllDates(true)}>
                              {t("products.showAllDates").replace("{n}", String(filteredDates.length))}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                    {!selected && (
                      <details className="kauf-melden" open={showNotify} onToggle={(e) => setShowNotify((e.target as HTMLDetailsElement).open)}>
                        <summary>{t("products.notifyTitle")}</summary>
                        <NotifyForm slug={product.slug} locationCity={filterPlace?.name} />
                      </details>
                    )}
                  </>
                )}
              </section>
            )}

            {(isOnline || selected) && (
              <div className="kauf-personen">
                <p><strong>{t("products.participants")}</strong><span>{t(isOnline ? "products.onlineQuantityDesc" : "practical.participantsCountDesc")}</span></p>
                <div className="zaehler">
                  <button type="button" aria-label={tr(KURSSEITE.weniger)} disabled={participantCount <= 1} onClick={() => setParticipantCount((c) => Math.max(1, c - 1))}>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12" /></svg>
                  </button>
                  <output aria-live="polite">{participantCount}</output>
                  <button type="button" aria-label={tr(KURSSEITE.mehr)} disabled={participantCount >= maxTotalParticipants} onClick={() => setParticipantCount((c) => Math.min(maxTotalParticipants, c + 1))}>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12M12 6v12" /></svg>
                  </button>
                </div>
              </div>
            )}

            {(isOnline || bookableDates.length > 0) && (
              <div ref={ctaRef} className="kauf-knopf">
                <button type="button" className="knopf knopf-signal knopf-gross kauf-cta" disabled={isProcessing}
                  onClick={isOnline ? handleOnlineCheckout : selected ? handlePracticalCheckout : scrollToDates}>
                  {isOnline ? t("products.enroll") : selected ? t("practical.toPayment") : t("products.pickDateFirst")}
                </button>
              </div>
            )}
            <p className="kauf-summe" aria-live="polite">
              {selected || isOnline
                ? <>{participantCount > 1 && `${participantCount} × ${geld(grossPrice)} = `}<strong>{t("products.total")}: {geld(total)}</strong></>
                : bookableDates.length > 0 ? tr(KURSSEITE.summeLeer) : null}
            </p>
            <ul className="kauf-hinweise">
              <li>{t("products.securePayment")}</li>
              {product.includesOnlineAccess && <li>{t("products.includesOnline")}</li>}
            </ul>
          </div>

          <div className="kp-inhalt">
            <div className="kp-schau">
              <figure className="karte-bild kp-bild">
                {/* Główne zdjęcie kursu: WebP w rozmiarze kolumny (srcset), pobierane z wysokim priorytetem */}
                {product.thumbnailUrl && <UploadBild className="k-foto" url={product.thumbnailUrl} sizes="(max-width: 860px) 92vw, 420px" alt={title} loading="eager" decoding="async" priorytet />}
                {/* Wycięty wózek tylko zamiast zdjęcia (kurs bez zdjęcia); na zdjęciu kursu wózki już są, nakładka dublowała (właściciel, 7.12.2026) */}
                {bild && !product.thumbnailUrl && <img className="k-stapler" src={bild.src} srcSet={bild.srcSet} sizes="(max-width: 860px) 92vw, 420px" alt={bild.alt[language] ?? bild.alt.de} width={bild.w} height={bild.h} decoding="async" {...{ fetchpriority: "high" }} />}
              </figure>
              {benefits.length > 0 && (
                <section className="kp-enthalten" id="enthalten">
                  <h2 tabIndex={-1}>{t("products.included")}</h2>
                  <ul className="haken">{benefits.map((b, i) => <li key={i}>{renderInline(b)}</li>)}</ul>
                </section>
              )}
            </div>

            {description && (
              <section className="kp-text" id="kursinfo">
                <h2 tabIndex={-1}>{t("products.aboutCourse")}</h2>
                <div className="k-text blatt"><RichText text={description} /></div>
              </section>
            )}

            <section className="kp-fragen" id="fragen">
              <div className="kp-fragen-kopf">
                <h2 tabIndex={-1}>{tr(FRAGEN.titel)}</h2>
                <p><Link className="textlink" to="/#fragen">{tr(KURSSEITE.alleFragen)}</Link></p>
              </div>
              <div className="fragen-liste blatt">
                {faq.map((q, i) => (
                  <details key={i} open={i === 0}>
                    <summary>{tr(q.f)}</summary>
                    <p>{tr(q.a)}</p>
                  </details>
                ))}
              </div>
            </section>
          </div>
        </section>
      </main>

      {/* Cena i przycisk: pasek na dole, gdy przycisk w bloku zakupu zniknie z ekranu (telefon; komputer tylko przy niskim oknie, gdzie blok zakupu nie stoi w miejscu) */}
      {showStickyBar && (isOnline || bookableDates.length > 0) && (
        <KaufLeiste>
          <div>
            <p className="kl-summe">{geld(selected || isOnline ? total : grossPrice)}</p>
            <p className="kl-info">
              {isOnline && participantCount > 1
                ? `${participantCount} × ${geld(grossPrice)}`
                : selected
                  ? `${formatCourseDate(selected.date.startDate, selected.date.endDate, language).replace(" – ", " - ")}${multiplePlaces ? `, ${placeOf(selected.location)}` : ""}`
                  : t("products.perPersonGross")}
            </p>
          </div>
          <button type="button" className="knopf knopf-signal" disabled={isProcessing}
            onClick={isOnline ? handleOnlineCheckout : selected ? handlePracticalCheckout : scrollToDates}>
            {isOnline ? t("products.enroll") : selected ? t("practical.toPayment") : t("products.pickDateFirst")}
          </button>
        </KaufLeiste>
      )}
      <Footer />
    </div>
  );
};

export default ProductDetail;
