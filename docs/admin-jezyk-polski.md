# Panel admina po polsku: możliwości i koszt

Stan na 3.12.2026, gałąź `admin-v2` (z niezacommitowaną przebudową). Tylko analiza, bez zmian w kodzie.

## Rekomendacja w skrócie

Wariant a: przełącznik DE/PL zapisany w przeglądarce, osobny słownik admina. Mechanizm robimy teraz, jako mały krok przed ekranem Bestellungen (ok. 3 h pracy agenta). Każdy przebudowywany ekran od razu dostaje teksty w słowniku DE+PL (ok. 15–20 % więcej pracy na ekran). Starych ekranów, które i tak będą przebudowane, nie tłumaczymy osobno.

## Jak dziś działa wielojęzyczność strony

- Nie ma biblioteki (i18next itp.). Jest własny słownik `src/i18n/translations.ts` (ok. 1060 linii): obiekty `{ de, en, uk, pl }` pod kluczami typu `nav.login`, funkcja `t(klucz, język)` z powrotem do DE, gdy brak tłumaczenia. Osobno `src/i18n/staplerQuiz.i18n.ts`.
- Język wybiera `src/contexts/LanguageContext.tsx`: `useLanguage()`, zapis w `localStorage` pod kluczem `language`, domyślnie `de`. Provider obejmuje całą aplikację (także `/admin`).
- Treści z bazy (produkty, kursy, szablony maili) są wielojęzyczne same w sobie: pola `title.de/en/uk/pl` itd.
- Admin z tego nie korzysta wcale: żaden plik w `src/pages/admin`, `src/components/admin`, `src/pages/Admin.tsx` nie używa `useLanguage`. Nagłówek słownika mówi wprost: „strona klienta (bez admina)”.

Czy da się użyć w adminie? Technicznie tak (provider już tam jest), ale nie warto wprost:
- wspólny klucz `language` oznaczałby, że przełączenie admina na PL przełącza też stronę klienta w tej przeglądarce (np. podgląd produktu czy kursu otwarty z admina pokazałby PL zamiast DE),
- słownik strony ma 4 języki, admin potrzebuje 2.

Lepiej: ten sam prosty wzorzec (słownik + hook), ale osobny plik (np. `src/pages/admin/i18n.ts`), osobny hook (`useAdminT`) i osobny klucz (`adm-lang`), tak jak już działają `adm-tlo` i `adm-side-off` w `AdminShell.tsx`. Bez nowej biblioteki.

## Skala tekstów w adminie

Pliki: 28 plików, ok. 10 200 linii (`src/pages/admin/*`, `src/components/admin/*`, `src/pages/Admin.tsx`, stary edytor `src/pages/TopicEditor.tsx`).

Szacunek (skrypt liczący teksty w JSX i napisy w cudzysłowach, potem ręczna korekta): ok. 1 800 kandydatów, realnie **ok. 1 000–1 300 tekstów do przeniesienia** (etykiety, przyciski, placeholdery, `title`, toasty, komunikaty walidacji, puste stany).

Największe:

| Plik | Teksty (szac.) | Uwagi |
|---|---|---|
| `src/pages/admin/AdminCourses.tsx` | ~290 | kursy v2, przebudowany |
| `src/pages/Admin.tsx` | ~240 | stary kontener sekcji, część zniknie przy przebudowie |
| `src/components/admin/AdminProducts.tsx` | ~200 | |
| `src/pages/admin/AdminBank.tsx` | ~120 | Fragenkatalog |
| `src/components/admin/BlockEditor.tsx` | ~110 | stary edytor, już częściowo po polsku |
| `src/pages/admin/AdminPlaces.tsx` | ~110 | Standorte & Termine |
| `src/components/admin/AdminInbox.tsx` | ~105 | |
| `src/pages/TopicEditor.tsx` | ~90 | stary edytor `/admin/topic-editor` |
| `src/components/admin/AdminOrders.tsx` | ~80 | do przebudowy (Bestellungen) |
| reszta (19 plików) | 3–60 każdy | |

