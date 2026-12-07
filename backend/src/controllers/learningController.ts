import { Response } from "express";
import mongoose from "mongoose";
import LearningCourse, { CourseContent, LANGS, Lang } from "../models/LearningCourse";
import LessonProgress from "../models/LessonProgress";
import { UserCourse } from "../models/UserCourse";
import User from "../models/User";
import Order from "../models/Order";
import { AuthRequest } from "../types";
import { myBanks } from "./questionBankController";
import { tutorLeft } from "./tutorController";
import { TUTOR_DAILY_LIMIT } from "../services/courseTutor.service";
import { emptyContent, findLesson, newId, outline, translationStatus, validateContent } from "../utils/learningContent";

// Admin wyłącznie z flagi isAdmin w bazie (req.user pochodzi z `protect`).
export const isAdmin = (req: AuthRequest) => req.user?.isAdmin === true;
export const validId = (id: string) => mongoose.Types.ObjectId.isValid(id);

/** Active, not expired purchase of this course. Admins always have access. */
export async function accessOf(req: AuthRequest, courseId: string) {
    if (isAdmin(req)) return { ok: true as const, expiresAt: null };
    const uc = await UserCourse.findOne({ userId: String(req.user!._id), courseId, status: { $in: ["active", "expired"] } }).sort({ expiresAt: -1 }).lean();
    if (!uc) return { ok: false as const };
    if (uc.status !== "active" && uc.status !== "expired") return { ok: false as const };
    if (uc.status === "expired" || new Date(uc.expiresAt) < new Date()) return { ok: false as const, expiredAt: uc.expiresAt };
    return { ok: true as const, expiresAt: uc.expiresAt };
}
/** 403 z datą wygaśnięcia, żeby kursant zobaczył „Zugang abgelaufen am …” zamiast samego braku dostępu. */
export const denied = (res: Response, acc: { expiredAt?: Date }) =>
    res.status(403).json({ message: acc.expiredAt ? "Zugang abgelaufen" : "Kein Zugriff auf diesen Kurs", ...(acc.expiredAt ? { expired: true, expiredAt: acc.expiredAt } : {}) });

export const progressMap = async (userId: string, courseId: string) => {
    const rows = await LessonProgress.find({ userId, courseId }).lean();
    return Object.fromEntries(rows.map(r => [r.lessonId, { step: r.step, completed: r.completed, ...(r.total ? { score: r.score, total: r.total, passed: !!r.passed } : {}) }]));
};

/** Test modułu = krok wyboru oznaczony `gate`. Rozdział jest zablokowany, dopóki któryś wcześniejszy test nie jest zaliczony. */
const gateStep = (lesson: any) => lesson.steps.find((st: any) => st.type === "choice" && st.data?.gate);
/** Dla widoku „Tests” kursanta: test modułu albo egzamin końcowy rozdziału (liczba pytań, próg), bez treści pytań. */
function testInfo(ch: any) {
    for (const l of ch?.lessons ?? []) {
        const steps: any[] = l.steps ?? [];
        const g = steps.findIndex(st => st.type === "choice" && st.data?.gate);
        const e = steps.findIndex(st => st.type === "sim" && st.data?.sim === "final");
        const k = g >= 0 ? g : e;
        if (k < 0) continue;
        const d = steps[k].data ?? {};
        const pool = (d.items ?? []).length;
        return { lessonId: l.id, kind: g >= 0 ? "gate" : "exam", step: k, count: Math.min(pool, Number(d.count) || (g >= 0 ? pool : 50)), passPercent: Number(d.passPercent ?? 80), ...(g < 0 ? { minutes: Number(d.minutes ?? 45) } : {}) };
    }
    return null;
}
export function lockedChapters(content: CourseContent, progress: Record<string, { passed?: boolean }>) {
    const locked = new Set<string>();
    let open = true;
    for (const ch of content.chapters) {
        if (!open) locked.add(ch.id);
        const gates = ch.lessons.filter(l => gateStep(l));
        if (gates.some(l => !progress[l.id]?.passed)) open = false;
    }
    return locked;
}

