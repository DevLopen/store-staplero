import { ENDONYM } from "@/components/staplero/sprache";
import { useLanguage } from "@/contexts/LanguageContext";
import { HERO, KURSSEITE } from "@/i18n/startseite.i18n";
import type { CourseLanguage } from "@/types/product.types";

/**
 * Wybór języka kursu (lista /schulungen i karta kursu, właściciel 7.12.2026).
 * „Alle Sprachen” jako tekst, języki jako same flagi z ukośnym cięciem jak w hero; nazwa w title, aria-label i ukrytym tekście.
 * Na telefonie (390 px) jeden rząd: „Alle Sprachen” i flagi 30 x 22 w polu dotyku 44 x 44 (8.12.2026); węższe ekrany zawijają, bez przewijania w bok. Pod spodem linia „Ihre Kurssprache: …” z zarezerwowanym miejscem.
 * Style: .ks-wahl w kurse-uklad.css.
 * Bez `alle` (np. /start, gdzie wybór jest wymagany): bez opcji „Alle Sprachen”, klasa ks-pflicht (jedna linia flag).
 */
const KursspracheWahl = ({ name, sprachen, wert, alle, onWahl }: {
  name: string;
  sprachen: CourseLanguage[];
  wert: CourseLanguage | string;
  /** wartość opcji „wszystkie” („alle” na liście, „all” w karcie kursu); bez niej wybór jest wymagany */
  alle?: string;
  onWahl: (v: string) => void;
}) => {
  const { language } = useLanguage();
  const tr = (o: Record<string, string>) => o[language] ?? o.de;
  const gewaehlt = (sprachen as string[]).includes(wert) ? (wert as CourseLanguage) : null;
  return (
    <>
      <div className={`chips ks-wahl${alle === undefined ? " ks-pflicht" : ""}`}>
        {alle !== undefined && <label className="chip ks-alle"><input type="radio" name={name} value={alle} checked={!gewaehlt} onChange={() => onWahl(alle)} /><span>{tr(KURSSEITE.alleSprachen)}</span></label>}
        {sprachen.map((s) => (
          <label className="ks-flagge" key={s} title={ENDONYM[s]}>
            <input type="radio" name={name} value={s} aria-label={ENDONYM[s]} checked={gewaehlt === s} onChange={() => onWahl(s)} />
            <i className={`fl fl-${s}`} aria-hidden="true" />
            <span className="ks-name" lang={s}>{ENDONYM[s]}</span>
          </label>
        ))}
      </div>
      <p className="ks-gewaehlt" aria-live="polite">
        {/* Zawsze widoczna (bez pustego miejsca): przy „Alle” brzmi „Ihre Kurssprache: Alle Sprachen” */}
        {tr(HERO.kurssprache)} <strong lang={gewaehlt ?? undefined}>{gewaehlt ? ENDONYM[gewaehlt] : tr(KURSSEITE.alleSprachen)}</strong>
      </p>
    </>
  );
};

export default KursspracheWahl;
