/**
 * Karty z kodami dostępu (Firmenzugang): A4 pionowo, 4 karty na stronie (2 × 2), cięcie po liniach przerywanych.
 * Karta: logo, firma i kurs, miejsce na nazwisko, kod, kod QR do /start?code=…, adres strony, ważność,
 * krótka instrukcja w języku firmy. Fonty z backend/src/assets/fonts (Inter, JetBrains Mono: łacina, polskie znaki, cyrylica).
 */
import PDFDocument from "pdfkit";
import QRCode from "qrcode";
import { assetPath, readAsset } from "./walletBanner.service";
import { CompanyLang } from "../models/Company";

const FRONTEND_URL = (process.env.FRONTEND_URL || "https://staplero.de").replace(/\/$/, "");
const host = () => { try { return new URL(FRONTEND_URL).host.replace(/^www\./, ""); } catch { return "staplero.de"; } };

const TX: Record<CompanyLang, { code: string; name: string; open: string; valid: string; how: string; steps: string[]; foot: string; locale: string }> = {
    de: {
        code: "Ihr Zugangscode", name: "Name", open: "QR-Code scannen oder Adresse öffnen", valid: "Gültig bis", how: "So starten Sie",
        steps: ["QR-Code scannen oder die Adresse oben öffnen.", "Code, Vorname und Nachname eintragen, eine 4-stellige PIN wählen.", "Den Kurs in Ihrer Sprache starten. Später melden Sie sich mit Code und PIN an."],
        foot: "Ein Code gilt für eine Person. Fragen: info@staplero.de", locale: "de-DE",
    },
    en: {
        code: "Your access code", name: "Name", open: "Scan the QR code or open the address", valid: "Valid until", how: "How to start",
        steps: ["Scan the QR code or open the address above.", "Enter the code, your first and last name, choose a 4-digit PIN.", "Start the course in your language. Later you sign in with code and PIN."],
        foot: "One code is valid for one person. Questions: info@staplero.de", locale: "en-GB",
    },
    pl: {
        code: "Twój kod dostępu", name: "Imię i nazwisko", open: "Zeskanuj kod QR albo otwórz adres", valid: "Ważny do", how: "Jak zacząć",
        steps: ["Zeskanuj kod QR albo otwórz adres powyżej.", "Wpisz kod, imię i nazwisko, ustaw 4-cyfrowy PIN.", "Zacznij kurs w swoim języku. Później logujesz się kodem i PIN-em."],
        foot: "Jeden kod jest dla jednej osoby. Pytania: info@staplero.de", locale: "pl-PL",
    },
    uk: {
        code: "Ваш код доступу", name: "Ім’я та прізвище", open: "Відскануйте QR-код або відкрийте адресу", valid: "Дійсний до", how: "Як почати",
        steps: ["Відскануйте QR-код або відкрийте адресу вище.", "Введіть код, ім’я та прізвище, задайте 4-значний PIN.", "Почніть курс своєю мовою. Пізніше входьте за кодом і PIN."],
        foot: "Один код діє для однієї особи. Питання: info@staplero.de", locale: "uk-UA",
    },
};

export const startUrl = (code: string) => `${FRONTEND_URL}/start?code=${encodeURIComponent(code)}`;

