/**
 * Firmenzugang: kody dostępu, stan firmy, dostęp do kursu pracowników, link do panelu firmy.
 *
 * Bezpieczeństwo:
 * - Kod: 8 znaków z alfabetu bez mylących znaków (bez 0/O, 1/I/L), zapis XXXX-XXXX, ok. 39,6 bita losowości (31^8, crypto).
 *   W bazie HMAC-SHA256 kodu (wyszukiwanie; bez klucza nie da się zgadywać offline) i AES-256-GCM (wyświetlanie w panelu i PDF).
 *   Klucz: FIRMEN_CODE_SECRET, a bez niego wyprowadzony z JWT_SECRET. Zmiana klucza = stare kody przestają działać.
 * - PIN: 4 cyfry, bcrypt. Po 5 błędach blokada 15 min, każda kolejna próba podwaja blokadę (maks. 24 h).
 * - Link do panelu: 32 losowe bajty, w bazie tylko SHA-256, ważny do końca okresu dostępu; nowy link unieważnia stary.
 */
import crypto from "crypto";
import bcrypt from "bcryptjs";
import Company, { CompanyDoc, CompanyLang } from "../models/Company";
import CompanySeat, { CompanySeatDoc } from "../models/CompanySeat";
import LearningCourse from "../models/LearningCourse";
import LessonProgress from "../models/LessonProgress";
import { UserCourse } from "../models/UserCourse";

export const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"; // 31 znaków: bez 0, 1, I, L, O
const CODE_LEN = 8;
export const PIN_RE = /^\d{4}$/;
export const COMPANY_EMAIL_DOMAIN = "code.staplero.invalid"; // .invalid: zarezerwowane, nigdy nie dostarczane (RFC 2606)
const LOCK_AFTER = 5;
const LOCK_BASE_MS = 15 * 60 * 1000;
const LOCK_MAX_MS = 24 * 60 * 60 * 1000;

const keyMaterial = () => {
    const k = process.env.FIRMEN_CODE_SECRET || process.env.JWT_SECRET;
    if (!k && process.env.NODE_ENV === "production") console.error("⚠️  FIRMEN_CODE_SECRET/JWT_SECRET fehlt: Firmencodes nutzen einen Ersatzschlüssel.");
    return k || "secret";
};
const hmacKey = () => crypto.createHash("sha256").update(`firmen-code-hmac:${keyMaterial()}`).digest();
const encKey = () => crypto.createHash("sha256").update(`firmen-code-enc:${keyMaterial()}`).digest();

/** Wpis użytkownika → postać kanoniczna (8 znaków bez myślnika) albo null. Małe litery i spacje są w porządku. */
export const normalizeCode = (input: unknown): string | null => {
    const s = String(input ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (s.length !== CODE_LEN) return null;
    for (const ch of s) if (!CODE_ALPHABET.includes(ch)) return null;
    return s;
};
export const formatCode = (c: string) => `${c.slice(0, 4)}-${c.slice(4)}`;
export const codeHash = (c: string) => crypto.createHmac("sha256", hmacKey()).update(c).digest("hex");
const randomCode = () => Array.from({ length: CODE_LEN }, () => CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)]).join("");

const encrypt = (plain: string) => {
    const iv = crypto.randomBytes(12);
    const c = crypto.createCipheriv("aes-256-gcm", encKey(), iv);
    const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
    return [iv.toString("base64"), c.getAuthTag().toString("base64"), enc.toString("base64")].join(".");
};
export const decryptCode = (enc: string): string => {
    try {
        const [iv, tag, data] = enc.split(".").map((x) => Buffer.from(x, "base64"));
        const d = crypto.createDecipheriv("aes-256-gcm", encKey(), iv);
        d.setAuthTag(tag);
        return formatCode(Buffer.concat([d.update(data), d.final()]).toString("utf8"));
    } catch {
        return "????-????";
    }
};
/** Nowy, unikalny kod (pole do zapisu w CompanySeat) */
export const freshCode = async (): Promise<{ codeHash: string; codeEnc: string; codeCreatedAt: Date }> => {
    for (let i = 0; i < 8; i++) {
        const c = randomCode();
        const h = codeHash(c);
        if (!(await CompanySeat.exists({ codeHash: h }))) return { codeHash: h, codeEnc: encrypt(c), codeCreatedAt: new Date() };
    }
    throw new Error("Kein freier Code gefunden");
};

export const addSeats = async (companyId: string, n: number) => {
    const docs = [];
    for (let i = 0; i < n; i++) docs.push({ companyId, ...(await freshCode()), failedAttempts: 0, history: [] });
    if (docs.length) await CompanySeat.insertMany(docs);
};

/* ──────────── daty (dzień kalendarzowy w Berlinie) ──────────── */

const TZ = "Europe/Berlin";
const offsetMin = (d: Date) => {
    const v = new Intl.DateTimeFormat("en-US", { timeZone: TZ, timeZoneName: "shortOffset" }).formatToParts(d).find((p) => p.type === "timeZoneName")?.value || "GMT+1";
    const m = v.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
    return m ? (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] || 0)) : 0;
};
const berlinAt = (ymd: string, end: boolean) => {
    const [y, m, d] = ymd.split("-").map(Number);
    const guess = new Date(Date.UTC(y, m - 1, d, end ? 23 : 0, end ? 59 : 0, end ? 59 : 0, end ? 999 : 0));
    return new Date(guess.getTime() - offsetMin(guess) * 60000);
};
export const isYmd = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(+new Date(`${s}T12:00:00Z`));
export const dayStart = (ymd: string) => berlinAt(ymd, false);
export const dayEnd = (ymd: string) => berlinAt(ymd, true);
export const toYmd = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);

