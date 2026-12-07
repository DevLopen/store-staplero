/**
 * Scena „stapel61”: reguła 6 : 1 i pion (prototyp stapel-6-1-lot.html, karta s74_01).
 * Najkrótszy bok odłożony sześć razy w górę, linia „najwyżej 4,8 m”, sznurek pionu i lupa z odstępem w centymetrach.
 * Skrzynie to przykład o boku 0,8 m; wysokości i centymetry liczy obraz z reguł karty (6 : 1 i 2 %).
 */
import { useEffect, useId, useRef, useState } from "react";
import { usePlayer } from "../LessonPlayer";
import { esc, Haken, IMG, Kreuz, L4, masslinie, useLauf, useStage } from "./shared";

const TX = {
    hoehe: { de: "Stapelhöhe", en: "Stack height", pl: "Wysokość stosu", uk: "Висота штабеля" },
    kisten: { de: "{n} Kisten", en: "{n} crates", pl: "skrzynie: {n}", uk: "ящики: {n}" },
    dazu: { de: "Kiste dazu", en: "Add a crate", pl: "Dodaj skrzynię", uk: "Додати ящик" },
    weg: { de: "Kiste weg", en: "Remove a crate", pl: "Zdejmij skrzynię", uk: "Зняти ящик" },
    neigung: { de: "Neigung", en: "Lean", pl: "Przechył", uk: "Нахил" },
    seite: { de: "schmalste Seite {a} m", en: "narrowest side {a} m", pl: "najkrótszy bok {a} m", uk: "найвужча сторона {a} м" },
    grenze: { de: "höchstens {a} m", en: "at most {a} m", pl: "najwyżej {a} m", uk: "щонайбільше {a} м" },
    lot: { de: "Lot", en: "Plumb line", pl: "Pion", uk: "Висок" },
    abstand: { de: "Abstand zum Lot", en: "Gap to the plumb line", pl: "Odstęp od pionu", uk: "Відстань до виска" },
    ok: { de: "Stapel in Ordnung", en: "Stack is fine", pl: "Stos w porządku", uk: "Штабель у порядку" },
    hoch: { de: "Zu hoch", en: "Too high", pl: "Za wysoki", uk: "Зависокий" },
    schief: { de: "Zu schief: sofort abbauen", en: "Leaning too far: dismantle at once", pl: "Za krzywy: natychmiast rozebrać", uk: "Надто кривий: одразу розібрати" },
    tOk: { de: "{n} × {a} m = {h} m. Erlaubt sind höchstens 6 × {a} m = {g} m.", en: "{n} × {a} m = {h} m. The limit is 6 × {a} m = {g} m.", pl: "{n} × {a} m = {h} m. Wolno najwyżej 6 × {a} m = {g} m.", uk: "{n} × {a} м = {h} м. Дозволено щонайбільше 6 × {a} м = {g} м." },
    tHoch: { de: "{n} × {a} m = {h} m. Das ist mehr als das Sechsfache der schmalsten Seite ({g} m).", en: "{n} × {a} m = {h} m. That is more than six times the narrowest side ({g} m).", pl: "{n} × {a} m = {h} m. To więcej niż sześć razy najkrótszy bok ({g} m).", uk: "{n} × {a} м = {h} м. Це більше, ніж шість найвужчих сторін ({g} м)." },
    tNeig: { de: "Neigung {p} %: Oben steht der Stapel {c} cm neben dem Lot. Bis 2 % darf er stehen bleiben.", en: "Lean {p} %: at the top the stack is {c} cm off the plumb line. Up to 2 % it may stay.", pl: "Przechył {p} %: u góry stos odchodzi od pionu o {c} cm. Do 2 % może zostać.", uk: "Нахил {p} %: угорі штабель відходить від виска на {c} см. До 2 % він може стояти." },
    tSchief: { de: "Neigung {p} %: Oben steht der Stapel {c} cm neben dem Lot. Erlaubt sind höchstens 2 %.", en: "Lean {p} %: at the top the stack is {c} cm off the plumb line. The limit is 2 %.", pl: "Przechył {p} %: u góry stos odchodzi od pionu o {c} cm. Wolno najwyżej 2 %.", uk: "Нахил {p} %: угорі штабель відходить від виска на {c} см. Дозволено щонайбільше 2 %." },
} satisfies Record<string, L4>;

