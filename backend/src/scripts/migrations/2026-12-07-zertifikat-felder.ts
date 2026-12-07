/**
 * Migracja 2026-12-07: nowe pola certyfikatu (decyzja właściciela 7.12.2026).
 *
 * Zmiany schematu (MongoDB, wszystkie pola opcjonalne, addytywne; stare dokumenty działają bez zmian):
 *   locations.dates[].trainingTruck        String (max 120)  Schulungsgerät mit Tragfähigkeit, np. „Frontstapler, 2,5 t”
 *   practicalcourseparticipants.birthDate  String „JJJJ-MM-TT”  data urodzenia kursanta (dane osobowe)
 *   certificates.trainingTruck             String (max 120)  kopia z terminu albo z formularza przy wydaniu
 *   certificates.birthDate                 String „JJJJ-MM-TT”  kopia z danych kursanta (tylko karta w koncie i PDF)
 * Bez nowych indeksów. Ausbilder obowiązkowy tylko przy NOWYM wydaniu (walidacja w kontrolerze, nie w schemacie),
 * więc stare certyfikaty bez instructorName zostają ważne.
 *
 * Dane: NIC nie jest uzupełniane automatycznie (nie znamy wózka ani daty urodzenia dla starych wpisów;
 * wpisuje je admin: termin w „Standorte & Termine”, data urodzenia w „Teilnehmer bearbeiten”).
 * Skrypt tylko sprawdza stan bazy i liczy dokumenty, które nowych pól jeszcze nie mają. Nigdy nie wypisuje danych osób.
 *
 *   npx ts-node src/scripts/migrations/2026-12-07-zertifikat-felder.ts            # podgląd (domyślnie, tylko odczyt)
 *   npx ts-node src/scripts/migrations/2026-12-07-zertifikat-felder.ts --apply    # to samo + sprawdzenie walidatorów schematu (bez zapisu dokumentów)
 *
 * Wycofanie: niepotrzebne (pola opcjonalne). Usunięcie pól, gdyby było trzeba:
 *   db.certificates.updateMany({}, { $unset: { trainingTruck: "", birthDate: "" } })
 *   db.practicalcourseparticipants.updateMany({}, { $unset: { birthDate: "" } })
 *   db.locations.updateMany({}, { $unset: { "dates.$[].trainingTruck": "" } })
 */
import dotenv from "dotenv";
dotenv.config();
import mongoose from "mongoose";
import Certificate from "../../models/Certificate";
import Location from "../../models/Location";
import PracticalCourseParticipant from "../../models/PracticalCourseParticipant";

const APPLY = process.argv.includes("--apply");

(async () => {
    await mongoose.connect(process.env.MONGO_URI as string);
    console.log(`Migracja 2026-12-07 zertifikat-felder: ${APPLY ? "APPLY (bez zapisu dokumentów)" : "DRY-RUN"} na bazie ${mongoose.connection.name}`);

    const [practical, ohneAusbilder, mitGeraet, mitGeb, teilnehmer, teilnehmerMitGeb] = await Promise.all([
        Certificate.countDocuments({ type: "practical" }),
        Certificate.countDocuments({ type: "practical", $or: [{ instructorName: { $exists: false } }, { instructorName: "" }] }),
        Certificate.countDocuments({ trainingTruck: { $exists: true } }),
        Certificate.countDocuments({ birthDate: { $exists: true } }),
        PracticalCourseParticipant.countDocuments({}),
        PracticalCourseParticipant.countDocuments({ birthDate: { $exists: true } }),
    ]);
    const locs = await Location.find({}, { dates: 1 }).lean();
    const termine = locs.reduce((n, l: any) => n + (l.dates?.length || 0), 0);
    const termineMitGeraet = locs.reduce((n, l: any) => n + (l.dates || []).filter((d: any) => d.trainingTruck).length, 0);

    console.log(`Staplerschein-Zertifikate: ${practical}, davon ohne Ausbilder: ${ohneAusbilder} (bleiben gültig), mit Schulungsgerät: ${mitGeraet}, mit Geburtsdatum: ${mitGeb}`);
    console.log(`Teilnehmer: ${teilnehmer}, mit Geburtsdatum: ${teilnehmerMitGeb}`);
    console.log(`Termine: ${termine}, mit Schulungsgerät: ${termineMitGeraet}`);

    if (APPLY) {
        // Walidacja istniejących terminów nowym schematem (maxlength), bez zapisu
        let bad = 0;
        for (const l of await Location.find({})) { const e = l.validateSync(); if (e) bad++; }
        console.log(bad ? `Uwaga: ${bad} miejsc nie przechodzi walidacji schematu (sprawdzić przed edycją w adminie)` : "Walidacja schematu: OK");
    }
    await mongoose.disconnect();
})().catch(async (e) => {
    console.error("Migracja przerwana:", e.message);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
});
