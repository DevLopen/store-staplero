import { ReactNode, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { permOf } from "../shuffle";
import { ChoiceData, LText, QuestionData, SortData } from "../types";
import { Bar, CheckResult, Nav, usePlayer } from "../LessonPlayer";
import { IC } from "../LearnShell";
import type { StepProps } from ".";
import { CAR_SVG, CHEF, DRIVER, FORKLIFT_SVG, personSVG } from "../sims/people";
import { AnswerInput, answerTip, isAnswered, isRight } from "./answer";
import { StepVisual } from "../visual";

const IL = {
    car: { de: "Auto", en: "Car", pl: "Samochód", uk: "Автомобіль" },
    carOk: { de: "Führerschein vorhanden", en: "Driving licence held", pl: "Ma prawo jazdy", uk: "Водійське посвідчення є" },
    fork: { de: "Gabelstapler", en: "Forklift", pl: "Wózek widłowy", uk: "Вилковий навантажувач" },
    forkQ: { de: "Darfst du ihn damit fahren?", en: "Can you drive it with that?", pl: "Czy z tym dokumentem możesz jeździć wózkiem widłowym?", uk: "Чи можна з цим документом керувати навантажувачем?" },
    emp: { de: "Unternehmer", en: "Employer", pl: "Pracodawca", uk: "Роботодавець" },
    empS: { de: "Chef, Lager- oder Schichtleiter", en: "Boss, warehouse or shift manager", pl: "Szef, kierownik magazynu lub zmiany", uk: "Шеф, керівник складу чи зміни" },
    drv: { de: "Fahrer", en: "Driver", pl: "Operator", uk: "Водій" },
    drvS: { de: "du, mit Staplerschein", en: "you, with a forklift licence", pl: "ty, ze Staplerschein", uk: "ти, зі Staplerschein" },
};
function Illustration({ kind }: { kind: QuestionData["illustration"] }) {
    const { lang } = usePlayer();
    const l = (k: keyof typeof IL) => IL[k][lang];
    if (kind === "car-forklift") return (
        <div className="vs">
            <figure><div dangerouslySetInnerHTML={{ __html: CAR_SVG }} /><figcaption><b>{l("car")}</b><span className="tag-ok"><svg className="ic" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>{l("carOk")}</span></figcaption></figure>
            <figure><div dangerouslySetInnerHTML={{ __html: FORKLIFT_SVG }} /><figcaption><b>{l("fork")}</b><span className="tag-qt"><i>?</i>{l("forkQ")}</span></figcaption></figure>
        </div>
    );
    if (kind === "employer-driver") return (
        <div className="duo">
            <figure><div className="av pic" dangerouslySetInnerHTML={{ __html: personSVG(CHEF) }} /><figcaption><b>{l("emp")}</b><span>{l("empS")}</span></figcaption></figure>
            <figure><div className="av pic" dangerouslySetInnerHTML={{ __html: personSVG(DRIVER) }} /><figcaption><b>{l("drv")}</b><span>{l("drvS")}</span></figcaption></figure>
        </div>
    );
    return null;
}

/** Odpowiedzi w lekcji (jeden wybór, od razu sprawdzane): dobrze i źle zawsze kolorem, znakiem i słowem. */
export function Opts({ labels, order, picked, correct, onPick, zwei }: { labels: string[]; order: number[]; picked: number | null; correct: number; onPick: (k: number) => void; zwei?: boolean }) {
    const { t } = usePlayer();
    return <div className={`l-opts${zwei ? " zwei" : ""}`} role="radiogroup" aria-label={t("answers")}>{order.map(k => {
        const cls = picked === null ? "" : k === correct ? " richtig" : k === picked ? " falsch" : "";
        const wort = picked === null ? "" : k === correct ? t("wRight") : k === picked ? t("wWrong") : "";
        return <button key={k} type="button" className={`l-opt${cls}`} role="radio" aria-checked={picked === k} disabled={picked !== null} onClick={() => onPick(k)}>
            <span className="mk">{cls === " falsch" ? IC.kreuz : IC.haken}</span><span>{labels[k]}</span>{wort && <span className="wort">{wort}</span>}
        </button>;
    })}</div>;
}

/** Werdykt pod odpowiedziami (zielony lub czerwony, znak i słowo). */
export function Urteil({ gut, title, children }: { gut: boolean; title: string; children?: ReactNode }) {
    return <div className={`l-urteil neu ${gut ? "gut" : "schlecht"}`} role="status">
        <strong className="kopfzeile">{gut ? IC.haken : IC.kreuz}{title}</strong>
        {children}
    </div>;
}

/** Pas wyników (Fahrspur): pola dobrze, źle, bieżące, otwarte. */
export function Spur({ count, res, cur }: { count: number; res: boolean[]; cur?: number }) {
    return <div className="l-spur" aria-hidden="true">{Array.from({ length: count }, (_, k) => (
        <i key={k} data-s={k < res.length ? (res[k] ? "gut" : "schlecht") : k === cur ? "jetzt" : undefined} />
    ))}</div>;
}

/** Pytanie na start tematu: wybór, potem wyjaśnienie w treści pod odpowiedziami (decyzja 8). */
export function QuestionStep({ data, last, finishLabel }: StepProps<QuestionData>) {
    const { x, t, useStepState } = usePlayer();
    const [picked, setPicked] = useStepState<number | null>(null);
    const labels = data.options.map(o => x(o));
    const zwei = data.layout !== "list" && labels.length === 2 && labels.join("").length < 44;
    const ok = picked === data.correct;
    return <>
        <h2>{x(data.title)}</h2>
        {data.illustration && <Illustration kind={data.illustration} />}
        {x(data.text) && <p className="l-vorfrage">{x(data.text)}</p>}
        <StepVisual v={data.visual} answered={picked !== null}>
            <Opts labels={labels} order={permOf(data.options.length, `${data.title.de ?? ""}`)} picked={picked} correct={data.correct} onPick={setPicked} zwei={zwei} />
            {picked !== null && (
                <Urteil gut={ok} title={x(ok ? data.resultTitle?.right : data.resultTitle?.wrong) || t(ok ? "right" : "wrong")}>
                    <span className="l-klein">{t("yourAnswer", { a: labels[picked] })}</span>
                    {x(data.quote) && <blockquote>{x(data.quote)}</blockquote>}
                    {x(data.body) && <p>{x(data.body)}</p>}
                    {x(data.src) && <p className="l-quelle">{t("source")}: {x(data.src)}</p>}
                </Urteil>
            )}
        </StepVisual>
        {picked === null ? <Nav disabled hint={t("chooseOne")} /> : <Nav label={last ? finishLabel : x(data.button) || undefined} />}
    </>;
}

interface SeqState { i: number; res: boolean[]; answered: number | null }

function Result({ title, n, total, allRight, someWrong, last, finishLabel, st }: { title: LText; n: number; total: number; allRight: LText; someWrong: LText; last: boolean; finishLabel?: string; st: SeqState }) {
    const { x, t } = usePlayer();
    return <>
        <h2>{x(title)}</h2>
        <div className="l-ergebnis-zahl neu"><b>{t("nOfRight", { a: n, b: total })}</b><span>{t("correctOf")}</span></div>
        <p>{x(n === total ? allRight : someWrong)}</p>
        <Spur count={total} res={st.res} />
        <Nav label={last ? finishLabel : undefined} />
    </>;
}

/** Wspólny przebieg: pytanie po pytaniu, odpowiedź, uzasadnienie, „Nächste”, na końcu wynik. */
function useSeq(count: number) {
    const { useStepState } = usePlayer();
    const [st, setSt] = useStepState<SeqState>({ i: 0, res: [], answered: null });
    const answer = (k: number) => setSt(s => ({ ...s, answered: k }));
    const advance = (correct: number) => setSt(s => ({
        i: s.i < count - 1 ? s.i + 1 : s.i,
        res: [...s.res, s.answered === correct],
        answered: null,
    }));
    return { st, answer, advance, finished: st.res.length === count };
}

/** Przyporządkowanie: zdanie, dwie lub więcej kategorii jako odpowiedzi, werdykt z uzasadnieniem. */
export function SortStep({ data, last, finishLabel }: StepProps<SortData>) {
    const { x, t, back, stepIndex } = usePlayer();
    const { st, answer, advance, finished } = useSeq(data.items.length);
    if (finished) return <Result title={data.title} n={st.res.filter(Boolean).length} total={data.items.length} allRight={data.allRight} someWrong={data.someWrong} last={last} finishLabel={finishLabel} st={st} />;
    const it = data.items[st.i], a = st.answered;
    const labels = data.labels.map(l => x(l));
    return <>
        <h2>{x(data.title)}</h2>
        {x(data.lead) && <p className="l-klein">{x(data.lead)}</p>}
        <p className="l-klein">{t("qOf", { a: st.i + 1, b: data.items.length })}</p>
        <p className="l-frage">{x(it.t)}</p>
        <Opts labels={labels} order={labels.map((_, k) => k)} picked={a} correct={it.a} onPick={answer} zwei={labels.length === 2 && labels.join("").length < 44} />
        {a !== null && <Urteil gut={a === it.a} title={`${t(a === it.a ? "right" : "notQuite")}: ${labels[it.a]}`}><span>{x(it.why)}</span></Urteil>}
        <Spur count={data.items.length} res={st.res} cur={st.i} />
        {a === null
            ? <Nav disabled hint={t("chooseOne")} />
            : <Bar back={{ label: t("back"), onClick: back, hidden: stepIndex === 0 }} next={{ label: t(st.i < data.items.length - 1 ? "nextQ" : "results"), onClick: () => advance(it.a) }} />}
    </>;
}

/** Test modułu (makieta modul-check.html): losowy zestaw z puli przy każdym podejściu, bez podpowiedzi w trakcie, ocena na serwerze,
 *  na końcu tylko wynik (bez listy błędnych pytań, żeby nie uczyć się zestawu na pamięć). */
type GateSt = { attempt: number; seed: string; pick: number[]; i: number; ans: Record<number, number>; res: (CheckResult & { everPassed?: boolean }) | null; back?: boolean };
const randomSeed = () => Math.random().toString(36).slice(2);
function drawGate(n: number, count: number, seed: string) { return permOf(n, `gate|${seed}`).slice(0, Math.min(n, count)); }
function GateCheck({ data, last, finishLabel }: StepProps<ChoiceData>) {
    const { x, t, useStepState, onCheck, next, chapterTitle, links, exit, setGuard, leave } = usePlayer();
    const items = data.items, pass = data.passPercent ?? 80, count = Math.min(items.length, data.count ?? items.length);
    const [seed0] = useState(randomSeed);
    const [st, setSt] = useStepState<GateSt>({ attempt: 0, seed: seed0, pick: drawGate(items.length, count, seed0), i: 0, ans: {}, res: null });
    const [sending, setSending] = useState(false);
    // stan zapisany przed wprowadzeniem losowania nie ma `pick`
    const pick = st.pick?.length === count && st.pick.every(k => k < items.length) ? st.pick : drawGate(items.length, count, st.seed ?? "0");
    const n = pick.length;
    const titel = chapterTitle ? t("gateTitle", { m: chapterTitle }) : x(data.title);
    // odpowiedzi są tylko w pamięci strony (serwer dostaje je przy „Abgeben”): przy wyjściu w trakcie przepadają
    const trwa = !st.res && Object.keys(st.ans).length > 0;
    useEffect(() => { setGuard(trwa); }, [trwa, setGuard]);
    useEffect(() => () => setGuard(false), [setGuard]);
    const raus = <button type="button" className="knopf knopf-text" onClick={() => leave(exit.to)}>{exit.label}</button>;
    const submit = async () => {
        const answers = items.map((_, k) => pick.includes(k) ? (st.ans[k] ?? -1) : -1);
        setSending(true);
        try {
            const res = onCheck ? await onCheck(answers) : (() => { const score = pick.filter(k => isRight(items[k], answers[k])).length, need = Math.ceil(n * pass / 100); return { score, total: n, need, passed: score >= need }; })();
            setSt(s => ({ ...s, res }));
            window.scrollTo(0, 0);
        } finally { setSending(false); }
    };
    const retry = () => { setSt(s => { const seed = randomSeed(); return { attempt: s.attempt + 1, seed, pick: drawGate(items.length, count, seed), i: 0, ans: {}, res: null }; }); window.scrollTo(0, 0); };
    if (st.res) {
        const r = st.res, ok = r.passed || !!r.everPassed;
        return <>
            <div className="p-kopf"><div className="links"><h1 tabIndex={-1}>{titel}</h1></div>{raus}</div>
            <div className={`p-ergebnis neu ${r.passed ? "gut" : "schlecht"}`} role="status">
                <span className="zahl">{t("nOfRight", { a: r.score, b: r.total })}</span>
                <strong className="wort">{r.passed ? IC.haken : IC.kreuz}{t(r.passed ? "passed" : "notPassed")}</strong>
                <p>{r.passed ? t("gateOk") : t("gateNeed", { n: r.need, m: r.total })}</p>
            </div>
            {!r.passed && <div className="blatt l-karte">
                <p>{t("gateNew")}</p>
                <div className="b-knoepfe">
                    <button type="button" className="knopf knopf-dunkel" onClick={retry}>{t("gateRetry")}</button>
                    <Link className="knopf knopf-rand" to={links.overview}>{t("toOverview")}</Link>
                </div>
            </div>}
            <Bar back={false} next={{ label: last ? finishLabel ?? t("next") : t("next"), onClick: next, disabled: !ok }} tipp={ok ? undefined : t("gateHint")} />
        </>;
    }
    const k = pick[st.i], it = items[k];
    const da = isAnswered(it, st.ans[k]);
    const go = (d: number) => { setSt(s => ({ ...s, i: s.i + d, back: d < 0 })); window.scrollTo(0, 0); };
    return <>
        <div className="p-kopf"><div className="links"><h1>{titel}</h1><span className="l-klein">{t("qOf", { a: st.i + 1, b: n })}</span></div>{raus}</div>
        <div className="l-spur" aria-hidden="true">{pick.map((kk, j) => <i key={kk} data-s={j === st.i ? "jetzt" : isAnswered(items[kk], st.ans[kk]) ? "fertig" : undefined} />)}</div>
        <article key={k} className={`blatt l-karte ${st.back ? "rein-z" : "rein"}`}>
            {st.i === 0 && <p className="l-klein">{t("gateLead", { p: pass })}</p>}
            <h2 className="l-frage">{x(it.q)}</h2>
            <AnswerInput key={k} it={it} value={st.ans[k]} seed={st.seed} onChange={a => setSt(s => { const ans = { ...s.ans }; if (a === undefined) delete ans[k]; else ans[k] = a; return { ...s, ans }; })} />
        </article>
        <Bar back={{ label: t("back"), onClick: () => go(-1), hidden: st.i === 0 }}
            next={st.i < n - 1
                ? { label: t("next"), onClick: () => go(1), disabled: !da }
                : { label: t(sending ? "gateSending" : "submit"), onClick: submit, disabled: !da || sending, arrow: false }}
            tipp={da ? undefined : answerTip(it, t)} />
    </>;
}

export function ChoiceStep(props: StepProps<ChoiceData>) {
    if (props.data.gate) return <GateCheck {...props} />;
    return <PlainChoice {...props} />;
}
/** Kurztest w lekcji (makieta lektion.html ?schritt=7): pytanie po pytaniu, od razu werdykt z uzasadnieniem, na końcu wynik. */
function PlainChoice({ data, last, finishLabel }: StepProps<ChoiceData>) {
    const { x, t, back, stepIndex } = usePlayer();
    // ćwiczenia w lekcjach mają zawsze jedną poprawną odpowiedź (pytania wielokrotnego wyboru są tylko w testach)
    const { st, answer, advance, finished } = useSeq(data.items.length);
    if (finished) return <Result title={data.title} n={st.res.filter(Boolean).length} total={data.items.length} allRight={data.allRight} someWrong={data.someWrong} last={last} finishLabel={finishLabel} st={st} />;
    const it = { ...data.items[st.i], correct: data.items[st.i].correct as number }, a = st.answered;
    const labels = it.options.map(o => x(o));
    return <>
        <h2>{x(data.title)}</h2>
        {x(data.lead) && st.i === 0 && a === null && <p className="l-klein">{x(data.lead)}</p>}
        <p className="l-klein">{t("qOf", { a: st.i + 1, b: data.items.length })}</p>
        <p className="l-frage">{x(it.q)}</p>
        {it.img && <img className="l-frage-bild" src={it.img} alt="" loading="lazy" />}
        <Opts labels={labels} order={permOf(it.options.length, `${it.q.de ?? ""}|${st.i}`)} picked={a} correct={it.correct} onPick={answer} />
        {a !== null && <Urteil gut={a === it.correct} title={t(a === it.correct ? "right" : "notQuite")}>{x(it.why) && <span>{x(it.why)}</span>}</Urteil>}
        <Spur count={data.items.length} res={st.res} cur={st.i} />
        {a === null
            ? <Nav disabled hint={t("chooseOne")} />
            : <Bar back={{ label: t("back"), onClick: back, hidden: stepIndex === 0 }} next={{ label: t(st.i < data.items.length - 1 ? "nextQ" : "results"), onClick: () => advance(it.correct) }} />}
    </>;
}
