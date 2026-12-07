// Opinie z profilu Google „Staplero” (https://share.google/jEXeXAffDcGwnq8Qj), pobrane 2026-12-07.
// Profil: ocena 5,0 z 220 opinii. Google oznacza je jako „Opinie nie są weryfikowane”, dlatego pod oceną
// stoi informacja z §5b ust. 3 UWG (tekst BEWERTUNGEN.hinweis w src/i18n/startseite.i18n.ts).
//
// Wybór: 29 opinii z treścią, najnowsze pierwsze, różne języki. Tekst oryginalny bez poprawek i bez tłumaczenia.
// Usunięte tylko: wiodące „⭐⭐⭐⭐⭐” i „…” doklejane przez Google po emoji na końcu tekstu.
// Autor: imię i pierwsza litera nazwiska, nicki bez zmian, bez zdjęć.
// Data: Google podaje tylko datę względną („rok temu”). „monat” to przybliżenie liczone od dnia pobrania;
// „ungefaehr: true” znaczy, że miesiąc jest szacunkiem. Na stronie daty nie pokazujemy (Google nie podaje dokładnych),
// służy tylko do kolejności: najpierw opinie z ostatnich 12 miesięcy, w nich wybrany język na górze.
// Bez schema Review/AggregateRating: Google nie pokazuje gwiazdek dla własnych opinii firmy (self-serving reviews)
// i może uznać takie oznaczenie za naruszenie zasad danych strukturalnych.
//
// Jak zaktualizować:
// 1. Pobierz opinie z profilu Google do JSON [autor, data względna po polsku, tekst] (najnowsze pierwsze),
//    np. design/makieta-2026-12-04/research/opinie-google/opinie-RRRR-MM-DD.json.
// 2. Uzupełnij WYBOR w research/opinie-google/generuj-dane.py (indeks, język, autor) i uruchom:
//    python3 generuj-dane.py opinie-RRRR-MM-DD.json RRRR-MM-DD <repo>/src/data/opinieGoogle.ts
//    albo dopisz opinię ręcznie na górze listy OPINIE.
// 3. Zmień GOOGLE_PROFIL.anzahl i .stand, jeśli liczba opinii albo ocena się zmieniła.

import type { CourseLanguage } from "@/types/product.types";

/** Język opinii: języki kursu i kilka innych, w których piszą kursanci */
export type OpinieSprache = CourseLanguage | "fr" | "hu";

export interface GoogleBewertung {
  autor: string;
  sprache: OpinieSprache;
  /** RRRR-MM, przybliżone, gdy ungefaehr = true */
  monat: string;
  ungefaehr: boolean;
  /** Data względna z Google w dniu pobrania (po polsku), do kontroli */
  relativ: string;
  text: string;
}

export const GOOGLE_PROFIL = {
  url: "https://share.google/jEXeXAffDcGwnq8Qj",
  bewertung: "5,0",
  anzahl: 220,
  stand: "2026-12-07",
};

