# Wdrożenie main na produkcję: zgodność z bazą danych

Stan na 2026-12-02. Analiza kodu `origin/main` = `680216c` względem kandydatów na stan produkcji (`eb01c8d` z 29.09, `ee6f7b5` z 28.10). Tylko analiza repozytorium: nie łączono się z serwerem ani z produkcyjną bazą, więc wszystko, co dotyczy faktycznych danych (duplikaty adresów, flagi admina, terminy bez języka), trzeba potwierdzić podglądem skryptów na serwerze.

## Wniosek

Wdrożenie main nie „rozjedzie” bazy. Wszystkie zmiany schematów są addytywne (nowe pola opcjonalne, nowe kolekcje). Nie ma zmian nazw kolekcji, zmian typów, nowych pól wymaganych w istniejących kolekcjach ani nowych unikalnych indeksów na istniejących kolekcjach. Serwer przy starcie niczego nie migruje ani nie kasuje. Żaden skrypt migracyjny nie jest warunkiem uruchomienia serwera.

Realne ryzyka są trzy i dotyczą nie danych, tylko dostępu i procesu:

1. Admin tylko z flagi `isAdmin` w bazie (koniec listy adresów w kodzie). Trzeba sprawdzić flagi przed wdrożeniem.
2. Nieznany stan kodu na serwerze (ręczne edycje, być może nowszy checkout niż zakładamy).
3. Rollback po tym, jak nowy admin zapisze `productIds` w terminach: stary kod tego pola nie zna.

## Co wiadomo o stanie serwera

- `c317af4` („zmiana z serwera”, 04.11): na serwerze ktoś ręcznie zmienił adres `/kursy` na `/schulungen`; commit przenosi tę zmianę do repo (16 plików, w tym `src/App.tsx`, `Navbar.tsx`, `backend/src/services/openaiService.ts`). Na serwerze mogą więc leżeć niezacommitowane edycje tych samych plików. `git pull` może się na nich zatrzymać.
- `35d7d63` („poprawki z serwera”, 12.11): atrybut `lang` w layoucie maila i `info@staplero.de` w stopce (`backend/src/services/emailTemplates.ts`). To samo: możliwa lokalna edycja pliku na serwerze.
- Commity `bc9130e` (10.11) i `fe8211a` (24.11) powstały z innej tożsamości git („Konrad”, inny adres) niż reszta („K.Lopuch”) i były wciągane do lokalnego repo przez `git pull`. Istnieje więc drugi klon repo na poziomie co najmniej `fe8211a`. Jeśli tym klonem jest serwer, to backend na produkcji może już działać na kodzie z listopada, a stary wygląd admina wynikałby tylko z nieprzebudowanego frontendu (`dist`). Tego nie da się rozstrzygnąć z repo. Pierwszy krok checklisty to sprawdzenie `git log -1` i `git status` na serwerze.
- `backend/node_modules` jest śledzony w git (6408 plików) mimo wpisu w `.gitignore`. Nowych zależności (`imapflow`, `mailparser`, `nodemailer`) w repo nie ma, więc na serwerze trzeba uruchomić `npm install`. Po nim `git status` pokaże dużo zmian w `node_modules`; to szum, nie edycje kodu.
- Lokalne drzewo robocze ma niezacommitowane zmiany (`src/App.tsx`, `src/pages/Index.tsx`, `index.html`, `src/index.css`, `backend/fix-admin.js`). Wdrażać należy commit `680216c` z origin, a nie stan z dysku dewelopera.

## 1. Zmiany schematów (backend/src/models)

### Istniejące kolekcje

