# Dostęp do kursu online dla firm: analiza i warianty

Data: 2026-12-02. Dokument analityczny, bez zmian w kodzie. Stan kodu: gałąź `main` z lokalnym, niewypchniętym commitem `680216c`.

Skróty używane w tekście:

- **Kupujący**: osoba z firmy, która zamawia i płaci (HR, kierownik magazynu). Ma konto w Staplero.
- **Miejsce**: jeden dostęp z zamówienia, w kodzie `OrderSeat`.
- **Pracownik**: osoba, która ma przejść kurs na danym miejscu.
- **Zaproszenie**: mail z linkiem `/einladung/:token`, którym pracownik zajmuje miejsce.
- **Kod dostępu**: propozycja z tego dokumentu, sposób zajęcia miejsca bez adresu e-mail.

Nakład pracy: S = do 2 dni roboczych, M = 3 do 6 dni, L = ponad tydzień. To szacunki rzędu wielkości, nie wycena.

---

## 1. Stan obecny: firma chce przeszkolić 10 osób

### 1.1 Przepływ krok po kroku

**Zakup (kupujący)**

1. Kupujący wybiera kurs online i liczbę dostępów. Maksimum to 6 na zamówienie: `backend/src/controllers/checkoutController.ts:98-100` (stała `MAX_SEATS_PER_ORDER`), walidacja `:159-167`, to samo po stronie strony w `src/pages/Checkout.tsx:86` i `src/pages/ProductDetail.tsx:26`. Dla 10 osób trzeba złożyć dwa zamówienia.
2. W checkoucie wybiera „Firma”, podaje dane do faktury i może (nie musi) wpisać e-maile osób. Pole „Ich nehme selbst teil” decyduje, czy sam dostaje dostęp (`Checkout.tsx:113`, `:656-669`).
3. Płaci przez Stripe. Dostępne metody to tylko karta i Klarna: `backend/src/services/stripe.service.ts:65`. Nie ma zakupu na fakturę z terminem płatności ani przelewu.
4. Po płatności (`order.service.ts:184`, `markOrderAsPaid`) powstają miejsca (`orderSeat.service.ts:85`, `ensureOrderSeats`), wychodzi potwierdzenie do kupującego, zaproszenia do wpisanych adresów (`seatInvite.service.ts:215`) i faktura z Lexware (`order.service.ts:304`).

**Rozdanie miejsc (kupujący)**

5. W panelu, zakładka „Bestellungen”, pod każdym zamówieniem jest lista miejsc (`src/pages/learn/Panel.tsx:187`, `:439`, komponent `src/components/dashboard/OrderSeats.tsx`). Kupujący wpisuje e-mail przy każdym miejscu osobno. Nie ma wklejenia listy ani importu.
6. Limity wysyłek: 5 na miejsce i 20 na zamówienie w ciągu 24 godzin (`seatInvite.service.ts:27-28`).
7. Kupujący widzi tylko status miejsca (wolne, zaproszone, zajęte, wygasłe), e-mail oraz imię i nazwisko (`seatInvite.service.ts:490-506`, `ownerSeatView`). Nie widzi postępu, wyników testów ani zaświadczeń.

**Pracownik: od maila do pierwszej lekcji**

8. Dostaje maila w języku kupującego, nie w swoim (`orderSeat.service.ts:72`, `seatInvite.service.ts:85`). Strona zaproszenia też przełącza się na język zamówienia (`src/pages/Invitation.tsx:113`).
9. Klika link, wpisuje imię, nazwisko i hasło (minimum 6 znaków, `invitationController.ts:18`, `:60-90`). Adres e-mail jest ustalony z góry.
10. Konto musi mieć dokładnie ten adres, na który poszło zaproszenie (`seatInvite.service.ts:452-453`).
11. Po zajęciu miejsca trafia do panelu (`invitationController.ts:22`, przekierowanie na `/dashboard#kurse`), tam wybiera kurs, potem lekcję.

Razem: otwarcie maila, kliknięcie, formularz z trzema polami, panel, kurs, lekcja. To 5 do 6 kroków i wymaga własnej skrzynki e-mail.

**Sytuacja bez Stripe (firma chce fakturę i przelew)**

12. Admin może nadać dostęp ręcznie w „Kurse → Kursanten” (`learningController.ts:364-385`, numer zamówienia `MANUELL`). Działa to tylko dla konta, które już istnieje (`:371`, `User.exists`). Nie ma tworzenia zamówienia ani miejsc przez admina. Czyli dokładnie to, co opisał właściciel: każda z 10 osób musi najpierw sama założyć konto, potem admin szuka jej po nazwisku i nadaje dostęp, 10 razy.

### 1.2 Gdzie to się psuje

