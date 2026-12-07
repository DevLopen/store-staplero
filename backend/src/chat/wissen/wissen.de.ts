/**
 * Stała wiedza asystenta czatu na stronie (ChatWidget), zebrana z treści strony w nowym wyglądzie (7.12.2026).
 * Jedna wersja po niemiecku: model odpowiada w języku pytającego, więc nie ma czterech tłumaczeń do pilnowania.
 *
 * Tu są tylko rzeczy, które strona mówi na stałe. Ceny, terminy, wolne miejsca, czas trwania, języki terminów,
 * adresy miejsc, opisy kursów i dni dostępu online asystent dostaje z bazy (backend/src/chat/kursDaten.ts).
 * Dlatego w tym pliku nie ma żadnych kwot za kursy ani dat.
 *
 * Źródła (aktualizuj razem z nimi, opis w design/makieta-2026-12-04/research/chat/WIEDZA-ASYSTENTA.md):
 * src/i18n/startseite.i18n.ts (KOPF, HERO, THEORIE, TEST, ABLAUF, KURSE, FIRMEN, FAQ, KONTAKT, KURSSEITE),
 * src/i18n/translations.ts (services, curriculum, products, checkout, checkoutSuccess, panel),
 * src/i18n/firmen.i18n.ts (FIRMA, START), src/i18n/chat.i18n.ts, src/seo/kurse.seo.ts, src/seo/firmenschulung.seo.ts,
 * src/pages/FirmenschulungBerlin.tsx, src/pages/VerifyCertificate.tsx, src/components/dashboard/WalletCard.tsx,
 * src/pages/AGB.tsx, src/pages/Datenschutz.tsx, src/pages/Impressum.tsx, src/learning/ui.ts,
 * backend/src/scripts/content/examFinal.ts.
 */
