/**
 * Konwertuje stare zdjęcia JPG/PNG z katalogu uploads do WebP i (opcjonalnie) podmienia odwołania w bazie.
 *
 *   npx ts-node src/scripts/convertUploadsToWebp.ts                         # podgląd: nic nie zapisuje
 *   npx ts-node src/scripts/convertUploadsToWebp.ts --write-files           # zapisuje .webp obok oryginałów
 *   npx ts-node src/scripts/convertUploadsToWebp.ts --write-files --update-db  # + podmiana odwołań w bazie
 *   npx ts-node src/scripts/convertUploadsToWebp.ts --revert                # cofa odwołania w bazie (.webp -> oryginał)
 *
 * Zasady:
 * - oryginały ZAWSZE zostają na dysku (kopie bezpieczeństwa; można je usunąć ręcznie po sprawdzeniu)
 * - tylko pliki w głównym katalogu uploads; podkatalogi (np. participants = zdjęcia do certyfikatów
 *   i kart Wallet, czytane przez Jimp bez obsługi WebP) są pomijane
 * - gdy WebP nie byłby mniejszy (np. małe ikony PNG), plik zostaje bez zmian
 * - w bazie podmieniana jest nazwa pliku we wszystkich polach tekstowych wszystkich kolekcji
 *   (pełne URL-e, ścieżki /uploads/..., HTML i JSON bloków). Nazwy uploadów są unikalne
 *   (znacznik czasu + 16 znaków hex), więc nie ma ryzyka trafienia w inny tekst.
 * - przed --update-db zrób kopię bazy (mongodump). Lista zmian trafia do pliku JSON (--log).
 *
 * Zmienne: MONGO_URI, UPLOADS_DIR (jak w serwerze). Opcja --log <plik> (domyślnie ./webp-migration-<czas>.json).
 */
import dotenv from "dotenv";
import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import { convertToWebp } from "../utils/imageToWebp";

dotenv.config();

const args = process.argv.slice(2);
const has = (f: string) => args.includes(f);
const argValue = (f: string) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : undefined; };

