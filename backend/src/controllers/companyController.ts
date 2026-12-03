/**
 * Firmenzugang (2026-12-03): admin zakłada firmę, system tworzy kody, osoba kontaktowa dostaje link do panelu firmy,
 * pracownik wchodzi kodem i własnym PIN-em. Decyzje właściciela Q1–Q8 (pamięć company-access-codes):
 * - firma widzi imię, nazwisko, datę startu i status (bez wyników testów),
 * - zwalnianie miejsc i wymiana kodów tylko admin; wymiana tylko wolnych kodów, zwolnienie tylko miejsc w trakcie,
 * - zmniejszenie liczby miejsc usuwa tylko wolne kody,
 * - firma nieaktywna albo po terminie: kody i panel nie działają.
 */
import { Request, Response } from "express";
import crypto from "crypto";
import mongoose from "mongoose";
import Company, { CompanyDoc, CompanyLang } from "../models/Company";
import CompanySeat from "../models/CompanySeat";
import User from "../models/User";
import LearningCourse from "../models/LearningCourse";
import { AuthRequest } from "../types";
import { signAuthToken } from "../config/jwt";
import {
    addSeats, checkPin, COMPANY_EMAIL_DOMAIN, companyByPanelToken, companyState, courseInfo, courseTitle, dayEnd, dayStart, decryptCode,
    freshCode, codeHash, grantSeatAccess, hashPin, isYmd, lockFor, newPanelToken, normalizeCode, PIN_RE, revokeSeatAccess, seatStatuses,
    sha256, syncCompanyAccess, toYmd,
} from "../services/company.service";
import { buildCardsPdf } from "../services/companyPdf.service";
import { sendCompanyAccessEmail } from "../services/email.service";

const FRONTEND_URL = (process.env.FRONTEND_URL || "https://staplero.de").replace(/\/$/, "");
const LANGS: CompanyLang[] = ["de", "en", "pl", "uk"];
const validId = (id: unknown) => typeof id === "string" && mongoose.Types.ObjectId.isValid(id);
const str = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const who = (req: AuthRequest) => String((req.user as any)?._id || "");
const contactName = (c: CompanyDoc) => `${c.contact.firstName} ${c.contact.lastName}`.trim();

/* ════════════════ admin ════════════════ */

type FieldErr = { field: string; message: string };
/** Walidacja formularza firmy; `partial` = PATCH (tylko podane pola) */
async function readCompanyInput(body: any, partial: boolean): Promise<{ set: Record<string, any>; err?: FieldErr }> {
    const set: Record<string, any> = {};
    const has = (k: string) => body?.[k] !== undefined;
    const need = (k: string) => !partial || has(k);
    if (need("name")) {
        const v = str(body.name, 120);
        if (!v) return { set, err: { field: "name", message: "Bitte den Firmennamen angeben." } };
        set.name = v;
    }
    const c = body?.contact ?? {};
    if (!partial || body?.contact !== undefined) {
        const firstName = str(c.firstName, 50), lastName = str(c.lastName, 50), email = str(c.email, 254).toLowerCase(), phone = str(c.phone, 40);
        if (!firstName) return { set, err: { field: "firstName", message: "Bitte den Vornamen angeben." } };
        if (!lastName) return { set, err: { field: "lastName", message: "Bitte den Nachnamen angeben." } };
        if (!EMAIL_RE.test(email)) return { set, err: { field: "email", message: "Bitte eine gültige E-Mail-Adresse angeben." } };
        set.contact = { firstName, lastName, email, phone: phone || undefined };
    }
    if (need("courseId")) {
        const id = String(body.courseId ?? "");
        const course = validId(id) ? await LearningCourse.findById(id).select("published.version").lean() : null;
        if (!course) return { set, err: { field: "courseId", message: "Bitte einen Kurs wählen." } };
        if (!(course as any).published) return { set, err: { field: "courseId", message: "Der Kurs ist noch nicht veröffentlicht." } };
        set.courseId = id;
    }
    if (need("seats")) {
        const n = Number(body.seats);
        if (!Number.isInteger(n) || n < 1 || n > 500) return { set, err: { field: "seats", message: "Bitte 1 bis 500 Plätze angeben." } };
        set.seats = n;
    }
    if (need("validFrom")) {
        if (!isYmd(body.validFrom)) return { set, err: { field: "validFrom", message: "Bitte ein gültiges Datum angeben." } };
        set.validFrom = dayStart(body.validFrom);
    }
    if (need("validTo")) {
        if (!isYmd(body.validTo)) return { set, err: { field: "validTo", message: "Bitte ein gültiges Datum angeben." } };
        set.validTo = dayEnd(body.validTo);
    }
    if (need("language")) {
        if (!LANGS.includes(body.language)) return { set, err: { field: "language", message: "Bitte eine Sprache wählen." } };
        set.language = body.language;
    }
    if (has("active")) set.active = body.active === true;
    else if (!partial) set.active = true;
    if (has("invoiceNumber") || !partial) set.invoiceNumber = str(body.invoiceNumber, 60) || undefined;
    if (has("note") || !partial) set.note = str(body.note, 2000) || undefined;
    return { set };
}