| Nr | Problem | Dowód w kodzie | Skutek dla firmy |
|---|---|---|---|
| 1 | Limit 6 miejsc na zamówienie | `checkoutController.ts:98-100` | 10 osób = 2 zamówienia, 2 faktury, 2 listy miejsc |
| 2 | Płatność tylko karta i Klarna | `stripe.service.ts:65` | Firma bez karty firmowej nie kupi sama |
| 3 | Admin nie może założyć zamówienia z miejscami | brak takiej funkcji; ręczny dostęp tylko dla istniejącego konta, `learningController.ts:371` | Ścieżka „faktura i przelew” wymaga 10 samodzielnych rejestracji |
| 4 | Każdy pracownik musi mieć własny e-mail | `seatInvite.service.ts:452-453`, `User.ts:45` (e-mail wymagany i unikalny), `OrderSeat.ts:99-106` (ten sam adres raz w zamówieniu) | Operator bez skrzynki nie wejdzie do kursu. Wspólny adres działu też nie zadziała |
| 5 | Hasło i reset hasła tylko przez e-mail | `authController.ts:173-200` | Zapomniane hasło bez skrzynki = telefon do Staplero |
| 6 | Dostęp liczy się od zapłaty dla wszystkich miejsc | `orderSeat.service.ts:56-63` | Firma, która szkoli ludzi partiami, traci dni na miejscach jeszcze nierozdanych. Nierozdane miejsce przepada |
| 7 | Zmiana osoby na zajętym miejscu tylko przez admina | `orderAccess.service.ts:141` | Pracownik odszedł w trakcie: firma musi pisać do Staplero |
| 8 | Zaproszenie w języku kupującego | `orderSeat.service.ts:72` | HR kupuje po niemiecku, pracownik z Ukrainy lub Polski dostaje niemiecki mail. To osłabia główny wyróżnik (4 języki) |
| 9 | Brak wglądu firmy w postęp i zaświadczenia | `seatInvite.service.ts:490-506` | Firma nie ma czym udokumentować szkolenia, musi zbierać potwierdzenia od pracowników |
| 10 | Brak pojęcia „firma” ponad zamówieniem | dane firmy tylko w `Order.billingAddress` (`Order.ts:44-52`) | Druga tura szkoleń to osobna lista, bez wspólnego widoku |
| 11 | Brak wpisywania wielu osób naraz | `OrderSeats.tsx` (jedno miejsce, jedno pole) | Przy 10 osobach jeszcze znośne, przy 30 uciążliwe |

**Do sprawdzenia osobno (ważne dla firm):** zaświadczenie z teorii jest dziś tworzone tylko dla starego modelu kursu (`certificateController.ts:66-104`, oparte o `Course` i `QuizResult`). W nowym silniku kursu (`learningController.ts`) nie znalazłem miejsca, które wystawia `Certificate` po zdanym egzaminie. Jeśli to się potwierdzi, firma nie dostanie dziś dokumentu z teorii niezależnie od wybranego wariantu. Trzeba to zweryfikować przed pracami nad widokiem dla firmy.

### 1.3 Co już działa i nadaje się do użycia

- `OrderSeat` ma wszystko, czego potrzeba dla puli: statusy, daty ważności, pole `language` na miejscu (dziś zawsze ustawiane na język zamówienia), imię i nazwisko, powiązanie z kontem.
- Zajęcie miejsca jest atomowe i odporne na podwójne kliknięcie (`seatInvite.service.ts:456-469`).
- Jedna osoba z dostępem z dwóch źródeł jest obsłużona: dostęp się nie skraca (`courseAccess.service.ts:16-19`), a po odebraniu jednego źródła wraca drugie (`orderAccess.service.ts:34-50`).
- Admin ma „Zugang entziehen” i „Freigeben”, są przypomnienia (2 dni po zakupie, 7 dni przed końcem, 5 dni po zaproszeniu: `seatReminder.service.ts:22-24`).
- Kurs praktyczny: imię i nazwisko uczestników są wymagane już w checkoucie, a osoba jest na liście uczestników także bez konta. Brak e-maila blokuje więc tylko część online, nie dzień praktyczny.

---

## 2. Warianty rozwiązania

### Wariant A: panel firmy z pulą miejsc

Firma ma w panelu jedną listę „Mitarbeiter”. Pula miejsc jest ważna przez ustalony czas. Firma dodaje osoby (z e-mailem), widzi kto zaczął i kto skończył.

