import { Link, useParams } from "react-router-dom";
import Denied from "@/learning/Denied";
import LearnShell, { clean, IC, useLearnLang, ZurueckLink } from "@/learning/LearnShell";
import { useCourseOutline, useMyCourses } from "@/learning/api";
import { Lang, tx } from "@/learning/types";
import { ui } from "@/learning/ui";

// Widok samych testów kursanta: /lernen/:courseId/tests (makieta tests.html) — testy modułów i egzamin końcowy z wynikiem, start od razu od pytań.
const T = {
    title:     { de: "Tests und Prüfung", en: "Tests and exam", pl: "Testy i egzamin", uk: "Тести та іспит" },
    lead:      { de: "Alle Modul-Checks und die Abschlussprüfung an einem Ort. Ein bestandener Modul-Check schaltet das nächste Modul frei.", en: "All module checks and the final exam in one place. Passing a module check unlocks the next module.", pl: "Wszystkie testy modułów i egzamin końcowy w jednym miejscu. Zaliczony test modułu odblokowuje kolejny moduł.", uk: "Усі тести модулів і підсумковий іспит в одному місці. Складений тест модуля відкриває наступний модуль." },
    passedOf:  { de: "{a} von {b} Modul-Checks bestanden", en: "{a} of {b} module checks passed", pl: "Zaliczone testy modułów: {a} z {b}", uk: "Складено тестів модулів: {a} з {b}" },
    modules:   { de: "Modul-Checks", en: "Module checks", pl: "Testy modułów", uk: "Тести модулів" },
    exam:      { de: "Abschlussprüfung", en: "Final exam", pl: "Egzamin końcowy", uk: "Підсумковий іспит" },
    meta:      { de: "{n} Fragen · bestanden ab {k} richtigen", en: "{n} questions · pass with {k} correct", pl: "{n} pytań · zaliczenie od {k} dobrych", uk: "{n} питань · складено від {k} правильних" },
    metaExam:  { de: "{n} Fragen · {m} Minuten · bestanden ab {p} %", en: "{n} questions · {m} minutes · pass mark {p} %", pl: "{n} pytań · {m} minut · zaliczenie od {p} %", uk: "{n} питань · {m} хвилин · складено від {p} %" },
    passed:    { de: "Bestanden · {s} von {t}", en: "Passed · {s} of {t}", pl: "Zaliczony · {s} z {t}", uk: "Складено · {s} з {t}" },
    failed:    { de: "Noch nicht bestanden · bisher {s} von {t}", en: "Not passed yet · best {s} of {t}", pl: "Jeszcze niezaliczony · najlepiej {s} z {t}", uk: "Ще не складено · найкраще {s} з {t}" },
    open:      { de: "Noch nicht gemacht", en: "Not taken yet", pl: "Jeszcze nie rozwiązany", uk: "Ще не складався" },
    done:      { de: "Abgeschlossen", en: "Completed", pl: "Ukończony", uk: "Завершено" },
    lockedRow: { de: "Gesperrt, bis das vorherige Modul bestanden ist", en: "Locked until the previous module is passed", pl: "Zablokowany do zaliczenia poprzedniego modułu", uk: "Заблоковано, доки не складено попередній модуль" },
    lockedExam:{ de: "Gesperrt, bis alle Modul-Checks bestanden sind", en: "Locked until all module checks are passed", pl: "Zablokowany do zaliczenia wszystkich testów modułów", uk: "Заблоковано, доки не складено всі тести модулів" },
    start:     { de: "Test starten", en: "Start test", pl: "Rozpocznij test", uk: "Почати тест" },
    retry:     { de: "Wiederholen", en: "Retake", pl: "Powtórz", uk: "Повторити" },
    startExam: { de: "Prüfung starten", en: "Start exam", pl: "Rozpocznij egzamin", uk: "Почати іспит" },
    bank:      { de: "Fragenkatalog üben", en: "Practise the question catalogue", pl: "Ćwicz katalog pytań", uk: "Тренувати каталог питань" },
    bankTxt:   { de: "Alle Prüfungsfragen mit Lösungen, ohne Wertung.", en: "All exam questions with answers, not scored.", pl: "Wszystkie pytania egzaminacyjne z odpowiedziami, bez oceny.", uk: "Усі екзаменаційні питання з відповідями, без оцінки." },
    bankOpen:  { de: "Fragenkatalog öffnen", en: "Open question catalogue", pl: "Otwórz katalog pytań", uk: "Відкрити каталог питань" },
    toCourse:  { de: "Zur Kursübersicht", en: "Go to course overview", pl: "Do przeglądu kursu", uk: "До огляду курсу" },
} satisfies Record<string, Record<Lang, string>>;
const f = (k: keyof typeof T, lang: Lang, v: Record<string, string | number> = {}) => T[k][lang].replace(/\{(\w+)\}/g, (_, x) => String(v[x] ?? ""));