/* ──────────── stan firmy ──────────── */

export type CompanyState = "active" | "inactive" | "expired" | "planned";
/** inactive = wyłączona przez admina; expired = po dacie końcowej; planned = przed datą początkową (panel działa, kody jeszcze nie) */
export const companyState = (c: Pick<CompanyDoc, "active" | "validFrom" | "validTo">, now = new Date()): CompanyState =>
    !c.active ? "inactive" : now > c.validTo ? "expired" : now < c.validFrom ? "planned" : "active";

/* ──────────── kurs: tytuł i status pracownika ──────────── */

export const courseInfo = async (courseId: string) => {
    const c = await LearningCourse.findById(courseId).select("slug languages published.title published.chapters").lean().catch(() => null);
    if (!c) return null;
    const content: any = (c as any).published;
    const lessons: any[] = content ? content.chapters.flatMap((ch: any) => ch.lessons) : [];
    const exam = lessons.filter((l) => (l.steps || []).some((st: any) => st.type === "sim" && st.data?.sim === "final")).map((l) => l.id);
    return {
        id: String(c._id),
        title: (content?.title || {}) as Record<string, string>,
        languages: ((c as any).languages || []) as string[],
        lessonIds: lessons.map((l) => l.id) as string[],
        examIds: exam as string[],
    };
};
export const courseTitle = (info: Awaited<ReturnType<typeof courseInfo>>, lang: string) =>
    info ? info.title[lang] || info.title.de || Object.values(info.title)[0] || "Online-Kurs" : "Online-Kurs";

export type SeatStatus = "free" | "not_started" | "in_progress" | "done";
/**
 * Status miejsc bez wyników testów: nicht begonnen (brak postępu), in Bearbeitung, abgeschlossen
 * (ukończona lekcja z egzaminem końcowym; kurs bez egzaminu: wszystkie lekcje ukończone).
 */
export const seatStatuses = async (courseId: string, seats: Pick<CompanySeatDoc, "userId">[], info?: Awaited<ReturnType<typeof courseInfo>>) => {
    const ids = seats.map((s) => s.userId).filter(Boolean) as string[];
    const out = new Map<string, SeatStatus>();
    if (!ids.length) return out;
    const ci = info ?? (await courseInfo(courseId));
    const rows = await LessonProgress.find({ courseId, userId: { $in: ids } }).select("userId lessonId completed").lean();
    const need = ci?.examIds.length ? ci.examIds : ci?.lessonIds ?? [];
    for (const id of ids) {
        const mine = rows.filter((r) => r.userId === id);
        const done = need.length > 0 && need.every((l) => mine.some((r) => r.lessonId === l && r.completed));
        out.set(id, done ? "done" : mine.length ? "in_progress" : "not_started");
    }
    return out;
};

/* ──────────── dostęp do kursu pracowników ──────────── */

export const orderNumberOf = (c: CompanyDoc) => `FIRMA-${String(c._id).slice(-6).toUpperCase()}`;

/** Dostęp jednego pracownika: data końca = koniec okresu firmy; firma wyłączona albo po terminie = wygasły */
export const grantSeatAccess = async (c: CompanyDoc, userId: string) => {
    const ok = companyState(c) === "active" || companyState(c) === "planned";
    await UserCourse.updateOne(
        { userId, courseId: c.courseId },
        {
            $set: { expiresAt: c.validTo, status: ok ? "active" : "expired", orderNumber: orderNumberOf(c) },
            ...(ok ? { $unset: { revokedAt: 1 } } : {}),
            $setOnInsert: { purchaseDate: new Date() },
        },
        { upsert: true }
    );
};

/** Po każdej zmianie firmy (aktywna, daty): dostęp wszystkich zajętych miejsc zgodny z firmą */
export const syncCompanyAccess = async (c: CompanyDoc) => {
    const seats = await CompanySeat.find({ companyId: String(c._id), userId: { $exists: true } }).select("userId").lean();
    for (const s of seats) await grantSeatAccess(c, s.userId!);
};

/** Zwolnienie miejsca: dostęp osoby kończy się od razu (postęp zostaje w bazie) */
export const revokeSeatAccess = async (c: CompanyDoc, userId: string) => {
    await UserCourse.updateOne({ userId, courseId: c.courseId }, { $set: { status: "expired", revokedAt: new Date() } });
};

/* ──────────── PIN ──────────── */

export const hashPin = (pin: string) => bcrypt.hash(pin, 10);
export const checkPin = (pin: string, hash?: string) => (hash ? bcrypt.compare(pin, hash) : Promise.resolve(false));
export const lockFor = (failed: number) =>
    failed < LOCK_AFTER ? 0 : Math.min(LOCK_MAX_MS, LOCK_BASE_MS * 2 ** (failed - LOCK_AFTER));

/* ──────────── link do panelu firmy ──────────── */

export const sha256 = (s: string) => crypto.createHash("sha256").update(s).digest("hex");
export const newPanelToken = () => crypto.randomBytes(32).toString("base64url");

/** Firma z tokenu panelu (tylko ważny token); null = nieznany albo unieważniony */
export const companyByPanelToken = async (token: string) => {
    if (!/^[A-Za-z0-9_-]{30,100}$/.test(token)) return null;
    return Company.findOne({ panelTokenHash: sha256(token) });
};

export const LANG_NAMES: Record<CompanyLang, string> = { de: "Deutsch", en: "English", pl: "Polski", uk: "Українська" };
