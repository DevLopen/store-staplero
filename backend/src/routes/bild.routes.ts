import express from "express";
import fs from "fs";
import { bildRateLimiter } from "../middleware/rateLimiter";
import { istBreite, istDatei, wariant } from "../services/bildWarianten";

/**
 * GET /api/bild/<szerokość>/<plik>: mniejsza wersja WebP zdjęcia z /uploads (srcset na stronie).
 * Gotowe warianty idą od razu z dysku; limit zapytań liczy tylko te, które trzeba dopiero przeliczyć.
 */
const router = express.Router();

router.get("/:breite/:datei", bildRateLimiter, async (req, res) => {
    const breite = Number(req.params.breite);
    const datei = req.params.datei;
    if (!istBreite(breite) || !istDatei(datei)) return res.status(400).json({ message: "Ungültige Bildanfrage" });
    try {
        const pfad = await wariant(breite, datei);
        res.setHeader("Cache-Control", "public, max-age=2592000"); // 30 dni; nazwy uploadów są unikalne
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.type("image/webp");
        fs.createReadStream(pfad).on("error", () => res.destroy()).pipe(res);
    } catch (err) {
        if ((err as NodeJS.ErrnoException).code === "ENOENT") return res.status(404).json({ message: "Bild nicht gefunden" });
        console.warn("[bild] Fehler:", breite, datei, (err as Error).message);
        return res.status(500).json({ message: "Bild konnte nicht erstellt werden" });
    }
});

export default router;