/** Wiersze miejsc dla admina i panelu firmy; `forCompany` = bez danych technicznych */
async function seatRows(c: CompanyDoc, forCompany = false) {
    const seats = await CompanySeat.find({ companyId: String(c._id) }).select("+pinHash").sort({ createdAt: 1, _id: 1 }).lean();
    const st = await seatStatuses(c.courseId, seats);
    const now = new Date();
    return seats.map((s) => ({
        id: String(s._id),
        code: decryptCode(s.codeEnc),
        status: s.userId ? st.get(s.userId) ?? "not_started" : "free",
        firstName: s.firstName || "",
        lastName: s.lastName || "",
        startedAt: s.claimedAt || null,
        ...(forCompany ? {} : {
            codeCreatedAt: s.codeCreatedAt,
            pinSet: !!s.pinHash,
            locked: !!(s.lockedUntil && s.lockedUntil > now),
            lastLoginAt: s.lastLoginAt || null,
            released: (s.history || []).length,
        }),
    }));
}

const summary = (rows: { status: string }[]) => ({
    total: rows.length,
    free: rows.filter((r) => r.status === "free").length,
    used: rows.filter((r) => r.status !== "free").length,
    done: rows.filter((r) => r.status === "done").length,
});

async function adminView(c: CompanyDoc) {
    const info = await courseInfo(c.courseId);
    const seats = await seatRows(c);
    const withToken = await Company.findById(c._id).select("+panelTokenHash").lean();
    return {
        id: String(c._id), name: c.name, contact: c.contact, courseId: c.courseId, courseTitle: courseTitle(info, "de"),
        seats: c.seats, validFrom: toYmd(c.validFrom), validTo: toYmd(c.validTo), language: c.language, active: c.active,
        state: companyState(c), invoiceNumber: c.invoiceNumber || "", note: c.note || "",
        panelLinkSentAt: c.panelLinkSentAt || null, panelLinkActive: !!withToken?.panelTokenHash,
        createdAt: c.createdAt, updatedAt: c.updatedAt,
        counts: summary(seats), seatList: seats,
    };
}

// GET /api/firmen/admin?search= — lista firm
export const adminListCompanies = async (req: AuthRequest, res: Response) => {
    const q = str(req.query.search, 80);
    const filter: any = {};
    if (q) {
        const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
        filter.$or = [{ name: rx }, { "contact.firstName": rx }, { "contact.lastName": rx }, { "contact.email": rx }, { invoiceNumber: rx }];
    }
    const list = await Company.find(filter).sort({ createdAt: -1 }).limit(500).lean();
    const ids = list.map((c) => String(c._id));
    const seats = await CompanySeat.find({ companyId: { $in: ids } }).select("companyId userId").lean();
    const titles = new Map<string, string>();
    const out = [];
    for (const c of list) {
        if (!titles.has(c.courseId)) titles.set(c.courseId, courseTitle(await courseInfo(c.courseId), "de"));
        const mine = seats.filter((s) => s.companyId === String(c._id));
        const used = mine.filter((s) => s.userId);
        const st = await seatStatuses(c.courseId, used);
        out.push({
            id: String(c._id), name: c.name, contactName: `${c.contact.firstName} ${c.contact.lastName}`.trim(), contactEmail: c.contact.email,
            courseTitle: titles.get(c.courseId), seats: mine.length, used: used.length, done: [...st.values()].filter((x) => x === "done").length,
            validFrom: toYmd(c.validFrom), validTo: toYmd(c.validTo), active: c.active, state: companyState(c as any), invoiceNumber: c.invoiceNumber || "",
        });
    }
    res.json({ companies: out });
};

