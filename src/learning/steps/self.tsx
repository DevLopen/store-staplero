import { SelfData } from "../types";
import { Nav, usePlayer } from "../LessonPlayer";
import type { StepProps } from ".";

/** Samoocena 1–5 przy każdym celu. Nie ma złych odpowiedzi, Weiter zawsze aktywne. */
export function SelfStep({ data, last, finishLabel }: StepProps<SelfData>) {
    const { x, t, useStepState } = usePlayer();
    const [rating, setRating] = useStepState<Record<string, number>>({}, "self-ratings");
    return <>
        <h2>{x(data.title)}</h2>
        <p className="l-klein">{x(data.lead)}</p>
        <ul className="l-ziele">{data.goals.map(g => (
            <li key={g.code}>
                <p><span className="l-kennung">{g.code}</span> <span id={`gl-${g.code}`}>{x(g.text)}</span></p>
                <div className="l-skala" role="group" aria-labelledby={`gl-${g.code}`}>{[1, 2, 3, 4, 5].map(v => (
                    <button key={v} className="chip-knopf" type="button" aria-pressed={rating[g.code] === v} onClick={() => setRating(r => ({ ...r, [g.code]: v }))}>{v}</button>
                ))}</div>
            </li>
        ))}</ul>
        <p className="l-skala-text" aria-hidden="true"><span>1 {t("unknown")}</span><span>5 {t("sure")}</span></p>
        <Nav label={last ? finishLabel : undefined} />
    </>;
}