| Kolekcja | Zmiana | Od | Stare dokumenty | Migracja |
|---|---|---|---|---|
| `users` | `email`: dodane `trim`, `lowercase` (User.ts:45); nowe opcjonalne `language` (enum de/en/uk/pl) | 680216c | Czytane bez zmian. Indeks unikalny na `email` już istniał, nie jest przebudowywany. Stary adres z wielką literą zostaje w bazie, logowanie znajduje go zapasowym wyszukiwaniem bez rozróżniania liter (utils/email.ts:15-23) | Zalecana: `normalizeEmails` |
| `orders` | Nowe opcjonalne: `items[].accessDays`, `productId`, `language`, `buyerParticipates` (domyślnie true, Order.ts:181), `seatInvites`, `paymentFailedAt`, `accessRevokedAt/By`, `seatReminderFirstAt/LastAt` | bc9130e–680216c | Zgodne. Brak `buyerParticipates` = kupujący uczestniczy, brak `accessDays` = 30 dni, brak `language` = de | Nie |
| `locations` | `dates[].languages` (domyślnie `[]`) od ee6f7b5; `dates[].productIds` opcjonalne (Location.ts:46) od 980bf01 | ee6f7b5, 980bf01 | Zgodne, szczegóły w punkcie 2 | Nie |
| `products` | Nowe opcjonalne: `onlineAccessDays` (1–365), `emailTemplate`, `durationDays` (1–30) | bc9130e, 980bf01 | Zgodne. Typy produktu bez zmian (`online`, `normal`), `locationIds`, `includesOnlineAccess`, `linkedCourseId` bez zmian | Nie |
| `usercourses` | Nowe opcjonalne `seatId`, `revokedAt` | 680216c | Zgodne. Dostęp do kursu nadal liczy się wyłącznie z `usercourses` (learningController.ts:19-25, checkCourseAccess.ts:20) | Nie |
| `lessonprogresses` | Nowe opcjonalne `score`, `total`, `passed`, `attempts` | 980bf01 | Zgodne (kolekcja istnieje dopiero od 283b69f) | Nie |
| `courses`, `topicprogresses`, `lastpositions`, `quizresults`, `certificates`, `practicalcourseparticipants`, `notifyrequests` | Brak zmian modelu między eb01c8d a main | – | – | Nie |

### Nowe kolekcje (powstają puste, same)

`orderseats` (680216c), `emailtemplates` (fe8211a), `inboxthreads`, `inboxsettings` (2a7322b), `questionbanks`, `bankprogresses` (980bf01), `tutorquestions` (7926b52), `learningcourses` (283b69f; nowa tylko jeśli produkcja jest na eb01c8d).

Unikalne indeksy są wyłącznie na nowych kolekcjach (np. `orderseats`: `orderId+seatIndex`, częściowy `orderId+email` dla statusów invited/claimed), więc nie mogą się wyłożyć na starych danych.

### Co serwer robi z bazą przy starcie

Tylko `PracticalCourseParticipant.syncIndexes()` (server.ts:111). Ten sam kod był już w eb01c8d, więc to nic nowego. Poza tym Mongoose sam zakłada indeksy nowych kolekcji. Żadnych `deleteMany`, `drop`, `updateMany` przy starcie.

## 2. Terminy i produkty

### Termin bez `productIds` (wszystkie stare terminy)

- Sklep: widoczny przy każdym produkcie przypisanym do miejsca, dokładnie jak dotąd (productController.ts:7-8, 72, 108).
- Checkout: przechodzi; blokada „Termin gehört nicht zu diesem Produkt” działa tylko, gdy termin ma listę produktów (checkoutController.ts:387-390).
- Admin: plakietka „Alle Schulungen” (AdminPlaces.tsx:163), w edytorze produktu dopisek „bisher bei allen Produkten” (AdminProducts.tsx:888).

Uwaga na zachowanie nowego admina: odznaczenie takiego terminu w edytorze jednego produktu zapisuje w terminie listę pozostałych produktów tego miejsca, a gdy innych nie ma, wartość `["-"]`, czyli „termin przy żadnym produkcie, niewidoczny w sklepie” (src/pages/admin/productDates.ts:31-35). To działanie zamierzone, ale od tej chwili termin przestaje być „u wszystkich”.

