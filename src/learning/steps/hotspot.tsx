import { HotspotData } from "../types";
import { Nav, usePlayer } from "../LessonPlayer";
import { IC } from "../LearnShell";
import type { StepProps } from ".";

/** Punkty na zdjęciu (typ „hotspot”): dotknięcie punktu pokazuje, co tam sprawdzić. Ten sam punkt jest też na liście pod zdjęciem
 *  (czytnik ekranu, klawiatura, małe ekrany). Mangel oznaczony kolorem, znakiem i słowem. Weiter zawsze aktywne. */
export function HotspotStep({ data, last, finishLabel }: StepProps<HotspotData>) {
    const { x, t, useStepState } = usePlayer();
    const [st, setSt] = useStepState<{ cur: number | null; seen: number[] }>({ cur: null, seen: [] });
    const open = (k: number) => setSt(s => ({ cur: k, seen: s.seen.includes(k) ? s.seen : [...s.seen, k] }));
    const p = st.cur !== null ? data.points[st.cur] : null;
    return <>
        <h2>{x(data.title)}</h2>
        <p className="l-klein">{t("hotTip")} · {t("hotSeen", { a: st.seen.length, b: data.points.length })}</p>
        <div className="l-hotspot">
            <img src={data.image} alt="" />
            {data.points.map((pt, k) => (
                <button key={k} type="button" className="l-punkt" style={{ left: `${pt.x}%`, top: `${pt.y}%` }}
                    aria-pressed={st.cur === k} data-s={st.seen.includes(k) ? "fertig" : undefined} aria-label={x(pt.label)} onClick={() => open(k)}>
                    <span aria-hidden="true" />
                </button>
            ))}
        </div>
        <div className="l-chips" role="group" aria-label={x(data.title)}>
            {data.points.map((pt, k) => (
                <button key={k} type="button" className="chip-knopf" aria-pressed={st.cur === k} onClick={() => open(k)}>
                    {st.seen.includes(k) && IC.haken}{x(pt.label)}
                </button>
            ))}
        </div>
        {p && (
            <div className={`l-urteil neu ${p.bad ? "schlecht" : ""}`} role="status">
                <strong className="kopfzeile">{p.bad ? IC.kreuz : null}{x(p.label)}{p.bad ? `: ${t("hotBad")}` : ""}</strong>
                <span>{x(p.finding)}</span>
            </div>
        )}
        <Nav label={last ? finishLabel : undefined} />
    </>;
}