export async function buildCardsPdf(o: { company: string; course: string; validTo: Date; lang: CompanyLang; codes: string[] }): Promise<Buffer> {
    const t = TX[o.lang] ?? TX.de;
    const until = o.validTo.toLocaleDateString(t.locale, { timeZone: "Europe/Berlin", day: "2-digit", month: "2-digit", year: "numeric" });
    const qrs = await Promise.all(o.codes.map((c) => QRCode.toBuffer(startUrl(c), { margin: 0, width: 360, errorCorrectionLevel: "M", color: { dark: "#111111", light: "#ffffff" } })));
    const logo = readAsset("staplero-logo.png");

    return new Promise((resolve, reject) => {
        const doc = new PDFDocument({ size: "A4", margins: { top: 0, bottom: 0, left: 0, right: 0 }, info: { Title: `Zugangskarten ${o.company}`, Author: "STAPLERO" } });
        const chunks: Buffer[] = [];
        doc.on("data", (c: Buffer) => chunks.push(c));
        doc.on("end", () => resolve(Buffer.concat(chunks)));
        doc.on("error", reject);
        const font = (name: string, file: string, fallback: string) => { const p = assetPath("fonts", file); doc.registerFont(name, p || fallback); };
        font("reg", "Inter-Regular.ttf", "Helvetica");
        font("semi", "Inter-SemiBold.ttf", "Helvetica-Bold");
        font("bold", "Inter-Bold.ttf", "Helvetica-Bold");
        font("mono", "JetBrainsMono-Bold.ttf", "Courier-Bold");

        const W = doc.page.width, H = doc.page.height;
        const CW = W / 2, CH = H / 2, P = 24;
        const ink = "#111111", mute = "#555555", line = "#9a9a9a";

        const cutLines = () => {
            doc.save().lineWidth(0.6).strokeColor(line).dash(4, { space: 3 });
            doc.moveTo(CW, 0).lineTo(CW, H).stroke();
            doc.moveTo(0, CH).lineTo(W, CH).stroke();
            doc.undash().restore();
        };

        const card = (i: number, code: string) => {
            const x0 = (i % 2) * CW + P, y0 = Math.floor(i / 2) * CH + P, w = CW - 2 * P;
            let y = y0;
            // nagłówek: logo, firma i kurs
            if (logo) doc.image(logo, x0, y, { height: 26 });
            doc.font("bold").fontSize(10).fillColor(ink).text(o.company, x0 + 90, y + 1, { width: w - 90, align: "right", lineBreak: false, ellipsis: true });
            doc.font("reg").fontSize(8).fillColor(mute).text(o.course, x0 + 90, y + 15, { width: w - 90, align: "right", lineBreak: false, ellipsis: true });
            y += 44;
            // miejsce na nazwisko
            doc.font("reg").fontSize(7.5).fillColor(mute).text(t.name, x0, y, { lineBreak: false });
            const lw = doc.widthOfString(t.name) + 6;
            doc.save().lineWidth(0.6).strokeColor("#777777").moveTo(x0 + lw, y + 9).lineTo(x0 + w, y + 9).stroke().restore();
            y += 22;
            // kod
            const boxH = 62;
            doc.save().lineWidth(1.7).strokeColor(ink).roundedRect(x0, y, w, boxH, 6).stroke().restore();
            doc.font("reg").fontSize(7.5).fillColor(mute).text(t.code, x0, y + 8, { width: w, align: "center" });
            doc.font("mono").fontSize(28).fillColor(ink).text(code, x0, y + 21, { width: w, align: "center", characterSpacing: 2, lineBreak: false });
            y += boxH + 14;
            // QR + adres + ważność
            const q = 84;
            doc.image(qrs[i], x0, y, { width: q, height: q });
            const tx = x0 + q + 14, tw = w - q - 14;
            doc.font("reg").fontSize(7.5).fillColor(mute).text(t.open, tx, y + 4, { width: tw });
            doc.font("bold").fontSize(13).fillColor(ink).text(`${host()}/start`, tx, doc.y + 2, { width: tw });
            doc.font("reg").fontSize(7.5).fillColor(mute).text(t.valid, tx, doc.y + 10, { width: tw });
            doc.font("bold").fontSize(11).fillColor(ink).text(until, tx, doc.y + 1, { width: tw });
            y += q + 16;
            // instrukcja
            doc.save().lineWidth(0.5).strokeColor("#bbbbbb").moveTo(x0, y).lineTo(x0 + w, y).stroke().restore();
            y += 10;
            doc.font("bold").fontSize(9).fillColor(ink).text(t.how, x0, y, { width: w });
            y = doc.y + 4;
            t.steps.forEach((s, k) => {
                doc.font("bold").fontSize(8.5).fillColor(ink).text(String(k + 1), x0, y, { width: 12, lineBreak: false });
                doc.font("reg").fontSize(8.5).fillColor("#222222").text(s, x0 + 13, y, { width: w - 13, lineGap: 1 });
                y = doc.y + 3;
            });
            // stopka
            doc.font("reg").fontSize(7).fillColor("#666666").text(t.foot, x0, Math.floor(i / 2) * CH + CH - P - 8, { width: w, align: "center", lineBreak: false });
        };

        o.codes.forEach((code, i) => {
            const k = i % 4;
            if (k === 0) { if (i > 0) doc.addPage(); cutLines(); }
            card(k, code);
        });
        if (!o.codes.length) doc.font("reg").fontSize(12).fillColor(ink).text("Keine freien Codes.", 40, 60);
        doc.end();
    });
}
