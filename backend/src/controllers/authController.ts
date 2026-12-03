import { Request, Response } from "express";
import User from "../models/User";
import { hashPassword } from "../utils/hash";
import { signAuthToken, verifyAuthToken } from "../config/jwt";
import crypto from "crypto";
import emailService from "../services/email.service";
import { normalizeEmail, findUserByEmail } from "../utils/email";
import { resolveName, joinName } from "../utils/name";
import Order from "../models/Order";
import { UserCourse } from "../models/UserCourse";
import LearningCourse from "../models/LearningCourse";
import Course from "../models/Course";

// Jeden komunikat dla nieznanego konta i złego hasła: nie zdradzamy, które adresy są w bazie.
const LOGIN_FAILED = "E-Mail oder Passwort ist falsch.";
// Neutralnie przy rejestracji: wskazuje drogę dalej, bez słowa „existiert”.
const REGISTER_NOT_POSSIBLE = "Registrierung mit dieser E-Mail-Adresse nicht möglich. Wenn Sie bereits ein Konto haben, melden Sie sich an oder setzen Sie Ihr Passwort zurück.";

// Wymagania hasła: spójnie z formularzem rejestracji, checkoutem i resetem hasła
const MIN_PASSWORD_LENGTH = 6;
const MAX_PASSWORD_LENGTH = 128;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LANGS = ["de", "en", "uk", "pl"] as const;
type Lang = (typeof LANGS)[number];
const pickLang = (v: unknown): Lang | undefined => (LANGS as readonly string[]).includes(String(v)) ? (v as Lang) : undefined;

/**
 * POST /api/auth/register  { firstName, lastName, email, password, language? }
 * Konto bez zakupu. Vorname i Nachname zawsze osobno (jak w Checkout); `name` = oba razem.
 * Błędy mają `code`, żeby formularz pokazał komunikat w języku strony;
 * `message` (niemiecki) zostaje dla starszych klientów.
 */
const MAX_NAME_PART = 50;
const cleanNamePart = (v: unknown) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "");

export const register = async (req: Request, res: Response) => {
    const firstName = cleanNamePart(req.body?.firstName);
    const lastName = cleanNamePart(req.body?.lastName);
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    const email = normalizeEmail(req.body?.email);
    const language = pickLang(req.body?.language);
    if (!firstName || !lastName || !email || !password) {
        return res.status(400).json({ code: "MISSING_FIELDS", message: "Alle Felder sind erforderlich." });
    }
    if (firstName.length > MAX_NAME_PART || lastName.length > MAX_NAME_PART) {
        return res.status(400).json({ code: "NAME_TOO_LONG", message: `Vorname und Nachname dürfen jeweils höchstens ${MAX_NAME_PART} Zeichen lang sein.` });
    }
    const name = `${firstName} ${lastName}`;
    if (email.length > 254 || !EMAIL_RE.test(email)) {
        return res.status(400).json({ code: "INVALID_EMAIL", message: "Bitte geben Sie eine gültige E-Mail-Adresse ein." });
    }
    if (password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
        return res.status(400).json({ code: "PASSWORD_LENGTH", message: `Das Passwort muss mindestens ${MIN_PASSWORD_LENGTH} Zeichen lang sein.` });
    }

    try {
        // bez rozróżniania wielkości liter: INFO@x.de i info@x.de to to samo konto
        const existingUser = await findUserByEmail(email, "_id");
        if (existingUser) return res.status(400).json({ code: "REGISTER_NOT_POSSIBLE", message: REGISTER_NOT_POSSIBLE });

        // Nowe konto nigdy nie dostaje admina; nadaje się go tylko skryptem src/scripts/setAdmin.ts.
        const user = await User.create({ name, firstName, lastName, email, password, isAdmin: false, language });

        // Mail powitalny po odpowiedzi: błąd wysyłki nie blokuje rejestracji
        emailService.sendWelcomeEmail(user.email, user.name, language).catch((err) =>
            console.error("❌ Welcome email (register) failed:", err.message)
        );

        const token = signAuthToken({ id: user._id, isAdmin: user.isAdmin }, "7d");
        res.status(201).json({ user: { name: user.name, email: user.email, isAdmin: user.isAdmin }, token });
    } catch (err: any) {
        // wyścig dwóch rejestracji na ten sam adres: indeks unique
        if (err?.code === 11000) return res.status(400).json({ code: "REGISTER_NOT_POSSIBLE", message: REGISTER_NOT_POSSIBLE });
        console.error("[Auth] Register error:", err);
        res.status(500).json({ code: "SERVER_ERROR", message: "Serverfehler" });
    }
};

