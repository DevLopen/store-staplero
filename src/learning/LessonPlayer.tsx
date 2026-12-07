import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Lang, Lesson, LText, Step, tx } from "./types";
import { ui, UIKey } from "./ui";
import { StepView } from "./steps";
import { TutorConfig, TutorHelpRow, TutorIntro, tutorIntroSeen, TutorPanel, TutorPop, TutorRequest } from "./Tutor";
import { IC, useShellClass, ZurueckLink } from "./LearnShell";
import { useLeaveGuard } from "./LeaveGuard";
import "./player.css";

/** Werdykt po odpowiedzi (dawniej panel od dołu): teraz w treści pod odpowiedziami (decyzja 8 z PROJEKT-LERNEN.md). */
export interface SheetSpec {
    kind: "ok" | "no" | "neu";
    title: string;
    sub?: string;
    body: ReactNode;
    button: string;
    onButton?: () => void;              // domyślnie: zamknij werdykt
}

interface PlayerCtx {
    lang: Lang;
    t: (k: UIKey, vars?: Record<string, string | number>) => string;
    x: (t: LText | undefined) => string;
    /** pozycja bieżącego kroku wśród widocznych kroków (kroki wideo bez nagrania są pominięte) */
    stepIndex: number;
    stepCount: number;
    next: () => void;
    back: () => void;
    openSheet: (s: SheetSpec) => void;
    closeSheet: () => void;
    actionsEl: HTMLElement | null;
    /** Test modułu: ocena po stronie serwera (bez niej, np. w podglądzie, liczy się lokalnie). */
    onCheck?: (answers: number[]) => Promise<CheckResult>;
    /** Stan kroku, który przetrwa przejście dalej i powrót (np. udzielone odpowiedzi).
     *  `shared` = klucz wspólny dla kilku kroków (np. samoocena czytana później przez profil). */
    useStepState: <T>(init: T, shared?: string) => [T, (v: T | ((p: T) => T)) => void];
    /** cały temat (np. egzamin czyta tekst wstępu z kroku przed sobą) */
    lesson: Lesson;
    /** nazwa modułu (nagłówek „Modul-Check …”) */
    chapterTitle?: string;
    /** dokąd prowadzi „Zurück zu den Tests / Kursübersicht” w testach */
    links: { tests: string; overview: string; account: string };
    /** czy kursant ma zarezerwowany termin praktyki (karta „Jetzt kommt die Praxis” po zdanym egzaminie) */
    praxisTermin?: () => Promise<boolean>;
    /** wyjście z testu: „Zur Kursübersicht” albo „Zurück zu den Tests”, zależnie skąd kursant przyszedł */
    exit: { label: string; to: string };
    /** test trwa i odpowiedzi przepadną przy wyjściu: włącza okno potwierdzenia */
    setGuard: (on: boolean) => void;
    /** wyjście z przycisku testu (z oknem, gdy test trwa) */
    leave: (to: string | (() => void)) => void;
}
const Ctx = createContext<PlayerCtx | null>(null);
export const usePlayer = () => {
    const c = useContext(Ctx);
    if (!c) throw new Error("usePlayer outside LessonPlayer");
    return c;
};

/** Kroki pokazywane kursantowi: wideo bez nagrania jest ukryte (notatka produkcyjna tylko w edytorze i w podglądzie admina). */
export const isHiddenStep = (s: Step, draft?: boolean) => !draft && s.type === "video" && !(s.data as { url?: string })?.url;
/** Test modułu albo egzamin końcowy: własny układ bez spisu treści i bez pomocy. */
export const isExamStep = (s?: Step) => !!s && s.type === "sim" && (s.data as { sim?: string })?.sim === "final";
export const isTestStep = (s?: Step) => !!s && ((s.type === "choice" && !!(s.data as { gate?: boolean })?.gate) || (s.type === "sim" && (s.data as { sim?: string })?.sim === "final"));