export const OPINIE: GoogleBewertung[] = [
  { autor: "Yevhen L.", sprache: "uk", monat: "2026-12", ungefaehr: false, relativ: "6 dni temu",
    text: "Все зручно та комфортно." },
  { autor: "Kuba S.", sprache: "pl", monat: "2026-10", ungefaehr: true, relativ: "2 miesiące temu",
    text: "Pan Bogdan super gość,elegancko tłumaczy Godny polecenia" },
  { autor: "Fabio C.", sprache: "en", monat: "2026-10", ungefaehr: true, relativ: "2 miesiące temu",
    text: "This was my first time using Staplero, and I have to say, the whole experience was brilliant. Everyone was friendly, professional, and helpful throughout the course.\n\nOn the classroom day, I was given all the information and preparation I needed for the written exam, so everything was clear and straightforward.\n\nThe same goes for the practical day. The instructions were clear, there was a good area to practice, and they even had a chill zone where you could relax while waiting for your turn.\n\nStaplero also has multiple locations depending on the language you need. I completed my course in Berlin because they offer courses in English at that location. As far as I know, they provide courses in Polish, English, and German.\n\nI highly recommend Staplero to anyone looking to complete this type of course.\n\nA special thank you to Bohdan, my instructor. He was great, and everything went very smoothly from start to finish. 👍" },
  { autor: "Andrew P.", sprache: "pl", monat: "2026-04", ungefaehr: true, relativ: "8 miesięcy temu",
    text: "Profesjonalne, a zarazem luźne podejście do tematu, miła atmosfera powoduje że człowiek chciałby żeby szkolenie trwało dłużej. Kawał wartościowej wiedzy przeplatany ciekawostkami czy bardziej humorystycznymi materiałami.\nGorąco polecam pana Bohdana" },
  { autor: "TYCHU", sprache: "pl", monat: "2026-03", ungefaehr: true, relativ: "9 miesięcy temu",
    text: "Świetne szkolenie, super atmosfera. Polecam !!!" },
  { autor: "Maxtor", sprache: "pl", monat: "2025-12", ungefaehr: true, relativ: "rok temu",
    text: "Szkolenie na wysokim poziomie. Żadne pytania nie pozostają bez odpowiedzi. Miła atmosfera, bardzo profesjonalne podejście do klienta. Polecam 👌" },
  { autor: "Юлія Р.", sprache: "uk", monat: "2025-12", ungefaehr: true, relativ: "rok temu",
    text: "Класна фірма! Навчили їздити на навантажувачі дуже швидко і доступно.\nЗавдяки вам змогла працевлаштуватись в Німеччині) дуже дякую і усім рекомендую ваші курси 🫶🏻" },
  { autor: "Mike", sprache: "uk", monat: "2025-12", ungefaehr: true, relativ: "rok temu",
    text: "Все ідеально обяснив,теорію і практику ідеально поєднав що врази поклешило навчання,по навчаню мав впевненість в роботі.Рекомендую 👍👍👍" },
  { autor: "Quote O7", sprache: "de", monat: "2025-12", ungefaehr: true, relativ: "rok temu",
    text: "Gut erklärt, nimmt sich Zeit bei Fragen und vermittelt eine gute Atmosphäre.\nHat Spaß gemacht 👍" },
  { autor: "Steffen E.", sprache: "de", monat: "2025-12", ungefaehr: true, relativ: "rok temu",
    text: "Sehr Kompetent. Der Prüfer spricht außerdem mindestens 3 Sprachen und ist auf jede Frage eingegangen und hat Alles detaliert erklärt. Es wurde sich für jeden einzelnen Prüfling genug Zeit zum üben genommen. Bei uns hat jeder die Prüfungen bestanden." },
  { autor: "Jędrzej S.", sprache: "pl", monat: "2025-12", ungefaehr: true, relativ: "rok temu",
    text: "Świetne szkolenie, Pan Bogdan mój instruktor godny polecenia.\nNie złości się na kursantów pożartuje rozluźniając atmosferę szkolenie fenomenalne bardzo polecam. 5 gwiazdek" },
  { autor: "Андрей У.", sprache: "uk", monat: "2025-12", ungefaehr: true, relativ: "rok temu",
    text: "Навчався на водія фронтального погружчика у фірмі Staplero, дуже якісний підхід до учнів. Зрозумілий теоретичний курс, та практичні заняття. Залишаю свою добру рекомендацію, бажаючі не майте сумніву ідіть до Staplero gmBh та навчайтесь!" },
  { autor: "xSl3p x", sprache: "de", monat: "2025-12", ungefaehr: true, relativ: "rok temu",
    text: "Fachlich vielfältige inhalte mit super Erklärung und 1A fachlicher hilfe. Tolle Kommunikation, spaßig frische Lehrgänge. Sehr zu empfehlen war erfolgreicher 2 Tage Lehrgang." },
  { autor: "Николай Щ.", sprache: "ru", monat: "2025-12", ungefaehr: true, relativ: "rok temu",
    text: "Хорошее обучение, много практики, хороший инструктор- всем доволен." },
  { autor: "Christian H.", sprache: "de", monat: "2025-12", ungefaehr: true, relativ: "rok temu",
    text: "Guter ins Detail gehender Kurs,\nleicht verständlich dargelegt.\nAusführliche Darstellung, Kursleiter geht auf Fragen ein.\nDanke" },
  { autor: "Jan B.", sprache: "pl", monat: "2025-12", ungefaehr: true, relativ: "rok temu",
    text: "Polecam ćwiczenia z panem Bohdanem. Świetne podejście do uczniów, zarówno zajęcia teoretyczne, jak i praktyczne są bardzo ciekawe i wyjaśnione w sposób, który każdy może zrozumieć i zapamiętać na długo" },
  { autor: "MrNoBody", sprache: "de", monat: "2025-12", ungefaehr: true, relativ: "rok temu",
    text: "Der Unterricht hat sehr Spaß gemacht, ein toller Lehrer und perfekte Erklärungen" },
  { autor: "Oliver K.", sprache: "de", monat: "2025-12", ungefaehr: true, relativ: "rok temu",
    text: "Lockere Atmosphäre aber sehr professionell. Hat mir sehr wirklich gut gefallen und kann ich nur empfehlen." },
  { autor: "Pollo Gaming", sprache: "en", monat: "2025-12", ungefaehr: true, relativ: "rok temu",
    text: "The good way to learn and grow your experience!\nNice to meet you Bogdan!! 👌🎉" },
  { autor: "Сергій Л.", sprache: "ru", monat: "2025-12", ungefaehr: true, relativ: "rok temu",
    text: "Прошел курс. Всё понравилось. Преподаватель Богдан доносить информацию доходчиво и понятно. Рекомендую." },
  { autor: "Radas Tv", sprache: "pl", monat: "2025-12", ungefaehr: true, relativ: "rok temu",
    text: "Polecam kurs na wózki widłowe staplero. Wiedza przekazana jasno i fachowo. Serdecznie polecam." },
  { autor: "Tnc Alex", sprache: "ro", monat: "2025-12", ungefaehr: true, relativ: "rok temu",
    text: "O echipa foarte bună! Profesionala, înțelegătoare,  cursuri bine structurate,  modul de predare foarte lin și fără stres. Un curs foarte liniștit și prompt. Recomand!" },
  { autor: "Andre A.", sprache: "de", monat: "2024-12", ungefaehr: true, relativ: "2 lata temu",
    text: "11/10 sehr Freundlich, immer hilfsbereit, sehr lustige 2 Tage wenn ihr einen lustigen und Entspannten Lehrlang für den Staplerschein sucht,seit ihr hier genau richtig" },
  { autor: "Dawid M.", sprache: "pl", monat: "2024-12", ungefaehr: true, relativ: "2 lata temu",
    text: "Polecam, zajęcia teoretyczne jak i praktyczne prowadzone w fajnej atmosferze. Wszystko wytłumaczone w taki sposób żeby każdy zrozumiał, a jeśli czegoś nie rozumiesz to nie ma obaw o pytania, bo na każde pytanie dostaniesz odpowiedz ;)" },
  { autor: "Антон Ш.", sprache: "de", monat: "2024-12", ungefaehr: true, relativ: "2 lata temu",
    text: "Sehr kompetenter Ausbilder, professioneller Unterricht, die Theorie wird auf einfache und verständliche Weise erklärt. Zusätzliche Fragen werden nicht außer Acht gelassen, es wird geklärt, was unklar ist, und es wird geholfen, Ängste in der Praxis zu überwinden. Eine der besten Dienstleistungen, die ich je erhalten habe. Ich bin extrem zufrieden und vergebe 5 Sterne, absolut empfehlenswert!" },
  { autor: "Pu ku", sprache: "pl", monat: "2024-12", ungefaehr: true, relativ: "2 lata temu",
    text: "Polecam! Teoria zwykle bywa nudna jeżeli ktos nie potrafi jej przekazywać w dobry sposób - Pan Bohdan to człowiek na odpowiednim stanowisku, ma bardzo dobre podejście. Szkolenie przebiegło w luźnej atmosferze, wszystko dobrze wytłumaczone i pokazane. Dzięki raz jeszcze 😁" },
  { autor: "Yelyzaveta K.", sprache: "uk", monat: "2024-12", ungefaehr: true, relativ: "2 lata temu",
    text: "Проходила навчання на штаплері,професійний підхід,теоретична частина дуже інформативна,обговорили кожну деталь,запитань не залишилось.\nНа практичній частині все детально пояснювали,багато практики,дуже задоволена" },
  { autor: "Damian S.", sprache: "de", monat: "2024-12", ungefaehr: true, relativ: "2 lata temu",
    text: "Ich habe viel im praktischen, als auch im theoretischen Teil gelernt. Die praktischen Übungen am Stabler mit extra Tipps und Eselsbrücken zum Einprägen haben mir besonders gut gefallen. Alles wurde einfach erklärt und man kann jederzeit ohne Probleme Fragen stellen. Super Atmosphäre. Ich kann die Schulung in jedem Fall weiterempfehlen." },
  { autor: "Toni W.", sprache: "de", monat: "2023-12", ungefaehr: true, relativ: "3 lata temu",
    text: "Super sympathisch\nMultilingual\nFachlich sehr kompetent\nHier kann man nichts falsch machen." },
];