// GET /api/firmen/admin/courses — kursy do wyboru (opublikowane)
export const adminCourseOptions = async (_req: AuthRequest, res: Response) => {
    const list = await LearningCourse.find({ published: { $exists: true } }).select("slug published.title languages").lean();
    res.json({ courses: list.map((c: any) => ({ id: String(c._id), title: c.published?.title?.de || c.slug, languages: c.languages || [] })) });
};

// GET /api/firmen/admin/:id
export const adminGetCompany = async (req: AuthRequest, res: Response) => {
    if (!validId(req.params.id)) return res.status(404).json({ message: "Firma nicht gefunden" });
    const c = await Company.findById(req.params.id);
    if (!c) return res.status(404).json({ message: "Firma nicht gefunden" });
    res.json({ company: await adminView(c) });
};

/** Nowy link do panelu (stary przestaje działać) i mail do osoby kontaktowej w języku firmy */
async function sendPanelLink(c: CompanyDoc) {
    const token = newPanelToken();
    await Company.updateOne({ _id: c._id }, { $set: { panelTokenHash: sha256(token), panelLinkSentAt: new Date() }, $unset: { panelLinkRevokedAt: 1 } });
    const info = await courseInfo(c.courseId);
    await sendCompanyAccessEmail({
        to: c.contact.email, name: contactName(c), company: c.name, seats: await CompanySeat.countDocuments({ companyId: String(c._id) }),
        course: courseTitle(info, c.language), validFrom: c.validFrom, validTo: c.validTo, url: `${FRONTEND_URL}/firma/${token}`,
    }, c.language);
}

// POST /api/firmen/admin { …, sendMail?: boolean }
export const adminCreateCompany = async (req: AuthRequest, res: Response) => {
    const { set, err } = await readCompanyInput(req.body, false);
    if (err) return res.status(400).json(err);
    if (set.validTo < set.validFrom) return res.status(400).json({ field: "validTo", message: "Das Ende darf nicht vor dem Beginn liegen." });
    if (set.validTo < new Date()) return res.status(400).json({ field: "validTo", message: "Das Ende darf nicht in der Vergangenheit liegen." });
    const c = await Company.create({ ...set, createdBy: who(req) });
    await addSeats(String(c._id), set.seats);
    let mailError: string | undefined;
    if (req.body?.sendMail !== false && c.active) {
        try { await sendPanelLink(c); } catch (e: any) { mailError = e?.message || "E-Mail konnte nicht gesendet werden"; console.error("[Firmen] Mail", e); }
    }
    const fresh = (await Company.findById(c._id))!;
    res.status(201).json({ company: await adminView(fresh), mailError });
};