- **Firma:** jedno miejsce do zarządzania, lista zamiast pojedynczych pól, dokupienie miejsc do tej samej puli. Najbliższe temu, co właściciel nazwał „panelem dla firmy”.
- **Pracownik:** tak jak dziś (mail, konto z hasłem), czyli nadal wymaga własnej skrzynki. Sam panel nie rozwiązuje problemu nr 4.
- **Admin Staplero:** zakłada pulę ręcznie dla firm płacących przelewem, widzi wszystkie pule.
- **Nakład:** M, jeśli pulą jest zamówienie z miejscami (rozszerzenie `Order` i `OrderSeat`). L, jeśli powstaje osobny model firmy z wieloma administratorami i wieloma zamówieniami.
- **Zmiany:** `Order` (źródło zamówienia, sposób płatności, zasada ważności), `checkoutController.ts` (limit), nowy endpoint admina do tworzenia zamówienia, `OrderSeats.tsx` (lista, dodawanie wielu osób), `AdminOrders.tsx`, szablony maili w 4 językach.
- **Ryzyka:** rozrost zakresu (role w firmie, kilku administratorów), DSGVO przy wglądzie w postęp.
- **OrderSeat:** rozszerzenie. Nowy model `Organization` dopiero wtedy, gdy realnie pojawi się firma z wieloma zamówieniami i kilkoma osobami zarządzającymi.

### Wariant B: kody dostępu do rozesłania

Każde miejsce ma kod (i link z kodem QR). Firma dostaje listę kodów jako PDF lub tabelę i rozdaje je sama: kartką, na tablicy, przez komunikator. Pracownik wchodzi na stronę, wpisuje kod.

Dwie odmiany:

- **B1, kod plus własne konto:** pracownik po wpisaniu kodu zakłada konto z e-mailem i hasłem. Usuwa problem „firma musi znać adresy”, ale nie pomaga osobom bez skrzynki.
- **B2, logowanie samym kodem:** kod jest loginem. Przy pierwszym wejściu pracownik potwierdza imię i nazwisko (dwa pola), wybiera język i ustawia krótki PIN. Kolejne wejścia: kod i PIN. E-mail jest opcjonalny.

Ocena:

- **Firma:** nie musi zbierać adresów. Rozdaje kartki lub przesyła linki. Zgubiony kod lub PIN odnawia sama w panelu.
- **Pracownik:** skan kodu QR, wybór języka, imię i nazwisko, PIN, pierwsza lekcja. 3 kroki, bez skrzynki pocztowej, od początku we własnym języku.
- **Admin Staplero:** mniej zgłoszeń „nie dostałem maila”. Dochodzi obsługa odnowienia kodu.
- **Nakład:** B1 to S do M. B2 to M (nowy sposób logowania, konto bez prawdziwego e-maila, PDF z kodami).
- **Zmiany dla B2:** `OrderSeat` (hash kodu, data aktywacji), `User` (e-mail nieobowiązkowy albo oznaczenie konta kodowego, hash PIN-u), nowa trasa logowania kodem z limitem prób, strona `/start`, generowanie PDF, pominięcie maili systemowych dla kont bez adresu (powitanie, przypomnienie o wygasaniu, reset hasła).
- **Ryzyka:** kod na kartce może znaleźć ktoś inny (ogranicza to PIN ustawiany przy pierwszym użyciu i blokada po kilku błędnych próbach). Kod musi być długi i losowy, w bazie tylko jako hash, tak jak dziś tokeny zaproszeń. Kto naprawdę rozwiązał test, tego nie wiemy, ale tak samo jest dziś przy koncie z hasłem. Tożsamość potwierdza dzień praktyczny.
- **OrderSeat:** rozszerzenie. Kod jest drugim, obok zaproszenia mailowego, sposobem zajęcia tego samego miejsca.

### Wariant C: konta zakładane hurtowo na fikcyjne maile

Staplero (albo firma) tworzy 10 kont typu `firma-01@...`, generuje hasła i wysyła listę loginów i haseł do firmy.

- **Firma:** dostaje gotową listę, na pierwszy rzut oka najprościej.
- **Pracownik:** login i hasło z kartki, 2 kroki.
- **Admin Staplero:** tworzy konta ręcznie lub skryptem.
- **Nakład:** S technicznie. Koszt pojawia się później, w obsłudze.

Szczera ocena ryzyk:

