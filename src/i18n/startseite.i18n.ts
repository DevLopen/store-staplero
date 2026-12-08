// Teksty nowego wyglądu (makieta design/makieta-2026-12-04, etap 1): belka, menu, stopka, strona główna.
// Niemiecki z makiety zaakceptowanej przez właściciela. EN, PL i UK przetłumaczone przy wdrożeniu
// i wymagają sprawdzenia przez osobę znającą język (lista w WDROZENIE-ETAP1.md).
// Teksty, które już były na produkcji (H1, usługi, program szkolenia, kontakt), biorą klucze z translations.ts.

import type { Language } from "@/i18n/translations";

type L = Record<Language, string>;
const d = (de: string, en: string, pl: string, uk: string): L => ({ de, en, pl, uk });

/** Wstawia wartości w miejsce {nazwa} */
export const fill = (s: string, v: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));

export const KOPF = {
  sprung: d("Zum Inhalt", "Skip to content", "Przejdź do treści", "Перейти до змісту"),
  startseite: d("Staplero Startseite", "Staplero home page", "Staplero, strona główna", "Staplero, головна сторінка"),
  spracheAria: d("Sprache: {name}. Sprache ändern", "Language: {name}. Change language", "Język: {name}. Zmień język", "Мова: {name}. Змінити мову"),
  sprachListe: d("Sprache der Website", "Website language", "Język strony", "Мова сайту"),
  anmelden: d("Anmelden", "Log in", "Zaloguj się", "Увійти"),
  anmeldenAria: d("Anmelden im Kursportal", "Log in to the course portal", "Zaloguj się do portalu kursów", "Увійти на портал курсів"),
  meinBereich: d("Mein Bereich", "My account", "Mój panel", "Мій кабінет"),
  anrufen: d("Anrufen", "Call", "Zadzwoń", "Дзвінок"),
  anrufenAria: d("Anrufen: +49 160 92490070", "Call: +49 160 92490070", "Zadzwoń: +49 160 92490070", "Зателефонувати: +49 160 92490070"),
  /** Główny przycisk strony (belka, dolna belka telefonu, hero, sekcje, kontakt): zawsze prowadzi na listę kursów /schulungen.
   *  Nazwę zmienia się tylko tutaj. Przyciski przy pojedynczym kursie mają własny klucz KURSE.terminKurs. */
  termin: d("Termin wählen", "Choose a date", "Wybierz termin", "Обрати дату"),
  menue: d("Menü", "Menu", "Menu", "Меню"),
  schliessen: d("Schließen", "Close", "Zamknij", "Закрити"),
  hauptmenue: d("Hauptmenü", "Main menu", "Menu główne", "Головне меню"),
  kurseT: d("Kurse und Termine", "Courses and dates", "Kursy i terminy", "Курси та дати"),
  kurseX: d("Alle Kurse mit nächstem Termin, Sprache und Preis", "All courses with next date, language and price", "Wszystkie kursy z najbliższym terminem, językiem i ceną", "Усі курси з найближчою датою, мовою та ціною"),
  stufe1: d("Staplerschein Stufe 1", "Forklift licence Level 1", "Uprawnienia Stufe 1", "Права на навантажувач, рівень 1"),
  stufe2: d("Schubmaststapler Stufe 2", "Reach truck Level 2", "Wózek wysokiego składowania Stufe 2", "Річтрак, рівень 2"),
  kombi: d("Staplero KombiPro", "Staplero KombiPro", "Staplero KombiPro", "Staplero KombiPro"),
  firmenT: d("Für Firmen", "For companies", "Dla firm", "Для компаній"),
  firmenX: d("Schulung im Betrieb oder in unserer Halle in Berlin", "Training at your company or in our hall in Berlin", "Szkolenie w Twojej firmie lub w naszej hali w Berlinie", "Навчання у вашій компанії або в нашому залі в Берліні"),
  kontaktT: d("Kontakt", "Contact", "Kontakt", "Контакт"),
  kontaktX: d("Telefon, E-Mail und Formular", "Phone, email and form", "Telefon, e-mail i formularz", "Телефон, ел. пошта та форма"),
  theorieT: d("Theorie online", "Theory online", "Teoria online", "Теорія онлайн"),
  theorieX: d("Lernen am Handy oder Computer", "Learn on your phone or computer", "Nauka na telefonie lub komputerze", "Навчання на телефоні або комп’ютері"),
  testT: d("Staplerschein-Test", "Forklift licence test", "Test na wózek widłowy", "Тест на навантажувач"),
  testX: d("20 Fragen mit Lösungen", "20 questions with answers", "20 pytań z odpowiedziami", "20 запитань із відповідями"),
  fragenT: d("Häufige Fragen", "Frequently asked questions", "Częste pytania", "Часті запитання"),
  fragenX: d("Voraussetzungen, Anmeldung, Storno", "Requirements, registration, cancellation", "Wymagania, zapisy, rezygnacja", "Вимоги, реєстрація, скасування"),
  zeiten: d("Mo-Fr 9:00-17:00 Uhr", "Mon-Fri 9:00-17:00", "pon.-pt. 9:00-17:00", "Пн-Пт 9:00-17:00"),
  admin: d("Admin-Bereich", "Admin area", "Panel admina", "Панель адміна"),
  abmelden: d("Abmelden", "Log out", "Wyloguj się", "Вийти"),
  nachOben: d("Nach oben", "Back to top", "Do góry", "Вгору"),
};