// PATCH /api/firmen/admin/:id — dane, aktywna, daty, liczba miejsc (Q5: zmniejszenie usuwa tylko wolne kody)
export const adminUpdateCompany = async (req: AuthRequest, res: Response) => {
    if (!validId(req.params.id)) return res.status(404).json({ message: "Firma nicht gefunden" });
    const c = await Company.findById(req.params.id);
    if (!c) return res.status(404).json({ message: "Firma nicht gefunden" });
    const { set, err } = await readCompanyInput(req.body, true);
    if (err) return res.status(400).json(err);
    const from = set.validFrom ?? c.validFrom, to = set.validTo ?? c.validTo;
    if (to < from) return res.status(400).json({ field: "validTo", message: "Das Ende darf nicht vor dem Beginn liegen." });
    const seats = await CompanySeat.find({ companyId: String(c._id) }).select("userId createdAt").sort({ createdAt: -1, _id: -1 }).lean();
    const used = seats.filter((s) => s.userId);
    if (set.courseId && set.courseId !== c.courseId && used.length)
        return res.status(409).json({ field: "courseId", message: "Der Kurs kann nicht mehr geändert werden: Codes sind schon eingelöst." });
    if (set.seats !== undefined && set.seats < used.length)
        return res.status(409).json({ field: "seats", message: `Mindestens ${used.length} Plätze: so viele Codes sind schon eingelöst.` });
    if (set.seats !== undefined && set.seats !== seats.length) {
        if (set.seats > seats.length) await addSeats(String(c._id), set.seats - seats.length);
        else {
            const drop = seats.filter((s) => !s.userId).slice(0, seats.length - set.seats).map((s) => s._id);
            await CompanySeat.deleteMany({ _id: { $in: drop }, userId: { $exists: false } });
        }
    }
    c.set(set);
    await c.save();
    if (["active", "validFrom", "validTo"].some((k) => k in set)) await syncCompanyAccess(c);
    res.json({ company: await adminView(c) });
};

// POST /api/firmen/admin/:id/link — nowy link i mail (stary link przestaje działać)
export const adminSendLink = async (req: AuthRequest, res: Response) => {
    if (!validId(req.params.id)) return res.status(404).json({ message: "Firma nicht gefunden" });
    const c = await Company.findById(req.params.id);
    if (!c) return res.status(404).json({ message: "Firma nicht gefunden" });
    if (!c.active) return res.status(409).json({ message: "Die Firma ist nicht aktiv. Schalten Sie den Zugang zuerst ein." });
    if (companyState(c) === "expired") return res.status(409).json({ message: "Der Zugang ist abgelaufen. Verlängern Sie zuerst die Gültigkeit." });
    try { await sendPanelLink(c); } catch (e: any) { return res.status(502).json({ message: e?.message || "E-Mail konnte nicht gesendet werden" }); }
    res.json({ company: await adminView((await Company.findById(c._id))!) });
};

// DELETE /api/firmen/admin/:id/link — link unieważniony (panel nie działa do wysłania nowego)
export const adminRevokeLink = async (req: AuthRequest, res: Response) => {
    if (!validId(req.params.id)) return res.status(404).json({ message: "Firma nicht gefunden" });
    const c = await Company.findById(req.params.id);
    if (!c) return res.status(404).json({ message: "Firma nicht gefunden" });
    await Company.updateOne({ _id: c._id }, { $unset: { panelTokenHash: 1 }, $set: { panelLinkRevokedAt: new Date() } });
    res.json({ company: await adminView(c) });
};

async function seatOf(req: AuthRequest, res: Response) {
    const { id, seatId } = req.params;
    if (!validId(id) || !validId(seatId)) { res.status(404).json({ message: "Platz nicht gefunden" }); return null; }
    const c = await Company.findById(id);
    const s = c && (await CompanySeat.findOne({ _id: seatId, companyId: String(c._id) }));
    if (!c || !s) { res.status(404).json({ message: "Platz nicht gefunden" }); return null; }
    return { c, s };
}

// POST /api/firmen/admin/:id/seats/:seatId/code — nowy kod, tylko dla wolnego miejsca (Q4)
export const adminResetCode = async (req: AuthRequest, res: Response) => {
    const x = await seatOf(req, res);
    if (!x) return;
    if (x.s.userId) return res.status(409).json({ message: "Der Code ist schon eingelöst und kann nicht ersetzt werden." });
    const r = await CompanySeat.updateOne({ _id: x.s._id, userId: { $exists: false } }, { $set: await freshCode() });
    if (!r.modifiedCount) return res.status(409).json({ message: "Der Code wurde gerade eingelöst." });
    res.json({ company: await adminView(x.c) });
};