Uwaga: admin już dziś jest mieszany. Stary edytor tematów (`TopicEditor`, `BlockEditor`, `QuizBuilder`, `TipTapEditor`, `MediaLibrary`) ma sporo tekstów po polsku („Prawda / Fałsz”, „Usuń blok”, „Dodaj opcję”). Jeśli ten edytor jest już zbędny (kursy v2 w `AdminCourses`), lepiej go usunąć niż tłumaczyć.

Dodatkowo:
- **Daty i liczby**: 27 miejsc z `toLocaleDateString("de-DE")` / `Intl` (np. `termine.ts`, `AdminInbox.tsx`, `AdminSearch.tsx`, `AdminUsers.tsx`, `ProductTermine.tsx`) i własne formatowanie kwot (`AdminProducts.tsx`: „349 €”, „279,99 €”). Do zamiany na jeden formatter zależny od języka admina. Formaty PL i DE są bliskie (dd.mm.rrrr, przecinek dziesiętny), ryzyko małe; zmieniają się głównie nazwy miesięcy i dni.
- **Komunikaty z backendu**: ok. 220 różnych `message`/`error` w `backend/src`, już dziś mieszane DE / PL / EN (np. „Kurs nicht gefunden” obok „Kurs nie znaleziony”, „Order not found”, „Cena jest wymagana”). Admin pokazuje je w toastach jako `e.message`. Pełne tłumaczenie wymaga kodów błędów w API (osobny, większy krok). Taniej: zostawić, a najczęstsze przetłumaczyć mapą po stronie admina.
- **Nazwy z backendu**: nazwy i opisy szablonów maili (`backend/src/services/mailTemplateCatalog.ts`) są po niemiecku i przychodzą z API. Do PL trzeba dodać pole PL w katalogu albo mapę w adminie.
- **Skrzynka (Inbox)**: podsumowanie AI to `summary_de`, z założenia „IMMER auf Deutsch” (`backend/src/services/inboxPrompt.ts`). Po polsku wymagałoby zmiany promptu lub drugiego pola (koszt AI). Na start zostaje DE.

## Co NIE może zmienić języka (sprawdzone)

Maile, PDF-y i treści dla klienta nie zależą dziś od języka przeglądarki admina:
- maile wybierają język z zamówienia lub konta klienta: `orderLanguage(order)` w `seatInvite.service.ts` („zawsze język kupującego”), `resolveContent` / `pickLang` w `mailTemplates.service.ts`, `User.language` (ustawiany przy rejestracji),
- backend nigdzie nie czyta `Accept-Language`,
- certyfikat PDF i Wallet są na sztywno po niemiecku (`certificateController.ts`, `de-DE`),
- edytor szablonów maili wysyła `lang` szablonu (zakładka języka treści), nie język interfejsu.

Zasady, żeby tak zostało:
- język interfejsu admina tylko w osobnym kluczu `adm-lang` i osobnym hooku; nigdy nie wysyłamy go do API,
- zakładki języka treści (produkt DE/EN/PL/UK, szablon maila, języki kursu, języki terminu) zostają niezależne od języka interfejsu i domyślnie zaczynają od DE,
- wartości zapisywane do bazy (statusy, typy, kody) zostają kluczami; tłumaczymy tylko etykiety,
- w liście kontrolnej każdego ekranu: przełącz admina na PL, zapisz coś, sprawdź podgląd maila i stronę klienta po DE.

## Co zostaje po niemiecku w każdym wariancie

Dane z bazy: nazwy produktów, kursów, miejsc, firm, treści maili i lekcji (to treść dla klientów, edytowana we wszystkich językach). Przy listach można pokazywać `title.pl` z powrotem do `title.de`, ale prościej i bezpieczniej trzymać DE jako język źródłowy. Do tego terminy formalne (Rechnung, USt-IdNr., DGUV, Staplerschein), certyfikaty, podsumowania AI w skrzynce, komunikaty backendu bez mapy.

## Warianty

Godziny to orientacyjna praca agenta wraz ze sprawdzeniem 1440x900 i 390x844 (polskie teksty bywają dłuższe, trzeba sprawdzić łamanie na telefonie).