export const FUSS = {
  seiten: d("Seiten", "Pages", "Strony", "Сторінки"),
  rechtliches: d("Rechtliches", "Legal", "Informacje prawne", "Правова інформація"),
  kurse: d("Kurse und Termine", "Courses and dates", "Kursy i terminy", "Курси та дати"),
  firmen: d("Firmenschulung Berlin", "Company training Berlin", "Szkolenie firmowe Berlin", "Корпоративне навчання Берлін"),
  test: d("Staplerschein Test", "Forklift licence test", "Test na wózek widłowy", "Тест на навантажувач"),
  impressum: d("Impressum", "Imprint", "Impressum", "Вихідні дані"),
  datenschutz: d("Datenschutz", "Privacy Policy", "Polityka prywatności", "Конфіденційність"),
  agb: d("AGB", "Terms", "Regulamin", "Умови"),
  claim: d("Staplerausbildung für Gabelstaplerfahrer nach DGUV Vorschrift 68.", "Forklift training for forklift drivers according to DGUV Regulation 68.", "Szkolenie operatorów wózków widłowych według DGUV Vorschrift 68.", "Навчання водіїв навантажувачів згідно з DGUV Vorschrift 68."),
  rechte: d("Alle Rechte vorbehalten.", "All rights reserved.", "Wszelkie prawa zastrzeżone.", "Усі права захищено."),
  entwickelt: d("Website entwickelt von", "Website developed by", "Strona wykonana przez", "Розробник сайту:"),
  bildHinweis: d(
    "Das Bild im ersten Bildschirm ist ein Foto aus einem Staplero-Kurs; der linke Teil der Halle wurde digital erweitert. Die Stapler in der Kursliste sind gerenderte Grafiken.",
    "The image at the top is a photo from a Staplero course; the left part of the hall was extended digitally. The forklifts in the course list are rendered graphics.",
    "Zdjęcie na górze strony pochodzi z kursu Staplero; lewą część hali poszerzono cyfrowo. Wózki na liście kursów to renderowane grafiki.",
    "Зображення вгорі сторінки: фото з курсу Staplero, ліву частину залу розширено цифровим способом. Навантажувачі в списку курсів: візуалізації."
  ),
};

export const HERO = {
  bildAlt: d(
    "Praktische Staplerschein-Ausbildung in der Schulungshalle: Teilnehmer in Staplero-Warnweste fährt einen Elektro-Gabelstapler an ein Übungsregal. Der linke Teil der Halle ist digital erweitert",
    "Practical forklift licence training in the hall: a participant in a Staplero safety vest drives an electric forklift to a practice rack. The left part of the hall is digitally extended",
    "Praktyczne szkolenie na wózek widłowy w hali: uczestnik w kamizelce Staplero podjeżdża elektrycznym wózkiem widłowym do regału ćwiczebnego. Lewa część hali jest cyfrowo poszerzona",
    "Практичне навчання на навантажувач у залі: учасник у жилеті Staplero під’їжджає електронавантажувачем до навчального стелажа. Ліву частину залу розширено цифровим способом"
  ),
  satzStark: d(
    "Ausbildung zum Staplerfahrer nach DGUV Vorschrift 68 und Grundsatz 308-001.",
    "Forklift operator training according to DGUV Regulation 68 and Principle 308-001.",
    "Szkolenie operatora wózka widłowego według DGUV Vorschrift 68 i Grundsatz 308-001.",
    "Навчання водія навантажувача згідно з DGUV Vorschrift 68 і Grundsatz 308-001."
  ),
  satz: d("Theorie online oder vor Ort, Praxis am Stapler.", "Theory online or on site, practice on the forklift.", "Teoria online lub na miejscu, praktyka na wózku.", "Теорія онлайн або на місці, практика на навантажувачі."),
  sprachen: d("Ausbildung in sechs Sprachen", "Training in six languages", "Szkolenie w sześciu językach", "Навчання шістьма мовами"),
  kurssprache: d("Ihre Kurssprache:", "Your course language:", "Twój język kursu:", "Мова вашого курсу:"),
  firmen: d("Schulung für Firmen", "Training for companies", "Szkolenie dla firm", "Навчання для компаній"),
  firmenKurz: d("Für Firmen", "For companies", "Dla firm", "Для компаній"),
  fakten: [
    [d("DGUV Vorschrift 68", "DGUV Regulation 68", "DGUV Vorschrift 68", "DGUV Vorschrift 68"), d("und Grundsatz 308-001", "and Principle 308-001", "i Grundsatz 308-001", "і Grundsatz 308-001")],
    [d("Zertifikat und Fahrausweis", "Certificate and licence card", "Certyfikat i legitymacja", "Сертифікат і посвідчення"), d("allgemein gültig", "generally valid", "powszechnie uznawane", "загальновизнані")],
    [d("1.000+ Absolventen", "1,000+ graduates", "1 000+ absolwentów", "1 000+ випускників"), d("ausgebildet bei Staplero", "trained at Staplero", "przeszkolonych w Staplero", "навчені в Staplero")],
    [d("Theorie online", "Theory online", "Teoria online", "Теорія онлайн"), d("oder vor Ort", "or on site", "lub na miejscu", "або на місці")],
  ],
};

