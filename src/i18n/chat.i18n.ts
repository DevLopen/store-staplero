// Teksty czatu (ChatWidget.tsx), 7.12.2026. Niemiecki jest wiodący.
// EN, PL i UK do sprawdzenia przez osobę znającą język, rumuńskiego nie ma (fallback na niemiecki).

import type { Language } from "@/i18n/translations";

type L = Record<Language, string>;
const d = (de: string, en: string, pl: string, uk: string): L => ({ de, en, pl, uk });

export const CHAT_TEL = "+4916092490070";
export const CHAT_TEL_ANZEIGE = "+49 160 92490070";
export const CHAT_MAIL = "info@staplero.de";

export const CHAT = {
  titel: d("Staplero Assistent", "Staplero assistant", "Asystent Staplero", "Асистент Staplero"),
  hinweis: d(
    "Hier antwortet ein automatischer Assistent. Persönlich erreichen Sie uns telefonisch oder per E‑Mail.",
    "An automated assistant answers here. To reach a person, call or email us.",
    "Tu odpowiada automatyczny asystent. Z człowiekiem porozmawiasz przez telefon lub e‑mail.",
    "Тут відповідає автоматичний асистент. З людиною можна зв'язатися телефоном або e‑mail.",
  ),
  willkommen: d(
    "Guten Tag! Fragen Sie hier nach Kursen, Terminen, Preisen und dem Ablauf der Ausbildung.",
    "Hello! Ask here about courses, dates, prices and how the training works.",
    "Dzień dobry! Zapytaj tutaj o kursy, terminy, ceny i przebieg szkolenia.",
    "Добрий день! Запитайте тут про курси, дати, ціни та перебіг навчання.",
  ),
  fragen: [
    d("Wie läuft der Staplerschein ab?", "How does the forklift licence work?", "Jak wygląda kurs na wózek widłowy?", "Як проходить курс на навантажувач?"),
    d("Wann sind die nächsten Termine?", "When are the next dates?", "Kiedy są najbliższe terminy?", "Коли найближчі дати?"),
    d("Was kostet der Kurs?", "How much does the course cost?", "Ile kosztuje kurs?", "Скільки коштує курс?"),
    d("Gibt es den Kurs in meiner Sprache?", "Is the course available in my language?", "Czy kurs jest w moim języku?", "Чи є курс моєю мовою?"),
  ],
  fragenTitel: d("Häufige Fragen", "Common questions", "Częste pytania", "Часті питання"),
  feld: d("Ihre Frage", "Your question", "Twoje pytanie", "Ваше питання"),
  feldLabel: d("Frage an den Assistenten", "Question for the assistant", "Pytanie do asystenta", "Питання асистенту"),
  senden: d("Frage senden", "Send question", "Wyślij pytanie", "Надіслати питання"),
  oeffnen: d("Frage stellen", "Ask a question", "Zadaj pytanie", "Поставити питання"),
  schliessen: d("Chat schließen", "Close chat", "Zamknij czat", "Закрити чат"),
  schreibt: d("Der Assistent schreibt", "The assistant is typing", "Asystent pisze", "Асистент пише"),
  du: d("Sie", "You", "Ty", "Ви"),
  assistent: d("Assistent", "Assistant", "Asystent", "Асистент"),
  zeichen: d("{n} von 500 Zeichen", "{n} of 500 characters", "{n} z 500 znaków", "{n} з 500 символів"),
  fehler: d(
    "Ihre Nachricht ist nicht angekommen. Bitte versuchen Sie es noch einmal oder rufen Sie uns an: " + CHAT_TEL_ANZEIGE,
    "Your message did not get through. Please try again or call us: " + CHAT_TEL_ANZEIGE,
    "Wiadomość nie dotarła. Spróbuj jeszcze raz albo zadzwoń: " + CHAT_TEL_ANZEIGE,
    "Повідомлення не надійшло. Спробуйте ще раз або зателефонуйте: " + CHAT_TEL_ANZEIGE,
  ),
  warten: d(
    "Bitte warten Sie einen Moment, bevor Sie die nächste Nachricht senden.",
    "Please wait a moment before sending the next message.",
    "Poczekaj chwilę przed wysłaniem kolejnej wiadomości.",
    "Зачекайте трохи перед наступним повідомленням.",
  ),
  gesperrt: d("Chat vorübergehend gesperrt", "Chat temporarily blocked", "Czat tymczasowo zablokowany", "Чат тимчасово заблоковано"),
  gesperrtTel: d(
    "Rufen Sie uns gern an oder schreiben Sie eine E‑Mail.",
    "You are welcome to call or email us.",
    "Zadzwoń do nas lub napisz e‑mail.",
    "Зателефонуйте нам або напишіть e‑mail.",
  ),
};
