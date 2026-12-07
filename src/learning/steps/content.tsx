import { Fragment } from "react";
import { IntroData, KeyPoint, LearnData, SummaryData, VideoData } from "../types";
import { Nav, usePlayer } from "../LessonPlayer";
import type { StepProps } from ".";
import { BLUEPRINT } from "../sims/people";
import { forkliftSVG } from "../sims/forklift";
import { CoverScene, S3 } from "../sims/lazy3d";
import "../sims/tech.css";
import { HairlineFigure } from "../hairline";
import { StopChart } from "./stopchart";
import { IC } from "../LearnShell";
import { StepVisual } from "../visual";

const cap = (s: string) => s.charAt(0).toLocaleUpperCase() + s.slice(1);

/** Kernpunkte: numery tylko, gdy kolejność ma znaczenie (`ordered`, zwykłe 1 2 3), inaczej ukośny znacznik jak w makiecie. */
export function Points({ points, ordered, rows }: { points: KeyPoint[]; ordered?: boolean; rows?: boolean }) {
    const { x } = usePlayer();
    if (rows) return <ul className="l-punkte l-reihen">{points.map((p, i) => <li key={i}>{x(p.k) && <b>{x(p.k).replace(/:$/, "")}</b>}<span>{cap(x(p.v))}</span></li>)}</ul>;
    const Tag = ordered ? "ol" : "ul";
    return (
        <Tag className={`l-punkte${ordered ? " nummern" : ""}`}>
            {points.map((p, i) => (
                <li key={i}>{ordered && <span className="n" aria-hidden="true">{i + 1}</span>}{x(p.k) && <b>{x(p.k)}</b>} {x(p.v)}</li>
            ))}
        </Tag>
    );
}

export function IntroStep({ data, last, finishLabel }: StepProps<IntroData>) {
    const { x, t } = usePlayer();
    return <>
        {data.image === "blueprint" ? <div className="l-einstieg-bild" dangerouslySetInnerHTML={{ __html: BLUEPRINT }} />
            : data.image === "forklift" ? <S3 cls="s3d-cover" fallback={<div className="l-einstieg-bild" dangerouslySetInnerHTML={{ __html: forkliftSVG({ load: "pallet", draw: true }, "", "", 100).html }} />}><CoverScene label={x(data.title)} /></S3>
            : data.image && <img className="l-einstieg-bild" src={data.image} alt="" />}
        <h2>{x(data.title)}</h2>
        <p className="lead">{x(data.text)}</p>
        {data.meta?.length ? <p className="l-meta">{data.meta.map((m, i) => <span key={i}>{x(m)}</span>)}</p> : null}
        <Nav label={last ? finishLabel : t("start")} />
    </>;
}

export function LearnStep({ data, last, finishLabel }: StepProps<LearnData>) {
    const { x, t } = usePlayer();
    return <>
        <h2>{x(data.title)}</h2>
        <p className="lead">{x(data.lead)}</p>
        {data.visual && <StepVisual v={data.visual} />}
        {data.formula?.length ? (
            <div className="l-formel">{x(data.formula[0])} ={data.formula.slice(1).map((f, i) => <Fragment key={i}>{i ? " ×" : ""} <span>{x(f)}</span></Fragment>)}</div>
        ) : null}
        {data.compare?.length ? (
            <div className="l-vergleich">{data.compare.map((c, i) => <div key={i}><span className="l-klein">{x(c.label)}</span><b>{x(c.title)}</b><p>{x(c.text)}</p></div>)}</div>
        ) : null}
        {data.figure && <HairlineFigure data={data.figure} />}
        {data.chart && <StopChart data={data.chart} />}
        {data.facts?.length ? <dl className="p-fakten l-fakten">{data.facts.map((f, i) => <div key={i}><dd>{x(f.v)}</dd><dt>{x(f.k)}</dt></div>)}</dl> : null}
        <Points points={data.points} ordered={data.ordered} rows={data.layout === "rows"} />
        {x(data.merke) && <div className="l-merke"><b>{t("merke")}</b>{x(data.merke)}</div>}
        {x(data.src) && <p className="l-quelle">{t("source")}: {x(data.src)}</p>}
        <Nav label={last ? finishLabel : undefined} />
    </>;
}

/** Wideo: z nagraniem odtwarzacz; bez nagrania krok jest dla kursanta ukryty (decyzja 5), ramkę z notatką widzi tylko admin w podglądzie. */
export function VideoStep({ data, last, finishLabel }: StepProps<VideoData>) {
    const { x, t } = usePlayer();
    return <>
        <h2>{x(data.title)}</h2>
        {data.url ? (
            <div className="l-video"><video src={data.url} poster={data.poster} controls playsInline preload="metadata" /></div>
        ) : (
            <div className="l-platz">{IC.spiel}<strong>{t("videoSlot")}</strong>
                {x(data.brief) && <span>{t("videoBrief")}: {x(data.brief)}</span>}
                {x(data.length) && <span>{t("length", { l: x(data.length) })}</span>}
            </div>
        )}
        <Nav label={last ? finishLabel : undefined} />
    </>;
}

export function SummaryStep({ data, last, finishLabel }: StepProps<SummaryData>) {
    const { x } = usePlayer();
    return <>
        <h2>{x(data.title)}</h2>
        <Points points={data.points} ordered={data.ordered} />
        <Nav label={last ? finishLabel : undefined} />
    </>;
}