1. **Reset hasła nie działa.** Link idzie na adres, którego nikt nie czyta (`authController.ts:194`). Każde zapomniane hasło to ręczna praca Staplero.
2. **Maile systemowe trafiają w próżnię.** Powitanie, przypomnienia o końcu dostępu, potwierdzenia. Odbicia z nieistniejących adresów psują reputację domeny nadawczej, a to uderza w dostarczalność zwykłych maili do klientów. Jeśli fikcyjna domena należy do kogoś innego, dane osobowe trafiają do obcego podmiotu.
3. **Hasła jawnym tekstem.** Lista haseł idzie mailem do HR, potem dalej. Hasło znają co najmniej trzy strony. W bazie hasła są hashowane, więc listy nie da się odtworzyć: trzeba ją zapisać jawnie albo generować od nowa.
4. **Zaświadczenie na nazwisko.** Dokument bierze nazwisko z konta (`certificateController.ts:96`). Przy koncie „Mitarbeiter 03” ktoś musi nazwisko wpisać ręcznie, z ryzykiem literówek i pomylenia kont między osobami.
5. **DSGVO.** Konto z danymi osoby założone bez jej udziału wymaga poinformowania jej o przetwarzaniu. Adres fikcyjny jest sprzeczny z zasadą prawidłowości danych. Współdzielone lub przekazywane hasła utrudniają wykazanie, kto miał dostęp do wyników.
6. **Pracownicy bez e-maila.** To jedyna realna zaleta wariantu C, ale wariant B2 daje to samo bez wad z punktów 1 do 5.
7. **Dług techniczny.** W bazie zostają setki kont z nieprawdziwymi adresami, których nie da się odróżnić od prawdziwych bez dodatkowego oznaczenia.

Wniosek: wariant C jest protezą wariantu B2. Kod dostępu to w praktyce „login z kartki”, tylko zaprojektowany uczciwie: bez udawanego adresu, bez jawnych haseł, z możliwością odnowienia przez firmę. Nie polecam C.

### Wariant D: hybryda (zamówienie firmowe z miejscami, e-mail albo kod)

Jedna pula miejsc (zamówienie firmowe), a każde miejsce można rozdać na dwa sposoby: zaproszeniem mailowym (już działa) albo kodem dostępu (nowe). Firma wybiera sposób dla każdej osoby. Do tego: zamówienie zakładane przez admina dla firm płacących przelewem, lista osób zamiast pojedynczych pól, widok postępu.

- **Firma:** jedna lista. Biuro dostaje maile, magazyn dostaje kartki z kodami QR. Widzi, kto skończył, i pobiera zaświadczenia.
- **Pracownik:** z mailem 3 do 4 kroków, z kodem 3 kroki. Od początku we własnym języku.
- **Admin Staplero:** zakłada zamówienie firmowe w kilka minut (firma, osoba kontaktowa, liczba miejsc, ważność, numer faktury). Reszta dzieje się po stronie firmy.
- **Nakład:** L w całości, ale dzieli się na kroki S i M, z których każdy działa samodzielnie (rozdział 4).
- **Ryzyka:** zakres. Ogranicza je kolejność: najpierw to, co usuwa największy ból (zamówienie przez admina, limit), potem kody.
- **OrderSeat:** rozszerzenie. Żaden istniejący przepływ nie jest wyrzucany.

### Porównanie

| | A panel z pulą | B1 kod i konto | B2 logowanie kodem | C fikcyjne konta | D hybryda |
|---|---|---|---|---|---|
| Firma nie musi znać e-maili | nie | tak | tak | tak | tak |
| Pracownik bez e-maila | nie | nie | tak | tak | tak |
| Kroki pracownika do lekcji | 5 do 6 | 5 | 3 | 2 | 3 do 4 |
| Reset dostępu bez Staplero | przez e-mail | przez e-mail | firma w panelu | nie | firma w panelu lub e-mail |
| Zaświadczenie na właściwe nazwisko | tak | tak | tak | ryzyko | tak |
| Ryzyko DSGVO i dostarczalności | niskie | niskie | niskie | wysokie | niskie |
| Nakład | M do L | S do M | M | S (plus stała obsługa) | L w krokach |

---

## 3. Tematy przekrojowe

### 3.1 Zakup dla firmy

Fakty: Stripe przyjmuje kartę i Klarnę (`stripe.service.ts:65`). Faktura powstaje automatycznie w Lexware po płatności (`order.service.ts:304`). Strona `/firmenschulung-berlin` to formularz kontaktowy dla szkoleń u klienta, bez zakupu.

Opcje:

- **a) Zamówienie zakładane przez admina.** Firma pisze lub dzwoni, dostaje ofertę i fakturę, płaci przelewem, admin zakłada zamówienie z N miejscami. Nakład S do M. Pasuje do sytuacji opisanej przez właściciela („zgłasza się firma”).
- **b) Wyższy limit w zwykłym checkoucie.** Zmiana stałej i układu formularza. Nakład S. Decyzję o 6 miejscach podjął właściciel 24.11, więc wymaga jego zgody.
- **c) „Kauf auf Rechnung” w checkoucie.** Zamówienie powstaje od razu, dostęp aktywuje się po zaksięgowaniu przelewu albo od razu z terminem płatności. Nakład M, plus ryzyko niezapłaconych faktur.
- **d) Zapytanie ofertowe dla większych grup.** Formularz „ab X Zugängen Angebot anfordern” kierujący do ścieżki a). Nakład S.