export default function TestsPage() {
    const { courseId = "" } = useParams();
    const lang = useLearnLang();
    const { data, error, isLoading } = useCourseOutline(courseId);
    const my = useMyCourses();
    const crumbs = (titel?: string) => [...(titel ? [{ label: titel, to: `/lernen/${courseId}` }] : []), { label: f("title", lang), to: `/lernen/${courseId}/tests` }];

    if (isLoading) return <LearnShell crumbs={crumbs()}><main id="inhalt" className="kasse2 konto bereich lern"><p className="ko-laden" role="status">{ui("loading", lang)}</p></main></LearnShell>;
    if (error || !data) return <LearnShell crumbs={crumbs()}><Denied error={error} lang={lang} /></LearnShell>;

    const rows = data.chapters.map(c => ({ c, t: c.test })).filter(r => r.t);
    const gates = rows.filter(r => r.t!.kind === "gate");
    const exam = rows.find(r => r.t!.kind === "exam");
    const prog = (id: string) => data.progress[id];
    const passed = gates.filter(r => prog(r.t!.lessonId)?.passed).length;
    const banks = (my.data ?? []).filter(c => c.kind === "bank");
    const href = (lessonId: string) => `/lernen/${courseId}/${lessonId}?test=1`;
    const examP = exam && prog(exam.t!.lessonId);
    const examZu = !!exam?.c.locked;
    const titel = tx(data.title, lang);

    return (
        <LearnShell crumbs={crumbs(titel)}>
            <main id="inhalt" className="kasse2 konto bereich lern">
                <ZurueckLink to={`/lernen/${courseId}`}>{ui("overview", lang)}</ZurueckLink>
                <div className={`t-seite${examZu ? " pruefung-zu" : ""}`}>
                    <div className="t-kopf">
                        <div className="b-kopf">
                            <h1>{f("title", lang)}</h1>
                            <p className="konto-lead">{f("lead", lang)}</p>
                        </div>
                        {gates.length > 0 && <div className="t-stand">
                            <b>{f("passedOf", lang, { a: passed, b: gates.length })}</b>
                            <div className="l-spur" role="img" aria-label={f("passedOf", lang, { a: passed, b: gates.length })}>
                                {gates.map((r, i) => <i key={r.c.id} data-s={i < passed ? "fertig" : i === passed ? "jetzt" : undefined} />)}
                            </div>
                        </div>}
                    </div>

                    {exam && <section className="t-pruefung" aria-labelledby="t-pr">
                        <div style={{ display: "grid", gap: 4 }}>
                            <h2 id="t-pr">{f("exam", lang)}</h2>
                            <p>{f("metaExam", lang, { n: exam.t!.count, m: exam.t!.minutes ?? 45, p: exam.t!.passPercent })}</p>
                            <p className="stand-wort">{examZu ? <>{IC.schloss}{f("lockedExam", lang)}</> : examP?.completed ? f("done", lang) : f("open", lang)}</p>
                        </div>
                        {!examZu && <Link className="knopf knopf-signal knopf-gross" to={href(exam.t!.lessonId)}>{examP?.completed ? f("retry", lang) : f("startExam", lang)}</Link>}
                    </section>}

                    {gates.length > 0 && <section className="blatt t-modul-blatt" aria-labelledby="t-mc">
                        <h2 id="t-mc">{f("modules", lang)}</h2>
                        <ol className="t-liste">
                            {gates.map(({ c, t }) => {
                                const p = prog(t!.lessonId);
                                const st = c.locked ? "gesperrt" : p?.passed ? "fertig" : p?.total ? "fehl" : "";
                                const need = Math.ceil(t!.count * t!.passPercent / 100);
                                return (
                                    <li key={c.id} className="t-zeile" data-s={st || undefined}>
                                        <span className="l-marke">{st === "fertig" ? IC.haken : st === "gesperrt" ? IC.schloss : null}</span>
                                        <div className="t">
                                            <b>{clean(tx(c.title, lang))}</b>
                                            <span>{f("meta", lang, { n: t!.count, k: need })}</span>
                                            <span className="res">
                                                {st === "gesperrt" ? f("lockedRow", lang)
                                                    : st === "fertig" ? f("passed", lang, { s: p!.score ?? 0, t: p!.total ?? t!.count })
                                                        : st === "fehl" ? f("failed", lang, { s: p!.score ?? 0, t: p!.total ?? t!.count })
                                                            : f("open", lang)}
                                            </span>
                                        </div>
                                        {st !== "gesperrt" && <Link className={`knopf ${st === "fertig" ? "knopf-rand" : "knopf-dunkel"}`} to={href(t!.lessonId)}>{st === "fertig" || st === "fehl" ? f("retry", lang) : f("start", lang)}</Link>}
                                    </li>
                                );
                            })}
                        </ol>
                    </section>}

                    {banks.map(b => (
                        <section key={b.id} className="blatt t-katalog" aria-labelledby={`t-fk-${b.id}`}>
                            <div style={{ display: "grid", gap: 2 }}><h2 id={`t-fk-${b.id}`}>{f("bank", lang)}</h2><p className="l-klein">{f("bankTxt", lang)}</p></div>
                            <Link className="knopf knopf-rand" to={`/lernen/fragen/${b.id}`}>{f("bankOpen", lang)}</Link>
                        </section>
                    ))}

                    <p className="l-fusszeile"><Link to={`/lernen/${courseId}`}>{f("toCourse", lang)}</Link></p>
                </div>
            </main>
        </LearnShell>
    );
}
