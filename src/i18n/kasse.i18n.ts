// Teksty etapu 3 (kasa i strony wokół konta, makieta design/makieta-2026-12-04, rundy 19-20).
// Niemiecki: z produkcji (CheckoutCancel, ForgotPassword, ResetPassword miały tylko niemiecki) albo z makiety.
// EN, PL i UK przetłumaczone przy wdrożeniu, korekta 7.12.2026; tabela do sprawdzenia przez człowieka w WDROZENIE-ETAP4.md.
// Teksty, które już były na produkcji w czterech językach, biorą klucze z translations.ts.

import type { Language } from "@/i18n/translations";

type L = Record<Language, string>;
const d = (de: string, en: string, pl: string, uk: string): L => ({ de, en, pl, uk });

/** Tekst w języku strony (zapas: niemiecki) */
export const tx = (o: L, language: string) => o[language as Language] ?? o.de;

export const KASSE = {
  // wspólne
  freiwillig: d("freiwillig", "optional", "opcjonalnie", "необов’язково"),
  anzeigen: d("Anzeigen", "Show", "Pokaż", "Показати"),
  verbergen: d("Verbergen", "Hide", "Ukryj", "Сховати"),
  rechtliches: d("Rechtliches", "Legal", "Informacje prawne", "Правова інформація"),
  // etykiety w podsumowaniu
  kurs: d("Kurs", "Course", "Kurs", "Курс"),
  termin: d("Termin", "Date", "Termin", "Дата"),
  zeit: d("Uhrzeit", "Time", "Godzina", "Час"),
  ort: d("Ort", "Location", "Miejsce", "Місце"),
  adresse: d("Adresse", "Address", "Adres", "Адреса"),
  teilnehmer: d("Teilnehmer", "Participants", "Uczestnicy", "Учасники"),
  rechnungAn: d("Rechnung an", "Invoice to", "Faktura na", "Рахунок на"),
  zumKonto: d("Zum Kundenkonto", "Go to my account", "Przejdź do konta", "До особистого кабінету"),
  // przerwana płatność (produkcja: tylko niemiecki)
  abbruchTitel: d("Zahlung abgebrochen", "Payment cancelled", "Płatność przerwana", "Оплату скасовано"),
  abbruchLead: d("Ihre Bestellung wurde nicht abgeschlossen", "Your order was not completed", "Zamówienie nie zostało złożone", "Ваше замовлення не завершено"),
  abbruchText: d(
    "Sie haben den Zahlungsvorgang abgebrochen. Keine Sorge, es wurden keine Gebühren erhoben.",
    "You cancelled the payment. Don’t worry, you have not been charged.",
    "Płatność została przerwana. Bez obaw, nie pobraliśmy żadnych opłat.",
    "Ви скасували оплату. Не хвилюйтеся, кошти не списано.",
  ),
  zurueck: d("Zurück", "Back", "Wstecz", "Назад"),
  andererKurs: d("Anderen Kurs wählen", "Choose another course", "Wybierz inny kurs", "Обрати інший курс"),
  hilfe: d("Brauchen Sie Hilfe?", "Need help?", "Potrzebujesz pomocy?", "Потрібна допомога?"),
  // hasło zapomniane (produkcja: tylko niemiecki)
  vergessenLead: d(
    "Geben Sie Ihre E-Mail-Adresse ein. Wir senden Ihnen einen Link, mit dem Sie ein neues Passwort festlegen können.",
    "Enter your email address. We will send you a link to set a new password.",
    "Podaj swój adres e-mail. Wyślemy Ci link do ustawienia nowego hasła.",
    "Введіть свою електронну адресу. Ми надішлемо посилання, щоб установити новий пароль.",
  ),
  linkAnfordern: d("Link anfordern", "Request link", "Wyślij link", "Отримати посилання"),
  wirdGesendet: d("Wird gesendet...", "Sending...", "Wysyłanie...", "Надсилання..."),
  gesendetTitel: d("E-Mail gesendet", "Email sent", "Wiadomość wysłana", "Лист надіслано"),
  gesendetLead: d(
    "Wenn ein Konto mit dieser E-Mail-Adresse existiert, haben wir Ihnen einen Link zum Zurücksetzen gesendet.",
    "If an account exists for this email address, we have sent you a reset link.",
    "Jeśli istnieje konto z tym adresem e-mail, wysłaliśmy na ten adres link do ustawienia nowego hasła.",
    "Якщо акаунт із цією адресою існує, ми надіслали на неї посилання для скидання пароля.",
  ),
  gesendetText: d(
    "Bitte prüfen Sie Ihr Postfach (auch den Spam-Ordner). Der Link ist {dauer} gültig.",
    "Please check your inbox (including the spam folder). The link is valid for {dauer}.",
    "Sprawdź skrzynkę (także folder spam). Link jest ważny przez {dauer}.",
    "Перевірте поштову скриньку (також папку «Спам»). Посилання дійсне протягом {dauer}.",
  ),
  eineStunde: d("1 Stunde", "1 hour", "1 godzinę", "1 години"),
  andereMail: d("Andere E-Mail-Adresse eingeben", "Enter a different email address", "Podaj inny adres e-mail", "Ввести іншу електронну адресу"),
  zurAnmeldung: d("Zurück zur Anmeldung", "Back to login", "Wróć do logowania", "Назад до входу"),
  fehlerSenden: d("Die Anfrage konnte nicht gesendet werden.", "The request could not be sent.", "Nie udało się wysłać zgłoszenia.", "Не вдалося надіслати запит."),
  // nowe hasło (produkcja: tylko niemiecki)
  pruefTitel: d("Link wird geprüft", "Checking link", "Sprawdzamy link", "Перевіряємо посилання"),
  pruefLead: d("Einen Moment bitte...", "One moment please...", "Chwileczkę...", "Зачекайте хвилинку..."),
  ungueltigTitel: d("Link ungültig", "Invalid link", "Link jest nieważny", "Посилання недійсне"),
  ungueltigLead: d(
    "Dieser Link ist abgelaufen oder wurde bereits verwendet.",
    "This link has expired or has already been used.",
    "Ten link wygasł albo został już użyty.",
    "Термін дії посилання минув або його вже використано.",
  ),
  neuTitel: d("Neues Passwort", "New password", "Nowe hasło", "Новий пароль"),
  neuLead: d("Legen Sie ein neues Passwort für Ihr Konto fest.", "Set a new password for your account.", "Ustaw nowe hasło do swojego konta.", "Встановіть новий пароль для свого акаунта."),
  geaendertTitel: d("Passwort geändert", "Password changed", "Hasło zmienione", "Пароль змінено"),
  geaendertLead: d(
    "Sie können sich jetzt mit Ihrem neuen Passwort anmelden.",
    "You can now log in with your new password.",
    "Możesz teraz zalogować się nowym hasłem.",
    "Тепер ви можете увійти з новим паролем.",
  ),
  neuesPasswort: d("Neues Passwort", "New password", "Nowe hasło", "Новий пароль"),
  wiederholen: d("Passwort wiederholen", "Repeat password", "Powtórz hasło", "Повторіть пароль"),
  speichern: d("Passwort speichern", "Save password", "Zapisz hasło", "Зберегти пароль"),
  wirdGespeichert: d("Wird gespeichert...", "Saving...", "Zapisywanie...", "Збереження..."),
  neuerLink: d("Neuen Link anfordern", "Request a new link", "Poproś o nowy link", "Отримати нове посилання"),
  zurAnmeldungKnopf: d("Zur Anmeldung", "Go to login", "Do logowania", "До входу"),
  ungleich: d("Die Passwörter stimmen nicht überein.", "The passwords do not match.", "Hasła nie są takie same.", "Паролі не збігаються."),
  nichtGeaendert: d("Das Passwort konnte nicht geändert werden.", "The password could not be changed.", "Nie udało się zmienić hasła.", "Не вдалося змінити пароль."),
};