export const THEORIE = {
  altDesktop: d(
    "Online-Theoriekurs von Staplero am Computer: Kursübersicht links, daneben die Lektion „Der klassische Frontstapler“ mit der Karte „Das Prinzip Gegengewicht“ und einem Foto des Staplers mit Schwerpunkt und Kippkante",
    "Staplero online theory course on a computer: course overview on the left, next to it the lesson on the classic counterbalance forklift with the card on the counterbalance principle and a photo of the forklift showing the centre of gravity and the tipping edge",
    "Kurs teorii online Staplero na komputerze: po lewej spis lekcji, obok lekcja o klasycznym wózku czołowym z kartą o zasadzie przeciwwagi i zdjęciem wózka ze środkiem ciężkości i krawędzią wywrotu",
    "Онлайн-курс теорії Staplero на комп’ютері: ліворуч зміст курсу, поруч урок про класичний фронтальний навантажувач із карткою про принцип противаги та фото навантажувача з центром ваги і кромкою перекидання"
  ),
  altHandy: d(
    "Dieselbe Lektion am Handy: Foto des Staplers mit Last, Gesamtschwerpunkt und Kippkante",
    "The same lesson on a phone: photo of the forklift with the load, the overall centre of gravity and the tipping edge",
    "Ta sama lekcja na telefonie: zdjęcie wózka z ładunkiem, wspólnym środkiem ciężkości i krawędzią wywrotu",
    "Той самий урок на телефоні: фото навантажувача з вантажем, загальним центром ваги і кромкою перекидання"
  ),
  bildText: d(
    "Aus dem Online-Kurs: Lektion „Der klassische Frontstapler“ am Computer und am Handy",
    "From the online course: the lesson on the classic counterbalance forklift on a computer and a phone",
    "Z kursu online: lekcja o klasycznym wózku czołowym na komputerze i na telefonie",
    "З онлайн-курсу: урок про класичний фронтальний навантажувач на комп’ютері й на телефоні"
  ),
  titel: d("Die Theorie lernen Sie online, bevor der Kurs beginnt", "You learn the theory online before the course starts", "Teorii uczysz się online, zanim zacznie się kurs", "Теорію ви вивчаєте онлайн ще до початку курсу"),
  text: d(
    "Mit der Buchung erhalten Sie die Zugangsdaten per E-Mail. So bereiten Sie sich vor dem ersten Ausbildungstag in Ruhe auf die schriftliche Prüfung vor.",
    "With your booking you receive the login details by email. This lets you prepare calmly for the written exam before the first training day.",
    "Po rezerwacji dostajesz dane dostępu e-mailem. Przed pierwszym dniem szkolenia spokojnie przygotujesz się do egzaminu pisemnego.",
    "Після бронювання ви отримаєте дані для входу електронною поштою. Так ви спокійно підготуєтеся до письмового іспиту ще до першого дня навчання."
  ),
  linien: [
    [d("Online-Kurs in vier Sprachen", "Online course in four languages", "Kurs online w czterech językach", "Онлайн-курс чотирма мовами"), null],
    [d("Lernen, wann und wo Sie möchten", "Learn when and where you like", "Ucz się, kiedy i gdzie chcesz", "Навчайтеся коли й де завгодно"), d("Am Handy, Tablet oder Computer", "On your phone, tablet or computer", "Na telefonie, tablecie lub komputerze", "На телефоні, планшеті або комп’ютері")],
    [d("Lieber im Schulungsraum?", "Prefer the classroom?", "Wolisz salę szkoleniową?", "Краще в навчальному класі?"), d("Die Theorie gibt es auch vor Ort mit erfahrenen Ausbildern", "Theory is also available on site with experienced instructors", "Teorię prowadzimy też na miejscu z doświadczonymi instruktorami", "Теорію також проводимо на місці з досвідченими інструкторами")],
  ] as [L, L | null][],
  testLink: d("Fragen aus dem Test ansehen", "See questions from the test", "Zobacz pytania z testu", "Переглянути запитання з тесту"),
};

export const TEST = {
  titel: d("Fragen aus unserem Staplerschein-Test", "Questions from our forklift licence test", "Pytania z naszego testu na wózek widłowy", "Запитання з нашого тесту на навантажувач"),
  text: d(
    "Vier von 20 Fragen aus dem kostenlosen Staplerschein-Test nach DGUV Vorschrift 68. Zu jeder Lösung gibt es eine kurze Erklärung.",
    "Four of the 20 questions from the free forklift licence test according to DGUV Regulation 68. Each answer comes with a short explanation.",
    "Cztery z 20 pytań z bezpłatnego testu na wózek widłowy według DGUV Vorschrift 68. Do każdej odpowiedzi jest krótkie wyjaśnienie.",
    "Чотири з 20 запитань безкоштовного тесту на навантажувач згідно з DGUV Vorschrift 68. До кожної відповіді є коротке пояснення."
  ),
  alle: d("Alle 20 Fragen im Test", "All 20 questions in the test", "Wszystkie 20 pytań w teście", "Усі 20 запитань у тесті"),
  klein: d("Ohne Anmeldung, etwa 5 Minuten.", "No sign-up, about 5 minutes.", "Bez rejestracji, około 5 minut.", "Без реєстрації, приблизно 5 хвилин."),
  loesung: d("Lösung zeigen", "Show answer", "Pokaż odpowiedź", "Показати відповідь"),
  richtig: d("Richtig:", "Correct:", "Poprawnie:", "Правильно:"),
};