### Termin bez `languages`

- Nie znika ze sklepu. Backend uzupełnia języki z nazwy lokalizacji, np. „Berlin (auf Polnisch) …” daje `pl` (utils/courseLocation.ts:21-22, użyte w productController.ts:76 i 108).
- Jeśli w nazwie lokalizacji nie ma języka w nawiasie: termin jest na liście przy filtrze „wszystkie”, ale bez flag i znika po wybraniu konkretnego języka w filtrze (ProductDetail.tsx:251-258). Da się go kupić.
- Admin pokazuje ostrzeżenie „Sprache fehlt” (AdminPlaces.tsx:164). Zapis edytowanego terminu wymaga co najmniej jednego języka (AdminPlaces.tsx:207), więc przy pierwszej edycji trzeba go uzupełnić.
- Jeśli produkcja jest na ee6f7b5 lub nowszym, pole `languages` już istnieje i nic się nie zmienia.

Po wdrożeniu warto przejść zakładkę z terminami i uzupełnić języki tam, gdzie świeci „Sprache fehlt”.

### Produkt

Stare produkty bez `durationDays`, `onlineAccessDays`, `emailTemplate` działają: brak `durationDays` = panel nie podpowiada daty końca; brak `onlineAccessDays` = 30 dni; brak `emailTemplate` = szablon maila dobierany z liczby dni terminu. `includesOnlineAccess` + `linkedCourseId` działają jak dotąd, kurs brany jest z produktu, nie z żądania (checkoutController.ts:391-394).

## 3. Skrypty (backend/src/scripts)

Uruchamiane z katalogu `backend`, czytają `MONGO_URI` z `.env`.

| Skrypt | Wymagany | Co robi | Podgląd | Idempotentny |
|---|---|---|---|---|
| `setAdmin.ts --list` | Tak, jako kontrola | Wypisuje konta z `isAdmin=true` | Tylko odczyt | Tak |
| `setAdmin.ts <email> --apply` | Tylko gdy `--list` nie pokaże właściwego konta | Ustawia `isAdmin` na jednym koncie | Tak, bez `--apply` | Tak |
| `normalizeEmails.ts` | Zalecany | `users.email` na małe litery i bez spacji. Kolizji nie scala i nie usuwa, tylko wypisuje | Tak, domyślnie; zapis z `--apply` | Tak |
| `backfillSeats.ts` | Nie (opcjonalny) | Tworzy `orderseats` dla opłaconych starych zamówień, dopisuje `seatId` w `usercourses`. Nie wysyła maili, nie zmienia dostępów | Tak, domyślnie; zapis z `--apply` | Tak |
| `importDemoCourse.ts` | Nie (decyzja biznesowa) | Zapisuje nowy kurs v2 do `learningcourses` (slug `staplerschein-theorie`). Gdy kurs już istnieje, odmawia bez `--force` | Brak trybu podglądu | Bez `--force` tak |
| `importQuestionBank.ts` | Nie (decyzja biznesowa) | Zakłada katalog pytań w `questionbanks`; dopisuje tylko brakujące pytania. `--reset` nadpisuje zmiany z panelu | Brak trybu podglądu | Tak (bez `--reset`) |
| `seedProducts.ts`, `seedStufe1Product.ts` | Nie | Stare seedy produktów z września | – | Nie uruchamiać |
| `testInvoiceSystem.ts`, `Testwithproductiondata.ts` | Nie | Testy: tworzą i kasują zamówienia `TEST-…` i konto testowe | – | Nie uruchamiać na produkcji |
| `buildSignatures.ts` | Nie | Generuje pliki HTML podpisów, nie dotyka bazy | – | – |
| `backend/fix-admin.js` | Nie | Stary skrypt z listą adresów; zastąpiony przez `setAdmin.ts` | – | Nie uruchamiać |