### a) Przełącznik DE/PL (rekomendowany)

- Mechanizm: słownik admina, `useAdminT()`, formatter dat/kwot, przełącznik w pasku bocznym `AdminShell` (lub w menu konta), zapis w `localStorage` `adm-lang`: **ok. 3 h**.
- Zapis w profilu zamiast w przeglądarce: pole `adminLanguage` w `User` + endpoint: **+1–2 h**. Ma sens dopiero, gdy kilka osób loguje się z różnych komputerów. Na start wystarczy przeglądarka.
- Teksty wszystkich obecnych ekranów naraz: **ok. 14–20 h**. Przy podejściu „przy przebudowie” rozkłada się to na ekrany i część znika razem ze starym kodem.
- Ryzyko: średnie przy masowej zmianie (sklejane zdania, liczba mnoga „Produkt(en)”, warunki w JSX), małe przy tłumaczeniu ekran po ekranie.
- Plus: Niemcy w zespole dalej mają DE, łatwo dodać EN/UK później.

### b) Tylko PL zamiast DE

- Podmiana tekstów w miejscu, bez mechanizmu: **ok. 10–14 h**, ryzyko techniczne niskie.
- Minusy: niemieckojęzyczni pracownicy (i np. partner TRAFÖ, jeśli kiedyś dostanie dostęp) tracą admina po niemiecku; powrót do DE to ta sama praca od nowa; nadal mieszanka z niemieckimi danymi, Inbox i backendem. Oszczędność wobec a) jest mała (kilka godzin), bo i tak trzeba przejść każdy tekst.

### c) DE/PL/EN/UK jak strona

- Mechanizm jak w a) + dwa dodatkowe języki: **ok. 25–35 h** łącznie, plus przegląd tłumaczeń UK/EN przez człowieka (słownictwo admina: zwroty, Storno, Rechnung).
- Ryzyko: słownik rośnie 2x, każdy nowy tekst trzeba pisać w 4 językach, co spowalnia każdy kolejny ekran. Dziś nie ma osoby, która potrzebuje admina po angielsku lub ukraińsku.
- Mechanizm z a) pozwala dołożyć EN/UK później bez przeróbek, więc nie ma powodu robić tego teraz.

## Kiedy to zrobić względem przebudowy

Kolejność przebudowy (D1 w `docs/research-panel-admina.md`): otoczka i Strg+K, Bestellungen, Produkte, Standorte & Termine, Firmen, reszta.

1. **Teraz, przed Bestellungen**: mechanizm (słownik, hook, formatter, przełącznik) i tłumaczenie tego, co już przebudowane: `AdminShell`, `AdminSearch`, oraz gotowe ekrany nowego wyglądu. Ok. 3 h + ok. 1 h na ekran.
2. **Każdy kolejny ekran** (Bestellungen, Termine, Firmen, reszta): agent od początku pisze teksty przez `t()` w DE i PL. Narzut ok. 15–20 % pracy nad ekranem. Firmen to nowy kod, więc koszt jest tam najmniejszy.
3. **Nie tłumaczyć** starych ekranów przed ich przebudową (`AdminOrders.tsx`, stare fragmenty `Admin.tsx`), bo ta praca się zmarnuje. Do tego czasu pokazują DE także przy przełączniku PL; brakujące klucze wracają do DE.
4. **Na końcu**: mapa najczęstszych komunikatów backendu i nazwy szablonów maili; decyzja o starym edytorze tematów (usunąć czy tłumaczyć).

## Decyzje dla właściciela

1. Wariant: a) DE/PL z przełącznikiem (rekomendacja), b) tylko PL, c) 4 języki.
2. Gdzie zapisywać wybór: w przeglądarce (rekomendacja na start) czy w profilu.
3. Nazwy produktów i kursów na listach admina przy PL: zawsze DE (rekomendacja) czy PL z powrotem do DE.
4. Podsumowanie AI w skrzynce: zostaje DE (rekomendacja na start) czy dodatkowo PL.
5. Stary edytor tematów (`/admin/topic-editor`): usunąć, jeśli nieużywany (rekomendacja), czy tłumaczyć.