const FY = 1500, KA = 150, SEITE = 0.8, MAX = 8;
const FRAMES = { pc: { x: 130, y: 240, w: 1850, h: 1440 }, tel: { x: 330, y: 240, w: 1250, h: 1460 } };

export default function Stapel() {
    const { lang } = usePlayer();
    const uid = useId().replace(/:/g, "");
    const zahl = (v: number, st = 1) => { const s = v.toFixed(st); return lang === "en" ? s : s.replace(".", ","); };
    const t = (k: keyof typeof TX, o: Record<string, string | number> = {}) => { let s: string = TX[k][lang] ?? TX[k].de; for (const x in o) s = s.split(`{${x}}`).join(String(o[x])); return s; };
    const [z, setZ] = useState({ n: 4, p: 0 });
    const soll = useRef({ p: z.p }); soll.current = { p: z.p };
    const ist = useRef({ p: z.p });
    const nRef = useRef(z.n); nRef.current = z.n;
    const langRef = useRef(lang); langRef.current = lang;
    const raum = useRef<HTMLDivElement>(null), welt = useRef<HTMLDivElement>(null), mass = useRef<SVGSVGElement>(null), stapel = useRef<HTMLDivElement>(null);

    const zeichne = () => {
        const p = ist.current.p, a = Math.atan(p / 100), n = nRef.current, lg = langRef.current;
        const zl = (v: number, st = 1) => { const s = v.toFixed(st); return lg === "en" ? s : s.replace(".", ","); };
        const tt = (k: keyof typeof TX, o: Record<string, string> = {}) => { let s: string = TX[k][lg] ?? TX[k].de; for (const x in o) s = s.split(`{${x}}`).join(o[x]); return esc(s); };
        if (stapel.current) stapel.current.style.transform = `rotate(${(a * 180 / Math.PI).toFixed(3)}deg)`;
        const B = stage.current;
        if (!B || !mass.current) return;
        const tel = B.tel, fl = B.p(0, FY)[1], li = B.p(500, FY), re = B.p(650, FY), go = B.p(650, FY - 6 * KA);
        let h = "";
        // jednostka: najkrótszy bok na dole, sześć razy odłożony w górę
        h += `<path class="einheit" d="M${li[0]} ${fl + 12}H${re[0]}"/>`;
        h += `<text text-anchor="middle" x="${(li[0] + re[0]) / 2}" y="${fl + 32}">${tt("seite", { a: zl(SEITE) })}</text>`;
        const lx = li[0] - (tel ? 16 : 22);
        for (let j = 0; j < 6; j++) {
            const y1 = B.p(0, FY - j * KA)[1], y2 = B.p(0, FY - (j + 1) * KA)[1];
            h += `<path class="einheit" d="M${lx} ${y1 - 2}V${y2 + 2}"/><text class="fein" text-anchor="end" x="${lx - 8}" y="${(y1 + y2) / 2 + 4}">${j + 1}</text>`;
        }
        h += `<path class="linie strich ${n > 6 ? "schlecht" : ""}" style="stroke-width:2" d="M${lx - 26} ${go[1]}H${re[0] + (tel ? 150 : 210)}"/>`;
        h += `<text x="${re[0] + 14}" y="${go[1] - 8}">${tt("grenze", { a: zl(6 * SEITE) })}</text>`;
        // pion: sznurek z górnego narożnika prosto w dół
        const ox = 650 + n * KA * Math.sin(a), oy = FY - n * KA * Math.cos(a), o = B.p(ox, oy), cm = n * SEITE * p;
        if (p > 0.05) {
            h += `<path class="linie" style="stroke-width:1.4" d="M${o[0]} ${o[1]}V${fl - 16}"/><path class="keil" d="M${o[0] - 5} ${fl - 16}h10l-5 14z"/>`;
            h += `<text class="fein" x="${o[0] + 9}" y="${o[1] + 16}">${tt("lot")}</text>`;
            // lupa przy stopie stosu
            const r = tel ? 50 : 64, cx = B.w - r - 14, cy = r + 14, m = tel ? 230 : 300, kx = cx - r * .55, gap = cm / 100 * m, fyl = cy + r * .5;
            h += `<clipPath id="${uid}lupe"><circle cx="${cx}" cy="${cy}" r="${r - 2}"/></clipPath><circle class="lupe-rand" cx="${cx}" cy="${cy}" r="${r}"/>`;
            h += `<g clip-path="url(#${uid}lupe)"><rect class="bodenfl" x="${cx - r}" y="${fyl}" width="${2 * r}" height="${r}"/>` +
                `<path class="holz" d="M${cx - r} ${fyl}H${kx}L${kx + (fyl - (cy - r)) * p / 100} ${cy - r}H${cx - r}Z"/>` +
                `<path class="linie" d="M${kx + gap} ${cy - r}V${fyl - 12}"/><path class="keil" d="M${kx + gap - 5} ${fyl - 13}h10l-5 12z"/>` +
                masslinie(kx, fyl + 12, kx + gap, fyl + 12, p > 2 ? "schlecht" : "gut", true) + "</g>";
            h += `<text text-anchor="middle" x="${cx}" y="${cy + r + 18}">${zl(cm)} cm</text><text class="fein" text-anchor="middle" x="${cx}" y="${cy + r + 34}">${tt("abstand")}</text>`;
            h += `<path class="linie strich" style="stroke-width:1.2;opacity:.45" d="M${re[0] + 8} ${fl - 6}L${cx - r * .7} ${cy + r * .7}"/>`;
        }
        mass.current.innerHTML = h;
    };
    const stage = useStage(raum, welt, FRAMES, zeichne);
    const lauf = useLauf(ist, soll, zeichne);
    const erst = useRef(true);
    useEffect(() => { lauf(erst.current); erst.current = false; }, [z.p]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => { zeichne(); }, [z.n, lang]); // eslint-disable-line react-hooks/exhaustive-deps

    const { n, p } = z, hm = n * SEITE;
    const o = { n, a: zahl(SEITE), h: zahl(hm), g: zahl(6 * SEITE), p: zahl(p, p % 1 ? 1 : 0), c: zahl(hm * p) };
    const art = p > 2 ? "schief" : n > 6 ? "hoch" : "ok";
    const text = art === "schief" ? t("tSchief", o) : art === "hoch" ? t("tHoch", o) : p > 0 ? `${t("tOk", o)} ${t("tNeig", o)}` : t("tOk", o);
    return <div className="b-bild b-stapel">
        <div className="b-raum" ref={raum} role="img" aria-label={t("kisten", { n })} aria-describedby={`${uid}s ${uid}t`}>
            <div className="b-welt" ref={welt}>
                <div className="b-boden" style={{ top: 1420, height: 900 }} />
                <div className="schatten" style={{ left: 440, top: 1472, width: 270, height: 56 }} />
                <img src={`${IMG}front.webp`} alt="" decoding="async" style={{ left: 730, top: 1066, width: 836, height: 467 }} />
                <div ref={stapel} style={{ left: 500, top: 300, width: 150, height: 1200, transformOrigin: "100% 100%" }}>
                    {Array.from({ length: MAX }, (_, i) => <div key={i} className={`kiste${i >= n ? " weg" : ""}`} style={{ top: 1200 - (i + 1) * KA }}><i /><i /></div>)}
                </div>
            </div>
            <svg className="b-mass" ref={mass} aria-hidden="true" />
        </div>

        <div className="b-regler">
            <div className="b-zeile"><span>{t("hoehe")}</span>
                <div className="b-zaehler">
                    <button className="chip-knopf" type="button" aria-label={t("weg")} disabled={n <= 1} onClick={() => setZ(s => ({ ...s, n: Math.max(1, s.n - 1) }))}>−</button>
                    <b>{t("kisten", { n })}</b>
                    <button className="chip-knopf" type="button" aria-label={t("dazu")} disabled={n >= MAX} onClick={() => setZ(s => ({ ...s, n: Math.min(MAX, s.n + 1) }))}>+</button>
                </div></div>
            <div className="b-zeile"><label htmlFor={`${uid}n`}>{t("neigung")}</label>
                <input id={`${uid}n`} type="range" min={0} max={4} step={0.5} value={p} aria-valuetext={`${o.p} %`} style={{ ["--f" as string]: `${p / 4 * 100}%` }}
                    onChange={e => setZ(s => ({ ...s, p: Number(e.target.value) }))} /></div>
        </div>

        <div className="b-wert" data-s={art === "ok" ? "gut" : "schlecht"} aria-live="polite">
            <strong id={`${uid}s`}>{art === "ok" ? <Haken /> : <Kreuz />}{t(art)}</strong>
            <p id={`${uid}t`}>{text}</p>
        </div>
    </div>;
}