export const login = async (req: Request, res: Response) => {
    const { password } = req.body;
    const email = normalizeEmail(req.body?.email);
    if (!email || !password) {
        return res.status(400).json({ code: "MISSING_FIELDS", message: "Alle Felder sind erforderlich." });
    }

    try {
        const user = await findUserByEmail(email);
        if (!user) return res.status(400).json({ code: "LOGIN_FAILED", message: LOGIN_FAILED });

        const isMatch = await user.comparePassword(password);
        if (!isMatch) return res.status(400).json({ code: "LOGIN_FAILED", message: LOGIN_FAILED });

        const token = signAuthToken({ id: user._id, isAdmin: user.isAdmin }, "7d");
        res.status(200).json({ user: { name: user.name, email: user.email, isAdmin: user.isAdmin }, token });
    } catch (err) {
        console.error("[Auth] Login error:", err);
        res.status(500).json({ message: "Serverfehler", error: err });
    }
};

export const me = async (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ message: "Token fehlt" });

    const token = authHeader.split(" ")[1];
    if (!token) return res.status(401).json({ message: "Token fehlt" });

    try {
        const decoded = verifyAuthToken(token);
        const user = await User.findById(decoded.id || decoded._id).select("-password");
        if (!user) return res.status(404).json({ message: "Benutzer nicht gefunden" });
        res.status(200).json({ user });
    } catch (err) {
        res.status(401).json({ message: "Ungültiger Token", error: err });
    }
};

export const getAllUsers = async (req: Request, res: Response) => {
    try {
        const { page = "1", limit = "20", search, role } = req.query;
        const pageNum  = parseInt(page as string);
        const limitNum = parseInt(limit as string);
        const skip     = (pageNum - 1) * limitNum;

        const filter: any = {};
        if (role === "admin") filter.isAdmin = true;
        if (role === "user")  filter.isAdmin = { $ne: true };
        if (search) {
            filter.$or = [
                { name:  { $regex: search, $options: "i" } },
                { email: { $regex: search, $options: "i" } },
            ];
        }

        const [users, total] = await Promise.all([
            User.find(filter).select("-password").sort({ createdAt: -1 }).skip(skip).limit(limitNum),
            User.countDocuments(filter),
        ]);

        // Online-Zugänge aus UserCourse (aktuelles Modell); purchasedCourses am Benutzer ist ein Altfeld
        const ids = users.map(u => String(u._id));
        const acc = await UserCourse.aggregate([
            { $match: { userId: { $in: ids } } },
            { $group: { _id: "$userId", total: { $sum: 1 }, active: { $sum: { $cond: [{ $and: [{ $eq: ["$status", "active"] }, { $gt: ["$expiresAt", new Date()] }] }, 1, 0] } } } },
        ]);
        const accBy = new Map(acc.map((a: any) => [String(a._id), a]));
        const usersWithStats = users.map(user => ({
            id: user._id,
            name: user.name,
            firstName: resolveName(user).firstName,
            lastName: resolveName(user).lastName,
            email: user.email,
            language: user.language,
            isAdmin: user.isAdmin,
            phone: user.phone,
            address: user.address,
            city: user.city,
            postalCode: user.postalCode,
            createdAt: user.createdAt,
            purchasedCoursesCount: accBy.get(String(user._id))?.total ?? (user.purchasedCourses?.length || 0),
            activeCourses: accBy.get(String(user._id))?.active ?? (user.purchasedCourses?.filter((c: any) => c.status === "active").length || 0),
        }));

        res.json({
            users: usersWithStats,
            total,
            page: pageNum,
            totalPages: Math.ceil(total / limitNum),
        });
    } catch (err) {
        res.status(500).json({ message: "Server error", error: err });
    }
};