export const ABLAUF = {
  titel: d("In zwei Tagen zum Staplerschein", "Your forklift licence in two days", "Uprawnienia na wózek w dwa dni", "Права на навантажувач за два дні"),
  text: d(
    "Kompakte Ausbildung mit 16 Stunden Theorie und Praxis, schriftlicher Prüfung und Fahrprüfung.",
    "Compact training with 16 hours of theory and practice, a written exam and a driving test.",
    "Kompaktowe szkolenie: 16 godzin teorii i praktyki, egzamin pisemny i egzamin z jazdy.",
    "Компактне навчання: 16 годин теорії та практики, письмовий іспит та іспит з водіння."
  ),
  altSala: d("Theorieunterricht zum Staplerschein im Schulungsraum: Ausbilder vor dem Bildschirm, Teilnehmende am Tisch", "Forklift licence theory lesson in the classroom: instructor at the screen, participants at the table", "Zajęcia teoretyczne na wózek widłowy w sali: instruktor przy ekranie, uczestnicy przy stole", "Теоретичне заняття з навантажувача в класі: інструктор біля екрана, учасники за столом"),
  altParcours: d("Fahrübung in der Schulungshalle: Elektro-Gabelstapler im Parcours mit Pylonen und Absperrketten", "Driving exercise in the training hall: electric forklift on a course with cones and barrier chains", "Ćwiczenie jazdy w hali: elektryczny wózek widłowy na torze z pachołkami i łańcuchami", "Вправа з водіння в залі: електронавантажувач на трасі з конусами й ланцюгами"),
  altFahrer: d("Blick vom Fahrersitz eines Gabelstaplers: Lenkrad, Bedienhebel und der Übungsparcours", "View from the driver’s seat of a forklift: steering wheel, control levers and the practice course", "Widok z fotela operatora wózka: kierownica, dźwignie i tor ćwiczebny", "Вигляд із сидіння водія навантажувача: кермо, важелі керування та навчальна траса"),
  band: d("Fotos aus der Übungshalle, seitlich wischen oder mit den Pfeiltasten blättern", "Photos from the training hall, swipe sideways or use the arrow keys", "Zdjęcia z hali ćwiczeń, przesuń w bok lub użyj strzałek", "Фото з навчального залу, гортайте вбік або стрілками"),
  bandDesktop: d("Fotos aus der Übungshalle", "Photos from the training hall", "Zdjęcia z hali ćwiczeń", "Фото з навчального залу"),
  wischen: d("Seitlich wischen", "Swipe sideways", "Przesuń w bok", "Гортайте вбік"),
  tag1T: d("Tag 1: Theorie und schriftliche Prüfung", "Day 1: Theory and written exam", "Dzień 1: teoria i egzamin pisemny", "День 1: теорія та письмовий іспит"),
  tag1: d(
    "Rechtsgrundlagen, Unfallverhütung, Einsatzprüfung, Tragfähigkeit und Standsicherheit. Mit Theorie vor Ort legen Sie die schriftliche Prüfung im Schulungsraum ab, mit Theorie online auch die Prüfung online.",
    "Legal basics, accident prevention, pre-use inspection, load capacity and stability. With theory on site you take the written exam in the classroom, with theory online the exam is online too.",
    "Podstawy prawne, zapobieganie wypadkom, kontrola przed użyciem, udźwig i stateczność. Przy teorii na miejscu egzamin pisemny zdajesz w sali, przy teorii online także egzamin jest online.",
    "Правові основи, запобігання нещасним випадкам, перевірка перед роботою, вантажопідйомність і стійкість. Якщо теорія на місці, письмовий іспит ви складаєте в класі; якщо теорія онлайн, іспит теж онлайн."
  ),
  tag2T: d("Tag 2: Praxis und Fahrprüfung", "Day 2: Practice and driving test", "Dzień 2: praktyka i egzamin z jazdy", "День 2: практика та іспит з водіння"),
  tag2: d(
    "Anfahren, Bremsen und Lenken, Rangieren auf engem Raum, Paletten aufnehmen und absetzen. Die praktische Ausbildung findet am Frontgabelstapler mit einem erfahrenen Ausbilder statt.",
    "Starting, braking and steering, manoeuvring in tight spaces, picking up and setting down pallets. You practise on a counterbalance forklift with an experienced instructor.",
    "Ruszanie, hamowanie i skręcanie, manewrowanie na małej przestrzeni, podejmowanie i odkładanie palet. Ćwiczysz na wózku czołowym z doświadczonym instruktorem.",
    "Рушання, гальмування й кермування, маневрування в тісному просторі, підйом і встановлення палет. Ви тренуєтеся на фронтальному навантажувачі з досвідченим інструктором."
  ),
  mitbringen: d("Bitte mitbringen: gültiger Ausweis und Sicherheitsschuhe.", "Please bring: a valid ID and safety shoes.", "Zabierz ze sobą: ważny dokument tożsamości i obuwie ochronne.", "Візьміть із собою: дійсний документ і захисне взуття."),
  filmT: d("So erklären wir die Praxis", "How we explain the practice", "Tak tłumaczymy praktykę", "Так ми пояснюємо практику"),
  film: d(
    "Am Praxistag steht der Ausbilder mit Ihnen am Stapler. Im Film erklärt er, warum ein Stapler mit Anbaugerät weniger tragen darf als ohne.",
    "On the practice day the instructor stands with you at the forklift. In the video he explains why a forklift with an attachment may carry less than without one.",
    "W dniu praktyki instruktor stoi z Tobą przy wózku. Na filmie tłumaczy, dlaczego wózek z osprzętem może unieść mniej niż bez niego.",
    "У день практики інструктор стоїть разом із вами біля навантажувача. У відео він пояснює, чому навантажувач із навісним обладнанням може піднімати менше, ніж без нього."
  ),
  filmInhalt: d(
    "Er zeigt dazu die Tragfähigkeitstabelle am Stapler. Solche Fragen klären Sie direkt am Fahrzeug.",
    "He shows the load capacity chart on the forklift. You clarify questions like this right at the vehicle.",
    "Pokazuje przy tym tabelę udźwigu na wózku. Takie pytania wyjaśniasz bezpośrednio przy maszynie.",
    "Він показує таблицю вантажопідйомності на навантажувачі. Такі питання ви з’ясовуєте прямо біля машини."
  ),
  fotoAlt: d(
    "Praxistag in der Schulungshalle: Der Ausbilder erklärt zwei Teilnehmenden die Stapler, im Bild ein Schubmaststapler und ein Frontgabelstapler",
    "Practice day in the training hall: the instructor explains the forklifts to two participants, with a reach truck and a counterbalance forklift",
    "Dzień praktyki w hali: instruktor objaśnia dwójce uczestników wózki, widać wózek wysokiego składowania i wózek czołowy",
    "День практики в залі: інструктор пояснює двом учасникам навантажувачі, на фото річтрак і фронтальний навантажувач"
  ),
  fotoText: d("Praxistag in unserer Halle", "Practice day in our hall", "Dzień praktyki w naszej hali", "День практики в нашому залі"),
  filmAria: d(
    "Film aus der Schulungshalle: Der Ausbilder erklärt zwei Teilnehmenden am Gabelstapler die Tragfähigkeit mit Anbaugerät",
    "Video from the training hall: the instructor explains the load capacity with an attachment to two participants at the forklift",
    "Film z hali szkoleniowej: instruktor tłumaczy dwójce uczestników przy wózku udźwig z osprzętem",
    "Відео з навчального залу: інструктор пояснює двом учасникам біля навантажувача вантажопідйомність із навісним обладнанням"
  ),
  abspielen: d("Film abspielen", "Play video", "Odtwórz film", "Відтворити відео"),
  anhalten: d("Film anhalten", "Pause video", "Zatrzymaj film", "Зупинити відео"),
  tonAn: d("Ton an", "Sound on", "Włącz dźwięk", "Увімкнути звук"),
  tonAus: d("Ton aus", "Sound off", "Wyłącz dźwięk", "Вимкнути звук"),
  scheinT: d("Danach: Zertifikat und Fahrausweis", "Afterwards: certificate and licence card", "Potem: certyfikat i legitymacja", "Після цього: сертифікат і посвідчення"),
  schein: d(
    "Nach bestandener Prüfung erhalten Sie einen deutschen Staplerschein nach DGUV Vorschrift 68. Er gilt bundesweit und wird von Betrieben und öffentlichen Einrichtungen anerkannt.",
    "After passing the exam you receive a German forklift licence according to DGUV Regulation 68. It is valid throughout Germany and recognised by companies and public institutions.",
    "Po zdanym egzaminie otrzymujesz niemieckie uprawnienia na wózek widłowy według DGUV Vorschrift 68. Są ważne w całych Niemczech i uznawane przez firmy i instytucje publiczne.",
    "Після складеного іспиту ви отримуєте німецькі права на навантажувач згідно з DGUV Vorschrift 68. Вони дійсні по всій Німеччині та визнаються компаніями й державними установами."
  ),
  stempel: d("DGUV Vorschrift 68, Grundsatz 308-001", "DGUV Regulation 68, Principle 308-001", "DGUV Vorschrift 68, Grundsatz 308-001", "DGUV Vorschrift 68, Grundsatz 308-001"),
  stempelText: d("Theorie + Praxis", "Theory + practice", "Teoria + praktyka", "Теорія + практика"),
  stempelGross: d("GEPRÜFT", "CERTIFIED", "SPRAWDZONE", "ПЕРЕВІРЕНО"),
};

