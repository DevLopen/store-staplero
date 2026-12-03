import fs from "fs";
import path from "path";
import sharp from "sharp";

/**
 * Konwersja zdjęć do WebP (uploady z admina + skrypt dla starych plików).
 *
 * - tylko JPEG i PNG (rozpoznane po zawartości, nie po nazwie); GIF, SVG, WebP, wideo i PDF bez zmian
 * - obrót według EXIF, potem metadane (EXIF/GPS) są usuwane
 * - zdjęcia szersze niż WEBP_MAX_WIDTH są zmniejszane, mniejszych nie powiększamy
 * - przezroczystość PNG zostaje (kanał alfa w WebP)
 *
 * Zdjęcia kursantów (uploads/participants) tu NIE trafiają: idą do certyfikatów PDF i kart Wallet
 * przez Jimp, który nie czyta WebP.
 */

export const WEBP_QUALITY = 80;
export const WEBP_MAX_WIDTH = 2000;

const CONVERTIBLE_FORMATS = new Set(["jpeg", "png"]);

export type WebpResult = {
    buffer: Buffer;
    width: number;
    height: number;
    inputFormat: string;
    resized: boolean;
};

/**
 * Zwraca WebP albo null, gdy pliku nie należy konwertować
 * (inny format, animowany PNG, uszkodzony plik).
 */
export async function convertToWebp(input: string | Buffer): Promise<WebpResult | null> {
    let meta: sharp.Metadata;
    try {
        meta = await sharp(input).metadata();
    } catch {
        return null;
    }
    if (!meta.format || !CONVERTIBLE_FORMATS.has(meta.format)) return null;
    if ((meta.pages ?? 1) > 1) return null; // animowany PNG: zostawiamy oryginał

    // szerokość po obrocie EXIF (orientacje 5-8 zamieniają szerokość z wysokością)
    const rotated = (meta.orientation ?? 1) >= 5;
    const width = (rotated ? meta.height : meta.width) ?? 0;
    const resized = width > WEBP_MAX_WIDTH;

    const { data, info } = await sharp(input, { failOn: "none" })
        .rotate()
        .resize({ width: WEBP_MAX_WIDTH, withoutEnlargement: true })
        .webp({ quality: WEBP_QUALITY, alphaQuality: 100, effort: 5, smartSubsample: true })
        .toBuffer({ resolveWithObject: true });

    return { buffer: data, width: info.width, height: info.height, inputFormat: meta.format, resized };
}

/**
 * Konwertuje zapisany plik obok oryginału (ta sama nazwa, rozszerzenie .webp).
 * Gdy WebP wyszedłby większy, a zdjęcie nie było zmniejszane (np. małe ikony PNG),
 * zwraca null i plik zostaje bez zmian.
 */
export async function convertFileToWebp(filePath: string): Promise<{ webpPath: string; size: number; originalSize: number; result: WebpResult } | null> {
    const originalSize = fs.statSync(filePath).size;
    const result = await convertToWebp(filePath);
    if (!result) return null;
    if (!result.resized && result.buffer.length >= originalSize) return null;

    const parsed = path.parse(filePath);
    const webpPath = path.join(parsed.dir, `${parsed.name}.webp`);
    fs.writeFileSync(webpPath, result.buffer);
    return { webpPath, size: result.buffer.length, originalSize, result };
}
