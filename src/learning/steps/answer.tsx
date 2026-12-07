/**
 * Odpowiedź na pytanie testu (moduł i egzamin): jeden wybór, wielokrotny wybór albo liczba do wpisania.
 * Odpowiedź zawsze jest jedną liczbą całkowitą ≥ 0, żeby serwer oceniał ją tak samo jak dotąd:
 * jeden wybór = indeks odpowiedzi, wielokrotny wybór = maska bitowa wybranych indeksów, liczba = wpisana wartość.
 */
import { permOf } from "../shuffle";
import type { ChoiceItem } from "../types";
import { usePlayer } from "../LessonPlayer";

export const isMulti = (it: ChoiceItem) => Array.isArray(it.correct);
export const isNumeric = (it: ChoiceItem) => !!it.unit;
const maskOf = (ks: number[]) => ks.reduce((m, k) => m | (1 << k), 0);
export function isRight(it: ChoiceItem, a: number | undefined) {
    if (a === undefined || a < 0) return false;
    return Array.isArray(it.correct) ? a === maskOf(it.correct) : a === it.correct;
}
/** Czy można przejść dalej: wielokrotny wybór wymaga zaznaczenia tylu odpowiedzi, ile jest poprawnych. */
export function isAnswered(it: ChoiceItem, a: number | undefined) {
    if (a === undefined || a < 0) return false;
    if (Array.isArray(it.correct)) { let n = 0; for (let m = a; m; m &= m - 1) n++; return n === it.correct.length; }
    return true;
}

/** Odpowiedź w teście (bez podpowiedzi): opcje jak w makiecie (znacznik, tekst), jedna albo kilka, albo liczba. Działa dla 2-4 (i więcej) odpowiedzi. */
export function AnswerInput({ it, value, onChange, seed }: { it: ChoiceItem; value: number | undefined; onChange: (a: number | undefined) => void; seed: string }) {
    const { x, t } = usePlayer();
    const img = it.img && <img className="l-frage-bild" src={it.img} alt="" loading="lazy" />;
    if (isNumeric(it)) return <>
        {img}
        <label className="l-zahl">
            <span>{t("numLabel")}</span>
            <span className="feld">
                <input type="text" inputMode="numeric" autoComplete="off" value={value === undefined ? "" : String(value)}
                    onChange={e => { const d = e.target.value.replace(/\D/g, "").slice(0, 7); onChange(d ? Number(d) : undefined); }} />
                <b>{it.unit}</b>
            </span>
        </label>
    </>;
    const multi = Array.isArray(it.correct);
    const order = permOf(it.options.length, `${it.q.de ?? ""}|${seed}`);
    const zwei = it.options.length === 2 && it.options.map(o => x(o)).join("").length < 44;
    return <>
        {img}
        {multi && <p className="l-klein">{t("pickN", { n: (it.correct as number[]).length })}</p>}
        <div className={`l-opts${zwei ? " zwei" : ""}`} role={multi ? "group" : "radiogroup"} aria-label={t("answers")}>{order.map(j => {
            const on = multi ? !!((value ?? 0) & (1 << j)) : value === j;
            return <button key={j} type="button" role={multi ? "checkbox" : "radio"} aria-checked={on}
                className={`l-opt${multi ? " mehr" : ""}`}
                onClick={() => onChange(multi ? ((value ?? 0) ^ (1 << j)) || undefined : j)}>
                <span className="mk"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></span><span>{x(it.options[j])}</span>
            </button>;
        })}</div>
    </>;
}

/** Tekst podpowiedzi przy wyłączonym „Weiter”: ile zaznaczyć, wpisz liczbę albo wybierz jedną. */
export const answerTip = (it: ChoiceItem, t: (k: "pickNt" | "numTip" | "chooseOne", v?: Record<string, number>) => string) =>
    isNumeric(it) ? t("numTip") : Array.isArray(it.correct) ? t("pickNt", { n: it.correct.length }) : t("chooseOne");