/** Odpowiedzi testu modułu ocenia serwer, więc kursant nie dostaje klucza. `correct` zostaje tylko jako kształt (jeden wybór / ile zaznaczyć). */
function withoutAnswerKey(lesson: any) {
    return {
        ...lesson,
        steps: lesson.steps.map((st: any) => st.type === "choice" && st.data?.gate
            ? { ...st, data: { ...st.data, items: st.data.items.map(({ why: _why, correct, ...it }: any) => ({ ...it, correct: Array.isArray(correct) ? correct.map(() => 0) : 0 })) } }
            : st),
    };
}

/* ════════════════ learner ════════════════ */

// GET /api/learning/my — published courses the user can open, with progress
export const getMyCourses = async (req: AuthRequest, res: Response) => {
    try {
        const userId = String(req.user!._id);
        const admin = isAdmin(req);
        // ?all=1 (panel „Meine Produkte”): także wygasłe zakupy, oznaczone `expired`, żeby kursant widział datę wygaśnięcia
        const withExpired = req.query.all === "1";
        const access = admin ? [] : await UserCourse.find({ userId, status: withExpired ? { $in: ["active", "expired"] } : "active" }).lean();
        const now = new Date();
        const latest = new Map<string, Date>();
        // status "expired" ustawia nocne zadanie: taki zakup liczymy jako wygasły niezależnie od daty
        for (const a of access) if (validId(a.courseId)) { const d = a.status === "expired" ? new Date(Math.min(+new Date(a.expiresAt), +now - 1)) : new Date(a.expiresAt); if (!latest.has(a.courseId) || d > latest.get(a.courseId)!) latest.set(a.courseId, d); }
        const ids = [...latest].filter(([, d]) => withExpired || d >= now).map(([id]) => id);
        const courses = await LearningCourse.find(admin ? { published: { $exists: true } } : { _id: { $in: ids }, published: { $exists: true } }).lean();
        const progress = await LessonProgress.find({ userId, courseId: { $in: courses.map(c => String(c._id)) } }).lean();
        // katalogi pytań widzi tylko admin (kursant nie trenuje samych pytań przed egzaminem, właściciel 7.12.2026)
        const banks = admin ? await myBanks(userId, admin, withExpired) : [];
        res.json([...courses.map(c => {
            const lessons = c.published!.chapters.flatMap(ch => ch.lessons);
            const done = progress.filter(p => p.courseId === String(c._id) && p.completed).length;
            const last = progress.filter(p => p.courseId === String(c._id)).sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt))[0];
            return {
                id: String(c._id), slug: c.slug, coverUrl: c.coverUrl, title: c.published!.title,
                lessonCount: lessons.length, lessonsDone: done,
                lastLessonId: last?.lessonId ?? lessons[0]?.id ?? null, lastStep: last?.step ?? 0,
                expiresAt: latest.get(String(c._id)) ?? null,
                ...((latest.get(String(c._id)) ?? now) < now ? { expired: true } : {}),
            };
        }), ...banks]);
    } catch (e) {
        console.error("[learning] getMyCourses", e);
        res.status(500).json({ message: "Kurse konnten nicht geladen werden" });
    }
};