// ─── Admin: Benutzer ansehen und bearbeiten ─────────────────────────────────────
// Nur Stammdaten. Passwort und Rolle (isAdmin) sind hier bewusst NICHT änderbar: Felder stehen auf einer festen Liste,
// alles andere im Body wird ignoriert. Admin-Rechte vergibt nur scripts/setAdmin.ts.
const OBJECT_ID_RE = /^[a-f\d]{24}$/i;
const ADMIN_USER_LIMITS = { phone: 40, address: 120, city: 80, postalCode: 12 } as const;
const cleanText = (v: unknown) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "");

// Antwort ohne Passwort-Hash und Reset-Token (Whitelist statt "-password")
const adminUserView = (u: any) => {
    const split = resolveName({ firstName: u.firstName, lastName: u.lastName, name: u.name });
    return {
        id: String(u._id),
        name: u.name,
        firstName: split.firstName,
        lastName: split.lastName,
        email: u.email,
        phone: u.phone || "",
        address: u.address || "",
        city: u.city || "",
        postalCode: u.postalCode || "",
        language: u.language || "",
        isAdmin: u.isAdmin === true,
        createdAt: u.createdAt,
        updatedAt: u.updatedAt,
    };
};

const ltext = (t: any): string => (t && typeof t === "object" ? t.de || t.en || Object.values(t)[0] || "" : typeof t === "string" ? t : "");

/** GET /api/auth/users/:id (Admin) — Stammdaten + Bestellungen + Online-Zugänge des Benutzers */
export const getUserAdmin = async (req: Request, res: Response) => {
    const { id } = req.params;
    if (!OBJECT_ID_RE.test(id)) return res.status(404).json({ message: "Benutzer nicht gefunden" });
    try {
        const user = await User.findById(id).select("-password -passwordResetTokenHash -passwordResetExpires -purchasedCourses").lean();
        if (!user) return res.status(404).json({ message: "Benutzer nicht gefunden" });
        const [orders, accesses] = await Promise.all([
            Order.find({ userId: String(user._id) }).sort({ createdAt: -1 }).limit(50)
                .select("orderNumber status totalAmount createdAt paidAt type items.courseName").lean(),
            UserCourse.find({ userId: String(user._id) }).sort({ createdAt: -1 }).limit(50).lean(),
        ]);
        const ids = [...new Set(accesses.map((a: any) => a.courseId).filter((c: string) => OBJECT_ID_RE.test(c)))];
        const [lcs, olds] = await Promise.all([
            LearningCourse.find({ _id: { $in: ids } }).select("slug draft.title published.title").lean(),
            Course.find({ _id: { $in: ids } }).select("title").lean(),
        ]);
        const names = new Map<string, string>();
        for (const c of lcs as any[]) names.set(String(c._id), ltext(c.published?.title) || ltext(c.draft?.title) || c.slug);
        for (const c of olds as any[]) names.set(String(c._id), c.title);
        res.json({
            user: adminUserView(user),
            orders: orders.map((o: any) => ({
                id: String(o._id), orderNumber: o.orderNumber, status: o.status, type: o.type,
                total: o.totalAmount, createdAt: o.createdAt, paidAt: o.paidAt,
                items: (o.items || []).map((i: any) => i.courseName),
            })),
            courses: accesses.map((a: any) => ({
                id: String(a._id), courseId: a.courseId, title: names.get(String(a.courseId)) || "Online-Kurs",
                status: a.status, expiresAt: a.expiresAt, purchaseDate: a.purchaseDate, orderNumber: a.orderNumber, revokedAt: a.revokedAt,
            })),
        });
    } catch (err) {
        console.error("[admin] getUserAdmin", err);
        res.status(500).json({ message: "Serverfehler" });
    }
};

