import { useMutation, useQuery } from "@tanstack/react-query";
import { API, authHeaders } from "@/components/dashboard/panelUtils";
import { Lesson, LText } from "./types";

async function req<T>(path: string, init?: RequestInit): Promise<T> {
    const r = await fetch(`${API}/learning${path}`, { ...init, headers: { "Content-Type": "application/json", ...authHeaders(), ...(init?.headers ?? {}) } });
    const body = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(body.message || `HTTP ${r.status}`), { status: r.status, body });
    return body as T;
}

export interface LessonResponse {
    courseId: string;
    courseTitle: LText;
    chapter: { id: string; title: LText };
    lesson: Lesson;
    prevLessonId: string | null;
    nextLessonId: string | null;
    progress: { step: number; completed: boolean };
    /** Lernhilfe: dzienny limit pytań i ile zostało */
    tutor?: { limit: number; left: number };
}

/* ── Lernhilfe ── */
export interface TutorAnswer {
    id: string; inScope: boolean; paragraphs: string[]; example: string;
    check: { q: string; options: [string, string]; correct: 0 | 1; why: string } | null;
    followups: string[]; left: number; limit: number;
}
export const explainStep = (courseId: string, lessonId: string, body: { stepId: string; lang: string; selection?: string; question?: string; history?: { q: string; a: string }[] }, draft = false) =>
    req<TutorAnswer>(`/courses/${courseId}/lessons/${lessonId}/explain${draft ? "?draft=1" : ""}`, { method: "POST", body: JSON.stringify(body) });
export const tutorCheck = (courseId: string, id: string, ok: boolean) =>
    req<{ ok: boolean }>(`/courses/${courseId}/tutor/${id}/check`, { method: "PUT", body: JSON.stringify({ ok }) }).catch(() => null);

export interface MyCourse {
    id: string; kind?: "bank"; slug: string; coverUrl?: string; title: LText; lessonCount: number; lessonsDone: number; lastLessonId: string | null; lastStep: number; expiresAt: string | null;
    /** tylko z ?all=1: zakup wygasł */
    expired?: boolean;
    /** katalog pytań: liczba zrobionych testów i ostatni wynik */
    testsDone?: number; lastTest?: { at: string; n: number; right: number; passed: boolean };
}
/** test modułu (gate) albo egzamin końcowy rozdziału — z GET /courses/:id */
export interface CourseTest { lessonId: string; kind: "gate" | "exam"; step: number; count: number; passPercent: number; minutes?: number }
export interface CourseOutline {
    id: string; slug: string; coverUrl?: string; title: LText; description?: LText; expiresAt: string | null;
    chapters: { id: string; title: LText; description?: LText; locked?: boolean; gateLessonId?: string | null; test?: CourseTest | null; lessons: { id: string; title: LText; durationMin?: number; stepCount: number }[] }[];
    progress: Record<string, { step: number; completed: boolean; passed?: boolean; score?: number; total?: number }>;
}

export const useMyCourses = (withExpired = false) =>
    useQuery({ queryKey: ["learning", "my", withExpired], queryFn: () => req<MyCourse[]>(withExpired ? "/my?all=1" : "/my"), staleTime: 30_000 });

/**
 * Zgodność wstecz z postępem zapisanym przez stary front (produkcja do 12.2026). Tam „Weiter zum nächsten Thema”
 * zapisywało ukończenie przy NASTĘPNYM temacie (sprawdzone na starym froncie z atrapą API 7.12.2026), więc ukończony
 * temat zostawał z `completed: false` i krokiem = ostatni krok tematu. Temat (nie test modułu ani egzamin), w którym
 * kursant doszedł do ostatniego kroku, liczy się więc jako ukończony. Tylko odczyt: nic nie jest odbierane,
 * nic nie jest zapisywane w bazie. Testy liczą się dalej wyłącznie z wyniku (passed) albo ukończenia egzaminu.
 */
export function withReachedEnd(o: CourseOutline): CourseOutline {
    const tests = new Set(o.chapters.flatMap(c => [c.test?.lessonId, c.gateLessonId]).filter(Boolean) as string[]);
    const progress = { ...o.progress };
    for (const l of o.chapters.flatMap(c => c.lessons)) {
        const p = progress[l.id];
        if (p && !p.completed && !tests.has(l.id) && l.stepCount > 1 && p.step >= l.stepCount - 1) progress[l.id] = { ...p, completed: true };
    }
    return { ...o, progress };
}

export const useCourseOutline = (courseId: string, draft = false) =>
    useQuery({
        queryKey: ["learning", "course", courseId, draft],
        queryFn: () => req<CourseOutline>(`/courses/${courseId}${draft ? "?draft=1" : ""}`).then(withReachedEnd),
        retry: (n, e: any) => e?.status !== 403 && e?.status !== 404 && n < 2,
    });

