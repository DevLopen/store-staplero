import { Link, useParams, useSearchParams } from "react-router-dom";
import Denied from "@/learning/Denied";
import LearnShell, { clean, datum, IC, tageBis, useLearnLang, ZurueckLink } from "@/learning/LearnShell";
import { useCourseOutline, useMyCourses } from "@/learning/api";
import { chapterState, ModuleList } from "@/learning/ModuleList";
import { Lang, tx } from "@/learning/types";
import { ui } from "@/learning/ui";

const T = {
    topicsOf:  { de: "{a} von {b} Themen", en: "{a} of {b} topics", pl: "{a} z {b} tematów", uk: "{a} з {b} тем" },
    resume:    { de: "Weiterlernen", en: "Continue learning", pl: "Kontynuuj naukę", uk: "Продовжити навчання" },
    start:     { de: "Kurs starten", en: "Start course", pl: "Rozpocznij kurs", uk: "Почати курс" },
    meta:      { de: "{n} Themen · {m} min", en: "{n} topics · {m} min", pl: "{n} tematów · {m} min", uk: "{n} тем · {m} хв" },
    metaExam:  { de: "{n} Fragen · {m} Minuten · bestanden ab {p} %", en: "{n} questions · {m} minutes · pass mark {p} %", pl: "{n} pytań · {m} minut · zaliczenie od {p} %", uk: "{n} питань · {m} хвилин · складено від {p} %" },
    min:       { de: "{n} min", en: "{n} min", pl: "{n} min", uk: "{n} хв" },
    until:     { de: "Zugang bis", en: "Access until", pl: "Dostęp do", uk: "Доступ до" },
    daysLeft:  { de: "noch {n} Tage", en: "{n} days left", pl: "jeszcze {n} dni", uk: "ще {n} дн." },
    dayLeft:   { de: "noch 1 Tag", en: "1 day left", pl: "jeszcze 1 dzień", uk: "ще 1 день" },
    lastDay:   { de: "letzter Tag", en: "last day", pl: "ostatni dzień", uk: "останній день" },
    knappT:    { de: "Noch {n} Tage Zugang", en: "{n} days of access left", pl: "Dostęp jeszcze przez {n} dni", uk: "Доступ ще {n} дн." },
    knapp1:    { de: "Noch 1 Tag Zugang", en: "1 day of access left", pl: "Dostęp jeszcze przez 1 dzień", uk: "Доступ ще 1 день" },
    knapp0:    { de: "Heute ist dein letzter Tag", en: "Today is your last day", pl: "Dziś jest twój ostatni dzień", uk: "Сьогодні твій останній день" },
    knappTxt:  { de: "Dein Zugang endet am {d}. Danach kannst du den Kurs im Shop erneut kaufen.", en: "Your access ends on {d}. After that you can buy the course again in the shop.", pl: "Twój dostęp kończy się {d}. Potem możesz kupić kurs ponownie w sklepie.", uk: "Твій доступ закінчується {d}. Після цього курс можна знову придбати в магазині." },
    next:      { de: "Als Nächstes", en: "Up next", pl: "Następny temat", uk: "Далі" },
    first:     { de: "Dein erstes Thema", en: "Your first topic", pl: "Twój pierwszy temat", uk: "Твоя перша тема" },
    allDone:   { de: "Alle Themen gelernt", en: "All topics learned", pl: "Wszystkie tematy przerobione", uk: "Усі теми пройдено" },
    examDone:  { de: "Abschlussprüfung abgeschlossen", en: "Final exam completed", pl: "Egzamin końcowy ukończony", uk: "Підсумковий іспит завершено" },
    examOpen:  { de: "Jetzt fehlt nur die Abschlussprüfung", en: "Only the final exam is left", pl: "Został tylko egzamin końcowy", uk: "Залишився лише підсумковий іспит" },
    contents:  { de: "Kursinhalt", en: "Course content", pl: "Spis treści kursu", uk: "Зміст курсу" },
    done:      { de: "Fertig", en: "Done", pl: "Gotowe", uk: "Готово" },
    partial:   { de: "{a} von {b} Themen", en: "{a} of {b} topics", pl: "{a} z {b} tematów", uk: "{a} з {b} тем" },
    open:      { de: "Offen", en: "Open", pl: "Do zrobienia", uk: "Відкрито" },
    passed:    { de: "Bestanden · {s} von {t}", en: "Passed · {s} of {t}", pl: "Zaliczony · {s} z {t}", uk: "Складено · {s} з {t}" },
    failed:    { de: "Noch nicht bestanden · {s} von {t}", en: "Not passed yet · {s} of {t}", pl: "Jeszcze niezaliczony · {s} z {t}", uk: "Ще не складено · {s} з {t}" },
    completed: { de: "Abgeschlossen", en: "Completed", pl: "Ukończony", uk: "Завершено" },
    bank:      { de: "Fragenkatalog üben", en: "Practise the question catalogue", pl: "Ćwicz katalog pytań", uk: "Тренувати каталог питань" },
    gateName:  { de: "Modul-Check {m}", en: "Module check {m}", pl: "Test modułu: {m}", uk: "Перевірка модуля: {m}" },
    photoAlt:  { de: "Blick vom Fahrersitz eines Staplers in die Übungshalle von Staplero", en: "View from a forklift driver's seat into the Staplero training hall", pl: "Widok z fotela operatora wózka na halę szkoleniową Staplero", uk: "Вид із сидіння водія навантажувача на навчальну залу Staplero" },
    progressSr:{ de: "{p} % gelernt, {a} von {b} Themen", en: "{p} % learned, {a} of {b} topics", pl: "{p} % przerobione, {a} z {b} tematów", uk: "{p} % пройдено, {a} з {b} тем" },
} satisfies Record<string, Record<Lang, string>>;
const f = (k: keyof typeof T, lang: Lang, v: Record<string, string | number> = {}) => T[k][lang].replace(/\{(\w+)\}/g, (_, x) => String(v[x] ?? ""));