/** PATCH /api/auth/users/:id (Admin) { firstName, lastName, email, phone, address, city, postalCode, language } */
export const updateUserAdmin = async (req: Request, res: Response) => {
    const { id } = req.params;
    if (!OBJECT_ID_RE.test(id)) return res.status(404).json({ message: "Benutzer nicht gefunden" });
    const b = req.body || {};
    const firstName = cleanNamePart(b.firstName);
    const lastName = cleanNamePart(b.lastName);
    const email = normalizeEmail(b.email);
    if (!firstName) return res.status(400).json({ field: "firstName", message: "Bitte den Vornamen angeben." });
    if (!lastName) return res.status(400).json({ field: "lastName", message: "Bitte den Nachnamen angeben." });
    if (firstName.length > MAX_NAME_PART) return res.status(400).json({ field: "firstName", message: `Höchstens ${MAX_NAME_PART} Zeichen.` });
    if (lastName.length > MAX_NAME_PART) return res.status(400).json({ field: "lastName", message: `Höchstens ${MAX_NAME_PART} Zeichen.` });
    if (!email || email.length > 254 || !EMAIL_RE.test(email)) return res.status(400).json({ field: "email", message: "Bitte eine gültige E-Mail-Adresse angeben." });
    const extra: Record<string, string> = {};
    for (const k of Object.keys(ADMIN_USER_LIMITS) as (keyof typeof ADMIN_USER_LIMITS)[]) {
        const v = cleanText(b[k]);
        if (v.length > ADMIN_USER_LIMITS[k]) return res.status(400).json({ field: k, message: `Höchstens ${ADMIN_USER_LIMITS[k]} Zeichen.` });
        extra[k] = v;
    }
    const langRaw = b.language === "" || b.language == null ? "" : String(b.language);
    if (langRaw && !pickLang(langRaw)) return res.status(400).json({ field: "language", message: "Unbekannte Sprache." });
    try {
        const user = await User.findById(id);
        if (!user) return res.status(404).json({ message: "Benutzer nicht gefunden" });
        // E-Mail eindeutig ohne Groß-/Kleinschreibung
        const other = await findUserByEmail(email, "_id");
        if (other && String(other._id) !== String(user._id)) {
            return res.status(409).json({ field: "email", message: "Diese E-Mail-Adresse gehört bereits zu einem anderen Konto." });
        }
        user.firstName = firstName;
        user.lastName = lastName;
        user.name = joinName(firstName, lastName);
        user.email = email;
        for (const [k, v] of Object.entries(extra)) (user as any)[k] = v || undefined;
        (user as any).language = langRaw ? pickLang(langRaw) : undefined;
        await user.save();
        console.log(`[admin] Benutzer ${user._id} geändert von ${(req as any).user?.email}`);
        res.json({ user: adminUserView(user.toObject()) });
    } catch (err: any) {
        if (err?.code === 11000) return res.status(409).json({ field: "email", message: "Diese E-Mail-Adresse gehört bereits zu einem anderen Konto." });
        console.error("[admin] updateUserAdmin", err);
        res.status(500).json({ message: "Serverfehler" });
    }
};

// ─── Reset hasła ──────────────────────────────────────────────────────────────

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 godzina
const FRONTEND_URL = process.env.FRONTEND_URL || "https://staplero.de";

const sha256 = (value: string) => crypto.createHash("sha256").update(value).digest("hex");

/**
 * POST /api/auth/forgot-password  { email }
 * Zawsze odpowiada tak samo (200), niezależnie od tego, czy konto istnieje, żeby nie ujawniać,
 * które adresy są w bazie. Właściwa praca dzieje się PO wysłaniu odpowiedzi, więc czas
 * odpowiedzi też nie zdradza istnienia konta.
 */
