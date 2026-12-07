/**
 * Echtbild mit Messebene: wspólne części trzech scen (wippe, stapel61, klammer), przeniesione z prototypów
 * research/kurs-verbesserung/prototypy (proto.js). Obraz to warstwy prawdziwego zdjęcia w przestrzeni projektu (px),
 * każde urządzenie ma własny kadr. Warstwa miarowa (SVG) liczy w px ekranu, żeby podpisy zostały czytelne.
 * Ruch tylko przez transform i opacity; przy ograniczonym ruchu wszystko od razu w stanie końcowym.
 */
import { MutableRefObject, RefObject, useEffect, useLayoutEffect, useRef } from "react";
import type { Lang } from "../types";

export type L4 = Record<Lang, string>;
export const IMG = "/kurs/messebene/";

export const reduced = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
export const isTel = () => typeof window !== "undefined" && !!window.matchMedia?.("(max-width:700px)").matches;
export const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export const UI4 = {
    modell: { de: "Vereinfachtes Modell. Für deinen Stapler gelten Typenschild und Lastschwerpunktdiagramm.", en: "Simplified model. For your forklift, the capacity plate and load centre diagram apply.", pl: "Model uproszczony. Dla twojego wózka obowiązują tabliczka udźwigu i wykres udźwigu.", uk: "Спрощена модель. Для твого навантажувача діють табличка і діаграма вантажопідйомності." },
} satisfies Record<string, L4>;

export interface Frame { x: number; y: number; w: number; h: number }
export interface Stage { u: number; x: number; y: number; w: number; h: number; tel: boolean; p: (x: number, y: number) => [number, number] }

/** Bühne: kadr zależny od urządzenia, skala świata i wywołanie rysowania przy każdej zmianie rozmiaru. */
export function useStage(raum: RefObject<HTMLDivElement>, welt: RefObject<HTMLDivElement>, frames: { pc: Frame; tel: Frame }, draw: () => void): MutableRefObject<Stage | null> {
    const B = useRef<Stage | null>(null);
    const drawRef = useRef(draw);
    drawRef.current = draw;
    useLayoutEffect(() => {
        const r = raum.current, w = welt.current;
        if (!r || !w) return;
        const mass = () => {
            const tel = isTel(), a = tel ? frames.tel : frames.pc;
            r.style.setProperty("--b-ar", (a.w / a.h).toFixed(4));
            const cw = r.clientWidth || 1, u = cw / a.w;
            B.current = { u, x: a.x, y: a.y, w: cw, h: cw * a.h / a.w, tel, p: (x, y) => [(x - a.x) * u, (y - a.y) * u] };
            w.style.transform = `scale(${u.toFixed(5)}) translate(${-a.x}px,${-a.y}px)`;
            drawRef.current();
        };
        mass();
        const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(mass) : null;
        if (ro) ro.observe(r); else window.addEventListener("resize", mass);
        return () => { if (ro) ro.disconnect(); else window.removeEventListener("resize", mass); };
    }, []); // eslint-disable-line react-hooks/exhaustive-deps
    return B;
}

/** Miękkie przejście wartości stanu do celu. Przy ograniczonym ruchu albo `sofort` skok do celu. */
export function useLauf<T extends Record<string, number>>(ist: MutableRefObject<T>, soll: MutableRefObject<T>, draw: () => void) {
    const an = useRef(false), raf = useRef(0), drawRef = useRef(draw);
    drawRef.current = draw;
    useEffect(() => () => cancelAnimationFrame(raf.current), []);
    return (sofort?: boolean) => {
        const sprung = () => { for (const k in soll.current) (ist.current as Record<string, number>)[k] = soll.current[k]; drawRef.current(); };
        if (sofort || reduced()) { cancelAnimationFrame(raf.current); an.current = false; sprung(); return; }
        if (an.current) return;
        an.current = true;
        const schritt = () => {
            let fertig = true;
            const i = ist.current as Record<string, number>, s = soll.current;
            for (const k in s) { const d = s[k] - i[k]; if (Math.abs(d) > 0.002) { i[k] += d * 0.2; fertig = false; } else i[k] = s[k]; }
            drawRef.current();
            if (fertig) an.current = false; else raf.current = requestAnimationFrame(schritt);
        };
        raf.current = requestAnimationFrame(schritt);
    };
}

/* ── znaki warstwy miarowej (SVG jako tekst, przerysowywane w tej samej klatce co obraz) ── */
/** Środek ciężkości: koło w ćwiartkach; `haupt` = ten jeden punkt w kolorze Signal. */
export const sp = (x: number, y: number, r: number, haupt?: boolean) =>
    `<g class="sp${haupt ? " haupt" : ""}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><circle r="${r}"/><path d="M0 0V${-r}A${r} ${r} 0 0 1 ${r} 0ZM0 0V${r}A${r} ${r} 0 0 1 ${-r} 0Z"/></g>`;
/** Krawędź wywrotu: pełny trójkąt pod osią. */
export const keil = (x: number, y: number, s: number) => `<path class="keil" d="M${x} ${y}l${s} ${s * 1.5}h${-2 * s}z"/>`;
/** Linia wymiarowa z kreskami na końcach. */
export const masslinie = (x1: number, y1: number, x2: number, y2: number, kl = "", dick = false) => {
    const dx = x2 - x1, dy = y2 - y1, n = Math.hypot(dx, dy) || 1, ox = -dy / n * 6, oy = dx / n * 6;
    return `<path ${dick ? 'style="stroke-width:3" ' : ""}class="linie ${kl}" d="M${x1} ${y1}L${x2} ${y2}M${x1 - ox} ${y1 - oy}L${x1 + ox} ${y1 + oy}M${x2 - ox} ${y2 - oy}L${x2 + ox} ${y2 + oy}"/>`;
};

export const LegSp = ({ haupt }: { haupt?: boolean }) =>
    <svg viewBox="-10 -10 20 20" aria-hidden="true" dangerouslySetInnerHTML={{ __html: `<g class="b-leg">${sp(0, 0, 7, haupt)}</g>` }} />;
export const LegKeil = () => <svg viewBox="-10 -4 20 20" aria-hidden="true"><path d="M0 0l8 12h-16z" fill="#1D2125" /></svg>;

export const Haken = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
export const Kreuz = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>;

/** Wybór jak w makiecie: przyciski z aria-pressed, cel dotyku od 46 px. */
export function Wahl<V extends string | number>({ items, value, onPick, label }: { items: [V, string][]; value: V; onPick: (v: V) => void; label: string }) {
    return <div className="b-wahl" role="group" aria-label={label}>{items.map(([v, l]) =>
        <button key={String(v)} className="chip-knopf" type="button" aria-pressed={v === value} onClick={() => onPick(v)}>{l}</button>)}</div>;
}
