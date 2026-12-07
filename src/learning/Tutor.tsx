/**
 * Lernhilfe w lekcji: kursant zaznacza fragment karty („Nicht verstanden? Erklären”) albo pyta o całą kartę.
 * Odpowiedź przychodzi z POST /explain (model widzi tylko tę lekcję). Na desktopie panel stoi obok lekcji,
 * na telefonie wysuwa się od dołu. W krokach testu nie ma ani przycisku, ani zaznaczania (blokada też na serwerze).
 */
import { FormEvent, Fragment, ReactNode, RefObject, useEffect, useRef, useState } from "react";
import { explainStep, TutorAnswer, tutorCheck } from "./api";
import { Lang } from "./types";
import { ui, UIKey } from "./ui";

export interface TutorConfig { courseId: string; lessonId: string; draft?: boolean; left: number; limit: number }
/** Prośba o wyjaśnienie: `n` rośnie przy każdym kliknięciu, więc ten sam fragment można otworzyć ponownie. */
export interface TutorRequest { n: number; stepId: string; selection?: string; cardTitle?: string }

const Ic = ({ d, children }: { d?: string; children?: ReactNode }) => <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">{d ? <path d={d} /> : children}</svg>;

/** **pogrubienie** z odpowiedzi modelu, reszta jako zwykły tekst (bez HTML). */
const rich = (s: string) => s.split(/\*\*(.+?)\*\*/g).map((p, i) => i % 2 ? <b key={i}>{p}</b> : <Fragment key={i}>{p.replace(/\*\*/g, "")}</Fragment>);

/* ── przycisk przy zaznaczonym tekście ── */
export function TutorPop({ screenRef, enabled, lang, onExplain }: { screenRef: RefObject<HTMLDivElement>; enabled: boolean; lang: Lang; onExplain: (text: string) => void }) {
    const [pos, setPos] = useState<{ x: number; y: number; below: boolean; text: string } | null>(null);
    useEffect(() => {
        if (!enabled) { setPos(null); return; }
        const coarse = matchMedia("(pointer: coarse)").matches;
        let raf = 0;
        const update = () => {
            cancelAnimationFrame(raf);
            raf = requestAnimationFrame(() => {
                const el = screenRef.current, s = getSelection();
                const text = s?.toString().replace(/\s+/g, " ").trim() ?? "";
                if (!el || !s || !s.rangeCount || text.length < 3 || !el.contains(s.anchorNode) || (s.anchorNode as Element)?.parentElement?.closest("input, textarea, button")) { setPos(null); return; }
                const r = s.getRangeAt(0).getBoundingClientRect(), box = el.getBoundingClientRect();
                const x = Math.min(Math.max(r.left + r.width / 2 - box.left, 130), box.width - 130);
                // na telefonie systemowe menu zaznaczenia jest nad tekstem, więc przycisk idzie pod spód
                setPos({ x, y: (coarse ? r.bottom : r.top) - box.top + el.scrollTop, below: coarse, text: text.slice(0, 600) });
            });
        };
        document.addEventListener("selectionchange", update);
        return () => { document.removeEventListener("selectionchange", update); cancelAnimationFrame(raf); };
    }, [enabled, screenRef]);
    if (!pos) return null;
    return <div className={`l-markiert ${pos.below ? "unten" : ""}`} style={{ left: pos.x, top: pos.y }}>
        <button type="button" className="knopf knopf-dunkel"
            onMouseDown={e => e.preventDefault()}
            onClick={() => { const t = pos.text; setPos(null); getSelection()?.removeAllRanges(); onExplain(t); }}>
            {ui("tutorExplain", lang)}
        </button>
    </div>;
}

/* ── wiersz pod kartą ── */
export function TutorHelpRow({ lang, onAsk }: { lang: Lang; onAsk: () => void }) {
    return <div className="l-hilfe-zeile">
        <p><strong>{ui("tutorHint", lang)}</strong> {ui("tutorHintB", lang)}</p>
        <button type="button" className="knopf knopf-rand" onClick={onAsk}>{ui("tutorCard", lang)}</button>
    </div>;
}