Rekomendacja: a) jako pierwszy krok, potem d), a b) tylko jeśli właściciel chce, żeby małe firmy kupowały same więcej niż 6 miejsc. Ceny i rabaty ilościowe to decyzja właściciela: w kodzie jest jedna cena jednostkowa z produktu (`checkoutController.ts:287-300`) i nic o progach. Nie proponuję kwot.

### 3.2 Czy firma widzi postęp, wyniki i zaświadczenia

Fakty: dziś nie widzi nic poza statusem miejsca. Admin Staplero widzi liczbę zaliczonych testów i ukończonych lekcji (`learningController.ts:321-361`), więc dane istnieją.

Kontekst prawny (do potwierdzenia przez prawnika, to nie jest porada prawna):

- Pracodawca odpowiada za to, żeby wózkiem jeździła osoba przeszkolona i pisemnie upoważniona (DGUV Vorschrift 68, § 7). Ma więc uzasadniony interes w informacji, czy pracownik ukończył teorię.
- Podstawą może być wykonanie umowy o pracę i obowiązek prawny pracodawcy (art. 6 ust. 1 lit. b, c lub f DSGVO, § 26 BDSG). Obowiązuje minimalizacja: pracodawcy wystarcza „ukończył, kiedy, dokument”. Liczba prób, czas nauki i odpowiedzi na pojedyncze pytania to już ocena pracownika, której cel szkolenia nie wymaga.
- Pracownik musi o tym wiedzieć z góry (art. 13 DSGVO): jasna informacja na ekranie aktywacji, kto co widzi.
- Trzeba ustalić role: czy Staplero działa wobec firmy jako podmiot przetwarzający (wtedy potrzebna umowa powierzenia, AVV), czy jako samodzielny administrator. Zmiana wymaga też dopisania do `Datenschutz` i prawdopodobnie do `AGB`.

Opcje:

- **a)** Firma nie widzi nic (jak dziś), pracownik sam przekazuje zaświadczenie.
- **b)** Firma widzi status (nie zaczął, w trakcie, ukończył z datą) i pobiera zaświadczenie z teorii.
- **c)** Firma widzi też wyniki testów i liczbę prób.

Rekomendacja: b). Daje firmie dokument do akt i nie wchodzi w ocenę pracownika. Warunek: informacja dla pracownika przy aktywacji i przegląd prawny tekstów.

### 3.3 Ważność dostępu

Fakty: wszystkie miejsca wygasają w tym samym dniu, 30 dni od zapłaty (domyślna wartość z `orderSeat.service.ts:9`, liczona w `:56-63`). To decyzja właściciela Q4 z 24.11.

Opcje:

- **a)** Zostaje jak jest, także dla firm.
- **b)** Dla zamówień firmowych dwie daty: pula ważna do dnia X (do kiedy można rozdać miejsca), a dostęp osoby trwa N dni od jej aktywacji.
- **c)** Admin ustawia datę końca ręcznie przy każdym zamówieniu firmowym.

Rekomendacja: b) tylko dla zamówień firmowych, z wartościami ustawianymi przez admina przy zakładaniu zamówienia. Zwykły sklep zostaje przy zasadzie „od zapłaty”. Powód: firma szkoli ludzi partiami i nowych pracowników w ciągu roku, a przy zasadzie „od zapłaty” każde opóźnienie po jej stronie zjada opłacony czas. Konkretne długości (pula i dostęp osoby) wybiera właściciel.

W modelu: `onlineExpiresAt` na miejscu ustawiane przy aktywacji, a `expiresAt` oznacza koniec ważności puli. Oba pola już istnieją (`OrderSeat.ts:34-36`).

### 3.4 Rotacja i wymiana osoby

Fakty: przed zajęciem miejsca kupujący może zmienić adres lub cofnąć zaproszenie. Po zajęciu tylko admin (`orderAccess.service.ts:141`, decyzja Q6).

Opcje:

- **a)** Zostaje: tylko admin.
- **b)** Firma może sama zwolnić miejsce, dopóki osoba nie zaczęła kursu (zero ukończonych lekcji).
- **c)** Firma może zwolnić miejsce zawsze.

Rekomendacja: b). Chroni przed „jedno miejsce, pięć osób po kolei”, a zdejmuje z admina typowy przypadek „wpisałem złą osobę”.

### 3.5 Pracownik bez e-maila lub bez smartfona

