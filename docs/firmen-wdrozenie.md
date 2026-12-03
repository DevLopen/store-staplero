# Dostęp firmowy kodami: wdrożenie (3.12.2026, gałąź `firmen`)

Zmiany w bazie są tylko dodające. Istniejące dokumenty się nie zmieniają, migracja nie jest potrzebna.

## Co dochodzi w bazie

| Kolekcja / pole | Co to jest |
|---|---|
| `companies` (nowa) | Firma: nazwa, osoba kontaktowa (Vorname, Nachname, e-mail, telefon), `courseId`, `seats`, `validFrom`/`validTo`, `language` (de/en/pl/uk), `active`, `invoiceNumber`, `note`. Link do panelu: `panelTokenHash` (sha256 tokenu, sam token nie jest zapisywany), `panelLinkSentAt`, `panelLinkRevokedAt`. |
| `companyseats` (nowa) | Jedno miejsce = jeden kod. `codeHash` (HMAC-SHA256, unikalny indeks, służy do wyszukiwania), `codeEnc` (AES-256-GCM, żeby admin i firma mogli wydrukować kod). Po wpisaniu kodu: `userId`, imię, nazwisko, `claimedAt`, `pinHash` (bcrypt), licznik błędów, `lockedUntil`. `history` przechowuje osoby, których miejsce zwolniono. |
| `users.companyId`, `users.companySeatId` (nowe pola, opcjonalne) | Konto pracownika firmy. Ma techniczny e-mail `firma-…@code.staplero.invalid` i losowe hasło, którego nikt nie zna. Pracownik loguje się tylko kodem i PIN-em. |
| `usercourses` | Bez nowych pól. Dostęp pracownika to zwykły wpis z `orderNumber` = `FIRMA-<6 znaków id firmy>` i `expiresAt` = koniec ważności firmy. Wyłączenie firmy albo koniec ważności ustawia `status: expired`. |
| `mailtemplates` | Nowy rodzaj szablonu `company-access` („Firmenzugang: Zugang für die Ansprechperson”). Domyślne treści DE/EN/PL/UK są w kodzie, a admin może je zmienić w E-Mail-Vorlagen. |

## Zmienne środowiskowe

- `FIRMEN_CODE_SECRET` (opcjonalna). To klucz do hashowania i szyfrowania kodów. Bez niej używany jest `JWT_SECRET`.
  **Ważne:** zmiana tego klucza (albo `JWT_SECRET`, jeśli `FIRMEN_CODE_SECRET` nie jest ustawiony) unieważnia wszystkie wydane kody i karty. Najlepiej ustawić `FIRMEN_CODE_SECRET` na produkcji przed pierwszą firmą i potem go nie zmieniać.
- `FRONTEND_URL` musi wskazywać produkcję (`https://staplero.de`). Z tej wartości powstają link w mailu, adres na karcie i kod QR (`/start?code=…`).

## Kolejność wdrożenia

1. Kopia bazy: `mongodump --uri "$MONGO_URI" --out backup-przed-firmen`.
2. Backend: wdrożyć i uruchomić ponownie. Kolekcje i indeksy Mongoose zakłada sam.
3. Frontend: `npm run build` i wdrożenie.
4. Test na produkcji: firma „TEST …” z adresem kontaktowym na własną skrzynkę, 1 miejsce. Sprawdzić mail, panel, PDF i `/start`, potem usunąć firmę (poniżej).

## Usuwanie firmy testowej (lokalnie albo na produkcji)

W panelu admina nie ma przycisku „usuń firmę”, celowo. Firmę testową usuwa się w `mongosh` (najpierw zrobić kopię bazy):

```js
const id = "<ID_FIRMY>";                       // z adresu /admin?firma=<ID>#firmen
const users = db.users.find({ companyId: id }).toArray().map(u => String(u._id));
db.lessonprogresses.deleteMany({ userId: { $in: users } });
db.usercourses.deleteMany({ userId: { $in: users } });
db.users.deleteMany({ companyId: id });
db.companyseats.deleteMany({ companyId: id });
db.companies.deleteOne({ _id: ObjectId(id) });
```

## Wycofanie całej funkcji

1. Wrócić do poprzedniej wersji kodu. Pozostałe dane nikomu nie przeszkadzają, bo stary kod ich nie czyta.
2. Opcjonalne sprzątanie: w pętli wykonać polecenia z sekcji powyżej dla każdej firmy, a potem `db.companies.drop(); db.companyseats.drop();`.
   Konta `@code.staplero.invalid` bez firmy usuwa `db.users.deleteMany({ email: /@code\.staplero\.invalid$/ })` (najpierw `lessonprogresses` i `usercourses` tych kont).

## Bezpieczeństwo w skrócie

- Endpointy `/api/firmen/admin/*` wymagają `protect` + `admin` (flaga `isAdmin` z bazy). Konto pracownika dostaje 403.
- Panel firmy działa z tokenem z linku w nagłówku `Authorization: Firma …`. Baza zna tylko sha256 tokenu. Link wygasa razem z ważnością firmy, admin może go zablokować albo wysłać nowy (stary przestaje działać). Strona panelu ma `noindex` i `no-referrer`.
- Kod ma 8 znaków z 31 znaków alfabetu (około 39,6 bita, losowany przez `crypto`). Limit to 120 zapytań na 15 minut z jednego IP; limit jest wyższy, bo cała sala szkoleniowa może wchodzić przez jeden NAT. PIN jest zapisany jako bcrypt. Po 5 błędnych PIN-ach miejsce blokuje się na 15 minut, przy kolejnych błędach coraz dłużej (do 24 godzin).
- API firmy nie zwraca wyników testów, tylko imię, nazwisko, datę startu i status.
- Maile na adresy `.invalid` nie są wysyłane (blokada w `sendMail`).