const WRITE_FILES = has("--write-files");
const UPDATE_DB = has("--update-db");
const REVERT = has("--revert");
const UPLOADS_DIR = path.resolve(process.env.UPLOADS_DIR || path.join(process.cwd(), "uploads"));
const LOG_FILE = argValue("--log") || path.join(process.cwd(), `webp-migration-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);

const kb = (n: number) => `${(n / 1024).toFixed(0)} KB`;
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

type Change = { collection: string; id: unknown; path: string; before: string; after: string };

/** Rekurencyjnie zbiera ścieżki pól tekstowych, w których występuje któraś z nazw */
function collectChanges(
    value: unknown, pathParts: string[], re: RegExp, map: Map<string, string>, out: { path: string; before: string; after: string }[],
) {
    if (typeof value === "string") {
        re.lastIndex = 0;
        if (!re.test(value)) return;
        const after = value.replace(re, (m) => map.get(m) || m);
        if (after !== value) out.push({ path: pathParts.join("."), before: value, after });
        return;
    }
    if (Array.isArray(value)) {
        value.forEach((v, i) => collectChanges(v, [...pathParts, String(i)], re, map, out));
        return;
    }
    if (value && typeof value === "object" && !(value instanceof Date) && !(value instanceof mongoose.Types.ObjectId)
        && !Buffer.isBuffer(value) && (value as any)._bsontype === undefined) {
        for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
            if (k === "_id" || k.includes(".") || k.startsWith("$")) continue;
            collectChanges(v, [...pathParts, k], re, map, out);
        }
    }
}

async function main() {
    if (UPDATE_DB && !WRITE_FILES) throw new Error("--update-db wymaga --write-files (najpierw muszą powstać pliki .webp)");
    if (REVERT && (WRITE_FILES || UPDATE_DB)) throw new Error("--revert używa się osobno");

    const mode = REVERT ? "COFNIĘCIE odwołań w bazie" : UPDATE_DB ? "ZAPIS plików + baza" : WRITE_FILES ? "ZAPIS plików (baza bez zmian)" : "podgląd (nic nie zapisuje)";
    console.log(`Katalog: ${UPLOADS_DIR}\nTryb: ${mode}\n`);

    const files = fs.readdirSync(UPLOADS_DIR).filter((f) => /\.(jpe?g|png)$/i.test(f) && fs.statSync(path.join(UPLOADS_DIR, f)).isFile());

    // nazwa oryginału -> nazwa WebP (dla plików, które są / będą przekonwertowane)
    const mapping = new Map<string, string>();
    let totalBefore = 0, totalAfter = 0, skipped = 0;

    for (const f of files.sort()) {
        const src = path.join(UPLOADS_DIR, f);
        const webpName = `${path.parse(f).name}.webp`;
        const dest = path.join(UPLOADS_DIR, webpName);
        const before = fs.statSync(src).size;

        if (REVERT) {
            if (fs.existsSync(dest)) mapping.set(webpName, f);
            continue;
        }

        let after: number;
        let note = "";
        if (fs.existsSync(dest)) {
            after = fs.statSync(dest).size;
            note = " (WebP już istnieje)";
        } else {
            const r = await convertToWebp(src);
            if (!r) { console.log(`  pomijam   ${f}  (format/animacja/uszkodzony)`); skipped++; continue; }
            if (!r.resized && r.buffer.length >= before) {
                console.log(`  pomijam   ${f}  ${kb(before)} -> ${kb(r.buffer.length)} (WebP nie jest mniejszy)`); skipped++; continue;
            }
            after = r.buffer.length;
            note = r.resized ? ` (zmniejszone do ${r.width}x${r.height})` : "";
            if (WRITE_FILES) fs.writeFileSync(dest, r.buffer);
        }
        totalBefore += before; totalAfter += after;
        mapping.set(f, webpName);
        console.log(`  ${WRITE_FILES ? "zapisano " : "podgląd  "} ${f}  ${kb(before)} -> ${kb(after)}  (-${(100 - (after / before) * 100).toFixed(0)}%)${note}`);
    }

    if (!REVERT) {
        console.log(`\nPliki do konwersji: ${mapping.size}, pominięte: ${skipped}`);
        console.log(`Razem: ${kb(totalBefore)} -> ${kb(totalAfter)}  (oszczędność ${kb(totalBefore - totalAfter)})`);
    }

    // ── Baza: odwołania ───────────────────────────────────────────────────────
    const uri = process.env.MONGO_URI;
    if (!uri) { console.log("\nBrak MONGO_URI: pomijam sprawdzenie bazy."); return; }
    if (mapping.size === 0) { console.log("\nBrak plików do podmiany w bazie."); return; }

    await mongoose.connect(uri);
    const db = mongoose.connection.db;
    console.log(`\nBaza: ${mongoose.connection.host}/${mongoose.connection.name}`);

    const re = new RegExp([...mapping.keys()].map(escapeRe).join("|"), "g");
    const changes: Change[] = [];
    const referenced = new Set<string>();
    const writeDb = UPDATE_DB || REVERT;

    const collections = (await db.listCollections({}, { nameOnly: true }).toArray())
        .map((c) => c.name).filter((n) => !n.startsWith("system."));

    for (const name of collections.sort()) {
        const col = db.collection(name);
        let colCount = 0;
        for await (const doc of col.find({})) {
            const found: { path: string; before: string; after: string }[] = [];
            collectChanges(doc, [], re, mapping, found);
            if (!found.length) continue;
            for (const c of found) {
                for (const m of c.before.match(re) || []) referenced.add(m);
                changes.push({ collection: name, id: doc._id, ...c });
            }
            colCount += found.length;
            if (writeDb) {
                const $set: Record<string, string> = {};
                for (const c of found) $set[c.path] = c.after;
                await col.updateOne({ _id: doc._id }, { $set });
            }
        }
        if (colCount) console.log(`  ${name}: ${colCount} pól z odwołaniami${writeDb ? " (zmienione)" : ""}`);
    }

    console.log(`\nPól z odwołaniami: ${changes.length}; plików, do których jest odwołanie: ${referenced.size}/${mapping.size}`);
    const unreferenced = [...mapping.keys()].filter((f) => !referenced.has(f));
    if (unreferenced.length) console.log(`Bez odwołań w bazie (tylko biblioteka mediów / nieużywane): ${unreferenced.join(", ")}`);

    if (writeDb) {
        fs.writeFileSync(LOG_FILE, JSON.stringify({ mode, uploadsDir: UPLOADS_DIR, at: new Date().toISOString(), mapping: Object.fromEntries(mapping), changes }, null, 2));
        console.log(`Lista zmian: ${LOG_FILE}`);
    } else {
        console.log("Baza bez zmian (podgląd). Odwołania podmieni dopiero --write-files --update-db.");
    }
}

main()
    .catch((err) => { console.error(err); process.exitCode = 1; })
    .finally(() => mongoose.disconnect());