- Bez e-maila: rozwiązuje to kod dostępu (B2). Dziś niemożliwe.
- Bez smartfona: kurs działa w przeglądarce, więc wystarczy komputer w biurze lub tablet na hali. Kod z kartki wpisuje się ręcznie, dlatego kod powinien być krótki do przepisania (grupy znaków, bez liter i cyfr łatwych do pomylenia), a link z QR jest tylko skrótem.
- Wspólne urządzenie na hali: po zakończeniu sesji musi być wyraźne „Abmelden”, a sesja kodowa powinna trwać krócej niż obecne 7 dni (`config/jwt.ts:24`).

### 3.6 Logowanie bez hasła

Opcje:

- **a)** Hasło jak dziś.
- **b)** Link logujący wysyłany mailem (dla osób z e-mailem): bez wymyślania hasła, mniej porzuceń na formularzu.
- **c)** Kod i PIN (dla osób bez e-maila).

Rekomendacja: c) jako część kodów dostępu, b) jako osobny, późniejszy krok. Samo zaproszenie już dziś jest w połowie linkiem logującym: token potwierdza adres, hasło jest potrzebne tylko do powrotu.

### 3.7 Wiele firm i jedna osoba w kilku firmach

Fakty: dostęp jest jeden na osobę i kurs (`UserCourse.ts:34`). Drugie źródło wydłuża dostęp i nigdy go nie skraca (`courseAccess.service.ts:16-19`). Po odebraniu jednego źródła wraca drugie (`orderAccess.service.ts:34-50`).

Wnioski:

- Osoba z kontem mailowym zaproszona przez drugą firmę zachowuje konto i postęp. Wtedy druga firma zobaczyłaby postęp zrobiony „u pierwszej”. Przy widoku dla firmy (3.2) trzeba pokazywać tylko status i dokument, co i tak wynika z rekomendacji.
- Konta kodowe są z natury przypisane do jednego miejsca. Pracownik tymczasowy w dwóch firmach miałby dwa konta kodowe. Można to łagodzić, pozwalając dopisać e-mail do konta kodowego i przenieść się na zwykłe konto.
- Osobny model firmy z wieloma zamówieniami nie jest potrzebny na start. Kupujący widzi wszystkie swoje zamówienia w jednym panelu. Wspólna lista ponad zamówieniami to późniejsze usprawnienie widoku.

### 3.8 Część praktyczna

Fakty: w pakiecie (praktyka z teorią online) miejsca są typu „practical”, mają imię i nazwisko z checkoutu i datę części online (`orderSeat.service.ts:110-131`). Uczestnik jest na liście kursu także bez konta. Admin może dopisać uczestnika ręcznie (`practicalcourseController.ts:294-350`).

Wnioski:

- Dla firmy, która zamawia szkolenie u siebie (`/firmenschulung-berlin`), naturalny pakiet to: admin zakłada zamówienie firmowe z N miejscami online, pracownicy robią teorię przed dniem praktycznym, a firma i instruktor widzą, kto jest gotowy.
- Zasada „praktyczny ważny do dnia kursu” zostaje bez zmian.
- Kod dostępu powinien działać także dla miejsc z pakietu, bo tam problem braku e-maila jest ten sam.

### 3.9 Język

Fakty: zaproszenie i strona zaproszenia są w języku kupującego (decyzja Q8 z 24.11). Pole `language` na miejscu istnieje, ale nie jest używane niezależnie.

Rekomendacja: przy kodzie dostępu pracownik wybiera język sam na pierwszym ekranie (cztery duże przyciski, bez czytania czegokolwiek wcześniej). Przy zaproszeniu mailowym: mail krótki, z tym samym zdaniem w czterech językach nad przyciskiem, albo wybór języka przy osobie na liście. To wraca do decyzji Q8, więc jest w pytaniach do właściciela.

---

## 4. Rekomendacja

**Wariant D (hybryda) zbudowany na istniejących zamówieniach i miejscach, wdrażany od strony admina.** Bez nowego modelu firmy na start. Bez fikcyjnych kont.

Uzasadnienie w trzech zdaniach: największy ból właściciela (firma płaci przelewem, a 10 osób musi samodzielnie zakładać konta) znika już po pierwszym kroku, który jest mały. Drugi realny problem branży (operator bez własnego e-maila) rozwiązują kody, które dają wygodę „loginów na kartce” bez ich wad. Wszystko jest rozszerzeniem tego, co powstało w `680216c`, więc nic nie idzie do kosza.

### Kolejność kroków

Każdy krok da się pokazać na `localhost:8080` (390x844 i 1440x900), zaakceptować osobno i wdrożyć bez następnych. Teksty od razu w DE, EN, PL, UK.

