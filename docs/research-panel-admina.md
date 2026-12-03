# Panel admina Staplero: research i koncepcja wyglądu „krystalicznie, jak Apple”

Data: 2026-12-03. Autor: Projektant stron (devlopen). Status: **propozycja do akceptacji, nic nie wdrożone**.
Makieta: `public/demo/admin-koncepcja.html` (http://localhost:8080/demo/admin-koncepcja.html), zrzuty: `design/zrzuty/2026-12-03-admin-koncepcja/`.

## Skąd wnioski

- Apple HIG (skill `apple-design`, strony z developer.apple.com): `liquid-glass.md`, `materials.md`, `sidebars.md`, `split-views.md`, `toolbars.md`, `searching.md`, `sheets.md`, `lists-and-tables.md`, `color.md`, `layout.md`.
- Analizy DESIGN.md z `~/.claude/design-md/`: apple (pierwszy wybór), linear.app, raycast, stripe, vercel, notion, shopify.
- Zasady właściciela: `devlopen/.claude/rules/projektowanie-koncepcje.md` (3+1, głębia, ruch), biblioteka `koncepcje-projektowe.md`, notatki: admin-style-apple, design-preferences, no-emoji, no-kicker-labels.
- Prawdziwe funkcje: pełna inwentaryzacja `src/pages/Admin.tsx`, `src/pages/admin/*`, `src/components/admin/*` (wszystkie etykiety, pola i akcje poniżej pochodzą z kodu).
- Wcześniejsze makiety: `public/demo/admin-makieta.html` (zaakceptowany kierunek v3) i `public/demo/firmen-makieta.html` (ekrany `#admin-*`, wybrane 2.12 jako „nowy wygląd całego admina”).
- Skill `ui-ux-pro-max` (system projektowy dla „admin dashboard”): wziąłem zasady gęstości, dostępności i ruchu. Jego paleta (ciemny granat + zielony akcent, Fira) nie pasuje, bo ciemne tło i neon są u nas odrzucone.

## Dlaczego poprzednie podejście nie wystarczyło

Gałąź `admin-nowy-wyglad` nadpisuje style komponentów shadcn klasami (`admin-theme.css`, ok. 430 linii `body.adm-theme ...`). Układ zostaje stary: dialogi zamiast inspektorów, produkty w 2 kolumnach zamiast kart z makiety, tabele z przyciskami w każdym wierszu. Sam kolor i promienie nie dadzą wyglądu makiety. **Wniosek: wygląd trzeba wdrażać razem z układem**, ekran po ekranie, na wspólnych komponentach (pasek boczny, pasek narzędzi, lista, inspektor, formularz, wyszukiwarka), a nie nadpisywać shadcn.

## Wzorce Apple, które przenosimy

| Wzorzec | Co mówi HIG | Jak u nas |
|---|---|---|
| Dwie warstwy | `liquid-glass.md`: szkło tylko na warstwie funkcyjnej, „Don't use Liquid Glass in the content layer” | Szkło: pasek boczny, pasek narzędzi, inspektor, Strg+K, pasek kart na telefonie. Treść: biały materiał z obrysem 1 px |
| Pasek boczny | `sidebars.md`: najwyżej dwa poziomy, krótkie nazwy grup, można go ukryć, ikony ze znanego zestawu | 5 grup (Verkauf, Ausbildung, Kommunikation, Inhalte, Auswertung), archiwum zwinięte, przycisk ukrywania w pasku narzędzi |
| Podział widoku | `split-views.md`: „persistently highlight the current selection” | Bestellungen i Termine: lista po lewej, szczegóły po prawej, zaznaczony wiersz zostaje podświetlony |
| Pasek narzędzi | `toolbars.md`: z lewej tytuł i nawigacja, w środku wyszukiwanie, z prawej ważne akcje i główna akcja | Tytuł sekcji z lewej, pole „Suchen Strg K” w środku, z prawej jedna pomarańczowa akcja (Neues Produkt, Termin anlegen, Firma anlegen, Speichern) |
| Wyszukiwanie | `searching.md`: jedno miejsce do szukania wszystkiego, widoczny zakres, podpowiedzi | Strg+K z zakresami (Alle, Bestellungen, Teilnehmer, Termine, Produkte, Firmen, Bereiche), ostatnio otwierane przed wpisaniem |
| Arkusze | `sheets.md`: jeden naraz, krótkie zadanie; przy długich zadaniach inne rozwiązanie | Długie edycje (produkt, pytanie, szablon) na pełnej stronie, nie w wąskim dialogu. Krótkie (Platz freigeben, Widerrufen) jako potwierdzenie |
| Listy | `lists-and-tables.md`: tekst w wierszach, krótkie nagłówki kolumn, zwięzłe komórki | Tabele bez przycisków w każdym wierszu: kliknięcie otwiera inspektor, akcje są w inspektorze |
| Kolor | `color.md` + `branding.md`: kolor marki tylko na główne akcje i statusy | Pomarańcz tylko na głównej akcji; statusy jako symbol w kolorze + tekst w graficie |

## Co bierzemy z najlepszych paneli SaaS

- **Linear**: lista + panel szczegółów obok, klawiatura (Strg+K, strzałki, Enter), brak przycisków w wierszach. Nie bierzemy: ciemnego tła.
- **Raycast**: paleta poleceń jako centrum pracy, zakresy wyszukiwania, skróty na dole palety. Nie bierzemy: czarnego płótna.
- **Stripe Dashboard**: szczegóły płatności jako oś zdarzeń (Verlauf), liczby z cyframi tabelarycznymi (`tnum`), jedna wypełniona akcja na ekran. Nie bierzemy: gradientowego tła.
- **Vercel**: skala szarości z obrysami zamiast cieni, warstwowe delikatne cienie, kwadratowe (6 px) przyciski w aplikacji. Nie bierzemy: mono-etykiet nad nagłówkami.
- **Shopify Polaris**: edycja produktu jako strona z kartami sekcji i kolumną boczną (status, podgląd), stały pasek zapisu. Bierzemy układ produktu; podgląd „So sieht es im Shop aus” zamiast samego statusu.
- **Notion**: przyciski prostokątne 8 px zamiast pigułek, karty 12 px, spokojna geometria. Potwierdza kierunek „ostrzej niż makieta v3”.

## „Krystaliczność” konkretnie

### Materiały
- **Szkło (warstwa funkcyjna)**: tło `rgba(247,249,252,.66)`, `backdrop-filter: saturate(180%) blur(26px)`, obrys zewnętrzny 0,5 px `rgba(29,37,54,.12)`, **światło górnej krawędzi** `inset 0 1px 0 rgba(255,255,255,.95)`, cień w odcieniu bazy (granatowo-szary, nie czarny) `0 10px 36px -14px rgba(30,42,66,.22)`. Inspektor i Strg+K mocniejsze (84%), bo niosą dużo tekstu (`liquid-glass.md`: większe elementy bardziej kryjące).
- **Materiał treści**: biel `#FFFFFF`, obrys 1 px `rgba(29,37,54,.09)`, cień tylko 1 px. Bez szkła w treści.
- **Tło**: Eis `#EEF1F5` z jednym źródłem światła z lewej góry i chłodnym odblaskiem z prawej (radial-gradient). Szkło ma co rozmywać, a tło nie jest kolorowe.
- **Ograniczona przezroczystość** (`prefers-reduced-transparency`): szkło staje się pełnym `#F7F8FA`. **Większy kontrast** (`prefers-contrast: more`): ciemniejsze obrysy i tekst drugorzędny.

### Paleta 3+1 (tokeny w `public/demo/admin-koncepcja.css`)
| Rola | Nazwa | Hex | Udział | Kontrast |
|---|---|---|---|---|
| Baza | Eis | `#EEF1F5` (pola `#E4E9F0`, materiał `#FFFFFF`) | ok. 60% | tło |
| Druga | Graphit | `#1D1F24` tekst i zaznaczenie, `#5A6170` tekst drugorzędny | ok. 30% | 14,55:1 na Eis; drugorzędny 5,49:1 na Eis, 6,22:1 na bieli |
| Akcent | Staplero-Orange | `#F39200` (hover `#FFA428`) | ok. 10%, tylko główne akcje | tekst na nim `#16181D` = 7,55:1 |
| Krój | Inter (variable, lokalnie), na Macu wygląda jak SF | | | |

- **Biały tekst na `#F39200` ma tylko 2,35:1** i nie przechodzi. Stąd grafitowy tekst na pomarańczowym przycisku. Alternatywa: ciemniejszy pomarańcz `#A85A00` z białym tekstem (5,09:1), ale traci barwę marki.
- Kolory stanów tylko w symbolu: zielony `#1A7F3C` (5,07:1), bursztyn `#A15C00` (5,19:1), czerwony `#B42318` (6,57:1). Tekst statusu zawsze grafitowy.
- Odróżnienie stanów nie zależy od koloru: wypełnione kółko z ptaszkiem, kontur z zegarem, wypełnione z krzyżykiem, przerywane kółko.

### Typografia
Inter 14 px na komputerze (gęstość aplikacji; HIG desktop 13 pt), 15 px na telefonie, pola 16 px (bez powiększania w iOS). Nagłówek strony 26/650, sekcje 15/620, etykiety 12,5/600. Ujemne światło liter tylko od 15 px w górę. Cyfry tabelaryczne wszędzie (kwoty, daty). Kody (Zugangscodes, numery zamówień) w kroju mono.

### Promienie (uzasadnienie)
Właściciel najpierw chciał „kwadratowo” (4 px jak `--radius` strony), potem wybrał wygląd z makiety firm (ostrzejszy niż v3, ale nie zero). Propozycja to trzy stopnie, każdy z jednym zadaniem:
- **6 px**: przyciski, pola, segmenty, zaznaczenie w pasku bocznym (Vercel, Notion: prostokątne przyciski w aplikacji).
- **10 px**: kontenery treści (karty, tabele, listy).
- **14 px**: pływające szkło (pasek boczny, pasek narzędzi, inspektor, Strg+K): odróżnia warstwę funkcyjną od treści.
- Okrągłe tylko przełączniki, awatary i pasek kart na telefonie (18 px, jak iOS). Żadnych pigułek.

### Cienie i głębia
Plany zamiast dekoracji: tło ze światłem (dalej), materiał treści z cieniem 1 px (środek), szkło z cieniem rozproszonym (przód), Strg+K z najgłębszym cieniem (najbliżej). Cienie w odcieniu bazy, nigdy czarne.

### Ruch
140 ms (hover, zaznaczenie), 220 ms (inspektor wjeżdża 10 px z prawej, Strg+K z 6 px i skali 0,985, arkusz na telefonie z dołu). Krzywa `cubic-bezier(.2,.8,.2,1)`. Bez reakcji na kursor poza zmianą tła. `prefers-reduced-motion`: wszystko stoi w stanie końcowym.

### Znak rozpoznawczy
**Listwa miejsc**: każde miejsce na szkoleniu to mały kwadrat (pełny = zajęte, kreskowany = zarezerwowane, kontur = wolne). Ten sam element w Terminach, w Firmach (kody/miejsca) i w szczegółach zamówienia. Mówi prawdę o treści (pojemność szkolenia), jest „kwadratowy” jak strona i nie potrzebuje koloru.

## Układ sekcji

Wspólna zasada: **lista → inspektor po prawej** dla rzeczy przeglądanych często (zamówienia, uczestnicy, certyfikaty), **pełna strona z kolumną podglądu** dla edycji długich (produkt, pytanie, szablon, lekcja). Na telefonie inspektor zajmuje cały ekran (arkusz od dołu), tabele zamieniają się w komórki listy.

### Bestellungen (w makiecie)
- Lista: wyszukiwanie (Name, E-Mail, Bestellnr.), segmenty statusu z liczbami (Alle, Ausstehend, Bezahlt, Abgeschlossen, Storniert), kolumny Bestellung, Kunde, Produkt (+ liczba miejsc, ostrzeżenie „Teilnehmer fehlt”), Datum, Betrag, Status; stronicowanie „Seite X von Y”; Aktualisieren w pasku narzędzi.
- Przy otwartym inspektorze lista chowa kolumny Produkt i Datum (produkt przechodzi pod nazwisko), żeby nic się nie łamało.
- Inspektor: numer, klient, status; Kursdetails senden / erneut senden; zmiana statusu (zamiast selecta w każdym wierszu); dane (E-Mail, Telefon, Bestellt am, Bezahlt am, Rechnung, Adresse, stan maila z kursem); Artikel; Termin (link do terminu); Plätze z ich stanami (Frei, Eingeladen, Belegt, Widerrufen, Abgelaufen) i „Freigeben”; Teilnehmer x/y + „Fehlende eintragen”; na końcu „Zugang entziehen” z potwierdzeniem.
- **Verlauf** (oś zdarzeń) to propozycja z Stripe; da się ją złożyć z istniejących dat (utworzenie, zapłata, mail). Decyzja D7.
- Eksportu CSV zamówień nie ma w kodzie i nie dodaję go.

### Produkte + edycja (w makiecie)
- Karty jak w makiecie v3 (3 w rzędzie na 1440, 1 na telefonie): ikona typu, gwiazdka „Auf Startseite”, uchwyt do przeciągania (kolejność w sklepie), tytuł, typ/dni/miejsce, cena netto (przekreślona przy Aktion), status „Aktiv im Shop” / „Entwurf, nicht sichtbar”, liczba terminów i języki. Bez numerów pozycji.
- Pod kartami: „Anfragen: Benachrichtigung bei neuen Terminen” (Wartet / Benachrichtigt, Termine senden, Erledigt, usuwanie w menu).
- Edycja na pełnej stronie (zamiast dialogu): sekcje Grunddaten (Produkttyp, URL-Slug, Status), Inhalte z zakładkami DE/EN/PL/UK (Titel, Kurzbeschreibung, Ausführliche Beschreibung, Vorteile), Preis (Regulärer Preis, Abrechnung, Aktionspreis, Startseite), dla Praxis: Schulung (Dauer, E-Mail-Vorlage, Verfügbare Standorte, Paket z kursem online i dniami dostępu) i „Termine in diesem Produkt” z listą wyboru; dla Online: Verknüpfter Online-Kurs, Zugangsdauer. Kolumna po prawej: podgląd w sklepie z terminami, Titelbild, Produkt löschen. Speichern w pasku narzędzi.

### Standorte & Termine + uczestnicy (w makiecie)
- Lewa kolumna: wybrane miejsce (Berlin: adres, liczba terminów, wolne miejsca, Buchbar), filtr szkolenia (Alle, każdy produkt, Ohne Zuordnung), Kommende/Vergangene, terminy pogrupowane miesiącami: kartka z dniem, szkolenie, dni, godziny, język, listwa miejsc i „N frei” / „Ausgebucht”. Ostrzeżenie „Sprache fehlt” zostaje.
- Prawa kolumna: nagłówek terminu (daty, adres, godziny, język, „Im Shop” z linkami do produktów, Bearbeiten), duża listwa miejsc z legendą, liczba ukończonych; pod spodem Teilnehmer: wyszukiwanie, PDF, CSV, Kursant hinzufügen; wiersz: osoba, kontakt, zamówienie, status; akcje „Abschließen” + menu (Bearbeiten, Foto, Entfernen, Erneut senden).
- „Ort” w pasku narzędzi otwiera inspektor miejsca (Stadt, Adresse, Preis, Ort buchbar, produkty, Ort löschen); „Termin anlegen” i Bearbeiten otwierają inspektor terminu (Schulung im Shop, Von/Bis, Uhrzeit, Freie Plätze, Sprache, Termin löschen). Przy jednym mieście wybór miejsc to nagłówek; przy kilku zamienia się w segment nad listą.
- Kreskowane „reserviert, Zahlung offen” wymaga sprawdzenia, czy backend zdejmuje miejsce przy zamówieniu oczekującym. Jeśli nie, zostają tylko dwa stany.

### Teilnehmer
Lista (Teilnehmer, Kurs/Ort, Datum, Status) z segmentami Bestätigt, Abgeschlossen, Storniert i wyszukiwaniem; kafle statystyk zamienione na liczby w segmentach (dziś liczone tylko z bieżącej strony, więc wprowadzają w błąd). Inspektor: dane, zdjęcie do certyfikatu, termin, zamówienie, tagi Zusatzperson/Manuell, akcje Bearbeiten, Bestehen (Kurs abschließen ze stopniami i Ausbilder), Email senden, Entfernen. „Manuell hinzufügen” jako główna akcja w pasku narzędzi, formularz jako arkusz z dwoma trybami (Termin aus Kalender / Archiv).

### Benutzer
Lista tylko do odczytu (Name, E-Mail, Telefon, Kurse aktiv/gesamt, Registriert, Rolle), filtr roli jako segment. Inspektor pokazuje to samo plus adres (dziś nie ma szczegółów; to tylko inne miejsce dla istniejących pól).

### Zertifikate
Lista (Code, Name/E-Mail, Typ, Kurs, Ausbildung, Ausgestellt, Status) z segmentami typu i statusu; liczby z kafli w segmentach. Inspektor: dane, PDF herunterladen, Widerrufen (powód), Wiederherstellen. „Gültig” / „Widerrufen” jako symbol + tekst.

### Kurse (kurs, moduły, edytor)
- Lista kursów jako karty (status Veröffentlicht / Entwurf mit Änderungen, moduły, tematy, aktywni kursanci, języki), karta archiwum na końcu.
- Kurs: pasek narzędzi z „Veröffentlichen” (główna akcja, z potwierdzeniem); zakładki jako segment: Module & Themen, Abschlussprüfung, Kursanten, Lernhilfe.
- Edytor tematu zostaje trzykolumnowy (kroki, formularz kroku z językami, podgląd telefonu), na pełnej stronie. Test modułu i pytania w tym samym układzie lista → edytor.
- Kursanten: formularz nadania dostępu na górze, liczby jako filtry (segment), wiersz z paskiem postępu w graficie (bez koloru).

### Fragenkatalog
Lista pytań z filtrami (Modul, Übersetzung fehlt, Mit Bild oder Video, Wartet auf Bild, Ausgeblendet). Poprawne odpowiedzi oznaczone ptaszkiem, nie samym zielonym tłem. Edycja na pełnej stronie z podglądem po prawej (jak dziś).

### E-Mails (skrzynka)
Układ Mail z macOS: lista wątków z segmentami Offen / Beantwortet / Archiv / Alle i kategoriami, obok wątek, pod nim odpowiedź ze szkicem KI, „Neu schreiben”, „Senden” (główna akcja). „Abrufen” i „Schreibstil der KI” w pasku narzędzi. Licznik nieprzeczytanych przy nazwie w pasku bocznym (liczba, bez czerwonej plakietki).

### E-Mail-Vorlagen
Trzy kolumny: lista szablonów w grupach (Buchung, Online-Zugang, …), formularz z językami, podgląd maila na żywo. Pasek dolny: stan (Angepasst / Standardtext), Test senden, Standard, Speichern.

### Statistiken
Dziś pusta zaślepka. Zostaje w pasku bocznym jako „Auswertung”, ale treść tylko po decyzji (D8).

### Firmen (nowa sekcja, w makiecie)
- Lista: Firma + Ansprechperson, Kurs + Sprache, listwa miejsc „7 von 12”, Gültig bis, Status (Aktiv, Noch nicht gestartet, Abgelaufen), wyszukiwanie i segmenty.
- Szczegóły: nagłówek ze statusem i przełącznikiem „Zugang aktiv”, główna akcja „PDF herunterladen” (karty z kodami), Plätze ändern, Mail erneut senden, Bearbeiten; trzy liczby (Plätze, Gültigkeit, Ansprechperson); tabela Zugangscodes (Code, Status Frei/Eingelöst/Abgeschlossen, osoba i postęp, Platz freigeben / Karte); dane firmy.
- **W kodzie nie ma jeszcze firm** (są tylko miejsca i zaproszenia w zamówieniu). Sekcja wymaga backendu z `firmen-makieta.html`.

### Strg+K
Jedno pole dla wszystkiego (dziś: Bereiche, Bestellungen, Teilnehmer, Benutzer, Zertifikate, Produkte, Standorte, Fragenkatalog). Dodane: zakresy jako przyciski, Termine i Firmen (z kodami) w wynikach, „Zuletzt geöffnet” przed wpisaniem, podświetlenie trafionego fragmentu (podkreślenie, bez koloru tła), stopka ze skrótami. Na telefonie pełny ekran, otwierany z paska kart „Suchen”.

### Telefon (390 px)
Pasek narzędzi bez pola wyszukiwania (tytuł + główna akcja jako ikona 40 px), na dole szklany pasek kart: Bestellungen, Termine, Produkte, Suchen, Alle (pasek boczny jako arkusz od dołu). Tabele jako komórki: nazwa i opis z lewej, kwota i status z prawej, reszta pod spodem. Inspektor i Strg+K na pełny ekran. Przyciski 40 px.

## Do uporządkowania przy wdrożeniu (z inwentaryzacji kodu)
- `QuizBuilder.tsx` nigdzie nie jest używany; stare dialogi Standort/Termin/Bestellungsdetails w `Admin.tsx` (linie ok. 1518 do 1826) nie mają przycisku.
- BlockEditor, MediaLibrary i TipTap mają etykiety po polsku, modal „Kurs abschließen” w Teilnehmer ma polskie punkty, `CompleteParticipantButton` miesza EN i DE.
- Kafle statystyk w Teilnehmer liczą tylko bieżącą stronę.
- Przełącznik `?ecken=rund|eckig` można usunąć po decyzji D2.

## Decyzje dla właściciela (każda z rekomendacją)

| | Decyzja | Opcje | Rekomendacja |
|---|---|---|---|
| D1 | Sposób wdrożenia | a) dalej nadpisywać style shadcn na `admin-nowy-wyglad`; b) nowa otoczka + wspólne komponenty i przebudowa ekran po ekranie | **b**, w kolejności: otoczka i Strg+K, Bestellungen, Produkte, Standorte & Termine, Firmen, reszta. Logika i API bez zmian |
| D2 | Promienie | a) 4 px wszędzie („kwadratowo”); b) 6 / 10 / 14 px; c) jak makieta v3 (10 do 22 px, pigułki) | **b**: ostrzej niż v3, a szkło dalej odróżnia się od treści |
| D3 | Ikony w pasku bocznym | a) jednobarwne symbole (jak macOS Tahoe); b) kolorowe kafelki z makiety v3 | **a**: kafelki dają 9 kolorów obok pomarańczu i łamią zasadę 3+1. Do porównania: przycisk „Ikony” w stopce makiety |
| D4 | Tekst na pomarańczowym przycisku | a) grafitowy na `#F39200` (7,55:1); b) biały na ciemniejszym `#A85A00` (5,09:1); c) biały na `#F39200` (2,35:1, nie przechodzi) | **a**: kolor marki zostaje, kontrast z zapasem |
| D5 | Kolejność grup w pasku bocznym | a) jak dziś (Kommunikation na górze); b) Verkauf, Ausbildung, Kommunikation, Inhalte, Auswertung | **b**: Bestellungen to ekran startowy, więc powinien być na górze |
| D6 | Szczegóły zamówienia, uczestnika, certyfikatu | a) dialog na środku (dziś); b) inspektor obok listy | **b**: lista zostaje widoczna, łatwiej przejść do następnego wiersza |
| D7 | Oś „Verlauf” w zamówieniu | a) bez osi; b) oś z istniejących dat (bestellt, bezahlt, Mail gesendet, Zugang entzogen) | **b**, tylko z danych, które już są w zamówieniu |
| D8 | Übersicht / „Heute zu erledigen” / wykresy | a) nie dodawać (jak dotąd); b) jako opcja później, na osobnym ekranie Statistiken | **a** teraz. Statistiken zostaje pustą sekcją, dopóki nie wskażesz, jakie liczby chcesz widzieć |
| D9 | Pasek kart na telefonie | a) 5 miejsc z „Alle”; b) tylko przycisk menu u góry | **a**: najczęstsze sekcje jednym dotknięciem. HIG odradza kartę „More”, ale przy 12 sekcjach to uczciwy kompromis |
| D10 | Firmen | a) nowa sekcja w Verkauf (lista + szczegóły kodów, jak w makiecie); b) tylko jako filtr w Bestellungen | **a**: firma ma własny cykl (kody, ważność, ponowny mail). Wymaga backendu |

## Użyte skille
`apple-design` (HIG: liquid-glass, materials, sidebars, split-views, toolbars, searching, sheets, lists-and-tables), `ui-ux-pro-max` (system projektowy dla panelu, zasady dostępności i ruchu; paleta odrzucona). Uzupełnienie: analizy DESIGN.md (apple, linear.app, raycast, stripe, vercel, notion, shopify).