// GET /api/learning/courses/:courseId — outline + progress
export const getCourse = async (req: AuthRequest, res: Response) => {
    const { courseId } = req.params;
    if (!validId(courseId)) return res.status(404).json({ message: "Kurs nicht gefunden" });
    const acc = await accessOf(req, courseId);
    if (!acc.ok) return denied(res, acc);
    const c = await LearningCourse.findById(courseId).lean();
    const content = req.query.draft === "1" && isAdmin(req) ? c?.draft : c?.published;
    if (!c || !content) return res.status(404).json({ message: "Kurs nicht gefunden" });
    const progress = await progressMap(String(req.user!._id), courseId);
    const locked = isAdmin(req) ? new Set<string>() : lockedChapters(content, progress);
    const o = outline(content);
    res.json({
        id: String(c._id), slug: c.slug, coverUrl: c.coverUrl, languages: c.languages,
        ...o, chapters: o.chapters.map(ch => ({ ...ch, locked: locked.has(ch.id), gateLessonId: content.chapters.find(x => x.id === ch.id)?.lessons.find(l => gateStep(l))?.id ?? null, test: testInfo(content.chapters.find(x => x.id === ch.id)) })),
        expiresAt: acc.expiresAt, progress,
    });
};

// GET /api/learning/courses/:courseId/lessons/:lessonId — full lesson for the player
export const getLesson = async (req: AuthRequest, res: Response) => {
    const { courseId, lessonId } = req.params;
    if (!validId(courseId)) return res.status(404).json({ message: "Thema nicht gefunden" });
    const acc = await accessOf(req, courseId);
    if (!acc.ok) return denied(res, acc);
    const c = await LearningCourse.findById(courseId).lean();
    const content = req.query.draft === "1" && isAdmin(req) ? c?.draft : c?.published;
    const hit = content && findLesson(content, lessonId);
    if (!c || !content || !hit) return res.status(404).json({ message: "Thema nicht gefunden" });
    const order = content.chapters.flatMap(ch => ch.lessons.map(l => l.id));
    const i = order.indexOf(lessonId);
    if (!isAdmin(req)) {
        const locked = lockedChapters(content, await progressMap(String(req.user!._id), courseId));
        if (locked.has(hit.chapter.id)) return res.status(423).json({ message: "Modul gesperrt", locked: true, chapterId: hit.chapter.id });
    }
    const p = await LessonProgress.findOne({ userId: String(req.user!._id), courseId, lessonId }).lean();
    res.json({
        courseId, courseTitle: content.title, chapter: { id: hit.chapter.id, title: hit.chapter.title },
        // podgląd szkicu (admin) ocenia test w przeglądarce, więc potrzebuje klucza
        // klucz tylko dla admina: kursant z ?draft=1 dostaje opublikowaną treść, więc też bez odpowiedzi testu modułu
        lesson: req.query.draft === "1" && isAdmin(req) ? hit.lesson : withoutAnswerKey(hit.lesson), prevLessonId: order[i - 1] ?? null, nextLessonId: order[i + 1] ?? null,
        progress: p ? { step: p.step, completed: p.completed, passed: !!p.passed, score: p.score, total: p.total } : { step: 0, completed: false },
        tutor: { limit: TUTOR_DAILY_LIMIT, left: isAdmin(req) ? TUTOR_DAILY_LIMIT : await tutorLeft(String(req.user!._id)) },
    });
};