| Krok | Co powstaje | Co widać na lokalnym serwerze | Nakład |
|---|---|---|---|
| 1 (MVP) | Admin zakłada zamówienie firmowe: firma, osoba kontaktowa (Vorname, Nachname, e-mail), kurs, liczba miejsc bez limitu 6, ważność, numer faktury. Osoba kontaktowa dostaje maila z linkiem do ustawienia hasła i widzi miejsca w panelu | Admin → Bestellungen → „Firmenbestellung anlegen”; panel kupującego z N miejscami | M |
| 2 | Lista osób zamiast pojedynczych pól: wklejenie wielu adresów naraz, podgląd przed wysyłką, limity wysyłek dopasowane do liczby miejsc | Panel kupującego, zakładka zamówienia | S do M |
| 3 | Kod dostępu: miejsce można rozdać kodem zamiast mailem; strona `/start` (język, Vorname, Nachname, PIN), wejście prosto do kursu; PDF z kodami i QR do druku; firma odnawia kod | Panel kupującego („Code erstellen”, PDF), strona `/start` na telefonie | M |
| 4 | Ważność od aktywacji dla zamówień firmowych (pula do dnia X, dostęp osoby N dni od startu) | Daty przy miejscach w panelu i w adminie | S |
| 5 | Widok postępu dla firmy: status, data ukończenia, pobranie zaświadczenia; informacja dla pracownika przy aktywacji. Wcześniej: weryfikacja wystawiania zaświadczenia z teorii w nowym kursie (punkt 1.2) | Panel kupującego, ekran aktywacji | M |
| 6 | Firma sama zwalnia miejsce, dopóki osoba nie zaczęła | Panel kupującego | S |
| 7 | Sprzedaż: formularz zapytania dla grup, ewentualnie wyższy limit w checkoucie, sekcja „für Firmen” na stronie produktu | Strona produktu i checkout | S do M |
| 8 (opcjonalnie) | Link logujący mailem; wspólna lista osób ponad zamówieniami; model firmy z kilkoma administratorami | do decyzji po pierwszych firmach | M do L |

MVP to krok 1. Po nim scenariusz „firma, 10 osób, faktura” wygląda tak: admin zakłada zamówienie, kupujący wpisuje 10 adresów, pracownicy klikają link. Nadal z e-mailami, ale bez dwóch zamówień, bez karty i bez ręcznego nadawania dostępu dziesięć razy. Krok 3 usuwa wymóg e-maila.

### Zmiany w modelach (szkic, do doprecyzowania przy specyfikacji)

- `Order`: źródło (`stripe` albo `manual`), sposób płatności i numer faktury zewnętrznej, zasada ważności (od zapłaty albo od aktywacji), data końca puli. Zamówienie ręczne nie ma sesji Stripe i nie tworzy faktury w Lexware automatycznie (albo tworzy, do decyzji).
- `OrderSeat`: hash kodu dostępu, data aktywacji, sposób zajęcia (zaproszenie albo kod). Pole `language` zaczyna znaczyć język osoby.
- `User`: konto kodowe, czyli e-mail nieobowiązkowy lub pusty z oznaczeniem typu konta, hash PIN-u. To najdelikatniejsza zmiana, bo `email` jest dziś wymagany i unikalny (`User.ts:45`) i zakłada go wiele miejsc w kodzie (maile, wyszukiwanie w adminie, zaświadczenie z `userEmail`).
- Bez zmian: `UserCourse`, mechanizm zajęcia miejsca, odbieranie dostępu.

### Wymagania bezpieczeństwa dla kodów (z przeglądu)

- Kod losowy z generatora kryptograficznego, w bazie tylko hash, jak tokeny zaproszeń (`seatInvite.service.ts:6`).
- Limit prób na adres IP i na kod, blokada po serii błędnych PIN-ów, odblokowanie przez firmę (nowy kod).
- Kod jednorazowy do aktywacji: po ustawieniu PIN-u sam kod bez PIN-u nie wystarcza.
- PDF z kodami generowany na żądanie zalogowanego kupującego, nie wysyłany mailem jako załącznik. Odnowienie kodu unieważnia stary.
- Konto kodowe nigdy nie dostaje uprawnień admina i nie może kupować bez dopisania e-maila.
- Maile systemowe pomijają konta bez adresu, żeby nie generować odbić.

---

## 5. Pytania do właściciela (do sesji grilling)

Kolejność od najważniejszego. Przy każdym opcje i rekomendacja.

**1. Który wariant budujemy?**
- a) Panel z pulą, tylko e-maile (A)
- b) Kody dostępu (B)
- c) Konta na fikcyjne maile (C)
- d) Hybryda: zamówienie firmowe, miejsce rozdawane mailem albo kodem (D)

Rekomendacja: d).