export const INHALTE = {
  mehr: d("Alle Ausbildungsinhalte anzeigen", "Show all training content", "Pokaż cały program szkolenia", "Показати весь зміст навчання"),
  dauer: d("16 Stunden Ausbildung an 2 Tagen.", "16 hours of training over 2 days.", "16 godzin szkolenia w 2 dni.", "16 годин навчання за 2 дні."),
};

export const KURSE = {
  titel: d("Kurse und Preise", "Courses and prices", "Kursy i ceny", "Курси та ціни"),
  text: d(
    "In jedem Staplerschein-Kurs mit Online-Zugang lernen Sie die Theorie vor der Ausbildung in der Halle. Der Preis gilt pro Person inklusive Mehrwertsteuer.",
    "In every forklift licence course with online access you learn the theory before the training in the hall. The price is per person including VAT.",
    "W każdym kursie na wózek widłowy z dostępem online uczysz się teorii przed szkoleniem w hali. Cena dotyczy jednej osoby i zawiera VAT.",
    "У кожному курсі на навантажувач з онлайн-доступом ви вивчаєте теорію ще до навчання в залі. Ціна вказана за особу з ПДВ."
  ),
  naechster: d("Nächster Termin", "Next date", "Najbliższy termin", "Найближча дата"),
  inStadt: d("{datum} in {stadt}", "{datum} in {stadt}", "{datum}, {stadt}", "{datum}, {stadt}"),
  termine: d("Termine", "Dates", "Terminy", "Дати"),
  aufAnfrage: d("auf Anfrage", "on request", "na zapytanie", "за запитом"),
  anfragen: d("Termin anfragen", "Request a date", "Zapytaj o termin", "Запитати дату"),
  /** Przycisk przy jednym kursie (prowadzi do karty kursu z terminami). Główny przycisk strony to KOPF.termin */
  terminKurs: d("Termin wählen", "Choose a date", "Wybierz termin", "Обрати дату"),
  alle: d("Alle Kurse und Termine ansehen", "See all courses and dates", "Zobacz wszystkie kursy i terminy", "Переглянути всі курси та дати"),
  laden: d("Kurse werden geladen", "Loading courses", "Wczytywanie kursów", "Завантаження курсів"),
  altFront: d("Frontgabelstapler", "Counterbalance forklift", "Wózek widłowy czołowy", "Фронтальний навантажувач"),
  altReach: d("Schubmaststapler", "Reach truck", "Wózek wysokiego składowania", "Річтрак"),
  altDuo: d("Frontstapler und Schubmaststapler", "Counterbalance forklift and reach truck", "Wózek czołowy i wózek wysokiego składowania", "Фронтальний навантажувач і річтрак"),
};

export const FIRMEN = {
  alt: d("Kursgruppe mit Ausbildern vor der Halle neben einem Gabelstapler", "Course group with instructors in front of the hall next to a forklift", "Grupa kursowa z instruktorami przed halą obok wózka widłowego", "Група курсу з інструкторами перед залом біля навантажувача"),
  titel: d("Schulung für Ihr Team, bei Ihnen im Betrieb", "Training for your team, at your company", "Szkolenie dla Twojego zespołu, w Twojej firmie", "Навчання для вашої команди у вашій компанії"),
  text: d(
    "Staplerausbildung als Inhouse-Schulung deutschlandweit, mit Preisen je nach Zahl der Mitarbeitenden und einem festen Ansprechpartner für Ihr Unternehmen.",
    "Forklift training as in-house training throughout Germany, with prices depending on the number of employees and a dedicated contact person for your company.",
    "Szkolenie na wózki widłowe w Twojej firmie w całych Niemczech, z ceną zależną od liczby pracowników i stałą osobą kontaktową.",
    "Навчання на навантажувачі у вашій компанії по всій Німеччині, ціни залежно від кількості працівників і постійна контактна особа."
  ),
  mehr: d("Mehr anzeigen", "Show more", "Pokaż więcej", "Показати більше"),
  linien: [
    [d("Mehrsprachige Ausbildung", "Multilingual training", "Szkolenie w wielu językach", "Багатомовне навчання"), d("Deutsch, Englisch, Polnisch, Ukrainisch, Russisch und Rumänisch", "German, English, Polish, Ukrainian, Russian and Romanian", "niemiecki, angielski, polski, ukraiński, rosyjski i rumuński", "німецька, англійська, польська, українська, російська та румунська")],
    [d("Jährliche Unterweisung", "Annual safety briefing", "Coroczne instruktaże", "Щорічний інструктаж"), d("Nach DGUV Vorschrift 1 für die gesamte Belegschaft", "According to DGUV Regulation 1 for all staff", "Według DGUV Vorschrift 1 dla całej załogi", "Згідно з DGUV Vorschrift 1 для всього персоналу")],
    [d("Zusatzausbildung", "Additional training", "Szkolenia dodatkowe", "Додаткове навчання"), d("Zum Beispiel für den Schubmaststapler", "For example for the reach truck", "Na przykład na wózek wysokiego składowania", "Наприклад, на річтрак")],
  ] as [L, L][],
  angebot: d("Angebot anfragen", "Request an offer", "Zapytaj o ofertę", "Запитати пропозицію"),
  details: d("Firmenschulung in Berlin: alle Details", "Company training in Berlin: all details", "Szkolenie firmowe w Berlinie: wszystkie szczegóły", "Корпоративне навчання в Берліні: усі деталі"),
};