Kolejność: kopia bazy, potem `setAdmin --list` (przed startem nowego kodu), potem `normalizeEmails` (podgląd, ewentualnie `--apply`), po starcie nowego kodu opcjonalnie `backfillSeats`.

### Admin tylko z flagi

Nowy kod wpuszcza do admina wyłącznie konto z `isAdmin === true` w bazie (authMiddleware.ts:36). Stary kod miał listę adresów (`info@staplero.com`, `k.lopuch@satisfly.co`) i przy każdym logowaniu oraz każdym żądaniu z tokenem zapisywał tym kontom `isAdmin=true` w bazie. Konto z listy, które choć raz logowało się na starym kodzie, flagę więc już ma. Bez flagi zostanie tylko konto, które nigdy się nie logowało, albo admin używający innego adresu niż te dwa. Dlatego `setAdmin --list` uruchamiamy przed przełączeniem kodu; naprawa po fakcie też jest możliwa (skrypt działa od razu, bez restartu).

### Adresy e-mail różniące się wielkością liter

Stara rejestracja porównywała adresy dosłownie, więc w bazie mogą być dwa konta typu `Jan@x.de` i `jan@x.de`. Indeks się na tym nie wyłoży (nie jest przebudowywany). Skutek po wdrożeniu: logowanie dowolną pisownią trafia najpierw w konto zapisane małymi literami (utils/email.ts:18-20), więc drugie konto z pary staje się niedostępne przez logowanie. Pojedyncze konta z wielką literą logują się normalnie. Podgląd `normalizeEmails` pokaże, czy takie pary w ogóle istnieją; rozstrzyga je właściciel ręcznie.

### Zmienne środowiskowe

Serwer wstanie bez żadnej nowej zmiennej. Nowe zmienne względem ee6f7b5 są opcjonalne: `TRUST_PROXY` (domyślnie `loopback`, poprawne dla nginx na tej samej maszynie; inaczej limity logowania liczą wszystkich jako jedno IP), `INBOX_*` i `N8N_INBOX_WEBHOOK_URL` (skrzynka w panelu; bez danych IMAP pobieranie poczty się nie włącza, server.ts:129), `TUTOR_AI_MODEL`, `TUTOR_DAILY_LIMIT`, `MAIL_DRY_RUN` (działa tylko poza produkcją).

`JWT_SECRET`: brak nie zatrzymuje serwera, ale tokeny są wtedy podpisywane jawnym słowem „secret” i serwer wypisuje ostrzeżenie (config/jwt.ts:8-20). To samo zachowanie miał stary kod, więc wdrożenie niczego tu nie psuje, a obecne sesje pozostają ważne. Jeżeli na produkcji `JWT_SECRET` nie jest ustawiony, to jest to luka bezpieczeństwa (każdy może podrobić token, także admina) i należy ją zamknąć; ustawienie nowego sekretu wyloguje wszystkich.

Frontend: bez nowych zmiennych (`VITE_API_URL`, `VITE_RECAPTCHA_SITE_KEY` jak dotąd).

## 4. Kolekcje starego kursu

`courses`, `topicprogresses`, `quizresults`, `lastpositions`: modele, kontrolery i trasy bez zmian między eb01c8d a main. Żaden skrypt migracyjny ich nie dotyka (`importDemoCourse` pisze tylko do `learningcourses`, `importQuestionBank` tylko do `questionbanks`). Stare trasy `/course/...` zostają w aplikacji, a nowy panel pokazuje stare kursy obok nowych (src/pages/learn/Panel.tsx:169-170, 204).

`usercourses` zmieniają tylko operacje, które już były albo są świadomym działaniem:

- nocne wygaszanie dostępów po terminie (order.service.ts:342-345), bez zmian względem starego kodu;
- nadanie dostępu po płatności; nowość na korzyść klienta: aktywny, dłuższy dostęp nie jest już skracany (courseAccess.service.ts:16-19);
- `backfillSeats --apply` dopisuje `seatId`, nic więcej;
- ręczne akcje admina „Zugang entziehen” / „Platz freigeben”.