// PUT /api/learning/courses/:courseId/lessons/:lessonId/check { answers: number[] } — serwer sam ocenia test modułu
export const submitCheck = async (req: AuthRequest, res: Response) => {
    const { courseId, lessonId } = req.params;
    if (!validId(courseId)) return res.status(404).json({ message: "Kurs nicht gefunden" });
    const acc = await accessOf(req, courseId);
    if (!acc.ok) return denied(res, acc);
    const c = await LearningCourse.findById(courseId).lean();
    const hit = c?.published && findLesson(c.published, lessonId);
    const gate = hit && gateStep(hit.lesson);
    if (!gate) return res.status(404).json({ message: "Test nicht gefunden" });
    if (!isAdmin(req) && lockedChapters(c!.published!, await progressMap(String(req.user!._id), courseId)).has(hit!.chapter.id)) return res.status(423).json({ message: "Modul gesperrt", locked: true, chapterId: hit!.chapter.id });
    const items =(gate.data as any).items as { correct: number | number[] }[];
    const answers: unknown[] = Array.isArray(req.body?.answers) ? req.body.answers : [];
    // test losuje `count` pytań z puli: pytania niewylosowane mają odpowiedź -1 i nie są oceniane
    const total = Math.min(items.length, Number((gate.data as any).count) || items.length);
    const asked = items.map((_, k) => k).filter(k => Number.isInteger(answers[k]) && (answers[k] as number) >= 0);
    if (asked.length !== total) return res.status(400).json({ message: "Ungültige Antworten" });
    // jeden wybór = indeks, wielokrotny wybór = maska bitowa zaznaczonych odpowiedzi, odpowiedź liczbowa = wpisana wartość
    const right = (c: number | number[], a: number) => a === (Array.isArray(c) ? c.reduce((m, j) => m | (1 << j), 0) : c);
    const score = asked.reduce((n, k) => n + (right(items[k].correct, answers[k] as number) ? 1 : 0), 0);
    const need = Math.ceil(total * Number((gate.data as any).passPercent ?? 80) / 100);
    const passed = score >= need;
    const userId = String(req.user!._id);
    const prev = await LessonProgress.findOne({ userId, courseId, lessonId });
    const doc = prev ?? new LessonProgress({ userId, courseId, lessonId, step: 0 });
    doc.attempts = (doc.attempts ?? 0) + 1;
    doc.total = total;
    doc.score = Math.max(doc.score ?? 0, score);
    if (passed && !doc.passed) doc.passed = true;
    if (passed && !doc.completed) { doc.completed = true; doc.completedAt = new Date(); }
    await doc.save();
    res.json({ score, total, need, passed, everPassed: !!doc.passed });
};

// PUT /api/learning/courses/:courseId/lessons/:lessonId/progress { step, completed }
export const saveProgress = async (req: AuthRequest, res: Response) => {
    const { courseId, lessonId } = req.params;
    if (!validId(courseId)) return res.status(404).json({ message: "Kurs nicht gefunden" });
    const acc = await accessOf(req, courseId);
    if (!acc.ok) return denied(res, acc);
    const step = Math.max(0, Math.floor(Number(req.body?.step) || 0));
    const completed = req.body?.completed === true;
    const userId = String(req.user!._id);
    const prev = await LessonProgress.findOne({ userId, courseId, lessonId });
    if (!prev) {
        await LessonProgress.create({ userId, courseId, lessonId, step, completed, completedAt: completed ? new Date() : undefined });
    } else {
        // never lose progress: keep the furthest step and a completion once reached
        prev.step = Math.max(prev.step, step);
        if (completed && !prev.completed) { prev.completed = true; prev.completedAt = new Date(); }
        await prev.save();
    }
    res.json({ ok: true });
};

/* ════════════════ admin ════════════════ */

const adminRow = async (c: any) => ({
    id: String(c._id), slug: c.slug, coverUrl: c.coverUrl, languages: c.languages,
    title: c.draft.title,
    chapterCount: c.draft.chapters.length,
    lessonCount: c.draft.chapters.reduce((n: number, ch: any) => n + ch.lessons.length, 0),
    status: !c.published ? "draft" : c.draftChangedAt > c.published.publishedAt ? "changed" : "published",
    publishedAt: c.published?.publishedAt ?? null,
    updatedAt: c.updatedAt,
    translations: translationStatus(c.draft),
    learners: await UserCourse.countDocuments({ courseId: String(c._id), status: "active" }),
});

// GET /api/learning/admin/courses
export const adminListCourses = async (_req: AuthRequest, res: Response) => {
    const list = await LearningCourse.find({}).sort({ updatedAt: -1 }).lean();
    res.json(await Promise.all(list.map(adminRow)));
};