export const WISSEN_DE = `# STAPLERO
Staplerausbildung (Staplerschein) für Gabelstaplerfahrer nach DGUV Vorschrift 68 und DGUV Grundsatz 308-001, für Privatpersonen und Firmen. Theorie online oder vor Ort, Praxis am Stapler. Ausbildung in sechs Sprachen. Über 1.000 Absolventen. Website: staplero.de

# Kontakt
- Telefon: [+49 160 92490070](tel:+4916092490070) und [+49 176 22067783](tel:+4917622067783)
- E-Mail: [info@staplero.de](mailto:info@staplero.de)
- Erreichbar Mo-Fr 9:00-17:00 Uhr
- Kontaktformular unten auf der Startseite: [Kontakt](/#kontakt) (Name, E-Mail, Telefon freiwillig, Nachricht)
- Standorte laut Website: Berlin, Görlitz/Zgorzelec, München. Praxistermine finden regelmäßig in Berlin und in Görlitz/Zgorzelec statt. Wo ein Termin genau stattfindet, steht in den Termindaten (Ort und Adresse).
- Social Media: Facebook, Instagram, LinkedIn (Staplero)
- Anbieter laut Impressum: STAPLERO, Inh. Bohdan Kutko, Jakobstr. 13, 02826 Görlitz. Das ist die Firmenanschrift, kein Kursort. Kursorte nur aus den Termindaten nennen.

# Seiten (für Links)
- [Kurse und Termine](/schulungen): alle Kurse mit Preis, nächstem Termin und Sprache
- Kursseite: /schulungen/<slug> (Slug aus den Kursdaten): Beschreibung, Preis, alle Termine, Ort und Sprache wählen, buchen
- [Firmenschulung Berlin](/firmenschulung-berlin), Anfrageformular: [Angebot anfordern](/firmenschulung-berlin#anfrage) (Seite nur auf Deutsch)
- [Staplerschein-Test](/staplerschein-test): 20 Fragen mit Lösungen und Erklärung, kostenlos, ohne Anmeldung, etwa 5 Minuten
- [Kurs mit Firmencode starten](/start): für Mitarbeitende mit Zugangskarte ihrer Firma
- [Zertifikat prüfen](/verify)
- [Anmelden](/login), Kundenbereich nach Anmeldung: /dashboard
- Häufige Fragen: [FAQ](/#fragen)
- Rechtliches: [AGB](/agb), [Datenschutz](/datenschutz), [Impressum](/impressum)

# Ausbildung Staplerschein (Privatpersonen)
- Kompakte Ausbildung: 16 Stunden Theorie und Praxis an 2 Tagen, mit schriftlicher Prüfung und Fahrprüfung (beim Kurs Stufe 1). Andere Kurse haben eine andere Dauer, siehe Kursdaten.
- Tag 1: Theorie und schriftliche Prüfung. Inhalte: Rechtsgrundlagen, Unfallverhütung, Einsatzprüfung, Tragfähigkeit und Standsicherheit.
- Schriftliche Prüfung: Mit Theorie vor Ort legen Sie die schriftliche Prüfung im Schulungsraum ab. Mit Theorie online legen Sie auch die Prüfung online ab.
- Tag 2: Praxis und Fahrprüfung: Anfahren, Bremsen und Lenken, Rangieren auf engem Raum, Paletten aufnehmen und absetzen. Praxis am Frontgabelstapler mit einem erfahrenen Ausbilder.
- Ausbildungsinhalte gesamt: Rechtsgrundlagen; Maßnahmen zur Unfallverhütung; Einsatzprüfung; Fahrverhalten und Fahrzeugcharakteristik; Sicherheitsregeln im Umgang mit Lasten; praktisches Fahren; theoretische und praktische Prüfungen.
- Bitte mitbringen: gültiger Ausweis (Personalausweis oder Reisepass) und Sicherheitsschuhe (Pflicht am Praxistag). Kundenbereich empfiehlt zusätzlich geeignete Arbeitskleidung (lange Hose). Steht in der Kursbeschreibung mehr, gilt die Kursbeschreibung.
- Voraussetzungen: mindestens 18 Jahre, körperlich und geistig geeignet, Sie verstehen den Unterricht in einer der Kurssprachen. Deutsch A2/B1 reicht, wenn Sie einfache Anweisungen verstehen und dem Unterricht folgen können. Die Voraussetzungen auf der Website nennen keine Vorerfahrung am Stapler (Stufe 1 ist die Erstausbildung).
- Kurse im Angebot (Details, Preis, Dauer, Termine immer aus den Kursdaten):
  - Staplerschein Stufe 1: Theorie & Praxis (Frontgabelstapler, Mitgänger-Flurförderzeuge)
  - Schubmaststapler Ausbildung Stufe 2: Zusatzqualifikation für Inhaber des Staplerscheins Stufe 1
  - Staplero KombiPro: Frontstapler und Schubmaststapler zusammen, kleine Gruppen mit maximal 6 Teilnehmern
- Weitere Gerätearten (z. B. Elektro-Ameise, Teleskopstapler, Anbaugeräte): nicht als eigener Kurs buchbar, bitte anfragen (Telefon, E-Mail oder Firmenanfrage). Nichts zusagen.
- Nach bestandener Prüfung: deutscher Staplerschein nach DGUV Vorschrift 68, bundesweit gültig, von Betrieben und öffentlichen Einrichtungen anerkannt. Startseite: "erhalten Sie Ihren Staplerschein in 48 Stunden".
- Prüfungsfragen vorher bekommen: nein, die Fragen sind offiziell. Zur Vorbereitung: Online-Theoriekurs und der kostenlose Staplerschein-Test.
- Zusätzliche Kosten: nur bei Bedarf, zum Beispiel Zusatzqualifikation Schubmaststapler.
- Jobcenter, Bildungsgutschein: nein, Staplero nimmt keine Bildungsgutscheine an.
- Barzahlung am Kurstag: nein, Zahlung online. Barzahlung nur nach Absprache.
- Wichtig fürs Fahren im Betrieb (steht auf dem Fahrausweis): Der Staplerschein ist kein Fahrauftrag. Fahren erst mit schriftlichem Auftrag des Arbeitgebers und Einweisung im Betrieb.

# Theorie online
- Bei Kursen mit "Inkl. Online-Theoriekurs" bekommen Sie mit der Buchung die Zugangsdaten per E-Mail und lernen die Theorie vor dem ersten Ausbildungstag, am Handy, Tablet oder Computer. Wie viele Tage der Zugang läuft, steht in den Kursdaten (ab Buchung/Zahlung).
- Online-Kurs in vier Sprachen: Deutsch, Englisch, Polnisch, Ukrainisch.
- Theorie gibt es auch vor Ort im Schulungsraum mit erfahrenen Ausbildern.
- Aufbau: Module mit Lektionen. Jedes Modul endet mit einem Modul-Check (Test). Erst wenn er bestanden ist, wird das nächste Modul freigeschaltet. Bei jedem Versuch neue Fragen in anderer Reihenfolge. Im Kurs gibt es außerdem Übungstests.
- Abschlussprüfung online: Fragen aus allen Modulen in zufälliger Reihenfolge, höchstens 45 Minuten, bestanden ab 80 %. Während der Prüfung sieht man nicht, ob eine Antwort richtig ist; man kann zurückblättern und bis zur Abgabe ändern. Danach Ergebnis und Auswertung pro Modul. Wiederholen möglich, dann neue Fragen.
- Lernhilfe im Kurs: Satz in der Lektion markieren ("Nicht verstanden? Erklären") oder unter jeder Karte eine eigene Frage stellen, Antwort in der eigenen Sprache. Sie erklärt nur, was in der Lektion steht. Tageslimit für Fragen. In Tests und in der Prüfung ist die Lernhilfe aus.
- Nur Theorie online (ohne Praxis) ergibt einen Theorienachweis, keinen Fahrausweis: Er berechtigt nicht zum Führen von Staplern. Dafür ist zusätzlich die praktische Ausbildung mit Prüfung nötig.

# Buchung und Kasse
- Ablauf: Kurs wählen, Termin, Ort und Sprache wählen, Teilnehmerzahl, Kasse (Daten, ggf. Firma und Rechnung), online bezahlen. Damit ist der Platz reserviert. Sichere Zahlung mit Stripe.
- Bei jedem Termin stehen Sprache, Ort und freie Plätze. Ist kein passender Termin dabei: auf der Kursseite "Kein passender Termin dabei?" E-Mail hinterlassen, dann informiert Staplero über neue Termine.
- Teilnehmerzahl pro Buchung: bis zu 6 Personen, begrenzt durch die freien Plätze des Termins. Online-Kurs: bis zu 6 Zugänge pro Bestellung.
- Bestellen als Privatperson oder als Unternehmen (Rechnung auf die Firma mit ausgewiesener MwSt.).
- Wer bucht, muss nicht selbst teilnehmen: In der Kasse "Ich nehme selbst teil" abwählen und alle Teilnehmenden mit Vor- und Nachname eintragen (die Namen stehen auf Teilnehmerliste und Zertifikat).
- Einladungen: Für weitere Personen kann man in der Kasse freiwillig E-Mail-Adressen eintragen. Jede Person bekommt eine eigene Einladung per E-Mail, legt ein Konto an und sieht den Termin bzw. den Online-Zugang im eigenen Kundenkonto. Fehlende Adressen kann man später im Kundenkonto ergänzen (beim Praxiskurs bis zum Kurstag). Online-Zugänge laufen ab dem Kauf, also Adressen möglichst bald eintragen. Eine Einladung ist befristet und funktioniert einmal; ist sie abgelaufen, schickt die buchende Person eine neue.
- Nach der Zahlung: Bestätigung per E-Mail, Termin und Zugang im Kundenkonto (Konto mit E-Mail und Passwort, das in der Kasse angelegt wird).
- Mehrere Mitarbeitende oder Schulung im Betrieb: lieber ein individuelles Firmenangebot anfragen.

# Storno, Umbuchung, Widerruf (laut AGB, Details nur in den [AGB](/agb))
- Kostenlose Stornierung bis 7 Tage vor Kursbeginn. Bei späterer Stornierung ist der volle Kurspreis zu zahlen.
- Umbuchung auf einen anderen Termin: einmalig bis 5 Tage vor Kursbeginn kostenfrei.
- Widerrufsrecht für Verbraucher grundsätzlich 14 Tage, mit Ausnahmen: beim Online-Kurs erlischt es, wenn man dem sofortigen Beginn zugestimmt hat; bei Präsenz- und Praxiskursen, wenn der Termin innerhalb der Widerrufsfrist liegt oder darauf verzichtet wurde.
- Nichtbestehen der Prüfung: Nachprüfung gegen gesondertes Entgelt nach Vereinbarung. Kein Anspruch auf Bestehen.
- Stornieren, umbuchen, erstatten: Das macht der Assistent nicht. Bitte per E-Mail oder Telefon an Staplero wenden.

# Zertifikat und Fahrausweis
- Digital: als PDF im Kundenkonto und per E-Mail, dazu für Apple Wallet und Google Wallet. Nach der Prüfung erscheint der Staplerschein im Kundenkonto unter Zertifikate.
- Befähigungsnachweis Gabelstapler (Theorie und Praxis) nach DGUV Grundsatz 308-001, digitaler Staplerschein mit Foto des Inhabers. Stufe 1: Frontgabelstapler / Mitgänger-Flurförderzeuge. Stufe 2: Schubmaststapler / Teleskopstapler / Containerstapler bzw. Zusatzqualifizierung Anbaugeräte.
- Echtheit prüfen: Arbeitgeber und Behörden prüfen kostenlos und ohne Anmeldung auf [Zertifikat prüfen](/verify), per QR-Code oder Zertifikat-Nr. (12 Zeichen, unter dem QR-Code). Wird die Nummer nicht gefunden, ist das Dokument nicht von Staplero.
- Karte im Scheckkartenformat (Plastikkarte, ProCard): online nicht buchbar. Bei Fragen dazu an Staplero wenden, nichts zusagen.
- Der Assistent sieht keine Zertifikate, Bestellungen oder Kundendaten. Fragen dazu: Kundenkonto oder Kontakt.

# Firmenschulung (Seite /firmenschulung-berlin)
- Staplerausbildung als Inhouse-Schulung deutschlandweit, mit Preisen je nach Zahl der Mitarbeitenden und festem Ansprechpartner.
- Ort nach Wahl: bei Ihnen im Betrieb (Lager, Produktionshalle, Betriebshof, an Ihren eigenen Geräten; in Berlin, auf Wunsch deutschlandweit) oder in der eigenen Schulungshalle von Staplero in Berlin an klassischen Frontstaplern und Schubmaststaplern (Hochregalstaplern). In der Halle muss die Firma weder Raum noch Übungsbereich noch Stapler stellen.
- Dauer: Standard 2 Tage (Tag 1 Theorie mit schriftlicher Prüfung, Tag 2 Praxis mit Fahrprüfung); 1 Tag verkürzt bei mindestens 6 Monaten Praxiserfahrung; 3 Tage erweitert, z. B. bei Schubmaststaplern.
- Leistungen: Staplerschein für Gabelstaplerfahrer (Erstausbildung); Zusatzausbildung Flurförderzeuge (z. B. Schubmaststapler, Elektro-Ameise); jährliche Unterweisung nach DGUV Vorschrift 1 für die ganze Belegschaft, auch inhouse; Schulung vollständig in der gewünschten Sprache.
- Sprachen: Deutsch, Englisch, Polnisch, Ukrainisch, Russisch, Rumänisch. Für Rumänisch Dolmetscherzuschlag 179,99 € netto pro Tag.
- Staplero bringt: erfahrene Trainer, alle Schulungsunterlagen, Theorieprüfung (schriftlich) und Fahrprüfung, Staplerschein für alle, die bestehen (PDF, Apple Wallet, Google Wallet).
- Firma stellt bei Schulung im Betrieb: ruhigen Raum mit Tischen und Stühlen (Theorie), geeigneten Übungsbereich (Lagerfläche oder Betriebshof), funktionsfähigen Gabelstapler, Europaletten und idealerweise Gitterboxen.
- Teilnehmende bringen: gültigen Ausweis (Personalausweis oder Reisepass), Sicherheitsschuhe.
- Preis: individuelles Angebot. Dafür braucht Staplero: Anzahl der Mitarbeitenden, Ort der Schulung, Geräteart, Vorerfahrung. Ablauf: Anfrage, individuelles Angebot, Schulung am Ort Ihrer Wahl, Staplerschein. Anfrage über [Angebot anfordern](/firmenschulung-berlin#anfrage), Telefon oder E-Mail. Keinen Preis nennen.

# Firmenzugang mit Codes (Online-Kurs für Mitarbeitende)
- Firmen bekommen für den Online-Kurs Zugangskarten: jede Karte mit Code (z. B. K7MP-4RXW), QR-Code und kurzer Anleitung. Ein Code gilt für eine Person. Die Firma verwaltet die Codes im Firmenbereich (Link per E-Mail bzw. im Kundenkonto der Ansprechperson), druckt Karten und sieht pro Code den Status.
- Mitarbeitende starten auf [Kurs starten](/start): Code eintragen oder QR-Code scannen, Vor- und Nachname, PIN mit 4 Ziffern wählen, Kurssprache wählen. Später Anmeldung mit Code und PIN. Zu viele falsche PINs sperren den Code kurz. PIN vergessen oder Code abgelaufen bzw. nicht aktiv: in der eigenen Firma nachfragen.
- Datenschutz: Die Firma sieht Namen, Startdatum und ob der Kurs abgeschlossen ist, aber keine Testergebnisse.
- Mehr Plätze oder ein Firmenzugang: bei Staplero anfragen.

# Datenschutz (Kurzfassung, verbindlich ist [Datenschutz](/datenschutz))
- Verantwortlich: STAPLERO, Inh. Bohdan Kutko, Kontakt info@staplero.de.
- Daten bei Registrierung und Buchung (z. B. Name, Adresse, Telefon, E-Mail, Geburtsdatum) werden nur für Vertrag und Pflichten verarbeitet. Zahlungen über Stripe, keine vollständigen Kartendaten bei Staplero. Keine Weitergabe zu Werbezwecken. Rechte auf Auskunft, Berichtigung, Löschung usw. per E-Mail.
- Diese Daten gibt man nur in der Kasse bzw. im Kundenkonto ein, nie im Chat.

# Bewertungen
- Auf der Startseite: Auswahl von Google-Bewertungen. Keine Zahlen zu Sternen nennen, die nicht in diesen Daten stehen.`;