Kasowanie kursu starego typu istnieje tylko jako ręczna akcja admina (courseController.ts:67), tak jak dotąd. Usunięcie nowego kursu v2 w adminie kasuje też jego postępy w `lessonprogresses` (learningController.ts:401-402).

## 5. Tabela ryzyk

| Ryzyko | Poziom | Skutek | Zabezpieczenie |
|---|---|---|---|
| Nieznany stan serwera: ręczne edycje, być może nowszy kod niż zakładany | Wysokie | `git pull` zatrzymany konfliktem albo utrata poprawek zrobionych na serwerze | `git status`, `git log -1`, `git diff` na serwerze przed pull; zapis diffu do pliku |
| Konto admina bez flagi `isAdmin` w bazie | Wysokie (łatwe do sprawdzenia) | Nikt nie wejdzie do admina | `setAdmin.ts --list` przed wdrożeniem, w razie potrzeby `--apply` |
| Rollback po zapisaniu `productIds` w terminach | Średnie | Stary kod pokaże terminy przy wszystkich produktach, także ukryte (`"-"`); edycja terminu w starym adminie skasuje `productIds` | Po wdrożeniu naprawiać w przód; rollback kodu tylko razem z decyzją o bazie (patrz Rollback) |
| Pary kont różniące się wielkością liter w adresie | Średnie | Jedno konto z pary nie może się zalogować | Podgląd `normalizeEmails`, ręczne rozstrzygnięcie kolizji |
| Brak `JWT_SECRET` na produkcji (jeśli tak jest) | Średnie, niezależne od wdrożenia | Podrabialne tokeny | Sprawdzić `.env`; ustawić sekret w dogodnym momencie (wyloguje wszystkich) |
| Brak `npm install` po pull | Średnie | Backend nie wstanie (brak `imapflow`, `mailparser`, `nodemailer`) | `npm install` i `npm run build` w checkliście |
| Stary frontend w cache przeglądarki przy nowym backendzie | Niskie | Chwilowe błędy w checkoucie lub adminie do odświeżenia strony | Wdrażać backend i frontend razem, poza godzinami ruchu |
| Terminy bez języka | Niskie | Brak flag, znikają przy filtrze języka | Uzupełnić w adminie tam, gdzie „Sprache fehlt” |
| `backfillSeats` | Niskie | Tworzy wolne miejsca dla dodatkowych uczestników starych zamówień grupowych (widoczne w panelu kupującego) | Najpierw podgląd; można pominąć |
| Limity logowania za proxy | Niskie | Przy innym proxy niż lokalny nginx wszyscy liczeni jako jedno IP | Ustawić `TRUST_PROXY` zgodnie z infrastrukturą |
| Zmiany schematów | Niskie | Brak, wszystko addytywne | Kopia bazy |

Obserwacja poza zakresem: cron z przypomnieniami o wolnych miejscach (`setupCronJobs` w jobs/scheduledTasks.ts:8) nie jest nigdzie wywoływany, więc te przypomnienia obecnie nie wychodzą. Jeśli zostanie włączony po `backfillSeats`, kupujący stare zamówienia grupowe z przyszłym terminem dostaną przypomnienie o „wolnych miejscach”. Do decyzji przed włączeniem.

## Checklista wdrożenia

Przed wdrożeniem (na serwerze, bez zmian):