export const FRAGEN = {
  titel: d("Häufige Fragen", "Frequently asked questions", "Częste pytania", "Часті запитання"),
  weitere: d("Weitere Fragen anzeigen", "Show more questions", "Pokaż więcej pytań", "Показати більше запитань"),
  sterne: d("5 von 5 Sternen", "5 out of 5 stars", "5 na 5 gwiazdek", "5 з 5 зірок"),
  kursuebersicht: d("Kursübersicht", "course overview", "przeglądzie kursów", "огляді курсів"),
};

/** Opinie z Google (własny widok zamiast widżetu; dane w src/data/opinieGoogle.ts). Hinweis: §5b ust. 3 UWG. */
export const BEWERTUNGEN = {
  titel: d("Was Teilnehmer nach dem Kurs schreiben", "What participants write after the course", "Co piszą kursanci po szkoleniu", "Що пишуть учасники після курсу"),
  anzahl: d("{n} Bewertungen bei Google", "{n} reviews on Google", "{n} opinii w Google", "{n} відгуків у Google"),
  hinweis: d(
    "Eine Auswahl aus {n} Bewertungen, unverändert in der Originalsprache. Staplero prüft nicht, ob sie von Personen stammen, die an einem Kurs teilgenommen haben.",
    "A selection of {n} reviews, unchanged in the original language. Staplero does not check whether they were written by people who attended a course.",
    "Wybór z {n} opinii, bez zmian i w oryginalnym języku. Staplero nie sprawdza, czy napisały je osoby, które uczestniczyły w kursie.",
    "Добірка з {n} відгуків без змін, мовою оригіналу. Staplero не перевіряє, чи їх написали люди, які проходили курс."),
  sprachwahl: d("Sprache der Bewertungen", "Review language", "Język opinii", "Мова відгуків"),
  alle: d("Alle Sprachen", "All languages", "Wszystkie języki", "Усі мови"),
  mehr: d("Weitere Bewertungen anzeigen", "Show more reviews", "Pokaż więcej opinii", "Показати більше відгуків"),
  weiter: d("Weiterlesen", "Read more", "Czytaj dalej", "Читати далі"),
  weniger: d("Weniger anzeigen", "Show less", "Zwiń", "Згорнути"),
  google: d("Alle Bewertungen bei Google", "All reviews on Google", "Wszystkie opinie w Google", "Усі відгуки в Google"),
  liste: d("Auswahl von Bewertungen bei Google", "Selection of reviews on Google", "Wybór opinii z Google", "Добірка відгуків з Google"),
  quelle: d("Google", "Google", "Google", "Google"),
};