export const useLesson = (courseId: string, lessonId: string, draft = false) =>
    useQuery({
        queryKey: ["learning", "lesson", courseId, lessonId, draft],
        queryFn: () => req<LessonResponse>(`/courses/${courseId}/lessons/${lessonId}${draft ? "?draft=1" : ""}`),
        staleTime: 60_000,
        // 423 (moduł zablokowany) to odpowiedź, nie błąd sieci: bez ponawiania, od razu ekran „Modul gesperrt”
        retry: (n, e: any) => e?.status !== 403 && e?.status !== 404 && e?.status !== 423 && n < 2,
    });

export const submitCheck = (courseId: string, lessonId: string, answers: number[]) =>
    req<{ score: number; total: number; need: number; passed: boolean }>(`/courses/${courseId}/lessons/${lessonId}/check`, { method: "PUT", body: JSON.stringify({ answers }) });

/** `lessonId` w danych wywołania: „Thema abschließen” zapisuje ukończenie i od razu przechodzi do następnego tematu,
 *  a useMutation podmienia funkcję zapytania przy zmianie tematu, zanim zapytanie wyjdzie. Bez tego ukończenie
 *  trafiało do następnego tematu (sprawdzone w podglądzie 7.12.2026). */
export const useSaveProgress = (courseId: string, lessonId: string) =>
    useMutation({
        mutationFn: ({ lessonId: lid = lessonId, ...p }: { step: number; completed?: boolean; lessonId?: string }) =>
            req(`/courses/${courseId}/lessons/${lid}/progress`, { method: "PUT", body: JSON.stringify(p) }),
    });

/* ── katalog pytań (nauka z odpowiedziami) ── */
export interface BankMedia { type: "image" | "video"; src: string; name?: string }
export interface BankQuestion { id: string; topic: string; q: LText; o: LText[]; c: number[]; num?: number; unit?: string; media?: BankMedia; hidden?: boolean; wait?: string }
export interface BankTopic { key: string; title: LText }
export interface BankTestResult { at: string; n: number; right: number; passed: boolean; topic?: string }
export interface BankResponse { id: string; title: LText; description?: LText; topics: BankTopic[]; questions: BankQuestion[]; answers: Record<string, { ok: boolean; n: number }>; expiresAt: string | null; tests?: BankTestResult[]; passPercent?: number }
export const useBank = (bankId: string) =>
    useQuery({ queryKey: ["learning", "bank", bankId], queryFn: () => req<BankResponse>(`/banks/${bankId}`), retry: (n, e: any) => e?.status !== 403 && e?.status !== 404 && n < 2 });
export const answerBank = (bankId: string, qid: string, a: number) =>
    req<{ ok: boolean }>(`/banks/${bankId}/answers/${encodeURIComponent(qid)}`, { method: "PUT", body: JSON.stringify({ a }) });
export const submitBankTest = (bankId: string, answers: Record<string, number>, topic?: string) =>
    req<BankTestResult & { results: Record<string, boolean>; passPercent: number }>(`/banks/${bankId}/tests`, { method: "POST", body: JSON.stringify({ answers, topic }) });
export const resetBank = (bankId: string) => req<{ ok: boolean }>(`/banks/${bankId}/progress`, { method: "DELETE" });

export interface AdminBankSummary { id: string; slug: string; title: LText; count: number; active: number; updatedAt: string }
export interface AdminBank { id: string; slug: string; title: LText; topics: BankTopic[]; questions: BankQuestion[]; updatedAt: string }
/** Kursy v2 do wyboru w produktach (tytuł z wersji roboczej, DE). */
export const adminLearningCourses = () => req<{ id: string; title: Record<string, string>; status: string }[]>("/admin/courses");
export const adminBanks = () => req<AdminBankSummary[]>("/admin/banks");
export const adminBank = (bankId: string) => req<AdminBank>(`/admin/banks/${bankId}`);
export type BankQuestionInput = Omit<BankQuestion, "id"> & { kind: "single" | "multi" | "num" };
export const adminSaveQuestion = (bankId: string, qid: string | null, body: BankQuestionInput) =>
    req<BankQuestion>(`/admin/banks/${bankId}/questions${qid ? `/${encodeURIComponent(qid)}` : ""}`, { method: qid ? "PUT" : "POST", body: JSON.stringify(body) });
export const adminDeleteQuestion = (bankId: string, qid: string) =>
    req<{ ok: boolean }>(`/admin/banks/${bankId}/questions/${encodeURIComponent(qid)}`, { method: "DELETE" });
