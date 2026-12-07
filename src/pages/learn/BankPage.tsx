/**
 * Katalog pytań: nauka z odpowiedziami (płatny produkt). Start z postępem i tematami, potem runda pytań:
 * po odpowiedzi od razu widać, czy dobrze i która odpowiedź jest poprawna. Serwer sprawdza i zapisuje każdą odpowiedź.
 */
import { useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import LearnShell, { datum, datumLang, IC, useLearnLang, ZurueckLink } from "@/learning/LearnShell";
import Denied from "@/learning/Denied";
import { useLeaveGuard } from "@/learning/LeaveGuard";
import { answerBank, BankQuestion, BankResponse, resetBank, submitBankTest, useBank } from "@/learning/api";
import { Lang, tx } from "@/learning/types";
import { permOf } from "@/learning/shuffle";
import { ui } from "@/learning/ui";

type L4 = Record<Lang, string>;
const S = {
    title: { de: "Lernen mit Lösungen", en: "Learn with answers", pl: "Nauka z odpowiedziami", uk: "Навчання з відповідями" },
    lead: { de: "Nach jeder Antwort siehst du, ob sie stimmt und welche Lösung richtig ist.", en: "After each answer you see whether it is right and which solution is correct.", pl: "Po każdej odpowiedzi widzisz, czy jest dobra i które rozwiązanie jest poprawne.", uk: "Після кожної відповіді видно, чи вона правильна і яке рішення правильне." },
    answered: { de: "Beantwortet", en: "Answered", pl: "Odpowiedziano", uk: "Відповіли" },
    right: { de: "Richtig", en: "Correct", pl: "Dobrze", uk: "Правильно" },
    toRepeat: { de: "Zu wiederholen", en: "To repeat", pl: "Do powtórki", uk: "Повторити" },
    start: { de: "Starten", en: "Start", pl: "Zacznij", uk: "Почати" },
    cont: { de: "Weiterlernen", en: "Continue", pl: "Ucz się dalej", uk: "Продовжити" },
    again: { de: "Alle noch einmal", en: "All again", pl: "Wszystkie jeszcze raz", uk: "Усі ще раз" },
    wrong: { de: "Fehler wiederholen ({n})", en: "Repeat mistakes ({n})", pl: "Powtórz błędy ({n})", uk: "Повторити помилки ({n})" },
    byTopic: { de: "Nach Thema üben", en: "Practise by topic", pl: "Ćwicz według tematu", uk: "Тренуй за темою" },
    byTopicLead: { de: "Nur die Fragen eines Moduls, mit Lösungen.", en: "Only one module's questions, with answers.", pl: "Tylko pytania z jednego modułu, z odpowiedziami.", uk: "Лише питання одного модуля, з відповідями." },
    topicRow: { de: "{r} von {n} richtig", en: "{r} of {n} correct", pl: "{r} z {n} dobrze", uk: "{r} з {n} правильно" },
    answeredOf: { de: "{a} von {b}", en: "{a} of {b}", pl: "{a} z {b}", uk: "{a} з {b}" },
    toResults: { de: "Zur Auswertung", en: "See results", pl: "Do wyniku", uk: "До результату" },
    richtigWort: { de: "richtig", en: "correct", pl: "dobrze", uk: "правильно" },
    answeredN: { de: "{n} beantwortet", en: "{n} answered", pl: "odpowiedzi: {n}", uk: "відповідей: {n}" },
    tipTap: { de: "Tipp auf eine Antwort", en: "Tap an answer", pl: "Dotknij odpowiedzi", uk: "Торкнися відповіді" },
    tipPick: { de: "Wähle {n} Antworten", en: "Choose {n} answers", pl: "Wybierz {n} odpowiedzi", uk: "Обери {n} відповіді" },
    tipNum: { de: "Trag deine Antwort ein", en: "Enter your answer", pl: "Wpisz odpowiedź", uk: "Введи відповідь" },
    test: { de: "Test", en: "Test", pl: "Test", uk: "Тест" },
    answers: { de: "Antworten", en: "Answers", pl: "Odpowiedzi", uk: "Відповіді" },
    statsSr: { de: "{r} richtig, {f} zu wiederholen, {o} offen", en: "{r} correct, {f} to repeat, {o} open", pl: "{r} dobrze, {f} do powtórki, {o} bez odpowiedzi", uk: "{r} правильно, {f} повторити, {o} без відповіді" },
    account: { de: "Kundenbereich", en: "Customer area", pl: "Strefa klienta", uk: "Кабінет клієнта" },
    resetAll: { de: "Fortschritt zurücksetzen", en: "Reset progress", pl: "Wyzeruj postęp", uk: "Скинути прогрес" },
    resetSure: { de: "Alle Antworten löschen und von vorn beginnen?", en: "Delete all answers and start over?", pl: "Usunąć wszystkie odpowiedzi i zacząć od nowa?", uk: "Видалити всі відповіді й почати спочатку?" },
    yes: { de: "Ja, zurücksetzen", en: "Yes, reset", pl: "Tak, wyzeruj", uk: "Так, скинути" },
    cancel: { de: "Abbrechen", en: "Cancel", pl: "Anuluj", uk: "Скасувати" },
    qOf: { de: "Frage {a} von {b}", en: "Question {a} of {b}", pl: "Pytanie {a} z {b}", uk: "Питання {a} з {b}" },
    back: { de: "Übersicht", en: "Overview", pl: "Przegląd", uk: "Огляд" },
    pickN: { de: "Wähle {n} Antworten.", en: "Choose {n} answers.", pl: "Wybierz {n} odpowiedzi.", uk: "Обери {n} відповіді." },
    yourAnswer: { de: "Deine Antwort", en: "Your answer", pl: "Twoja odpowiedź", uk: "Твоя відповідь" },
    check: { de: "Prüfen", en: "Check", pl: "Sprawdź", uk: "Перевірити" },
    nextQ: { de: "Nächste Frage", en: "Next question", pl: "Następne pytanie", uk: "Наступне питання" },
    finish: { de: "Zur Übersicht", en: "To overview", pl: "Do przeglądu", uk: "До огляду" },
    isRight: { de: "Richtig", en: "Correct", pl: "Dobrze", uk: "Правильно" },
    isWrong: { de: "Leider falsch", en: "Unfortunately wrong", pl: "Niestety źle", uk: "На жаль, неправильно" },
    solution: { de: "Richtige Lösung: {v}", en: "Correct answer: {v}", pl: "Poprawna odpowiedź: {v}", uk: "Правильна відповідь: {v}" },
    multiSol: { de: "Grün markiert sind alle richtigen Antworten.", en: "All correct answers are marked green.", pl: "Na zielono zaznaczone są wszystkie poprawne odpowiedzi.", uk: "Зеленим позначено всі правильні відповіді." },
    tagRight: { de: "richtig", en: "correct", pl: "poprawna", uk: "правильна" },
    tagMissed: { de: "richtig, nicht gewählt", en: "correct, not chosen", pl: "poprawna, niewybrana", uk: "правильна, не обрана" },
    tagWrong: { de: "falsch", en: "wrong", pl: "błędna", uk: "неправильна" },
    doneTitle: { de: "Runde beendet", en: "Round finished", pl: "Runda zakończona", uk: "Раунд завершено" },
    doneText: { de: "{r} von {n} richtig.", en: "{r} of {n} correct.", pl: "{r} z {n} dobrze.", uk: "{r} з {n} правильно." },
    saveErr: { de: "Antwort konnte nicht gespeichert werden. Bitte erneut versuchen.", en: "The answer could not be saved. Please try again.", pl: "Nie udało się zapisać odpowiedzi. Spróbuj ponownie.", uk: "Не вдалося зберегти відповідь. Спробуй ще раз." },
    testTitle: { de: "Test machen", en: "Take a test", pl: "Zrób test", uk: "Пройти тест" },
    testLead: { de: "Zufällige Fragen aus dem Katalog. Ob du richtig liegst, siehst du erst am Ende. Bestanden ab {p} %.", en: "Random questions from the catalogue. You only see whether you were right at the end. Pass mark {p} %.", pl: "Losowe pytania z katalogu. Czy odpowiedź jest dobra, zobaczysz dopiero na końcu. Zaliczenie od {p} %.", uk: "Випадкові питання з каталогу. Чи правильно, побачиш лише в кінці. Складено від {p} %." },
    howMany: { de: "Anzahl der Fragen", en: "Number of questions", pl: "Liczba pytań", uk: "Кількість питань" },
    allN: { de: "Alle ({n})", en: "All ({n})", pl: "Wszystkie ({n})", uk: "Усі ({n})" },
    module: { de: "Modul", en: "Module", pl: "Moduł", uk: "Модуль" },
    allModules: { de: "Alle Module", en: "All modules", pl: "Wszystkie moduły", uk: "Усі модулі" },
    startTest: { de: "Test starten", en: "Start test", pl: "Rozpocznij test", uk: "Почати тест" },
    history: { de: "Deine letzten Tests", en: "Your recent tests", pl: "Twoje ostatnie testy", uk: "Твої останні тести" },
    histRow: { de: "{r} von {n} richtig", en: "{r} of {n} correct", pl: "{r} z {n} dobrze", uk: "{r} з {n} правильно" },
    passed: { de: "Bestanden", en: "Passed", pl: "Zaliczony", uk: "Складено" },
    notPassed: { de: "Nicht bestanden", en: "Not passed", pl: "Niezaliczony", uk: "Не складено" },
    learnTitle: { de: "Lernen mit Lösungen", en: "Learn with answers", pl: "Nauka z odpowiedziami", uk: "Навчання з відповідями" },
    prev: { de: "Zurück", en: "Back", pl: "Wstecz", uk: "Назад" },
    next: { de: "Weiter", en: "Next", pl: "Dalej", uk: "Далі" },
    submit: { de: "Test abgeben", en: "Submit test", pl: "Oddaj test", uk: "Здати тест" },
    open: { de: "{n} Fragen noch offen. Offene Fragen zählen als falsch.", en: "{n} questions still open. Open questions count as wrong.", pl: "Bez odpowiedzi: {n}. Pytania bez odpowiedzi liczą się jako błędne.", uk: "Без відповіді: {n}. Вони зараховуються як неправильні." },
    quit: { de: "Test abbrechen", en: "Cancel test", pl: "Przerwij test", uk: "Перервати тест" },
    quitT: { de: "Test abbrechen?", en: "Cancel the test?", pl: "Przerwać test?", uk: "Перервати тест?" },
    quitTxt: { de: "Deine Antworten in diesem Test werden nicht gespeichert und nicht gewertet.", en: "Your answers in this test will not be saved or scored.", pl: "Twoje odpowiedzi w tym teście nie zostaną zapisane ani ocenione.", uk: "Твої відповіді в цьому тесті не збережуться й не будуть оцінені." },
    backToTest: { de: "Zurück zum Test", en: "Back to the test", pl: "Wróć do testu", uk: "Повернутися до тесту" },
    sending: { de: "Wird ausgewertet …", en: "Evaluating …", pl: "Sprawdzam …", uk: "Перевіряю …" },
    resultTitle: { de: "Testergebnis", en: "Test result", pl: "Wynik testu", uk: "Результат тесту" },
    resultText: { de: "{r} von {n} Fragen richtig, nötig sind {p} %.", en: "{r} of {n} questions correct, {p} % needed.", pl: "{r} z {n} pytań dobrze, potrzeba {p} %.", uk: "{r} з {n} питань правильно, потрібно {p} %." },
    byModule: { de: "Ergebnis nach Modul", en: "Result by module", pl: "Wynik według modułu", uk: "Результат за модулями" },
    learnWrong: { de: "Fehler mit Lösungen ansehen ({n})", en: "Review mistakes with answers ({n})", pl: "Zobacz błędy z odpowiedziami ({n})", uk: "Переглянути помилки з відповідями ({n})" },
    newTest: { de: "Neuer Test", en: "New test", pl: "Nowy test", uk: "Новий тест" },
    activeUntil: { de: "Zugang aktiv bis {d}", en: "Access active until {d}", pl: "Dostęp aktywny do {d}", uk: "Доступ активний до {d}" },
} satisfies Record<string, L4>;

const maskOf = (ks: number[]) => ks.reduce((m, k) => m | (1 << k), 0);
const COUNTS = [10, 20, 30];
const shuffled = <T,>(a: T[]) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
type Pick = number[] | string;
type Test = { ids: string[]; i: number; picks: Record<string, Pick>; topic?: string; sending: boolean; err: boolean; back?: boolean };
type TestResult = { n: number; right: number; passed: boolean; results: Record<string, boolean>; passPercent: number };
type Round = { ids: string[]; i: number; sel: number[]; num: string; checked: boolean; ok: boolean; results: Record<string, boolean>; saving: boolean; err: boolean };

/** Dolny pasek jak w lekcji: na telefonie stale przy kciuku, na komputerze pod kartą. */
function Leiste({ back, next, tipp }: { back?: { label: string; onClick: () => void; hidden?: boolean; disabled?: boolean }; next?: { label: string; onClick: () => void; disabled?: boolean; arrow?: boolean }; tipp?: string }) {
    return <div className="l-aktion"><div className="l-aktion-innen">
        {back && <button className="knopf knopf-rand l-zurueck-knopf" type="button" onClick={back.onClick} disabled={back.disabled} aria-label={back.label}
            style={back.hidden ? { visibility: "hidden" } : undefined} tabIndex={back.hidden ? -1 : undefined} aria-hidden={back.hidden ? true : undefined}>{IC.links}<span className="wortlaut">{back.label}</span></button>}
        <span className="tipp" id="l-tipp">{tipp ?? ""}</span>
        {next && <button className="knopf knopf-signal knopf-gross" type="button" onClick={next.onClick} disabled={next.disabled} aria-describedby={next.disabled && tipp ? "l-tipp" : undefined}>{next.label}{next.arrow === false ? null : IC.rechts}</button>}
    </div></div>;
}

/** Katalog pytań (makieta fragen.html): przegląd, nauka z odpowiedziami, test bez podpowiedzi, wynik. Dane i zapytania bez zmian. */
export default function BankPage() {
    const { bankId = "" } = useParams();
    const lang = useLearnLang();
    const T = (k: keyof typeof S, v: Record<string, string | number> = {}) => (S[k][lang] ?? S[k].de).replace(/\{(\w+)\}/g, (_, x) => String(v[x]));
    const { data, isLoading, error } = useBank(bankId);
    const qc = useQueryClient();
    const [round, setRound] = useState<Round | null>(null);
    const [confirm, setConfirm] = useState(false);
    const [count, setCount] = useState<number>(20);
    const [topicSel, setTopicSel] = useState("");
    const [test, setTest] = useState<Test | null>(null);
    const [result, setResult] = useState<TestResult | null>(null);
    const answers = data?.answers ?? {};
    const qs = data?.questions ?? [];
    const byId = useMemo(() => Object.fromEntries(qs.map(q => [q.id, q])), [qs]);
    // test w katalogu: odpowiedzi są w pamięci strony, serwer dostaje je przy „Test abgeben”
    const { dialog: leaveDialog, leave } = useLeaveGuard(!!test && Object.keys(test.picks).length > 0, { title: T("quitT"), text: T("quitTxt"), stay: T("backToTest"), leave: T("quit") });
    const titel = data ? tx(data.title, lang) : "";
    const crumbs = titel ? [{ label: titel, to: `/lernen/fragen/${bankId}` }] : [];
    const shell = (children: React.ReactNode, klasse = "") => <LearnShell crumbs={crumbs} klasse={klasse}>{children}{leaveDialog}</LearnShell>;
    const oben = () => window.scrollTo(0, 0);

    if (isLoading) return shell(<main id="inhalt" className="kasse2 konto bereich lern"><p className="ko-laden" role="status">{ui("loading", lang)}</p></main>);
    if (error || !data) return shell(<Denied error={error} lang={lang} was="bank" />);

    const ans = qs.filter(q => answers[q.id]).length, ok = qs.filter(q => answers[q.id]?.ok).length, no = ans - ok;
    const nextIds = (topic?: string) => { const pool = qs.filter(q => !topic || q.topic === topic); const un = pool.filter(q => !answers[q.id]); return (un.length ? un : pool).map(q => q.id); };
    const wrongIds = () => qs.filter(q => answers[q.id] && !answers[q.id].ok).map(q => q.id);
    const start = (ids: string[]) => { if (ids.length) { setRound({ ids, i: 0, sel: [], num: "", checked: false, ok: false, results: {}, saving: false, err: false }); oben(); } };

    const passP = data.passPercent ?? 80;
    const topicTitle = (k?: string) => { const t = data.topics.find(x => x.key === k); return t ? tx(t.title, lang) : ""; };
    const poolFor = (topic: string) => qs.filter(q => !topic || q.topic === topic);
    const startTest = () => {
        const pool = poolFor(topicSel);
        const n = count === 0 ? pool.length : Math.min(count, pool.length);
        if (!n) return;
        setResult(null); setRound(null);
        setTest({ ids: shuffled(pool.map(q => q.id)).slice(0, n), i: 0, picks: {}, topic: topicSel || undefined, sending: false, err: false });
        oben();
    };
    const zurUebersicht = () => { setRound(null); setTest(null); setResult(null); oben(); };
    const isNumQ = (q: BankQuestion) => q.num !== undefined && q.num !== null;
    const tipOf = (q: BankQuestion, sofort: boolean) => (isNumQ(q) ? T("tipNum") : q.c.length > 1 ? T("tipPick", { n: q.c.length }) : sofort ? T("tipTap") : "");
    const kennung = (q: BankQuestion) => [q.id, topicTitle(q.topic)].filter(Boolean).join(" · ");
    const media = (q: BankQuestion) => q.media && (q.media.type === "video"
        ? <video className="l-frage-bild" src={q.media.src} controls playsInline preload="metadata" />
        : <img className="l-frage-bild" src={q.media.src} alt="" />);
    const ergebnisNachModul = (groups: { t: { key: string; title: Record<string, string> }; n: number; r: number }[]) => (
        <ul className="p-module neu">{groups.map(g => <li key={g.t.key}><span>{tx(g.t.title, lang)}</span><em>{T("answeredOf", { a: g.r, b: g.n })}</em>
            <div className="l-balken" aria-hidden="true"><i className="gut" style={{ width: `${g.r / g.n * 100}%` }} /><i className="schlecht" style={{ width: `${(g.n - g.r) / g.n * 100}%`, opacity: .28 }} /></div></li>)}</ul>
    );

    /* ── test: odpowiedzi bez podpowiedzi, ocena na końcu ── */
    if (test) {
        const tq = byId[test.ids[test.i]];
        const answerOf = (q: BankQuestion, pk?: Pick): number => {
            if (pk === undefined || pk === "" || (Array.isArray(pk) && !pk.length)) return -1;
            if (isNumQ(q)) return Number(pk);
            return q.c.length > 1 ? maskOf(pk as number[]) : (pk as number[])[0];
        };
        const done = (q: BankQuestion) => {
            const v = test.picks[q.id];
            if (isNumQ(q)) return typeof v === "string" && v !== "";
            return Array.isArray(v) && (q.c.length > 1 ? v.length === q.c.length : v.length === 1);
        };
        const openN = test.ids.filter(id => byId[id] && !done(byId[id])).length;
        const last = test.i === test.ids.length - 1;
        const go = (d: number) => { setTest(t => t && { ...t, i: Math.max(0, Math.min(t.ids.length - 1, t.i + d)), back: d < 0 }); oben(); };
        const send = async () => {
            setTest(t => t && { ...t, sending: true, err: false });
            const answers = Object.fromEntries(test.ids.filter(id => byId[id]).map(id => [id, answerOf(byId[id], test.picks[id])]));
            try {
                const r = await submitBankTest(bankId, answers, test.topic);
                setResult({ n: r.n, right: r.right, passed: r.passed, results: r.results, passPercent: r.passPercent });
                setTest(null); oben();
                qc.invalidateQueries({ queryKey: ["learning", "bank", bankId] }); qc.invalidateQueries({ queryKey: ["learning", "my"] });
            } catch { setTest(t => t && { ...t, sending: false, err: true }); }
        };
        const leiste = <Leiste back={{ label: T("prev"), onClick: () => go(-1), hidden: test.i === 0 }}
            next={last ? { label: T(test.sending ? "sending" : "submit"), onClick: send, disabled: test.sending, arrow: false } : { label: T("next"), onClick: () => go(1) }} />;
        if (!tq) return shell(<main id="inhalt" className="kasse2 konto bereich lern"><div className="f-seite f-runde" />{leiste}</main>);
        const isNum = isNumQ(tq), multi = !isNum && tq.c.length > 1;
        const pk = test.picks[tq.id];
        const sel = Array.isArray(pk) ? pk : [];
        const setPick = (v: Pick) => setTest(t => t && { ...t, picks: { ...t.picks, [tq.id]: v } });
        return shell(<main id="inhalt" className="kasse2 konto bereich lern">
            <div className="f-seite f-runde">
                <div className="p-kopf">
                    <div className="links"><h1>{T("test")}{test.topic ? ` · ${topicTitle(test.topic)}` : ""}</h1><span className="l-klein">{T("qOf", { a: test.i + 1, b: test.ids.length })} · {T("answeredN", { n: test.ids.length - openN })}</span></div>
                    <button type="button" className="knopf knopf-text" onClick={() => leave(() => { setTest(null); oben(); })}>{T("quit")}</button>
                </div>
                <div className="l-spur" aria-hidden="true">{test.ids.map((id, k) => <i key={id} data-s={k === test.i ? "jetzt" : byId[id] && done(byId[id]) ? "fertig" : undefined} />)}</div>
                <article key={tq.id} className={`blatt l-karte ${test.back ? "rein-z" : "rein"}`}>
                    <h2 className="l-frage">{tx(tq.q, lang)}</h2>
                    <p className="l-kennung">{kennung(tq)}</p>
                    {media(tq)}
                    {isNum ? (
                        <label className="l-zahl"><span>{T("yourAnswer")}</span>
                            <span className="feld">
                                <input type="text" inputMode="numeric" autoComplete="off" value={typeof pk === "string" ? pk : ""}
                                    onChange={e => setPick(e.target.value.replace(/\D/g, "").slice(0, 7))}
                                    onKeyDown={e => { if (e.key === "Enter" && !last) go(1); }} />
                                <b>{tq.unit}</b>
                            </span>
                        </label>
                    ) : <>
                        {multi && <p className="l-klein">{T("pickN", { n: tq.c.length })}</p>}
                        <div className={`l-opts${tq.o.length === 2 && tq.o.map(o => tx(o, lang)).join("").length < 44 ? " zwei" : ""}`} role={multi ? "group" : "radiogroup"} aria-label={T("answers")}>{permOf(tq.o.length, tq.id).map(j => {
                            const on = sel.includes(j);
                            return <button key={j} type="button" className={`l-opt${multi ? " mehr" : ""}`}
                                role={multi ? "checkbox" : "radio"} aria-checked={on}
                                onClick={() => setPick(multi ? (on ? sel.filter(x => x !== j) : [...sel, j]) : [j])}>
                                <span className="mk">{IC.haken}</span><span>{tx(tq.o[j], lang)}</span>
                            </button>;
                        })}</div>
                    </>}
                    {test.err && <p className="l-fehler" role="alert">{T("saveErr")}</p>}
                    {last && openN > 0 && <p className="l-urteil warn" role="status">{T("open", { n: openN })}</p>}
                </article>
            </div>
            {leiste}
        </main>);
    }

    /* ── wynik testu ── */
    if (result && !round) {
        const pctR = result.n ? Math.round(result.right / result.n * 100) : 0;
        const wrong = Object.entries(result.results).filter(([, ok]) => !ok).map(([id]) => id);
        const groups = data.topics.map(t => { const ids = Object.keys(result.results).filter(id => byId[id]?.topic === t.key); return { t, n: ids.length, r: ids.filter(id => result.results[id]).length }; }).filter(g => g.n);
        return shell(<main id="inhalt" className="kasse2 konto bereich lern">
            <div className="f-seite f-runde">
                <div className={`p-ergebnis neu ${result.passed ? "gut" : "schlecht"}`} role="status">
                    <h1 className="nur-leser">{T("resultTitle")}</h1>
                    <span className="zahl">{pctR} %</span>
                    <strong className="wort">{result.passed ? IC.haken : IC.kreuz}{T(result.passed ? "passed" : "notPassed")}</strong>
                    <p>{T("resultText", { r: result.right, n: result.n, p: result.passPercent })}</p>
                </div>
                {groups.length > 1 && <div className="blatt l-karte"><h2>{T("byModule")}</h2>{ergebnisNachModul(groups)}</div>}
                <div className="b-knoepfe">
                    {wrong.length > 0 && <button type="button" className="knopf knopf-dunkel" onClick={() => start(wrong)}>{T("learnWrong", { n: wrong.length })}</button>}
                    <button type="button" className="knopf knopf-rand" onClick={startTest}>{T("newTest")}</button>
                </div>
            </div>
            <Leiste next={{ label: T("finish"), onClick: zurUebersicht }} />
        </main>);
    }

    if (!round) {
        const pct = (n: number) => `${qs.length ? n / qs.length * 100 : 0}%`;
        const pool = poolFor(topicSel).length;
        const hist = data.tests ?? [];
        const themen = data.topics.filter(t => qs.some(q => q.topic === t.key));
        return shell(<main id="inhalt" className="kasse2 konto bereich lern">
            <div className="f-seite">
                <ZurueckLink to="/dashboard#kurse">{T("account")}</ZurueckLink>
                <div className="b-kopf">
                    <h1>{titel}</h1>
                    {data.expiresAt && <p className="konto-lead">{T("activeUntil", { d: datumLang(data.expiresAt, lang) })}</p>}
                </div>
                <div className="f-zwei">
                    <section className="blatt f-blatt" aria-labelledby="f-lernen">
                        <h2 id="f-lernen">{T("learnTitle")}</h2>
                        <p className="l-klein">{T("lead")}</p>
                        <dl className="f-zahlen">
                            <div><dd>{T("answeredOf", { a: ans, b: qs.length })}</dd><dt>{T("answered")}</dt></div>
                            <div><dd>{ok}</dd><dt>{T("right")}</dt></div>
                            <div><dd>{no}</dd><dt>{T("toRepeat")}</dt></div>
                        </dl>
                        <div className="l-balken" role="img" aria-label={T("statsSr", { r: ok, f: no, o: qs.length - ans })}><i className="gut" style={{ width: pct(ok) }} /><i className="schlecht" style={{ width: pct(no) }} /></div>
                        <div className="b-knoepfe">
                            <button type="button" className="knopf knopf-signal" onClick={() => start(nextIds())}>{T(ans === 0 ? "start" : ans === qs.length ? "again" : "cont")}</button>
                            {no > 0 && <button type="button" className="knopf knopf-rand" onClick={() => start(wrongIds())}>{T("wrong", { n: no })}</button>}
                        </div>
                    </section>
                    <section className="blatt f-blatt" aria-labelledby="f-test">
                        <h2 id="f-test">{T("testTitle")}</h2>
                        <p className="l-klein">{T("testLead", { p: passP })}</p>
                        <div className="f-feld"><span id="f-anz">{T("howMany")}</span>
                            <div className="f-anzahl" role="radiogroup" aria-labelledby="f-anz">
                                {COUNTS.filter(n => n < pool).map(n => <button key={n} className="chip-knopf" type="button" role="radio" aria-checked={count === n} onClick={() => setCount(n)}>{n}</button>)}
                                <button className="chip-knopf" type="button" role="radio" aria-checked={count === 0 || count >= pool} onClick={() => setCount(0)}>{T("allN", { n: pool })}</button>
                            </div>
                        </div>
                        <label className="f-feld"><span>{T("module")}</span>
                            <select className="f-wahl" value={topicSel} onChange={e => setTopicSel(e.target.value)}>
                                <option value="">{T("allModules")}</option>
                                {themen.map(t => <option key={t.key} value={t.key}>{tx(t.title, lang)}</option>)}
                            </select>
                        </label>
                        <div className="b-knoepfe"><button type="button" className="knopf knopf-dunkel" disabled={!pool} onClick={startTest}>{T("startTest")}</button></div>
                        {hist.length > 0 && <div>
                            <h3>{T("history")}</h3>
                            <ul className="f-verlauf">{hist.slice(0, 5).map((h, k) => <li key={k}>
                                <span>{datum(h.at, lang)}{h.topic ? ` · ${topicTitle(h.topic)}` : ""}</span>
                                <span>{T("histRow", { r: h.right, n: h.n })}</span>
                                <em className={h.passed ? "gut" : "nicht"}>{Math.round(h.right / h.n * 100)} % · {T(h.passed ? "passed" : "notPassed")}</em>
                            </li>)}</ul>
                        </div>}
                    </section>
                </div>
                <section className="blatt f-blatt" aria-labelledby="f-themen">
                    <h2 id="f-themen">{T("byTopic")}</h2>
                    <p className="l-klein">{T("byTopicLead")}</p>
                    <ul className="f-themen">{themen.map(t => {
                        const tq = qs.filter(q => q.topic === t.key);
                        const a = tq.filter(q => answers[q.id]).length, o = tq.filter(q => answers[q.id]?.ok).length;
                        return <li key={t.key}><button type="button" onClick={() => start(nextIds(t.key))}>
                            <b>{tx(t.title, lang)}</b><em>{T("topicRow", { r: o, n: tq.length })}</em>
                            <div className="l-balken" aria-hidden="true"><i className="gut" style={{ width: `${o / tq.length * 100}%` }} /><i className="schlecht" style={{ width: `${(a - o) / tq.length * 100}%` }} /></div>
                        </button></li>;
                    })}</ul>
                </section>
                {ans > 0 && <div className="f-zurueck">{confirm
                    ? <><span>{T("resetSure")}</span><button type="button" className="knopf knopf-rand" onClick={async () => { await resetBank(bankId); setConfirm(false); qc.invalidateQueries({ queryKey: ["learning", "bank", bankId] }); qc.invalidateQueries({ queryKey: ["learning", "my"] }); }}>{T("yes")}</button><button type="button" className="knopf knopf-text" onClick={() => setConfirm(false)}>{T("cancel")}</button></>
                    : <button type="button" className="knopf knopf-text" onClick={() => setConfirm(true)}>{T("resetAll")}</button>}</div>}
            </div>
        </main>);
    }

    if (round.i >= round.ids.length) {
        const res = round.ids.map(id => round.results[id]).filter(v => v !== undefined);
        const r = res.filter(Boolean).length;
        const w = wrongIds();
        return shell(<main id="inhalt" className="kasse2 konto bereich lern">
            <div className="f-seite f-runde">
                <div className="blatt l-karte">
                    <h1>{T("doneTitle")}</h1>
                    <div className="l-ergebnis-zahl neu"><b>{T("answeredOf", { a: r, b: round.ids.length })}</b><span>{T("richtigWort")}</span></div>
                    <div className="l-spur" aria-hidden="true">{res.map((x, k) => <i key={k} data-s={x ? "gut" : "schlecht"} />)}</div>
                    {w.length > 0 && <div className="b-knoepfe"><button type="button" className="knopf knopf-rand" onClick={() => start(w)}>{T("wrong", { n: w.length })}</button></div>}
                </div>
            </div>
            <Leiste next={{ label: T("finish"), onClick: zurUebersicht }} />
        </main>);
    }

    const q: BankQuestion | undefined = byId[round.ids[round.i]];
    // pytanie ukryte w panelu admina w trakcie rundy: pomijamy je
    if (!q) return shell(<main id="inhalt" className="kasse2 konto bereich lern"><div className="f-seite f-runde" /><Leiste next={{ label: T("nextQ"), onClick: () => setRound(r => r && { ...r, i: r.i + 1 }) }} /></main>);
    const isNum = isNumQ(q), multi = !isNum && q.c.length > 1, ck = round.checked;
    const order = permOf(q.o.length, q.id);
    const send = async (a: number) => {
        setRound(r => r && { ...r, saving: true, err: false });
        try {
            const res = await answerBank(bankId, q.id, a);
            setRound(r => r && { ...r, saving: false, checked: true, ok: res.ok, results: { ...r.results, [q.id]: res.ok } });
            qc.setQueryData(["learning", "bank", bankId], (d: BankResponse | undefined) => d && { ...d, answers: { ...d.answers, [q.id]: { ok: res.ok, n: (d.answers[q.id]?.n ?? 0) + 1 } } });
            qc.invalidateQueries({ queryKey: ["learning", "my"] });
        } catch { setRound(r => r && { ...r, saving: false, err: true }); }
    };
    const check = () => { if (isNum) send(Number(round.num)); else if (multi) send(maskOf(round.sel)); else send(round.sel[0]); };
    const canCheck = isNum ? round.num !== "" : multi ? round.sel.length === q.c.length : round.sel.length === 1;
    const sol = isNum ? T("solution", { v: `${q.num} ${q.unit ?? ""}`.trim() }) : multi ? T("multiSol") : T("solution", { v: tx(q.o[q.c[0]], lang) });
    const sofort = !multi && !isNum;

    return shell(<main id="inhalt" className="kasse2 konto bereich lern">
        <div className="f-seite f-runde">
            <div className="p-kopf">
                <div className="links"><h1>{T("learnTitle")}</h1><span className="l-klein">{T("qOf", { a: round.i + 1, b: round.ids.length })}</span></div>
                <button type="button" className="knopf knopf-text" onClick={() => { setRound(null); oben(); }}>{T("finish")}</button>
            </div>
            <div className="l-balken" aria-hidden="true"><i style={{ width: `${round.i / round.ids.length * 100}%` }} /></div>
            <article key={q.id} className="blatt l-karte rein">
                <h2 className="l-frage">{tx(q.q, lang)}</h2>
                <p className="l-kennung">{kennung(q)}</p>
                {media(q)}
                {isNum ? (
                    <label className={`l-zahl ${ck ? (round.ok ? "gut" : "schlecht") : ""}`}><span>{T("yourAnswer")}</span>
                        <span className="feld">
                            <input type="text" inputMode="numeric" autoComplete="off" value={round.num} disabled={ck || round.saving}
                                onChange={e => { const d = e.target.value.replace(/\D/g, "").slice(0, 7); setRound(r => r && { ...r, num: d }); }}
                                onKeyDown={e => { if (e.key === "Enter" && canCheck && !ck) check(); }} />
                            <b>{q.unit}</b>
                        </span>
                    </label>
                ) : <>
                    {multi && <p className="l-klein">{T("pickN", { n: q.c.length })}</p>}
                    <div className={`l-opts${q.o.length === 2 && q.o.map(o => tx(o, lang)).join("").length < 44 ? " zwei" : ""}`} role={multi ? "group" : "radiogroup"} aria-label={T("answers")}>{order.map(j => {
                        const isC = q.c.includes(j), on = round.sel.includes(j);
                        let cls = "", tag = "";
                        if (ck) { cls = isC ? " richtig" : on ? " falsch" : ""; tag = isC ? (on || !multi ? T("tagRight") : T("tagMissed")) : on ? T("tagWrong") : ""; }
                        return <button key={j} type="button" className={`l-opt${multi ? " mehr" : ""}${cls}`} disabled={ck || round.saving}
                            role={multi ? "checkbox" : "radio"} aria-checked={on}
                            onClick={() => {
                                if (multi) setRound(r => r && { ...r, sel: on ? r.sel.filter(x => x !== j) : [...r.sel, j] });
                                else { setRound(r => r && { ...r, sel: [j] }); send(j); }
                            }}>
                            <span className="mk">{cls === " falsch" ? IC.kreuz : IC.haken}</span><span>{tx(q.o[j], lang)}</span>{tag && <span className="wort">{tag}</span>}
                        </button>;
                    })}</div>
                </>}
                {round.err && <p className="l-fehler" role="alert">{T("saveErr")}</p>}
                {ck && <div className={`l-urteil neu ${round.ok ? "gut" : "schlecht"}`} role="status">
                    <strong className="kopfzeile">{round.ok ? IC.haken : IC.kreuz}{T(round.ok ? "isRight" : "isWrong")}</strong>
                    {(!round.ok || multi || isNum) && <span>{sol}</span>}
                </div>}
            </article>
        </div>
        {ck
            ? <Leiste next={{ label: T(round.i < round.ids.length - 1 ? "nextQ" : "toResults"), onClick: () => { setRound(r => r && { ...r, i: r.i + 1, sel: [], num: "", checked: false, ok: false }); oben(); } }} />
            : <Leiste next={{ label: T("check"), onClick: check, disabled: !canCheck || round.saving || (sofort && !round.err), arrow: false }} tipp={tipOf(q, sofort)} />}
    </main>);
}