/** FAQ: pięć pierwszych widać od razu, reszta pod „Weitere Fragen anzeigen”. Odpowiedź może zawierać [tekst](/link). */
export const FAQ: { f: L; a: L }[] = [
  { f: d("Welche Voraussetzungen muss ich erfüllen?", "What are the requirements?", "Jakie są wymagania?", "Які вимоги до учасників?"),
    a: d("Für die Ausbildung sind Sie mindestens 18 Jahre alt, körperlich und geistig geeignet und verstehen den Unterricht in einer der Kurssprachen.", "For the training you are at least 18 years old, physically and mentally fit and understand the lessons in one of the course languages.", "Na szkolenie musisz mieć co najmniej 18 lat, być sprawnym fizycznie i psychicznie i rozumieć zajęcia w jednym z języków kursu.", "Для навчання вам щонайменше 18 років, ви фізично й психічно придатні та розумієте заняття однією з мов курсу.") },
  { f: d("Wie läuft die Anmeldung ab?", "How does registration work?", "Jak przebiegają zapisy?", "Як відбувається реєстрація?"),
    a: d("Sie wählen Termin und Sprache, registrieren sich online und bezahlen die Schulungsgebühr. Damit ist Ihr Platz reserviert.", "You choose the date and language, register online and pay the training fee. Your place is then reserved.", "Wybierasz termin i język, rejestrujesz się online i opłacasz szkolenie. Wtedy Twoje miejsce jest zarezerwowane.", "Ви обираєте дату й мову, реєструєтеся онлайн і оплачуєте навчання. Після цього ваше місце зарезервовано.") },
  { f: d("Kann ich kostenlos stornieren?", "Can I cancel free of charge?", "Czy mogę bezpłatnie zrezygnować?", "Чи можу я безкоштовно скасувати?"),
    a: d("Ja, bis 7 Tage vor Kursbeginn.", "Yes, up to 7 days before the course starts.", "Tak, do 7 dni przed rozpoczęciem kursu.", "Так, до 7 днів до початку курсу.") },
  { f: d("Ist der Staplerschein bundesweit gültig?", "Is the forklift licence valid throughout Germany?", "Czy uprawnienia są ważne w całych Niemczech?", "Чи дійсні права по всій Німеччині?"),
    a: d("Ja. Der Staplerschein gilt bundesweit gemäß DGUV-Vorschriften.", "Yes. The forklift licence is valid nationwide according to DGUV regulations.", "Tak. Uprawnienia są ważne w całych Niemczech zgodnie z przepisami DGUV.", "Так. Права дійсні по всій Німеччині згідно з приписами DGUV.") },
  { f: d("Kann ich die Prüfungsfragen vorher bekommen?", "Can I get the exam questions in advance?", "Czy mogę wcześniej dostać pytania egzaminacyjne?", "Чи можу я отримати екзаменаційні запитання заздалегідь?"),
    a: d("Nein, die Fragen sind offiziell. Zur Vorbereitung empfehlen wir unseren Online-Theoriekurs.", "No, the questions are official. To prepare, we recommend our online theory course.", "Nie, pytania są oficjalne. Do przygotowania polecamy nasz kurs teorii online.", "Ні, запитання офіційні. Для підготовки радимо наш онлайн-курс теорії.") },
  { f: d("Wie lange dauert die Ausbildung?", "How long does the training take?", "Jak długo trwa szkolenie?", "Скільки триває навчання?"),
    a: d("Die Ausbildung dauert in der Regel 2 Tage. Tag 1: Theorie. Tag 2: Praxis und Prüfung.", "The training usually takes 2 days. Day 1: theory. Day 2: practice and exam.", "Szkolenie trwa zwykle 2 dni. Dzień 1: teoria. Dzień 2: praktyka i egzamin.", "Навчання зазвичай триває 2 дні. День 1: теорія. День 2: практика та іспит.") },
  { f: d("Was kostet die Schulung?", "How much does the training cost?", "Ile kosztuje szkolenie?", "Скільки коштує навчання?"),
    a: d("279,99 € netto (zuzüglich 19 % MwSt.), inklusive Theorie, Praxis, Prüfung und offiziellem Staplerschein.", "€279.99 net (plus 19% VAT), including theory, practice, exam and the official forklift licence.", "279,99 € netto (plus 19% VAT), w cenie teoria, praktyka, egzamin i oficjalne uprawnienia.", "279,99 € нетто (плюс 19% ПДВ), включно з теорією, практикою, іспитом та офіційними правами.") },
  { f: d("Gibt es zusätzliche Kosten?", "Are there additional costs?", "Czy są dodatkowe koszty?", "Чи є додаткові витрати?"),
    a: d("Nur bei Bedarf: Zusatzqualifikationen, zum Beispiel für den Schubmaststapler.", "Only if needed: additional qualifications, for example for the reach truck.", "Tylko w razie potrzeby: dodatkowe kwalifikacje, na przykład na wózek wysokiego składowania.", "Лише за потреби: додаткові кваліфікації, наприклад на річтрак.") },
  { f: d("Wann findet die Schulung statt?", "When does the training take place?", "Kiedy odbywa się szkolenie?", "Коли відбувається навчання?"),
    a: d("Alle Schulungstermine werden auf unserer Website veröffentlicht. Wählen Sie den Kurs, dann Termin und Sprache.", "All training dates are published on our website. Choose the course, then the date and language.", "Wszystkie terminy publikujemy na naszej stronie. Wybierz kurs, a potem termin i język.", "Усі дати навчання ми публікуємо на сайті. Оберіть курс, потім дату й мову.") },
  { f: d("In welcher Sprache findet der Kurs statt?", "In which language does the course take place?", "W jakim języku odbywa się kurs?", "Якою мовою проходить курс?"),
    a: d("Je nach Termin und Anmeldung. Bei jedem Termin steht die Unterrichtssprache.", "It depends on the date and registration. Each date shows the teaching language.", "Zależy od terminu i zapisu. Przy każdym terminie podajemy język zajęć.", "Залежно від дати та реєстрації. Біля кожної дати вказано мову занять.") },
  { f: d("Kann ich den Kurs auf Englisch machen?", "Can I take the course in English?", "Czy mogę zrobić kurs po angielsku?", "Чи можу я пройти курс англійською?"),
    a: d("Ja. Wählen Sie bei der Anmeldung einen Termin auf Englisch.", "Yes. Choose a date in English when you register.", "Tak. Przy zapisie wybierz termin w języku angielskim.", "Так. Під час реєстрації оберіть дату англійською.") },
  { f: d("Reicht Deutsch A2 oder B1?", "Is German at A2 or B1 level enough?", "Czy wystarczy niemiecki na poziomie A2 lub B1?", "Чи достатньо німецької на рівні A2 або B1?"),
    a: d("Ja, wenn Sie einfache Anweisungen verstehen und dem Unterricht folgen können.", "Yes, if you understand simple instructions and can follow the lessons.", "Tak, jeśli rozumiesz proste polecenia i nadążasz za zajęciami.", "Так, якщо ви розумієте прості інструкції й можете стежити за заняттями.") },
  { f: d("Kann ich am Kurstag bar bezahlen?", "Can I pay cash on the course day?", "Czy mogę zapłacić gotówką w dniu kursu?", "Чи можу я заплатити готівкою в день курсу?"),
    a: d("Nein. Die Zahlung erfolgt online. Barzahlung nur nach Absprache.", "No. Payment is made online. Cash only by arrangement.", "Nie. Płatność odbywa się online. Gotówka tylko po uzgodnieniu.", "Ні. Оплата здійснюється онлайн. Готівка лише за домовленістю.") },
  { f: d("Arbeiten Sie mit dem Jobcenter zusammen?", "Do you work with the Jobcenter?", "Czy współpracujecie z Jobcenter?", "Чи співпрацюєте ви з Jobcenter?"),
    a: d("Nein. Wir nehmen keine Bildungsgutscheine an.", "No. We do not accept education vouchers.", "Nie. Nie przyjmujemy bonów edukacyjnych.", "Ні. Ми не приймаємо освітні ваучери.") },
  { f: d("Bieten Sie den Staplerschein auch in Berlin und Görlitz an?", "Do you offer the forklift licence in Berlin and Görlitz?", "Czy oferujecie uprawnienia na wózek także w Berlinie i Görlitz?", "Чи пропонуєте ви навчання також у Берліні та Гьорліці?"),
    a: d("Ja. Praxistermine finden regelmäßig in Berlin und in Görlitz / Zgorzelec statt, ideal für die deutsch-polnische Grenzregion. Weitere Standorte finden Sie in der [Kursübersicht](/schulungen).", "Yes. Practical dates take place regularly in Berlin and in Görlitz / Zgorzelec, ideal for the German-Polish border region. Further locations are listed in the [course overview](/schulungen).", "Tak. Zajęcia praktyczne odbywają się regularnie w Berlinie oraz w Görlitz / Zgorzelcu, co jest wygodne dla pogranicza polsko-niemieckiego. Inne lokalizacje znajdziesz w [przeglądzie kursów](/schulungen).", "Так. Практичні заняття регулярно проходять у Берліні та в Гьорліці / Згожельці, що зручно для німецько-польського прикордоння. Інші локації дивіться в [огляді курсів](/schulungen).") },
];

