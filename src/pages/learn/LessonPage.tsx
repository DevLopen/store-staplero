import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useCallback, useState } from "react";
import LessonPlayer, { isHiddenStep } from "@/learning/LessonPlayer";
import Denied from "@/learning/Denied";
import LearnShell, { clean, useLearnLang } from "@/learning/LearnShell";
import { submitCheck, useCourseOutline, useLesson, useSaveProgress } from "@/learning/api";
import { ModuleList } from "@/learning/ModuleList";
import { tx } from "@/learning/types";
import { ui } from "@/learning/ui";
import { getDashboard } from "@/api/dashboard.api";
import { bookingsFromOrders } from "@/components/dashboard/panelUtils";

const testsLabel = { de: "Zurück zu den Tests", en: "Back to tests", pl: "Wróć do testów", uk: "Назад до тестів" } as const;

// Temat kursu v2 w odtwarzaczu kroków: /lernen/:courseId/:lessonId (?draft=1 podgląd dla admina, ?test=1 wejście ze strony testów).
// Wygląd: makieta lektion.html (lekcja), modul-check.html i pruefung.html (test modułu i egzamin to kroki tematu).
export default function LessonPage() {
    const { courseId = "", lessonId = "" } = useParams();
    const [sp] = useSearchParams();
    const nav = useNavigate();
    const lang = useLearnLang();
    const draft = sp.get("draft") === "1";
    const { data, error, isLoading } = useLesson(courseId, lessonId, draft);
    const save = useSaveProgress(courseId, lessonId);
    const outline = useCourseOutline(courseId, draft);
    const [step, setStep] = useState(0);
    const q = draft ? "?draft=1" : "";
    // wejście z widoku „Tests”: start od razu od pytań, po zakończeniu powrót do listy testów
    const testMode = sp.get("test") === "1";
    // karta „Jetzt kommt die Praxis” tylko przy zarezerwowanym terminie praktyki (dane konta, jak w /dashboard)
    const praxisTermin = useCallback(async () => {
        try {
            const d = await getDashboard();
            return bookingsFromOrders([...(d.orders ?? []), ...(((d as unknown as { seatBookings?: unknown[] }).seatBookings as never[]) ?? [])], d.user?.name ?? "").some(b => !b.finished);
        } catch { return false; }
    }, []);

    const courseTitle = tx(data?.courseTitle ?? outline.data?.title, lang);
    const crumbsBase = courseTitle ? [{ label: courseTitle, to: `/lernen/${courseId}${q}` }] : [];
    const hinweis = (klasse: string, inhalt: React.ReactNode) => <LearnShell crumbs={crumbsBase} klasse={`lektion-seite ohne-inhalt ${klasse}`}>{inhalt}</LearnShell>;

    if (isLoading) return hinweis("", <main id="inhalt" className="kasse2 konto bereich lern"><p className="ko-laden" role="status">{ui("loading", lang)}</p></main>);
    if (error || !data) {
        const e = error as { status?: number; body?: { chapterId?: string; expired?: boolean } } | null;
        if (e?.status === 423) {
            const chapters = outline.data?.chapters ?? [];
            const gate = chapters.slice(0, chapters.findIndex(c => c.id === e.body?.chapterId)).reverse().find(c => c.gateLessonId && !outline.data?.progress[c.gateLessonId!]?.passed)?.gateLessonId;
            return hinweis("", <main id="inhalt" className="kasse2 konto bereich lern">
                <div className="blatt l-hinweis">
                    <h1>{ui("locked", lang)}</h1>
                    <p>{ui("lockedText", lang)}</p>
                    <div className="b-knoepfe">
                        {gate && <Link to={`/lernen/${courseId}/${gate}`} className="knopf knopf-signal">{ui("toCheck", lang)}</Link>}
                        <Link to={`/lernen/${courseId}`} className="knopf knopf-rand">{ui("overview", lang)}</Link>
                    </div>
                </div>
            </main>);
        }
        if (e?.body?.expired) return hinweis("", <Denied error={error} lang={lang} />);
        return hinweis("", <Denied error={error} lang={lang} titel={e?.status === 403 ? ui("noAccess", lang) : ui("topicMissing", lang)} />);
    }

    const steps = data.lesson.steps;
    const finish = () => {
        if (!draft) save.mutate({ lessonId, step: steps.length - 1, completed: true }, { onSuccess: () => outline.refetch() });
        nav(testMode ? `/lernen/${courseId}/tests` : data.nextLessonId ? `/lernen/${courseId}/${data.nextLessonId}${q}` : `/lernen/${courseId}${q}`);
    };
    const testStep = steps.findIndex(st => (st.type === "choice" && (st.data as { gate?: boolean })?.gate) || (st.type === "sim" && (st.data as { sim?: string })?.sim === "final"));
    const examStep = steps.findIndex(st => st.type === "sim" && (st.data as { sim?: string })?.sim === "final");
    const shownCount = steps.filter(s => !isHiddenStep(s, draft)).length;
    const shownPos = steps.slice(0, step + 1).filter(s => !isHiddenStep(s, draft)).length;
    const lessonTitle = tx(data.lesson.title, lang);
    const chapterTitle = clean(tx(data.chapter.title, lang));
    // egzamin: jeden ekran startowy (decyzja 7), więc temat egzaminu zaczyna się od razu od kroku egzaminu
    const start = (testMode || examStep >= 0) && testStep >= 0 ? testStep
        : draft && sp.get("step") ? Math.min(Number(sp.get("step")) || 0, steps.length - 1)
            // ukończony temat od początku. Wyjątek: stary front zapisywał ukończenie przy następnym temacie, więc temat
            // „ukończony”, w którym kursant nie doszedł do ostatniego kroku, otwiera się tam, gdzie skończył (zapisany krok)
            : data.progress.completed && (testStep >= 0 || data.progress.step >= steps.length - 1) ? 0 : data.progress.step;
    // okruszki i wyjście z testu zależnie od tego, skąd kursant przyszedł (strona testów: ?test=1)
    const crumbs = [...crumbsBase, ...(testMode && !draft ? [{ label: ui("testsLink", lang), to: `/lernen/${courseId}/tests` }] : []), { label: lessonTitle, to: `/lernen/${courseId}/${lessonId}${q}` }];
    const exit = testMode && !draft ? { label: ui("examQuit", lang), to: `/lernen/${courseId}/tests` } : { label: ui("toOverview", lang), to: `/lernen/${courseId}${q}` };
    const sidebarHead = (
        <div className="l-inhalt-kopf">
            <b>{courseTitle}</b>
            <Link to={`/lernen/${courseId}${q}`}>{ui("overview", lang)}</Link>
            {!draft && <Link to={`/lernen/${courseId}/tests`}>{ui("testsLink", lang)}</Link>}
        </div>
    );

    return (
        <LearnShell crumbs={crumbs} klasse="lektion-seite" fuss={false}>
            <LessonPlayer
                key={data.lesson.id}
                lesson={data.lesson}
                lang={lang}
                draft={draft}
                chapterTitle={chapterTitle}
                startStep={start}
                onStep={i => { setStep(i); if (!draft && i > data.progress.step) save.mutate({ lessonId, step: i }); }}
                onFinish={finish}
                onCheck={draft ? undefined : async answers => { const r = await submitCheck(courseId, lessonId, answers); outline.refetch(); return r; }}
                tutor={data.tutor ? { courseId, lessonId, draft, ...data.tutor } : undefined}
                finishLabel={testMode ? testsLabel[lang] : data.nextLessonId ? ui("nextTopic", lang) : ui("finish", lang)}
                links={{ tests: `/lernen/${courseId}/tests`, overview: `/lernen/${courseId}${q}`, account: "/dashboard" }}
                praxisTermin={draft ? undefined : praxisTermin}
                exit={exit}
                sidebarHead={sidebarHead}
                sidebar={outline.data ? close => <ModuleList outline={outline.data!} lang={lang} kurz q={q} hier={{ id: lessonId, a: shownPos, b: shownCount }} onPick={close} /> : undefined}
            />
        </LearnShell>
    );
}