// Przegląd kursu v2: /lernen/:courseId (makieta lernen.html). Dane i trasy jak dotąd: GET /courses/:id, „Weiterlernen”, testy, ?draft=1.
export default function CoursePage() {
    const { courseId = "" } = useParams();
    const [sp] = useSearchParams();
    const draft = sp.get("draft") === "1";
    const lang = useLearnLang();
    const { data, error, isLoading } = useCourseOutline(courseId, draft);
    const my = useMyCourses();

    if (isLoading) return <LearnShell><main id="inhalt" className="kasse2 konto bereich lern"><p className="ko-laden" role="status">{ui("loading", lang)}</p></main></LearnShell>;
    if (error || !data) return <LearnShell><Denied error={error} lang={lang} /></LearnShell>;

    const titel = tx(data.title, lang);
    const lessons = data.chapters.flatMap(c => c.lessons);
    // „Weiterlernen” jak w koncie (/dashboard): ostatnio zapisany temat, jeśli nie jest skończony; inaczej pierwszy nieukończony.
    // Stary front liczył ukończenie o jeden temat dalej, więc „pierwszy nieukończony” bywał początkiem kursu.
    const mine = (my.data ?? []).find(c => c.id === courseId && c.kind !== "bank");
    const last = !draft && mine?.lastLessonId ? lessons.find(l => l.id === mine.lastLessonId) : undefined;
    const lastOpen = last && !data.chapters.some(c => c.test?.lessonId === last.id || c.gateLessonId === last.id)
        && !data.chapters.find(c => c.lessons.includes(last))?.locked && (data.progress[last.id]?.step ?? 0) < last.stepCount - 1;
    const current = (lastOpen ? last : undefined) ?? lessons.find(l => !data.progress[l.id]?.completed) ?? null;
    // bieżący temat nie liczy się jako ukończony (stary front oznaczał go jako ukończony przy wejściu)
    const done = lessons.filter(l => data.progress[l.id]?.completed && l.id !== current?.id).length;
    const pct = lessons.length ? Math.round(done / lessons.length * 100) : 0;
    const curCh = current ? data.chapters.find(c => c.lessons.some(l => l.id === current.id)) : undefined;
    const q = draft ? "?draft=1" : "";
    const resume = done || (current && data.progress[current.id]);
    const ziel = current ? `/lernen/${courseId}/${current.id}${q}` : "/dashboard";
    const knopf = current ? f(resume ? "resume" : "start", lang) : ui("toAccount", lang);
    const isGate = (id: string) => data.chapters.some(c => c.test?.kind === "gate" && c.test.lessonId === id);
    const naechstesTitel = current ? (isGate(current.id) && curCh ? f("gateName", lang, { m: clean(tx(curCh.title, lang)) }) : tx(current.title, lang)) : "";
    const examCh = data.chapters.find(c => c.test?.kind === "exam");
    const examDone = !!(examCh?.test && data.progress[examCh.test.lessonId]?.completed);
    const tage = data.expiresAt ? tageBis(data.expiresAt) : null;
    const knapp = tage !== null && tage <= 3;
    const banks = (my.data ?? []).filter(c => c.kind === "bank");

    return (
        <LearnShell crumbs={[{ label: titel, to: `/lernen/${courseId}${q}` }]} klasse="mit-aktion">
            <main id="inhalt" className="kasse2 konto bereich lern">
                <ZurueckLink to="/dashboard">{ui("account", lang)}</ZurueckLink>
                <div className="l-ueber">
                    <section className="blatt l-stand" aria-labelledby="t-kurs">
                        <figure className="l-bild">
                            <img src="/img/start/echt-fahrersicht.webp" srcSet="/img/start/echt-fahrersicht-640.webp 640w, /img/start/echt-fahrersicht.webp 1200w" sizes="(max-width: 860px) 100vw, 420px"
                                alt={f("photoAlt", lang)} width={1200} height={900} />
                        </figure>
                        <div>
                            <h1 id="t-kurs">{titel}</h1>
                            {tx(data.description, lang) && <p className="konto-lead">{tx(data.description, lang)}</p>}
                        </div>
                        <div className="l-prozent"><b>{pct} %</b><span>{f("topicsOf", lang, { a: done, b: lessons.length })}</span></div>
                        <div className="l-spur gross" role="img" aria-label={f("progressSr", lang, { p: pct, a: done, b: lessons.length })}>
                            {data.chapters.map(c => { const s = chapterState(c, data, current?.id); return <i key={c.id} data-s={s === "fertig" || s === "jetzt" ? s : undefined} />; })}
                        </div>
                        {data.expiresAt && tage !== null && (
                            <p className="l-zugang">{f("until", lang)} <strong>{datum(data.expiresAt, lang)}</strong><span>{tage === 0 ? f("lastDay", lang) : tage === 1 ? f("dayLeft", lang) : f("daysLeft", lang, { n: tage })}</span></p>
                        )}
                        {knapp && data.expiresAt && (
                            <div className="l-urteil warn" role="status">
                                <strong className="kopfzeile">{IC.uhr}{tage === 0 ? f("knapp0", lang) : tage === 1 ? f("knapp1", lang) : f("knappT", lang, { n: tage! })}</strong>
                                <span>{f("knappTxt", lang, { d: datum(data.expiresAt, lang) })}</span>
                            </div>
                        )}
                        <div className="l-naechstes">
                            {current ? <>
                                <span className="l-klein">{f(done ? "next" : "first", lang)}</span>
                                <strong>{naechstesTitel}</strong>
                                {curCh && <span className="l-klein">{clean(tx(curCh.title, lang))}{current.durationMin ? ` · ${f("min", lang, { n: current.durationMin })}` : ""}</span>}
                            </> : <>
                                <span className="l-klein">{f("allDone", lang)}</span>
                                <strong>{f(examDone || !examCh ? "examDone" : "examOpen", lang)}</strong>
                            </>}
                        </div>
                        <div className="b-knoepfe">
                            <Link className="knopf knopf-signal knopf-gross ziel-desktop" to={ziel}>{knopf}{IC.rechts}</Link>
                            {!draft && <Link className="knopf knopf-rand" to={`/lernen/${courseId}/tests`}>{ui("testsLink", lang)}</Link>}
                        </div>
                    </section>
                    <section aria-labelledby="t-module" className="l-inhalt-sp">
                        <h2 id="t-module">{f("contents", lang)}</h2>
                        <div className="blatt l-module-blatt"><ModuleList outline={data} lang={lang} currentId={current?.id} q={q} /></div>
                        <p className="l-fusszeile">
                            {banks.map(b => <Link key={b.id} to={`/lernen/fragen/${b.id}`}>{f("bank", lang)}</Link>)}
                            <Link to="/dashboard">{ui("toAccount", lang)}</Link>
                        </p>
                    </section>
                </div>
            </main>
            <div className="nur-tel-leiste">
                <div className="l-aktion"><div className="l-aktion-innen">
                    <span className="tipp">{current ? naechstesTitel : ""}</span>
                    <Link className="knopf knopf-signal knopf-gross" to={ziel}>{knopf}{IC.rechts}</Link>
                </div></div>
            </div>
        </LearnShell>
    );
}
