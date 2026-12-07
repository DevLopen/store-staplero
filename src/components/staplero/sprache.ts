// Język strony (i18n, 4 języki) i język kursu (6 języków terminów).
// Belka zmienia język strony. Flagi w pierwszym ekranie wybierają język kursu; dla de/en/pl/uk zmieniają też język strony.
// Wybrany język kursu zostaje do końca sesji (sessionStorage „kurssprache”) dla hero i kontaktu na stronie głównej.
// Lista kursów i karta kursu nie zaznaczają nim filtrów: zawsze startują od „Alle” (właściciel, 7.12.2026).
import { useCallback, useEffect, useState } from "react";
import type { Language } from "@/i18n/translations";
import type { CourseLanguage } from "@/types/product.types";
import { useLanguage } from "@/contexts/LanguageContext";

export const SEITEN_SPRACHEN: Language[] = ["de", "en", "pl", "uk"];
export const KURS_SPRACHEN: CourseLanguage[] = ["de", "en", "pl", "uk", "ru", "ro"];
/** Nazwy własne języków (endonimy): nie zależą od języka strony */
export const ENDONYM: Record<CourseLanguage, string> = {
  de: "Deutsch", en: "English", pl: "Polski", uk: "Українська", ru: "Русский", ro: "Română",
};

const SCHLUESSEL = "kurssprache";
const EREIGNIS = "staplero:kurssprache";

export const leseKurssprache = (): CourseLanguage | null => {
  try {
    const v = sessionStorage.getItem(SCHLUESSEL) as CourseLanguage | null;
    return v && KURS_SPRACHEN.includes(v) ? v : null;
  } catch {
    return null;
  }
};

const speichere = (s: CourseLanguage) => {
  try { sessionStorage.setItem(SCHLUESSEL, s); } catch { /* prywatny tryb */ }
  document.dispatchEvent(new CustomEvent(EREIGNIS, { detail: s }));
};

/** Wybór języka kursu i strony, spięty z LanguageContext */
export function useKurssprache() {
  const { language, setLanguage } = useLanguage();
  const [kurs, setKurs] = useState<CourseLanguage>(() => leseKurssprache() ?? language);

  useEffect(() => {
    const h = (e: Event) => setKurs((e as CustomEvent<CourseLanguage>).detail);
    document.addEventListener(EREIGNIS, h);
    return () => document.removeEventListener(EREIGNIS, h);
  }, []);

  const waehle = useCallback((s: CourseLanguage) => {
    speichere(s);
    setKurs(s);
    if ((SEITEN_SPRACHEN as string[]).includes(s)) setLanguage(s as Language);
  }, [setLanguage]);

  /** Zmiana języka strony w belce: język kursu idzie za nią */
  const waehleSeite = useCallback((l: Language) => {
    setLanguage(l);
    speichere(l);
    setKurs(l);
  }, [setLanguage]);

  return { kurssprache: kurs, waehle, waehleSeite, language };
}