**2. Od czego zaczynamy?**
- a) Od zamówienia firmowego zakładanego przez admina (krok 1)
- b) Od kodów dostępu
- c) Od podniesienia limitu w checkoucie

Rekomendacja: a). Najmniejszy krok, który usuwa opisany problem.

**3. Jak firma płaci?**
- a) Tylko Stripe, jak dziś
- b) Faktura i przelew obsługiwane ręcznie, admin zakłada zamówienie po wpłacie
- c) Jak b), ale dostęp od razu, z terminem płatności
- d) „Kauf auf Rechnung” samoobsługowo w checkoucie

Rekomendacja: b) na start. c) dla znanych klientów jako decyzja admina przy zamówieniu.

**4. Czy pracownik może wejść do kursu bez własnego e-maila?**
- a) Nie, e-mail zawsze wymagany
- b) Tak, kodem i PIN-em (konto bez e-maila)
- c) Tak, ale przez konta na fikcyjne adresy

Rekomendacja: b).

**5. Od kiedy liczy się dostęp w zamówieniach firmowych?** (zmienia Q4 z 24.11 tylko dla firm)
- a) Od zapłaty, jak w sklepie
- b) Od aktywacji przez osobę, a pula ma własną datę końca
- c) Admin wpisuje datę końca ręcznie

Rekomendacja: b). Do ustalenia przez właściciela: jak długo ważna jest pula i ile dni trwa dostęp osoby.

**6. Co firma widzi o pracownikach?**
- a) Tylko status miejsca, jak dziś
- b) Status nauki (nie zaczął, w trakcie, ukończył z datą) i zaświadczenie do pobrania
- c) Dodatkowo wyniki testów i liczbę prób

Rekomendacja: b), po przeglądzie tekstów przez prawnika (Datenschutz, AGB, ewentualnie AVV).

**7. Limit miejsc.**
- a) 6 w checkoucie zostaje, więcej tylko przez zamówienie od admina
- b) Wyższy limit w checkoucie
- c) Bez limitu w checkoucie

Rekomendacja: a) na start, z wyraźnym odesłaniem „mehr als 6 Zugänge: Angebot anfordern”.

**8. Kto może wymienić osobę na miejscu?** (zmienia Q6 z 24.11)
- a) Tylko admin
- b) Firma sama, dopóki osoba nie zaczęła kursu
- c) Firma zawsze

Rekomendacja: b).

**9. Język dla pracownika.** (zmienia Q8 z 24.11)
- a) Zawsze język kupującego
- b) Kod: pracownik wybiera sam na pierwszym ekranie. Mail: krótki tekst w czterech językach
- c) Firma wybiera język przy każdej osobie

Rekomendacja: b). Nie dokłada pracy firmie i wspiera wyróżnik „4 języki”.

**10. Ceny dla firm.**
- a) Ta sama cena za miejsce
- b) Progi ilościowe
- c) Oferta indywidualna od określonej liczby miejsc

Rekomendacja: decyzja właściciela, kwot nie proponuję. Technicznie przy zamówieniu od admina cena jest wpisywana ręcznie, więc a), b) i c) są możliwe bez dodatkowej pracy.

**11. Faktura dla zamówienia zakładanego przez admina.**
- a) Admin wystawia w Lexware ręcznie i wpisuje numer
- b) System wystawia w Lexware automatycznie przy założeniu zamówienia

Rekomendacja: a) na start, b) gdy takich zamówień będzie dużo.

**12. Osobny model firmy (kilku administratorów, jedna lista ponad zamówieniami).**
- a) Nie teraz, kupujący jest jedynym zarządzającym
- b) Od razu

Rekomendacja: a). Wrócić do tematu po pierwszych kilku firmach.

---

## Użyte skille

- `domain-modeling`: uporządkowanie pojęć (kupujący, miejsce, pracownik, zaproszenie, kod dostępu) i sprawdzenie ich z kodem; decyzja „rozszerzyć OrderSeat czy nowy model”. W repo nie ma `GLOSSARY.md`, a zadanie nie obejmowało zmian poza tym dokumentem, więc słownik jest na początku pliku.
- `signup`: ocena liczby kroków i pól od zaproszenia do pierwszej lekcji, zasada „najmniej pól, wartość przed rejestracją”, wersja na telefon.
- `security-review`: ocena kont na fikcyjne maile, kodów dostępu, PIN-u i limitów prób, przegląd istniejącego mechanizmu tokenów. Skill jest szablonem przeglądu zmian w gałęzi, więc użyłem go jako listy kontrolnej, bez uruchamiania pełnej procedury.

Nie użyłem `pricing` ani `offers`: bez danych o cenach i kosztach od właściciela dałyby tylko zgadywanie kwot, a zasada mówi „liczby tylko sprawdzone”.