export const forgotPassword = async (req: Request, res: Response) => {
    const email = normalizeEmail(req.body?.email);
    if (!email || email.length > 254) {
        return res.status(400).json({ message: "Bitte geben Sie Ihre E-Mail-Adresse ein." });
    }

    res.status(200).json({
        message: "Wenn ein Konto mit dieser E-Mail-Adresse existiert, haben wir Ihnen einen Link zum Zurücksetzen gesendet.",
    });

    try {
        await requestPasswordReset(email);
    } catch (err) {
        console.error("[Auth] forgotPassword error:", err);
    }
};

/**
 * Link do ustawienia nowego hasła (1 h, jednorazowy). Używane przez „Passwort vergessen”
 * i przez stronę zaproszenia (/einladung/:token), gdy konto już istnieje.
 */
export const requestPasswordReset = async (emailIn: string): Promise<void> => {
    // Wyszukiwanie bez rozróżniania wielkości liter (konta zakładane były z różną wielkością liter)
    const user = await findUserByEmail(emailIn);
    if (!user) return;

    const token = crypto.randomBytes(32).toString("hex");
    await User.updateOne(
        { _id: user._id },
        { $set: { passwordResetTokenHash: sha256(token), passwordResetExpires: new Date(Date.now() + RESET_TOKEN_TTL_MS) } }
    );

    await emailService.sendPasswordResetEmail(user.email, user.name, `${FRONTEND_URL}/reset-password/${token}`);
};

/**
 * GET /api/auth/reset-password/:token
 * Sprawdza, czy link jest ważny (żeby strona mogła od razu pokazać "Link abgelaufen").
 */
export const validateResetToken = async (req: Request, res: Response) => {
    try {
        const user = await User.findOne({
            passwordResetTokenHash: sha256(String(req.params.token || "")),
            passwordResetExpires: { $gt: new Date() },
        }).select("_id");
        if (!user) return res.status(400).json({ valid: false, message: "Der Link ist ungültig oder abgelaufen." });
        res.status(200).json({ valid: true });
    } catch (err) {
        res.status(500).json({ valid: false, message: "Serverfehler" });
    }
};

/**
 * POST /api/auth/reset-password  { token, password }
 * Token jest jednorazowy: po użyciu (lub po zmianie hasła) znika z bazy.
 */
export const resetPassword = async (req: Request, res: Response) => {
    const token = typeof req.body?.token === "string" ? req.body.token : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";

    if (!token) return res.status(400).json({ message: "Der Link ist ungültig oder abgelaufen." });
    if (password.length < MIN_PASSWORD_LENGTH) {
        return res.status(400).json({ message: `Das Passwort muss mindestens ${MIN_PASSWORD_LENGTH} Zeichen lang sein.` });
    }
    if (password.length > 200) {
        return res.status(400).json({ message: "Das Passwort ist zu lang." });
    }

    try {
        const user = await User.findOne({
            passwordResetTokenHash: sha256(token),
            passwordResetExpires: { $gt: new Date() },
        }).select("+passwordResetTokenHash +passwordResetExpires");

        if (!user) return res.status(400).json({ message: "Der Link ist ungültig oder abgelaufen." });

        user.password = password; // hook pre("save") w modelu zahaszuje hasło
        user.passwordResetTokenHash = undefined;
        user.passwordResetExpires = undefined;
        await user.save();

        res.status(200).json({ message: "Ihr Passwort wurde geändert. Sie können sich jetzt anmelden." });

        emailService.sendPasswordChangedEmail(user.email, user.name).catch((err) =>
            console.error("[Auth] sendPasswordChangedEmail error:", err)
        );
    } catch (err) {
        console.error("[Auth] resetPassword error:", err);
        res.status(500).json({ message: "Serverfehler" });
    }
};
