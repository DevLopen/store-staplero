/**
 * Migracja 2026-12-07: panel firmy w koncie osoby kontaktowej (decyzja właściciela 7.12.2026).
 *
 * Zmiana schematu (MongoDB, addytywna, stare dokumenty działają bez zmian):
 *   companies.linkedUsers[]   { userId: String, linkedAt: Date, via: "link" | "login" | "register" }  pole opcjonalne
 *   indeks companies { "linkedUsers.userId": 1 } (sparse)   kafelek „Firmenbereich” w /dashboard szuka firm po koncie
 *
 * Dane: NIC nie jest łączone automatycznie. Konto łączy się z firmą dopiero, gdy osoba kontaktowa otworzy link z maila
 * i jest zalogowana (albo zaloguje się lub założy konto w panelu). Łączenie po samym adresie byłoby niebezpieczne:
 * rejestracja nie weryfikuje e-maila.
 *
 * Skrypt domyślnie tylko czyta (podgląd): liczy firmy i pokazuje, czy indeks już jest. Nie wypisuje danych osób.
 *   npx ts-node src/scripts/migrations/2026-12-07-firma-konto.ts            # podgląd (domyślnie, tylko odczyt)
 *   npx ts-node src/scripts/migrations/2026-12-07-firma-konto.ts --apply    # zakłada indeks (jedyny zapis), jeśli go nie ma
 * Mongoose z autoIndex i tak zakłada indeks przy starcie serwera; --apply jest na wypadek autoIndex=false.
 *
 * Wycofanie:
 *   db.companies.dropIndex("linkedUsers.userId_1")
 *   db.companies.updateMany({}, { $unset: { linkedUsers: "" } })   // usuwa połączenia kont (panel z linku działa dalej)
 */
import dotenv from "dotenv";
dotenv.config();
import mongoose from "mongoose";
import Company from "../../models/Company";

const APPLY = process.argv.includes("--apply");
const INDEX = "linkedUsers.userId_1";

(async () => {
    await mongoose.connect(process.env.MONGO_URI as string, { autoIndex: false });
    console.log(`Migracja 2026-12-07 firma-konto: ${APPLY ? "APPLY (tylko indeks)" : "DRY-RUN"} na bazie ${mongoose.connection.name}`);

    const [firmen, mitFeld, mitVerbindung] = await Promise.all([
        Company.countDocuments({}),
        Company.countDocuments({ linkedUsers: { $exists: true } }),
        Company.countDocuments({ "linkedUsers.0": { $exists: true } }),
    ]);
    console.log(`Firmen: ${firmen}, mit Feld linkedUsers: ${mitFeld}, mit verbundenem Konto: ${mitVerbindung}`);

    const indexes = await Company.collection.indexes().catch(() => [] as any[]);
    const hat = indexes.some((i: any) => i.name === INDEX);
    console.log(`Index ${INDEX}: ${hat ? "vorhanden" : "fehlt"}`);

    if (APPLY && !hat) {
        await Company.collection.createIndex({ "linkedUsers.userId": 1 }, { sparse: true, name: INDEX });
        console.log(`Index ${INDEX} angelegt`);
    } else if (!APPLY && !hat) {
        console.log("Podgląd: indeks zostanie założony z --apply (albo przez autoIndex przy starcie serwera).");
    }
    await mongoose.disconnect();
})().catch(async (e) => {
    console.error("Migracja nieudana:", e?.message || e);
    await mongoose.disconnect().catch(() => undefined);
    process.exit(1);
});