// POST /api/learning/admin/courses { title, slug?, copyStructureFrom? }
export const adminCreateCourse = async (req: AuthRequest, res: Response) => {
    const title = String(req.body?.title || "").trim();
    if (!title) return res.status(400).json({ message: "Titel fehlt", field: "title" });
    const slug = String(req.body?.slug || title).toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").slice(0, 60) || newId("kurs");
    if (await LearningCourse.exists({ slug })) return res.status(409).json({ message: "Diese Adresse ist schon vergeben", field: "slug" });
    let draft: CourseContent = emptyContent(title);
    const from = String(req.body?.copyStructureFrom || "");
    if (from && validId(from)) {
        const src = await LearningCourse.findById(from).lean();
        // copy chapters and lesson titles only, without step contents
        if (src) draft.chapters = src.draft.chapters.map(ch => ({ id: newId("ch"), title: ch.title, description: ch.description, lessons: ch.lessons.map(l => ({ id: newId("ls"), title: l.title, durationMin: l.durationMin, steps: [] })) }));
    }
    const langs = Array.isArray(req.body?.languages) ? (req.body.languages as string[]).filter((l): l is Lang => (LANGS as readonly string[]).includes(l)) : [...LANGS];
    const c = await LearningCourse.create({ slug, draft, languages: langs.includes("de") ? langs : ["de", ...langs] });
    res.status(201).json(await adminRow(c.toObject()));
};

// GET /api/learning/admin/courses/:courseId
export const adminGetCourse = async (req: AuthRequest, res: Response) => {
    if (!validId(req.params.courseId)) return res.status(404).json({ message: "Kurs nicht gefunden" });
    const c = await LearningCourse.findById(req.params.courseId).lean();
    if (!c) return res.status(404).json({ message: "Kurs nicht gefunden" });
    res.json({ ...(await adminRow(c)), draft: c.draft, revision: c.revision, publishedVersion: c.published?.version ?? 0 });
};

// PUT /api/learning/admin/courses/:courseId/draft { draft, revision } — autosave of the whole tree
export const adminSaveDraft = async (req: AuthRequest, res: Response) => {
    if (!validId(req.params.courseId)) return res.status(404).json({ message: "Kurs nicht gefunden" });
    const errs = validateContent(req.body?.draft);
    if (errs.length) return res.status(400).json({ message: "Inhalt ungültig", errors: errs.slice(0, 20) });
    const rev = Number(req.body?.revision);
    // optimistic lock: a second open tab must not silently overwrite newer edits
    const c = await LearningCourse.findOneAndUpdate(
        { _id: req.params.courseId, revision: rev },
        { $set: { draft: req.body.draft, draftChangedAt: new Date() }, $inc: { revision: 1 } },
        { new: true }
    ).lean();
    if (!c) {
        const exists = await LearningCourse.exists({ _id: req.params.courseId });
        return exists
            ? res.status(409).json({ message: "Der Kurs wurde inzwischen an anderer Stelle geändert. Bitte neu laden." })
            : res.status(404).json({ message: "Kurs nicht gefunden" });
    }
    res.json({ revision: c.revision, savedAt: c.draftChangedAt, translations: translationStatus(c.draft) });
};

// PATCH /api/learning/admin/courses/:courseId { slug?, languages?, coverUrl? }
export const adminUpdateMeta = async (req: AuthRequest, res: Response) => {
    if (!validId(req.params.courseId)) return res.status(404).json({ message: "Kurs nicht gefunden" });
    const set: Record<string, unknown> = {};
    if (typeof req.body?.slug === "string") {
        const slug = req.body.slug.trim().toLowerCase();
        if (!/^[a-z0-9-]{3,60}$/.test(slug)) return res.status(400).json({ message: "Nur Kleinbuchstaben, Zahlen und Bindestriche, 3 bis 60 Zeichen", field: "slug" });
        if (await LearningCourse.exists({ slug, _id: { $ne: req.params.courseId } })) return res.status(409).json({ message: "Diese Adresse ist schon vergeben", field: "slug" });
        set.slug = slug;
    }
    if (Array.isArray(req.body?.languages)) set.languages = ["de", ...(req.body.languages as string[]).filter(l => l !== "de" && (LANGS as readonly string[]).includes(l))];
    if (typeof req.body?.coverUrl === "string") set.coverUrl = req.body.coverUrl;
    const c = await LearningCourse.findByIdAndUpdate(req.params.courseId, { $set: set }, { new: true }).lean();
    if (!c) return res.status(404).json({ message: "Kurs nicht gefunden" });
    res.json(await adminRow(c));
};

