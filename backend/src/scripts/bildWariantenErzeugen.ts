/**
 * Jednorazowo tworzy mniejsze wersje WebP (srcset) dla zdjęć, które już są w katalogu uploads.
 * Nie jest wymagany: brakujący wariant powstaje sam przy pierwszym wyświetleniu (/api/bild).
 * Skrypt tylko oszczędza pierwszemu odwiedzającemu czekania i rozkłada pracę procesora.
 *
 *   npx ts-node src/scripts/bildWariantenErzeugen.ts            # podgląd: liczy pliki, nic nie zapisuje
 *   npx ts-node src/scripts/bildWariantenErzeugen.ts --write    # zapisuje warianty do uploads/.warianty
 *
 * Zasady:
 * - nie łączy się z bazą i nie zmienia oryginałów ani odwołań w bazie
 * - tylko pliki JPG/PNG/WebP z głównego katalogu uploads (bez podkatalogów, np. participants)
 * - wariant, który już istnieje i nie jest starszy od oryginału, jest pomijany (można uruchamiać wielokrotnie)
 *
 * Zmienna: UPLOADS_DIR (jak w serwerze).
 */
import fs from "fs";
import path from "path";
import { BILD_BREITEN, UPLOADS_DIR, istDatei, wariant, wariantAktuell, wariantPfad } from "../services/bildWarianten";

const WRITE = process.argv.includes("--write");
const kb = (n: number) => `${Math.round(n / 1024)} KB`;

(async () => {
    if (!fs.existsSync(UPLOADS_DIR)) {
        console.log(`Brak katalogu ${UPLOADS_DIR}`);
        return;
    }
    const dateien = fs.readdirSync(UPLOADS_DIR).filter((f) => istDatei(f) && fs.statSync(path.join(UPLOADS_DIR, f)).isFile());
    console.log(`${WRITE ? "ZAPIS" : "PODGLĄD (bez zapisu, dodaj --write)"}: ${dateien.length} zdjęć w ${UPLOADS_DIR}`);
    let fehlend = 0, erstellt = 0, fehler = 0, vorher = 0, nachher = 0;
    for (const datei of dateien) {
        const offen = BILD_BREITEN.filter((w) => !wariantAktuell(w, datei));
        fehlend += offen.length;
        if (!WRITE || offen.length === 0) continue;
        const original = fs.statSync(path.join(UPLOADS_DIR, datei)).size;
        try {
            for (const w of offen) { await wariant(w, datei); erstellt++; }
            const w640 = fs.statSync(wariantPfad(640, datei)).size;
            vorher += original; nachher += w640;
            console.log(`  ${datei}: ${kb(original)} -> 640 px ${kb(w640)}`);
        } catch (err) {
            fehler++;
            console.warn(`  ${datei}: błąd ${(err as Error).message}`);
        }
    }
    console.log(`Brakujących wariantów: ${fehlend}${WRITE ? `, utworzono ${erstellt}, błędów ${fehler}` : ""}`);
    if (WRITE && vorher) console.log(`Oryginały ${kb(vorher)} -> warianty 640 px ${kb(nachher)}`);
})();