export const KONTAKT = {
  titel: d("Wählen Sie Ihren Termin", "Choose your date", "Wybierz swój termin", "Оберіть свою дату"),
  text: d(
    "Starten Sie Ihre Ausbildung und erhalten Sie Ihren Staplerschein in 48 Stunden.",
    "Start your training and get your forklift licence in 48 hours.",
    "Zacznij szkolenie i zdobądź uprawnienia na wózek widłowy w 48 godzin.",
    "Почніть навчання й отримайте права на навантажувач за 48 годин."
  ),
  aendern: d("Sprache ändern", "Change language", "Zmień język", "Змінити мову"),
  orte: d("Mo-Fr 9:00-17:00 Uhr. Standorte: Berlin, Görlitz/Zgorzelec, München.", "Mon-Fri 9:00-17:00. Locations: Berlin, Görlitz/Zgorzelec, Munich.", "pon.-pt. 9:00-17:00. Lokalizacje: Berlin, Görlitz/Zgorzelec, Monachium.", "Пн-Пт 9:00-17:00. Локації: Берлін, Гьорліц/Згожелець, Мюнхен."),
  formular: d("Oder schreiben Sie uns", "Or write to us", "Albo napisz do nas", "Або напишіть нам"),
  name: d("Name", "Name", "Imię i nazwisko", "Ім’я"),
  email: d("E-Mail", "Email", "E-mail", "Ел. пошта"),
  telefon: d("Telefon (optional)", "Phone (optional)", "Telefon (opcjonalnie)", "Телефон (необов’язково)"),
  nachricht: d("Nachricht", "Message", "Wiadomość", "Повідомлення"),
  pflicht: d("Bitte füllen Sie Name, E-Mail und Nachricht aus.", "Please fill in name, email and message.", "Wypełnij imię i nazwisko, e-mail i wiadomość.", "Заповніть ім’я, ел. пошту та повідомлення."),
};

// ─── Etap 2: kursy (lista /schulungen i karty kursów) ───
export const KURSSEITE = {
  // Oznaczenie kursów z dostępem online (fakty z produkcji: products.onlineBeforeShort, onlineBeforeDays)
  onlineT: d("Inkl. Online-Theoriekurs", "Incl. online theory course", "W cenie kurs teorii online", "Включно з онлайн-курсом теорії"),
  onlineTage: d("{n} Tage Zugang direkt nach der Buchung", "{n} days of access right after booking", "{n} dni dostępu zaraz po rezerwacji", "Доступ на {n} дн. одразу після бронювання"),
  onlineOhneTage: d("Zugang direkt nach der Buchung", "Access right after booking", "Dostęp zaraz po rezerwacji", "Доступ одразу після бронювання"),
  listeText: d("Wählen Sie Ihre Kurssprache: Bei jedem Kurs steht der nächste freie Termin in dieser Sprache.", "Choose your course language: each course shows the next available date in that language.", "Wybierz język kursu: przy każdym kursie zobaczysz najbliższy wolny termin w tym języku.", "Оберіть мову курсу: біля кожного курсу буде найближча вільна дата цією мовою."),
  alleSprachen: d("Alle Sprachen", "All languages", "Wszystkie języki", "Усі мови"),
  dauer: d("Dauer", "Duration", "Czas trwania", "Тривалість"),
  tag: d("{n} Tag", "{n} day", "{n} dzień", "{n} день"),
  tage: d("{n} Tage", "{n} days", "{n} dni", "{n} дні"),
  sprachen: d("Sprachen", "Languages", "Języki", "Мови"),
  keinTermin: d("In dieser Sprache ist gerade kein Termin eingetragen.", "There is currently no date in this language.", "W tym języku nie ma teraz żadnego terminu.", "Цією мовою зараз немає запланованих дат."),
  frei: d("{frei}, {ort}", "{frei}, {ort}", "{frei}, {ort}", "{frei}, {ort}"),
  zumKurs: d("Details zum Kurs", "Course details", "Szczegóły kursu", "Деталі курсу"),
  details: d("Kurs ansehen", "View course", "Zobacz kurs", "Переглянути курс"),
  alleFragen: d("Alle Fragen ansehen", "See all questions", "Zobacz wszystkie pytania", "Переглянути всі запитання"),
  summeLeer: d("Wählen Sie oben einen Termin.", "Choose a date above.", "Wybierz termin powyżej.", "Оберіть дату вище."),
  weniger: d("Ein Teilnehmer weniger", "One participant fewer", "Jeden uczestnik mniej", "На одного учасника менше"),
  mehr: d("Ein Teilnehmer mehr", "One participant more", "Jeden uczestnik więcej", "На одного учасника більше"),
};