/* ── dolny pasek: na telefonie stale przy kciuku, na komputerze pod kartą i przyklejony do dołu okna ── */
export interface BarBtn { label: string; onClick?: () => void; disabled?: boolean; hidden?: boolean; arrow?: boolean }
/** Pasek akcji: „Zurück”, podpowiedź, główny przycisk (Signal). */
export function Bar({ back, next, tipp }: { back?: BarBtn | false; next?: BarBtn; tipp?: string }) {
    const { actionsEl } = usePlayer();
    if (!actionsEl) return null;
    return createPortal(<>
        {back !== false && (
            <button className="knopf knopf-rand l-zurueck-knopf" type="button" onClick={back?.onClick} disabled={back?.disabled}
                aria-label={back?.label} style={!back || back.hidden ? { visibility: "hidden" } : undefined} tabIndex={!back || back.hidden ? -1 : undefined} aria-hidden={!back || back.hidden ? true : undefined}>
                {IC.links}<span className="wortlaut">{back?.label}</span>
            </button>
        )}
        <span className="tipp" id="l-tipp">{tipp ?? ""}</span>
        {next && (
            <button className="knopf knopf-signal knopf-gross" type="button" onClick={next.onClick} disabled={next.disabled} aria-describedby={next.disabled && tipp ? "l-tipp" : undefined}>
                {next.label}{next.arrow === false ? null : IC.rechts}
            </button>
        )}
    </>, actionsEl);
}

/** Dodatkowe przyciski kroku (np. „Kurve fahren” w symulacji) obok „Zurück” i „Weiter”. */
export function Actions({ children, hint }: { children: ReactNode; hint?: string }) {
    const { actionsEl } = usePlayer();
    const frei = actionsEl?.parentElement?.querySelector<HTMLElement>(".l-frei-slot") ?? null;
    if (!frei) return null;
    return createPortal(<div className="l-frei">{children}{hint ? <p className="gate-hint">{hint}</p> : null}</div>, frei);
}

/** Standardowa nawigacja: Zurück + Weiter (Weiter można wyłączyć z widoczną podpowiedzią). */
export function Nav({ label, disabled, hint, onNext }: { label?: string; disabled?: boolean; hint?: string; onNext?: () => void }) {
    const { t, next, back, stepIndex } = usePlayer();
    return <Bar back={{ label: t("back"), onClick: back, hidden: stepIndex === 0 }} next={{ label: label ?? t("next"), onClick: onNext ?? next, disabled }} tipp={disabled ? hint : undefined} />;
}

export interface CheckResult { score: number; total: number; need: number; passed: boolean }
interface Props {
    onCheck?: (answers: number[]) => Promise<CheckResult>;
    lesson: Lesson;
    lang: Lang;
    title?: string;                     // nagłówek nad paskiem kroków, domyślnie tytuł tematu
    startStep?: number;
    onStep?: (i: number) => void;       // zapis postępu (indeks kroku w temacie)
    onFinish?: () => void;              // ostatni krok: „Weiter” na końcu tematu
    finishLabel?: string;
    /** Lernhilfe (wyjaśnienia w lekcji); bez niej, np. w podglądzie bez kursu, nie ma przycisków pomocy. */
    tutor?: TutorConfig;
    /** spis treści kursu (lista modułów); `close` chowa go na telefonie po wyborze tematu */
    sidebar?: (close: () => void) => ReactNode;
    sidebarHead?: ReactNode;
    chapterTitle?: string;
    links: { tests: string; overview: string; account: string };
    draft?: boolean;
    praxisTermin?: () => Promise<boolean>;
    exit: { label: string; to: string };
}