1. `git log -1 --format='%h %ad %s'` i `git status --short | grep -v node_modules`: ustalić faktyczny commit i ręczne edycje. Zapisać `git diff > ~/serwer-przed-wdrozeniem.diff`.
2. Porównać ręczne edycje z `c317af4` i `35d7d63`. To, co już jest w main, można odrzucić; resztę zgłosić właścicielowi przed nadpisaniem.
3. Sprawdzić `backend/.env`: `MONGO_URI`, `JWT_SECRET`, `FRONTEND_URL`, klucze Stripe, Resend, OpenAI. Zrobić kopię pliku.
4. Kopia bazy: `cd backend && ./scripts/backup-mongo.sh`. Skrypt wypisuje listę kolekcji z liczbą dokumentów; sprawdzić, że są `users`, `orders`, `locations`, `products`, `courses`, `usercourses`, `topicprogresses`, `quizresults`. Skopiować plik poza serwer.
5. `npx ts-node src/scripts/setAdmin.ts --list`: potwierdzić, że właściwe konta mają flagę. Jeśli nie: `setAdmin.ts <email>` (podgląd), potem z `--apply`.
6. `npx ts-node src/scripts/normalizeEmails.ts` (podgląd): zapisać wynik. Kolizje pokazać właścicielowi.
7. Zapisać kopię obecnych katalogów zbudowanych (`backend/dist`, frontend `dist`) i hash commita do rollbacku.

Wdrożenie (poza godzinami ruchu):

1. Jeśli są ręczne edycje: `git stash` (albo odrzucenie po uzgodnieniu). Potem `git pull --ff-only origin main` i kontrola, że `git log -1` pokazuje `680216c`.
2. `cd backend && npm install && npm run build`.
3. W katalogu głównym: `npm install && npm run build` (frontend), publikacja `dist` tak jak dotychczas.
4. `normalizeEmails.ts --apply` (jeśli podgląd pokazał zmiany; kolizje zostają nietknięte).
5. Restart backendu. W logach: „MongoDB connected”, „PracticalCourseParticipant indexes synced”, brak ostrzeżenia o `JWT_SECRET`.

Test po wdrożeniu:

1. Logowanie admina, wejście do `/admin`: produkty, miejsca i terminy, zamówienia, użytkownicy.
2. Sklep `/schulungen` i karta produktu: liczba terminów zgodna ze stanem sprzed wdrożenia, języki przy terminach.
3. Logowanie zwykłego kursanta ze starym kursem: panel pokazuje kurs, `/course/...` otwiera się, postęp jest zachowany.
4. Checkout do ekranu płatności Stripe dla jednego produktu z terminem i jednego online (bez płacenia albo płatność testowa uzgodniona z właścicielem).
5. Reset hasła i rejestracja na adres testowy.
6. Opcjonalnie: `backfillSeats.ts` (podgląd), przejrzenie listy z właścicielem, potem `--apply`.
7. Uzupełnić języki terminów oznaczonych „Sprache fehlt”.

Rollback:

- Kod: `git checkout <hash z kroku 7>`, przywrócenie zapisanych katalogów `dist` (albo przebudowa), restart. Stary kod czyta bazę po wdrożeniu bez problemu: nowe pola i kolekcje ignoruje.
- Baza: przywracać tylko, gdy dane faktycznie zostały uszkodzone. `mongorestore --drop` cofa też zamówienia i rejestracje z czasu po kopii, więc najpierw `--dryRun`, a w miarę możliwości przywracać pojedyncze kolekcje przez `--nsInclude` (instrukcja w nagłówku `backend/scripts/backup-mongo.sh`).
- Wyjątki przy samym cofnięciu kodu: jeśli w nowym adminie zapisano już `productIds` przy terminach, stary sklep pokaże je przy wszystkich produktach; zamówienia z kilkoma dostępami i zaproszenia kupione na nowym kodzie nie mają obsługi w starym. W takiej sytuacji lepiej naprawiać w przód.
- `normalizeEmails --apply` nie wymaga cofania: stary kod loguje po dokładnym adresie, więc po normalizacji użytkownik wpisujący adres wielką literą nie zaloguje się na starym kodzie. To dodatkowy powód, by po `--apply` nie wracać do starego kodu bez potrzeby.