// POST /api/firmen/admin/:id/seats/:seatId/release — zwolnienie miejsca w trakcie (Q4): dostęp kończy się, miejsce wraca z nowym kodem
export const adminReleaseSeat = async (req: AuthRequest, res: Response) => {
    const x = await seatOf(req, res);
    if (!x) return;
    const { c, s } = x;
    if (!s.userId) return res.status(409).json({ message: "Der Platz ist schon frei." });
    const st = (await seatStatuses(c.courseId, [s])).get(s.userId);
    if (st === "done") return res.status(409).json({ message: "Der Kurs ist abgeschlossen. Dieser Platz kann nicht mehr freigegeben werden." });
    const userId = s.userId;
    const r = await CompanySeat.updateOne(
        { _id: s._id, userId },
        {
            $push: { history: { userId, firstName: s.firstName || "", lastName: s.lastName || "", claimedAt: s.claimedAt, releasedAt: new Date() } },
            $unset: { userId: 1, firstName: 1, lastName: 1, claimedAt: 1, pinHash: 1, lockedUntil: 1, lastLoginAt: 1 },
            $set: { failedAttempts: 0, ...(await freshCode()) },
        }
    );
    if (!r.modifiedCount) return res.status(409).json({ message: "Der Platz wurde gerade geändert. Bitte neu laden." });
    await revokeSeatAccess(c, userId);
    await User.updateOne({ _id: userId }, { $unset: { companySeatId: 1 } });
    res.json({ company: await adminView(c) });
};

// POST /api/firmen/admin/:id/seats/:seatId/pin — PIN zurücksetzen (pracownik zapomniał): przy następnym wpisaniu kodu ustawia nowy
export const adminResetPin = async (req: AuthRequest, res: Response) => {
    const x = await seatOf(req, res);
    if (!x) return;
    if (!x.s.userId) return res.status(409).json({ message: "Der Platz ist frei, es gibt keine PIN." });
    await CompanySeat.updateOne({ _id: x.s._id }, { $unset: { pinHash: 1, lockedUntil: 1 }, $set: { failedAttempts: 0 } });
    res.json({ company: await adminView(x.c) });
};