export default function LessonPlayer({ lesson, lang, title, startStep = 0, onStep, onFinish, finishLabel, onCheck, tutor, sidebar, sidebarHead, chapterTitle, links, draft, praxisTermin, exit }: Props) {
    const steps = lesson.steps;
    const shown = steps.map((s, i) => (isHiddenStep(s, draft) ? -1 : i)).filter(i => i >= 0);
    const firstShown = (from: number) => shown.find(i => i >= from) ?? shown[shown.length - 1] ?? 0;
    const [step, setStep] = useState(() => firstShown(Math.min(Math.max(0, startStep), Math.max(0, steps.length - 1))));
    const [dir, setDir] = useState(1);
    const [sheet, setSheet] = useState<SheetSpec | null>(null);
    const [sheetOpen, setSheetOpen] = useState(false);
    const [actionsEl, setActionsEl] = useState<HTMLElement | null>(null);
    const [sheetEl, setSheetEl] = useState<HTMLElement | null>(null);
    const buehneRef = useRef<HTMLDivElement>(null);
    const karteRef = useRef<HTMLElement>(null);
    const urteilRef = useRef<HTMLDivElement>(null);
    const store = useRef(new Map<string, unknown>());
    const [, force] = useState(0);
    const [tutorReq, setTutorReq] = useState<TutorRequest | null>(null);
    const [tutorOpen, setTutorOpen] = useState(false);
    const [introOpen, setIntroOpen] = useState(false);
    const [inhaltOffen, setInhaltOffen] = useState(false);
    const setShell = useShellClass();
    const moved = useRef(false);
    const lastFocus = useRef<HTMLElement | null>(null);

    const pos = Math.max(0, shown.indexOf(step));
    const [guard, setGuard] = useState(false);
    const examNow = isExamStep(steps[step]);
    const minuten = Number((steps[step]?.data as { minutes?: number })?.minutes ?? 45);
    const { dialog: leaveDialog, leave } = useLeaveGuard(guard, examNow
        ? { title: ui("leaveExamT", lang), text: ui("leaveExam", lang, { m: minuten }), stay: ui("backToExam", lang), leave: ui("examLeave", lang) }
        : { title: ui("leaveCheckT", lang), text: ui("leaveCheck", lang), stay: ui("backToTest", lang), leave: ui("leave", lang) });
    const closeSheet = useCallback(() => setSheetOpen(false), []);
    const go = useCallback((n: number) => {
        setSheetOpen(false);
        if (n < 0) return;
        if (n >= steps.length) { onFinish?.(); return; }
        setDir(n >= step ? 1 : -1);
        moved.current = true;
        setStep(n);
    }, [steps.length, step, onFinish]);
    const nextIdx = () => { const k = shown.indexOf(step); return k < shown.length - 1 ? shown[k + 1] : steps.length; };
    const prevIdx = () => { const k = shown.indexOf(step); return k > 0 ? shown[k - 1] : -1; };

    useEffect(() => {
        onStep?.(step);
        if (!moved.current) return;
        window.scrollTo(0, 0);
        // fokus na nagłówek nowego kroku (czytnik ekranu zaczyna od tytułu), bez przewijania
        const h = karteRef.current?.querySelector<HTMLElement>("h1, h2, .l-frage");
        if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }
    }, [step]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => {
        const k = (e: KeyboardEvent) => {
            if ((e.target as HTMLElement).matches("input, textarea, select")) return;
            if (e.key === "Escape") { setSheetOpen(false); setTutorOpen(false); setInhaltOffen(false); lastFocus.current?.focus(); }
            if (e.key === "ArrowLeft") { const p = prevIdx(); if (p >= 0 && !isTestStep(steps[step])) go(p); }
        };
        addEventListener("keydown", k);
        return () => removeEventListener("keydown", k);
    }); // eslint-disable-line react-hooks/exhaustive-deps
    // werdykt w treści: przewiń do niego i daj fokus przyciskowi „Weiter”
    useEffect(() => {
        if (!sheetOpen) return;
        urteilRef.current?.scrollIntoView?.({ block: "nearest" });
        sheetEl?.querySelector<HTMLButtonElement>(".knopf-signal")?.focus({ preventScroll: true });
    }, [sheetOpen, sheetEl]);

    const current = steps[step];
    const ctx: PlayerCtx = {
        lang,
        t: (k, v) => ui(k, lang, v),
        x: t => tx(t, lang),
        stepIndex: pos,
        stepCount: shown.length,
        next: () => go(nextIdx()),
        back: () => go(prevIdx()),
        openSheet: s => { setSheet(s); setSheetOpen(true); },
        closeSheet,
        actionsEl,
        onCheck,
        useStepState: <T,>(init: T, shared?: string) => {
            const key = shared ? `shared:${shared}` : current?.id ?? "-";
            if (!store.current.has(key)) store.current.set(key, init);
            const set = (v: T | ((p: T) => T)) => {
                const prev = store.current.get(key) as T;
                store.current.set(key, typeof v === "function" ? (v as (p: T) => T)(prev) : v);
                force(n => n + 1);
            };
            return [store.current.get(key) as T, set];
        },
        lesson, chapterTitle, links, praxisTermin, exit, setGuard, leave,
    };
    const last = nextIdx() >= steps.length;
    // test modułu i egzamin: bez pomocy (serwer i tak odmówi) i bez spisu treści
    const testStep = isTestStep(current);
    // egzamin w trybie skupienia (bez spisu treści); test modułu w układzie lekcji ze spisem „Kursinhalt”
    const examStep = isExamStep(current);
    const helpOn = !!tutor && !!current && !testStep;
    useEffect(() => { if (testStep) setTutorOpen(false); }, [testStep]);
    // przy pierwszej lekcji z pomocą (nie w teście) jednorazowo pokaż, że taka funkcja jest
    useEffect(() => { if (helpOn && !tutorIntroSeen()) setIntroOpen(true); }, [helpOn]);
    useEffect(() => {
        setShell([examStep || !sidebar ? "ohne-inhalt" : "", tutorOpen ? "hilfe-offen" : "", inhaltOffen ? "inhalt-offen" : ""].join(" "));
        return () => setShell("");
    }, [examStep, tutorOpen, inhaltOffen, sidebar, setShell]);
    const cardTitle = () => tx((current?.data as { title?: LText })?.title, lang) || tx(lesson.title, lang);
    const askTutor = (selection?: string) => {
        if (!current) return;
        lastFocus.current = document.activeElement as HTMLElement;
        setTutorReq(r => ({ n: (r?.n ?? 0) + 1, stepId: current.id, selection, cardTitle: cardTitle() }));
        setTutorOpen(true);
    };
    const closePanels = () => { setTutorOpen(false); setInhaltOffen(false); lastFocus.current?.focus(); };

    const urteil = sheet && sheetOpen && (
        <div ref={urteilRef} className={`l-urteil neu ${sheet.kind === "ok" ? "gut" : sheet.kind === "no" ? "schlecht" : ""}`} role="status">
            <strong className="kopfzeile">{sheet.kind === "ok" ? IC.haken : sheet.kind === "no" ? IC.kreuz : null}{sheet.title}</strong>
            {sheet.sub && <span className="l-klein">{sheet.sub}</span>}
            <div className="l-urteil-text">{sheet.body}</div>
        </div>
    );
    const aktion = (
        <div className="l-aktion">
            <div className="l-aktion-innen">
                {sidebar && !examStep && (
                    <button className="knopf knopf-rand inhalt-knopf" type="button" aria-label={ui("contentsOpen", lang)} aria-expanded={inhaltOffen} aria-controls="kursinhalt"
                        onClick={e => { lastFocus.current = e.currentTarget; setInhaltOffen(true); }}>{IC.liste}</button>
                )}
                <div className="l-slot l-frei-slot" hidden={sheetOpen} />
                <div className="l-slot" ref={setActionsEl} hidden={sheetOpen} />
                <div className="l-slot" ref={setSheetEl} hidden={!sheetOpen} />
            </div>
        </div>
    );
    const sheetBar = sheet && sheetOpen && sheetEl && createPortal(<>
        <button className="knopf knopf-rand l-zurueck-knopf" type="button" onClick={() => go(prevIdx())} aria-label={ui("back", lang)}
            style={pos === 0 ? { visibility: "hidden" } : undefined} tabIndex={pos === 0 ? -1 : undefined} aria-hidden={pos === 0 ? true : undefined}>{IC.links}<span className="wortlaut">{ui("back", lang)}</span></button>
        <span className="tipp" />
        <button className="knopf knopf-signal knopf-gross" type="button" onClick={sheet.onButton ?? closeSheet}>{sheet.button}{IC.rechts}</button>
    </>, sheetEl);

    if (examStep && current) {
        return <Ctx.Provider value={ctx}>
            <main id="inhalt" className="kasse2 konto bereich lern" lang={lang}>
                <ZurueckLink to={exit.to}>{exit.label}</ZurueckLink>
                <div className="p-seite lp" ref={el => { (karteRef as { current: HTMLElement | null }).current = el; }}>
                    <StepView key={current.id} step={current} last={last} finishLabel={finishLabel} />
                </div>
                {aktion}
            </main>
            {leaveDialog}
        </Ctx.Provider>;
    }

    return (
        <Ctx.Provider value={ctx}>
            <main id="inhalt" className="lern" lang={lang}>
                {sidebar && (
                    <aside className="l-inhalt" id="kursinhalt" aria-label={ui("contents", lang)}>
                        <button className="l-x l-inhalt-zu" type="button" aria-label={ui("contentsClose", lang)} onClick={closePanels}>{IC.kreuz}</button>
                        {sidebarHead}
                        {sidebar(() => setInhaltOffen(false))}
                    </aside>
                )}
                <div className="l-buehne" ref={buehneRef} style={{ position: "relative" }}>
                    {testStep && current ? (
                        // test modułu: własny nagłówek, pas pytań i karta (GateCheck), obok spis „Kursinhalt”
                        <div className="p-seite p-im-kurs lp" ref={el => { (karteRef as { current: HTMLElement | null }).current = el; }}>
                            <StepView key={current.id} step={current} last={last} finishLabel={finishLabel} />
                        </div>
                    ) : <>
                        <div className="l-stufe">
                            <div className="l-stufe-zeile"><h1>{title ?? tx(lesson.title, lang)}</h1><span>{ui("stepOf", lang, { a: pos + 1, b: shown.length })}</span></div>
                            <div className="l-spur" role="progressbar" aria-label={ui("topicProgress", lang)} aria-valuemin={1} aria-valuemax={shown.length} aria-valuenow={pos + 1} aria-valuetext={ui("stepOf", lang, { a: pos + 1, b: shown.length })}>
                                {shown.map((i, k) => <i key={steps[i].id} data-s={k < pos ? "fertig" : k === pos ? "jetzt" : undefined} />)}
                            </div>
                        </div>
                        {current && (
                            <article key={current.id} ref={karteRef} className={`blatt l-karte lp ${moved.current ? (dir < 0 ? "rein-z" : "rein") : ""}`}>
                                <StepView step={current} last={last} finishLabel={finishLabel} />
                                {urteil}
                                {helpOn && <TutorHelpRow lang={lang} onAsk={() => askTutor()} />}
                            </article>
                        )}
                    </>}
                    {tutor && <TutorPop screenRef={buehneRef} enabled={helpOn} lang={lang} onExplain={askTutor} />}
                    {aktion}
                </div>
                {tutor && <TutorPanel cfg={tutor} lang={lang} request={tutorReq} open={tutorOpen} onClose={closePanels} />}
                <div className="l-schleier" onClick={closePanels} />
                {tutor && introOpen && <TutorIntro lang={lang} onClose={() => setIntroOpen(false)} />}
            </main>
            {sheetBar}
            {leaveDialog}
        </Ctx.Provider>
    );
}