// POST /api/learning/admin/courses/:courseId/publish
export const adminPublish = async (req: AuthRequest, res: Response) => {
    if (!validId(req.params.courseId)) return res.status(404).json({ message: "Kurs nicht gefunden" });
    const c = await LearningCourse.findById(req.params.courseId);
    if (!c) return res.status(404).json({ message: "Kurs nicht gefunden" });
    const errs = validateContent(c.draft);
    if (errs.length) return res.status(400).json({ message: "Inhalt ungültig", errors: errs.slice(0, 20) });
    const version = (c.published?.version ?? 0) + 1;
    const pub = JSON.parse(JSON.stringify(c.draft));
    // pytania wyłączone w teście modułu (panel „Modul-Test”) zostają w szkicu, ale nie trafiają do wersji dla kursantów
    for (const ch of pub.chapters ?? []) for (const l of ch.lessons ?? []) for (const st of l.steps ?? []) {
        if (st.type === "choice" && st.data?.gate && Array.isArray(st.data.items)) {
            st.data.items = st.data.items.filter((it: any) => !it.disabled);
            if (st.data.count) st.data.count = Math.min(st.data.count, st.data.items.length);
        }
    }
    c.published = { ...pub, version, publishedAt: new Date() };
    c.markModified("published");
    await c.save();
    res.json(await adminRow(c.toObject()));
};

/* ──────────── dostęp nadawany ręcznie ──────────── */

const MANUAL_ORDER = "MANUELL";
const endOfDay = (d: Date) => { const x = new Date(d); x.setHours(23, 59, 59, 999); return x; };

// GET /api/learning/admin/courses/:courseId/access — kto ma dostęp (ręczny lub z zakupu) i ile testów zaliczył
export const adminListAccess = async (req: AuthRequest, res: Response) => {
    const { courseId } = req.params;
    if (!validId(courseId)) return res.status(404).json({ message: "Kurs nicht gefunden" });
    const c = await LearningCourse.findById(courseId).lean();
    if (!c) return res.status(404).json({ message: "Kurs nicht gefunden" });
    const rows = await UserCourse.find({ courseId }).sort({ expiresAt: -1 }).lean();
    const validUsers = rows.map(r => r.userId).filter(validId);
    const [users, progress, orders] = await Promise.all([
        User.find({ _id: { $in: validUsers } }).select("name email").lean(),
        LessonProgress.find({ courseId, userId: { $in: rows.map(r => r.userId) } }).select("userId lessonId passed completed updatedAt").lean(),
        // Pakiet (kurs na miejscu + teoria online): termin kursu, żeby widzieć, kto nie zaczął, a kurs jest blisko
        Order.find({ orderNumber: { $in: rows.map(r => r.orderNumber).filter(o => o && o !== MANUAL_ORDER) } })
            .select("orderNumber practicalCourseDetails.startDate practicalCourseDetails.locationName").lean(),
    ]);
    const content = c.published ?? c.draft;
    const gateIds = new Set(content.chapters.flatMap(ch => ch.lessons.filter(l => gateStep(l)).map(l => l.id)));
    const lessonIds = new Set(content.chapters.flatMap(ch => ch.lessons.map(l => l.id)));
    const byId = new Map(users.map(u => [String(u._id), u]));
    const orderBy = new Map(orders.map(o => [o.orderNumber, o]));
    const now = new Date();
    res.json({
        testsTotal: gateIds.size,
        lessonsTotal: lessonIds.size,
        rows: rows.map(r => {
            const mine = progress.filter(p => p.userId === r.userId);
            const last = mine.reduce<Date | null>((m, p) => (p.updatedAt && (!m || p.updatedAt > m) ? p.updatedAt : m), null);
            const pc = orderBy.get(r.orderNumber)?.practicalCourseDetails;
            return {
                userId: r.userId, name: byId.get(r.userId)?.name ?? "", email: byId.get(r.userId)?.email ?? "",
                expiresAt: r.expiresAt, expired: r.status === "expired" || new Date(r.expiresAt) < now,
                purchasedAt: r.purchaseDate,
                manual: r.orderNumber === MANUAL_ORDER, orderNumber: r.orderNumber,
                testsPassed: mine.filter(p => p.passed && gateIds.has(p.lessonId)).length,
                lessonsDone: mine.filter(p => p.completed && lessonIds.has(p.lessonId)).length,
                lastActivity: last,
                courseDate: pc?.startDate || null,
                courseLocation: pc?.locationName || null,
            };
        }),
    });
};