/* ── panel rozmowy ── */
type Item =
    | { k: "quote"; label: string; text: string }
    | { k: "intro" }
    | { k: "me"; text: string }
    | { k: "ans"; a: TutorAnswer; ask: string }
    | { k: "err"; text: string };

export function TutorPanel({ cfg, lang, request, open, onClose }: { cfg: TutorConfig; lang: Lang; request: TutorRequest | null; open: boolean; onClose: () => void }) {
    const t = (k: UIKey, v?: Record<string, string | number>) => ui(k, lang, v);
    const [items, setItems] = useState<Item[]>([]);
    const [busy, setBusy] = useState(false);
    const [left, setLeft] = useState(cfg.left);
    const [input, setInput] = useState("");
    const bodyRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const reqRef = useRef<TutorRequest | null>(null);
    const [checks, setChecks] = useState<Record<string, number>>({});

    useEffect(() => setLeft(cfg.left), [cfg.left]);
    useEffect(() => { bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight, behavior: "smooth" }); }, [items, busy, checks]);

    const send = async (question: string, base: Item[], selection?: string) => {
        if (busy) return;
        const r = reqRef.current;
        if (!r) return;
        const history = base.flatMap(it => it.k === "ans" ? [{ q: it.ask, a: [...it.a.paragraphs, it.a.example].filter(Boolean).join(" ") }] : []);
        setBusy(true);
        try {
            const a = await explainStep(cfg.courseId, cfg.lessonId, { stepId: r.stepId, lang, selection: r.selection, question: question || undefined, history }, cfg.draft);
            setLeft(a.left);
            setItems(cur => [...cur, { k: "ans", a, ask: question || selection || r.cardTitle || "" }]);
        } catch (e) {
            const body = (e as { body?: { limit?: boolean; burst?: boolean; testLocked?: boolean; message?: string } }).body;
            if (body?.limit) setLeft(0);
            setItems(cur => [...cur, { k: "err", text: body?.limit ? t("tutorLimit") : body?.burst ? t("tutorBurst") : body?.testLocked ? body.message ?? t("tutorError") : t("tutorError") }]);
        } finally { setBusy(false); }
    };

    // nowa prośba = nowa rozmowa
    useEffect(() => {
        if (!request || request.n === reqRef.current?.n) return;
        reqRef.current = request;
        setChecks({});
        if (request.selection) {
            const base: Item[] = [{ k: "quote", label: t("tutorMarked"), text: request.selection }];
            setItems(base);
            if (left > 0) send("", base, request.selection); else setItems([...base, { k: "err", text: t("tutorLimit") }]);
        } else {
            setItems([{ k: "quote", label: t("tutorCardLb"), text: request.cardTitle || "" }, { k: "intro" }]);
            setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 350);
        }
    }, [request]); // eslint-disable-line react-hooks/exhaustive-deps

    const ask = (q: string) => {
        const text = q.trim().slice(0, 400);
        if (!text || busy || left <= 0) return;
        const base = items.filter(it => it.k !== "intro");
        const next: Item[] = [...base, { k: "me", text }];
        setItems(next);
        send(text, next);
    };
    const submit = (e: FormEvent) => { e.preventDefault(); ask(input); setInput(""); };

    const lastAns = [...items].reverse().find(it => it.k === "ans") as Extract<Item, { k: "ans" }> | undefined;
    const intro = items.some(it => it.k === "intro");

    return <aside className="l-hilfe" aria-label={t("tutorTitle")} hidden={!open}>
        <div className="l-hilfe-kopf">
            <div><b>{t("tutorTitle")}</b><span>{t("tutorSub")}</span></div>
            <button type="button" className="l-x" aria-label={t("tutorClose")} onClick={onClose}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
        </div>
        <div className="l-hilfe-inhalt" ref={bodyRef} aria-live="polite">
            {items.map((it, i) => {
                if (it.k === "quote") return <div key={i} className="l-hilfe-zitat"><small>{it.label}</small><span>{it.label === t("tutorMarked") ? `„${it.text}“` : it.text}</span></div>;
                if (it.k === "intro") return <p key={i}>{t("tutorWhat")}</p>;
                if (it.k === "me") return <p key={i} className="l-hilfe-ich">{it.text}</p>;
                if (it.k === "err") return <p key={i} className="l-fehler" role="alert">{it.text}</p>;
                const a = it.a, picked = checks[a.id];
                return <div key={i} className="l-hilfe-antwort">
                    {a.paragraphs.map((p, j) => <p key={j}>{rich(p)}</p>)}
                    {a.example && <div className="l-hilfe-beispiel"><b>{t("tutorEx")}</b><span>{rich(a.example)}</span></div>}
                    {a.check && <div className="l-hilfe-check">
                        <p><b>{t("tutorCheck")}:</b> {a.check.q}</p>
                        <div className="l-opts" role="radiogroup" aria-label={t("tutorCheck")}>{a.check.options.map((o, j) => {
                            const cls = picked === undefined ? "" : j === a.check!.correct ? " richtig" : j === picked ? " falsch" : "";
                            return <button key={j} type="button" role="radio" aria-checked={picked === j} disabled={picked !== undefined} className={`l-opt${cls}`}
                                onClick={() => { setChecks(c => ({ ...c, [a.id]: j })); if (!cfg.draft) tutorCheck(cfg.courseId, a.id, j === a.check!.correct); }}>
                                <span className="mk">{cls === " falsch" ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg> : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>}</span>
                                <span>{o}</span>{cls && <span className="wort">{t(cls === " richtig" ? "wRight" : "wWrong")}</span>}
                            </button>;
                        })}</div>
                        {picked !== undefined && <div className={`l-urteil ${picked === a.check.correct ? "gut" : "schlecht"}`}><strong className="kopfzeile">{t(picked === a.check.correct ? "right" : "wrong")}</strong><span>{a.check.why}</span></div>}
                    </div>}
                </div>;
            })}
            {busy && <p className="l-klein" role="status">{t("tutorWait")}</p>}
            {!busy && left > 0 && (intro || lastAns?.a.followups.length) ? <div className="l-vorschlaege">
                {(intro ? [t("tutorS1"), t("tutorS2"), t("tutorS3")] : lastAns!.a.followups).map(c => <button key={c} className="chip-knopf" type="button" onClick={() => ask(c)}>{c}</button>)}
            </div> : null}
        </div>
        <div className="l-hilfe-fuss">
            <form onSubmit={submit}>
                <input ref={inputRef} value={input} onChange={e => setInput(e.target.value)} maxLength={400} aria-label={t("tutorField")} placeholder={left > 0 ? t("tutorAsk") : t("tutorLimit")} disabled={left <= 0} autoComplete="off" />
                <button type="submit" className="knopf knopf-dunkel" disabled={!input.trim() || busy || left <= 0}>{t("tutorSend")}</button>
            </form>
            <p className="l-klein">{t("tutorLeft", { n: left })}. {t("tutorNote")}</p>
        </div>
    </aside>;
}

/* ── jednorazowe przedstawienie funkcji (pierwsza otwarta lekcja kursanta na tym urządzeniu) ── */
const INTRO_KEY = "lp-tutor-intro-seen";
export const tutorIntroSeen = () => { try { return localStorage.getItem(INTRO_KEY) === "1"; } catch { return true; } };
export function TutorIntro({ lang, onClose }: { lang: Lang; onClose: () => void }) {
    const close = () => { try { localStorage.setItem(INTRO_KEY, "1"); } catch { /* bez pamięci pokaże się jeszcze raz */ } onClose(); };
    return <div className="l-dialog" role="dialog" aria-modal="true" aria-labelledby="tu-intro-t">
        <div>
            <h2 id="tu-intro-t">{ui("tuIntroT", lang)}</h2>
            <ul>
                <li>{ui("tuIntro1", lang)}</li>
                <li>{ui("tuIntro2", lang)}</li>
                <li>{ui("tuIntro3", lang)}</li>
            </ul>
            <button type="button" className="knopf knopf-dunkel" onClick={close} autoFocus>{ui("tuIntroOk", lang)}</button>
        </div>
    </div>;
}