async function sendPdf(res: Response, c: CompanyDoc, seatId?: string) {
    const seats = await CompanySeat.find({ companyId: String(c._id), userId: { $exists: false }, ...(validId(seatId) ? { _id: seatId } : {}) })
        .sort({ createdAt: 1, _id: 1 }).lean();
    const info = await courseInfo(c.courseId);
    const pdf = await buildCardsPdf({ company: c.name, course: courseTitle(info, c.language), validTo: c.validTo, lang: c.language, codes: seats.map((s) => decryptCode(s.codeEnc)) });
    const safe = c.name.normalize("NFKD").replace(/[^\w-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "Firma";
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="Zugangskarten-${safe}.pdf"`);
    res.setHeader("Cache-Control", "no-store");
    res.send(pdf);
}

// GET /api/firmen/admin/:id/pdf?seat= — karty wolnych kodów
export const adminPdf = async (req: AuthRequest, res: Response) => {
    if (!validId(req.params.id)) return res.status(404).json({ message: "Firma nicht gefunden" });
    const c = await Company.findById(req.params.id);
    if (!c) return res.status(404).json({ message: "Firma nicht gefunden" });
    await sendPdf(res, c, String(req.query.seat || ""));
};

/* ════════════════ panel firmy (link z maila) ════════════════ */

const panelToken = (req: Request) => {
    const h = String(req.headers.authorization || "");
    return h.startsWith("Firma ") ? h.slice(6).trim() : "";
};
/** Firma z linku; po terminie albo wyłączona: 403 z kodem, żeby panel pokazał czytelny komunikat */
async function panelCompany(req: Request, res: Response) {
    const c = await companyByPanelToken(panelToken(req));
    if (!c) { res.status(401).json({ code: "LINK_INVALID", message: "Link ungültig" }); return null; }
    const st = companyState(c);
    if (st === "inactive" || st === "expired") {
        res.status(403).json({ code: st === "inactive" ? "INACTIVE" : "EXPIRED", name: c.name, language: c.language, validTo: toYmd(c.validTo) });
        return null;
    }
    return c;
}

// GET /api/firmen/panel — podsumowanie i miejsca (Q2: imię, nazwisko, data startu, status; bez wyników)
export const panelGet = async (req: Request, res: Response) => {
    const c = await panelCompany(req, res);
    if (!c) return;
    const info = await courseInfo(c.courseId);
    const seats = await seatRows(c, true);
    res.setHeader("Cache-Control", "no-store");
    res.json({
        company: {
            name: c.name, contact: { firstName: c.contact.firstName, lastName: c.contact.lastName },
            course: info ? info.title : {}, courseLanguages: info?.languages ?? [],
            validFrom: toYmd(c.validFrom), validTo: toYmd(c.validTo), language: c.language, state: companyState(c),
        },
        counts: summary(seats),
        seats,
    });
};

// GET /api/firmen/panel/pdf?seat= — karty wolnych kodów
export const panelPdf = async (req: Request, res: Response) => {
    const c = await panelCompany(req, res);
    if (!c) return;
    await sendPdf(res, c, String(req.query.seat || ""));
};

/* ════════════════ pracownik: kod + PIN ════════════════ */

const STATE_CODE: Record<string, string> = { inactive: "INACTIVE", expired: "EXPIRED", planned: "PLANNED" };
async function seatByCode(input: unknown) {
    const code = normalizeCode(input);
    if (!code) return null;
    const s = await CompanySeat.findOne({ codeHash: codeHash(code) }).select("+pinHash");
    if (!s) return null;
    const c = await Company.findById(s.companyId);
    return c ? { s, c } : null;
}
const blocked = (res: Response, c: CompanyDoc) => {
    const st = companyState(c);
    if (st === "active") return false;
    res.status(403).json({ code: STATE_CODE[st], validFrom: toYmd(c.validFrom), validTo: toYmd(c.validTo) });
    return true;
};
const lockedRes = (res: Response, until: Date) => res.status(429).json({ code: "LOCKED", until });

// POST /api/firmen/code/check { code } — czy kod działa; status: free (nowy) | claimed (logowanie) | pin_reset (nowy PIN)
export const codeCheck = async (req: Request, res: Response) => {
    const x = await seatByCode(req.body?.code);
    if (!x) return res.status(404).json({ code: "UNKNOWN" });
    if (blocked(res, x.c)) return;
    const info = await courseInfo(x.c.courseId);
    res.json({
        status: !x.s.userId ? "free" : x.s.pinHash ? "claimed" : "pin_reset",
        company: x.c.name, course: info?.title ?? {}, courseLanguages: info?.languages ?? [], companyLanguage: x.c.language, validTo: toYmd(x.c.validTo),
    });
};

const session = async (userId: string, courseId: string) => {
    const u = await User.findById(userId).select("name firstName lastName language").lean();
    if (!u) return null;
    return { token: signAuthToken({ id: String(u._id) }), user: { name: u.name, email: "", isAdmin: false }, courseId, language: u.language || "de" };
};

// POST /api/firmen/code/claim { code, firstName, lastName, pin, language } — pierwsze wejście: konto bez e-maila + dostęp do kursu
export const codeClaim = async (req: Request, res: Response) => {
    const firstName = str(req.body?.firstName, 50), lastName = str(req.body?.lastName, 50), pin = String(req.body?.pin ?? "");
    const language: CompanyLang = LANGS.includes(req.body?.language) ? req.body.language : "de";
    if (!firstName || !lastName) return res.status(400).json({ code: "NAME_REQUIRED" });
    if (!PIN_RE.test(pin)) return res.status(400).json({ code: "PIN_FORMAT" });
    const x = await seatByCode(req.body?.code);
    if (!x) return res.status(404).json({ code: "UNKNOWN" });
    if (blocked(res, x.c)) return;
    if (x.s.userId) return res.status(409).json({ code: "USED" });
    const seatId = String(x.s._id);
    const user = await User.create({
        name: `${firstName} ${lastName}`, firstName, lastName, language,
        email: `firma-${seatId}-${crypto.randomBytes(4).toString("hex")}@${COMPANY_EMAIL_DOMAIN}`,
        password: crypto.randomBytes(32).toString("hex"), // nieużywane: logowanie tylko kodem i PIN-em
        companyId: String(x.c._id), companySeatId: seatId,
    });
    const r = await CompanySeat.updateOne(
        { _id: x.s._id, userId: { $exists: false } },
        { $set: { userId: String(user._id), firstName, lastName, claimedAt: new Date(), pinHash: await hashPin(pin), failedAttempts: 0, lastLoginAt: new Date() } }
    );
    if (!r.modifiedCount) { await User.deleteOne({ _id: user._id }); return res.status(409).json({ code: "USED" }); }
    await grantSeatAccess(x.c, String(user._id));
    res.status(201).json(await session(String(user._id), x.c.courseId));
};

/** Sprawdzenie PIN-u z blokadą miejsca po kolejnych błędach */
async function verifyPin(res: Response, s: any, pin: string): Promise<boolean> {
    const now = new Date();
    if (s.lockedUntil && s.lockedUntil > now) { lockedRes(res, s.lockedUntil); return false; }
    if (await checkPin(pin, s.pinHash)) {
        await CompanySeat.updateOne({ _id: s._id }, { $set: { failedAttempts: 0, lastLoginAt: now }, $unset: { lockedUntil: 1 } });
        return true;
    }
    const failed = (s.failedAttempts || 0) + 1;
    const ms = lockFor(failed);
    const until = ms ? new Date(now.getTime() + ms) : undefined;
    await CompanySeat.updateOne({ _id: s._id }, { $set: { failedAttempts: failed, ...(until ? { lockedUntil: until } : {}) } });
    if (until) lockedRes(res, until);
    else res.status(401).json({ code: "PIN_WRONG", left: 5 - failed });
    return false;
}

// POST /api/firmen/code/login { code, pin }
export const codeLogin = async (req: Request, res: Response) => {
    const pin = String(req.body?.pin ?? "");
    if (!PIN_RE.test(pin)) return res.status(400).json({ code: "PIN_FORMAT" });
    const x = await seatByCode(req.body?.code);
    if (!x) return res.status(404).json({ code: "UNKNOWN" });
    if (blocked(res, x.c)) return;
    if (!x.s.userId) return res.status(409).json({ code: "NOT_CLAIMED" });
    if (!x.s.pinHash) return res.status(409).json({ code: "PIN_RESET" });
    if (!(await verifyPin(res, x.s, pin))) return;
    const out = await session(x.s.userId, x.c.courseId);
    if (!out) return res.status(404).json({ code: "UNKNOWN" });
    res.json(out);
};

// POST /api/firmen/code/pin { code, pin } — nowy PIN po resecie przez admina (tylko gdy PIN-u nie ma)
export const codeSetPin = async (req: Request, res: Response) => {
    const pin = String(req.body?.pin ?? "");
    if (!PIN_RE.test(pin)) return res.status(400).json({ code: "PIN_FORMAT" });
    const x = await seatByCode(req.body?.code);
    if (!x) return res.status(404).json({ code: "UNKNOWN" });
    if (blocked(res, x.c)) return;
    if (!x.s.userId) return res.status(409).json({ code: "NOT_CLAIMED" });
    const r = await CompanySeat.updateOne({ _id: x.s._id, userId: x.s.userId, pinHash: { $exists: false } }, { $set: { pinHash: await hashPin(pin), failedAttempts: 0, lastLoginAt: new Date() } });
    if (!r.modifiedCount) return res.status(409).json({ code: "PIN_SET" });
    const out = await session(x.s.userId, x.c.courseId);
    if (!out) return res.status(404).json({ code: "UNKNOWN" });
    res.json(out);
};
