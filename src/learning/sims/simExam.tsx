/** Egzamin końcowy (makieta pruefung.html): jeden ekran startowy, pytania ze wszystkich modułów bez podpowiedzi, zegar,
 *  wynik z progiem i wynikami według modułów (bez listy błędnych pytań). Logika losowania i oceny bez zmian. */
import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ChoiceItem, LText, SimData } from "../types";
import { AnswerInput, isAnswered, isRight } from "../steps/answer";
import { Bar, usePlayer } from "../LessonPlayer";
import { IC } from "../LearnShell";
import type { StepProps } from "../steps";
import { useSimText } from "./shared";
import "./tech.css";

type QItem = ChoiceItem & { topic: LText };
type St = { order: number[]; i: number; ans: Record<number, number>; started: number | null; done: boolean; back?: boolean };
const shuffle = (n: number) => { const a = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
/** Zdanie „Es gibt immer genau eine richtige Antwort” nie jest prawdą (w puli są pytania wielokrotnego wyboru), więc go nie pokazujemy (decyzja 6). */
const EINE = /genau eine richtige Antwort|exactly one correct answer|dokładnie jedna prawidłowa odpowiedź|рівно одна/i;
const ohneEine = (s: string) => s.split(/(?<=[.!?])\s+/).filter(z => z && !EINE.test(z)).join(" ");
const zwei = (n: number) => String(n).padStart(2, "0");

export function FinalExamSim({ data, last, finishLabel }: StepProps<SimData>) {
    const { x, t, useStepState, lesson, links, praxisTermin, next, exit, setGuard, leave } = usePlayer();
    const nav = useNavigate();
    // wejście ze strony testów: „Weiter” po zdanym egzaminie i tak wraca do testów, więc bez drugiego przycisku z tym samym celem
    const ausTests = useSearchParams()[0].get("test") === "1";
    const T = useSimText(data);
    const items = (data.items ?? []) as QItem[];
    const pass = Number(data.passPercent ?? 80), minutes = Number(data.minutes ?? 45);
    const count = Math.min(items.length, Number(data.count ?? 50));
    const [st, setSt] = useStepState<St>({ order: [], i: 0, ans: {}, started: null, done: false });
    const [now, setNow] = useState(Date.now());
    const [praxis, setPraxis] = useState(false);
    useEffect(() => { if (!st.started || st.done) return; const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, [st.started, st.done]);
    const left = st.started ? Math.max(0, minutes * 60 - Math.floor(Math.max(0, now - st.started) / 1000)) : minutes * 60;
    useEffect(() => { if (st.started && !st.done && left === 0) setSt(s => ({ ...s, done: true })); }, [left]); // eslint-disable-line react-hooks/exhaustive-deps
    const start = () => {
        // losowanie warstwowe: po kolei z każdego modułu, żeby żaden temat nie zdominował egzaminu
        const groups: number[][] = [];
        const keyOf: Record<string, number> = {};
        shuffle(items.length).forEach(k => { const g = x(items[k].topic); if (keyOf[g] === undefined) { keyOf[g] = groups.length; groups.push([]); } groups[keyOf[g]].push(k); });
        const picked: number[] = [];
        for (let r = 0; picked.length < count && groups.some(g => g.length > r); r++) groups.forEach(g => { if (g[r] !== undefined && picked.length < count) picked.push(g[r]); });
        const order = picked.sort(() => Math.random() - 0.5);
        setSt({ order, i: 0, ans: {}, started: Date.now(), done: false });
        setNow(Date.now());
        window.scrollTo(0, 0);
    };
    // egzamin trwa: odpowiedzi i czas są tylko w pamięci strony, wyjście kończy próbę bez zapisu (okno mówi to wprost)
    const trwa = !!st.started && !st.done;
    useEffect(() => { setGuard(trwa); }, [trwa, setGuard]);
    useEffect(() => () => setGuard(false), [setGuard]);
    const right = st.done ? st.order.filter(k => isRight(items[k], st.ans[k])).length : 0;
    const total = st.order.length, pct = total ? Math.round(right / total * 100) : 0, ok = st.done && pct >= pass;
    useEffect(() => { if (ok && praxisTermin) { let on = true; praxisTermin().then(v => on && setPraxis(v)); return () => { on = false; }; } }, [ok, praxisTermin]);

    if (!st.started) {
        // wstęp z kroku przed egzaminem (jeden ekran zamiast dwóch, decyzja 7)
        const intro = lesson.steps.find(s => s.type === "intro");
        const lead = x((intro?.data as { text?: LText } | undefined)?.text);
        const hinweis = ohneEine(x(data.lead as LText));
        return <>
            <div className="blatt l-karte">
                <h1>{x(data.title)}</h1>
                {lead && <p className="lead">{lead}</p>}
                <dl className="p-fakten">
                    <div><dd>{count}</dd><dt>{T("Fragen")}</dt></div>
                    <div><dd>{minutes}</dd><dt>{T("Minuten")}</dt></div>
                    <div><dd>{pass} %</dd><dt>{T("zum Bestehen")}</dt></div>
                </dl>
                <ul className="p-regeln">
                    <li>{T("Während der Prüfung siehst du nicht, ob eine Antwort richtig ist.")}</li>
                    <li>{T("Du kannst zurückblättern und Antworten ändern, bis du abgibst.")}</li>
                    <li>{T("Danach siehst du dein Ergebnis und wie viele Fragen du in jedem Modul richtig hattest.")}</li>
                    <li>{T("Bei jedem Versuch werden die Fragen neu ausgelost.")}</li>
                </ul>
                <p className="l-quelle">{[hinweis, t("tuIntro3")].filter(Boolean).join(" ")}</p>
            </div>
            <Bar back={{ label: t("toTests"), onClick: () => nav(links.tests) }} next={{ label: T("Prüfung starten"), onClick: start }} />
        </>;
    }

    if (st.done) {
        const topics: { name: string; r: number; n: number }[] = [];
        [...st.order].sort((a, b) => a - b).forEach(k => { const name = x(items[k].topic); let tp = topics.find(z => z.name === name); if (!tp) topics.push(tp = { name, r: 0, n: 0 }); tp.n++; if (isRight(items[k], st.ans[k])) tp.r++; });
        return <>
            <div className={`p-ergebnis neu ${ok ? "gut" : "schlecht"}`} role="status">
                <h1 className="nur-leser" tabIndex={-1}>{t("examResultH")}</h1>
                <span className="zahl">{pct} %</span>
                <strong className="wort">{ok ? IC.haken : IC.kreuz}{T(ok ? "Bestanden" : "Nicht bestanden")}</strong>
                <p>{T("{r} von {n} Fragen richtig, nötig sind {p} %.", { r: right, n: total, p: pass })}</p>
            </div>
            {ok && praxis && (
                <div className="blatt p-weiter">
                    <img src="/img/start/echt-praxis-rueckblick-640.webp" alt={t("praxisAlt")} width={640} height={480} loading="lazy" />
                    <div><h2>{t("praxisT")}</h2><p>{t("praxisTxt")}</p><Link className="knopf knopf-signal" to={`${links.account}#kurse`}>{t("praxisBtn")}</Link></div>
                </div>
            )}
            <div className="blatt l-karte">
                <h2>{T("Ergebnis nach Modul")}</h2>
                <ul className="p-module neu">{topics.map(tp => (
                    <li key={tp.name}><span>{tp.name}</span><em>{t("nOfRight", { a: tp.r, b: tp.n })}</em>
                        <div className="l-balken" aria-hidden="true"><i className="gut" style={{ width: `${tp.r / tp.n * 100}%` }} /><i className="schlecht" style={{ width: `${(tp.n - tp.r) / tp.n * 100}%`, opacity: .28 }} /></div>
                    </li>
                ))}</ul>
                {!ok && <p>{T("Lies die Module, in denen du schwach warst, noch einmal, bevor du die Prüfung wiederholst.")}</p>}
            </div>
            {ok && <p><button type="button" className="knopf knopf-text" onClick={start}>{T("Prüfung wiederholen")}</button></p>}
            {ok
                ? <Bar back={ausTests ? false : { label: t("toTests"), onClick: () => nav(links.tests) }} next={{ label: last ? finishLabel ?? t("next") : t("next"), onClick: next }} />
                : <Bar back={{ label: t("toTests"), onClick: () => nav(links.tests) }} next={{ label: T("Prüfung wiederholen"), onClick: start, arrow: false }} />}
        </>;
    }

    const k = st.order[st.i], it = items[k], n = st.order.length;
    const answered = st.order.filter(j => isAnswered(items[j], st.ans[j])).length;
    const go = (d: number) => { setSt(s => ({ ...s, i: s.i + d, back: d < 0 })); window.scrollTo(0, 0); };
    const lastQ = st.i === n - 1;
    return <>
        <div className="p-kopf">
            <div className="links"><h1>{x(data.title)}</h1><span className="l-klein">{T("Frage {i} von {n}", { i: st.i + 1, n })} · {t("answeredN", { n: answered })}</span></div>
            <button type="button" className="knopf knopf-text p-raus" onClick={() => leave(exit.to)}>{t("examLeave")}</button>
            <span className={`p-uhr${left < 300 ? " knapp" : ""}`} role="timer" aria-label={T("Restzeit")}>{IC.uhr}{zwei(Math.floor(left / 60))}:{zwei(left % 60)}{left < 300 && <span className="nur-leser"> {t("lessTime")}</span>}</span>
        </div>
        <div className="l-spur" aria-hidden="true">{st.order.map((j, q) => <i key={j} data-s={q === st.i ? "jetzt" : isAnswered(items[j], st.ans[j]) ? "fertig" : undefined} />)}</div>
        <article key={k} className={`blatt l-karte ${st.back ? "rein-z" : "rein"}`}>
            <h2 className="l-frage">{x(it.q)}</h2>
            <p className="l-kennung">{x(it.topic)}</p>
            <AnswerInput key={k} it={it} value={st.ans[k]} seed={`${st.started}|${k}`} onChange={a => setSt(s => { const ans = { ...s.ans }; if (a === undefined) delete ans[k]; else ans[k] = a; return { ...s, ans }; })} />
            {lastQ && answered < n && <p className="l-urteil warn" role="status">{T("Noch {n} Fragen ohne Antwort.", { n: n - answered })}</p>}
        </article>
        <Bar back={{ label: t("back"), onClick: () => go(-1), hidden: st.i === 0 }}
            next={lastQ ? { label: T("Abgeben"), onClick: () => { setSt(s => ({ ...s, done: true })); window.scrollTo(0, 0); }, arrow: false } : { label: T("Nächste Frage"), onClick: () => go(1) }} />
    </>;
}