// PUT /api/learning/admin/courses/:courseId/access/:userId { expiresAt } — nadanie albo zmiana daty; numer zamówienia zakupu zostaje
export const adminGrantAccess = async (req: AuthRequest, res: Response) => {
    const { courseId, userId } = req.params;
    if (!validId(courseId) || !validId(userId)) return res.status(404).json({ message: "Nicht gefunden" });
    const expires = new Date(String(req.body?.expiresAt ?? ""));
    if (isNaN(+expires)) return res.status(400).json({ message: "Bitte ein gültiges Datum angeben", field: "expiresAt" });
    const expiresAt = endOfDay(expires);
    if (expiresAt < new Date()) return res.status(400).json({ message: "Das Datum darf nicht in der Vergangenheit liegen", field: "expiresAt" });
    const [course, user] = await Promise.all([LearningCourse.findById(courseId).select("published.version").lean(), User.exists({ _id: userId })]);
    if (!course) return res.status(404).json({ message: "Kurs nicht gefunden" });
    if (!course.published) return res.status(409).json({ message: "Der Kurs ist noch nicht veröffentlicht." });
    if (!user) return res.status(404).json({ message: "Benutzer nicht gefunden" });
    const existing = await UserCourse.findOne({ userId, courseId });
    if (existing) {
        existing.expiresAt = expiresAt;
        existing.status = "active";
        await existing.save();
    } else {
        await UserCourse.create({ userId, courseId, purchaseDate: new Date(), expiresAt, status: "active", orderNumber: MANUAL_ORDER });
    }
    res.json({ ok: true });
};

// DELETE /api/learning/admin/courses/:courseId/access/:userId — tylko dostęp ręczny; postęp kursanta zostaje
export const adminRevokeAccess = async (req: AuthRequest, res: Response) => {
    const { courseId, userId } = req.params;
    const row = await UserCourse.findOne({ userId, courseId });
    if (!row) return res.status(404).json({ message: "Zugang nicht gefunden" });
    if (row.orderNumber !== MANUAL_ORDER) return res.status(409).json({ message: "Dieser Zugang stammt aus einer Bestellung und kann hier nicht entzogen werden." });
    await row.deleteOne();
    res.json({ ok: true });
};

// DELETE /api/learning/admin/courses/:courseId — refused while learners have access
export const adminDeleteCourse = async (req: AuthRequest, res: Response) => {
    if (!validId(req.params.courseId)) return res.status(404).json({ message: "Kurs nicht gefunden" });
    const learners = await UserCourse.countDocuments({ courseId: req.params.courseId, status: "active" });
    if (learners) return res.status(409).json({ message: `Der Kurs hat ${learners} aktive Teilnehmer und kann nicht gelöscht werden.` });
    await LearningCourse.findByIdAndDelete(req.params.courseId);
    await LessonProgress.deleteMany({ courseId: req.params.courseId });
    res.json({ ok: true });
};
