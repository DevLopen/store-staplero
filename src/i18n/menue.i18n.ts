// Teksty listy kursów w menu (Kopf.tsx, MenueKurse.tsx), 7.12.2026.
// Niemiecki jest wiodący. EN, PL i UK do sprawdzenia przez osobę znającą język, rumuńskiego nie ma (fallback na niemiecki).

import type { Language } from "@/i18n/translations";

type L = Record<Language, string>;
const d = (de: string, en: string, pl: string, uk: string): L => ({ de, en, pl, uk });

export const MENUE_KURSE = {
  liste: d("Kurse", "Courses", "Kursy", "Курси"),
  halle: d("In der Halle in Berlin", "In our hall in Berlin", "W hali w Berlinie", "У залі в Берліні"),
  online: d("Online lernen", "Learn online", "Nauka online", "Навчання онлайн"),
  naechster: d("ab {datum}", "from {datum}", "od {datum}", "з {datum}"),
  anfrage: d("Termin auf Anfrage", "Date on request", "Termin na zapytanie", "Дата за запитом"),
  onlineKurs: d("Online-Kurs", "Online course", "Kurs online", "Онлайн-курс"),
  zugang: d("{n} Tage Zugang", "{n} days of access", "{n} dni dostępu", "Доступ на {n} дн."),
  mitOnline: d("inkl. Online-Theorie", "incl. online theory", "z teorią online", "з онлайн-теорією"),
  alle: d("Alle {n} Kurse und Termine", "All {n} courses and dates", "Wszystkie kursy i terminy ({n})", "Усі курси та дати ({n})"),
};
