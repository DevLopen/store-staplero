/**
 * Scena „wippe”: zasada przeciwwagi na prawdziwym wózku z boku (prototyp wippe-gegengewicht.html, karta s21_02).
 * Kursant podnosi ładunek, pochyla maszt, zdejmuje ładunek i mocno hamuje. Z ładunkiem w górze i hamowaniem
 * wózek przewraca się przez przednią oś. Masy tylko jako stosunek wózek : ładunek, bez wartości producenta.
 */
import { useEffect, useId, useRef, useState } from "react";
import { usePlayer } from "../LessonPlayer";
import { esc, Haken, IMG, keil, Kreuz, L4, LegKeil, LegSp, masslinie, sp, UI4, useLauf, useStage, Wahl } from "./shared";

const TX = {
    last: { de: "Last", en: "Load", pl: "Ładunek", uk: "Вантаж" },
    ohne: { de: "Ohne Last", en: "No load", pl: "Bez ładunku", uk: "Без вантажу" },
    mit: { de: "Mit Kisten", en: "With crates", pl: "Ze skrzyniami", uk: "З ящиками" },
    heben: { de: "Heben", en: "Lift", pl: "Podnoszenie", uk: "Підйом" },
    mast: { de: "Mast", en: "Mast", pl: "Maszt", uk: "Щогла" },
    zur: { de: "Zurück geneigt", en: "Tilted back", pl: "Pochylony do tyłu", uk: "Нахилена назад" },
    senk: { de: "Senkrecht", en: "Upright", pl: "Pionowo", uk: "Прямо" },
    vor: { de: "Nach vorn geneigt", en: "Tilted forwards", pl: "Pochylony do przodu", uk: "Нахилена вперед" },
    fahrt: { de: "Fahrt", en: "Driving", pl: "Jazda", uk: "Рух" },
    bremse: { de: "Stark bremsen", en: "Brake hard", pl: "Mocno hamuj", uk: "Різко гальмуй" },
    stapler: { de: "Stapler", en: "Forklift", pl: "Wózek", uk: "Навантажувач" },
    gesamt: { de: "Gesamtschwerpunkt", en: "Combined centre of gravity", pl: "Wspólny środek ciężkości", uk: "Спільний центр ваги" },
    gesamtK: { de: "Gesamt", en: "Combined", pl: "Wspólny", uk: "Спільний" },
    sp: { de: "Schwerpunkt von Stapler und Last", en: "Centre of gravity of forklift and load", pl: "Środek ciężkości wózka i ładunku", uk: "Центр ваги навантажувача і вантажу" },
    kante: { de: "Kippkante (Vorderachse)", en: "Tipping edge (front axle)", pl: "Krawędź wywrotu (oś przednia)", uk: "Кромка перекидання (передня вісь)" },
    kanteK: { de: "Kippkante", en: "Tipping edge", pl: "Krawędź wywrotu", uk: "Кромка перекидання" },
    reserve: { de: "Reserve bis zur Kippkante", en: "Margin to the tipping edge", pl: "Zapas do krawędzi wywrotu", uk: "Запас до кромки перекидання" },
    keine: { de: "keine", en: "none", pl: "brak", uk: "немає" }, gross: { de: "groß", en: "large", pl: "duży", uk: "великий" },
    steht: { de: "Steht sicher", en: "Stands safely", pl: "Stoi pewnie", uk: "Стоїть надійно" },
    kippt: { de: "Kippt nach vorn", en: "Tips forwards", pl: "Przewraca się do przodu", uk: "Перекидається вперед" },
    tLeer: { de: "Ohne Last liegt der Schwerpunkt weit hinten, nah am Gegengewicht.", en: "Without a load the centre of gravity is far back, close to the counterweight.", pl: "Bez ładunku środek ciężkości leży daleko z tyłu, blisko przeciwwagi.", uk: "Без вантажу центр ваги далеко ззаду, близько до противаги." },
    tTief: { de: "Last unten: Der Gesamtschwerpunkt liegt tief und weit hinter der Kippkante.", en: "Load low: the combined centre of gravity is low and far behind the tipping edge.", pl: "Ładunek nisko: wspólny środek ciężkości leży nisko i daleko za krawędzią wywrotu.", uk: "Вантаж низько: спільний центр ваги низько і далеко за кромкою перекидання." },
    tHoch: { de: "Last oben: Der Gesamtschwerpunkt ist nach oben gewandert. Im Stand reicht die Reserve noch.", en: "Load high: the combined centre of gravity has moved up. Standing still, the margin is still enough.", pl: "Ładunek wysoko: wspólny środek ciężkości przesunął się w górę. Na postoju zapas jeszcze wystarcza.", uk: "Вантаж високо: спільний центр ваги змістився вгору. На місці запасу ще вистачає." },
    tVor: { de: "Mast nach vorn: Der Gesamtschwerpunkt wandert zur Kippkante. Die Reserve wird kleiner.", en: "Mast forwards: the combined centre of gravity moves towards the tipping edge. The margin gets smaller.", pl: "Maszt do przodu: wspólny środek ciężkości przesuwa się do krawędzi wywrotu. Zapas maleje.", uk: "Щогла вперед: спільний центр ваги зміщується до кромки перекидання. Запас меншає." },
    tBrems: { de: "Beim Bremsen drückt die Masse nach vorn. Mit tiefer Last hält der Stapler das aus.", en: "When braking, the mass pushes forwards. With the load low, the forklift can take it.", pl: "Przy hamowaniu masa napiera do przodu. Z nisko trzymanym ładunkiem wózek to wytrzymuje.", uk: "Під час гальмування маса тисне вперед. З низьким вантажем навантажувач це витримує." },
    tKipp: { de: "Beim Bremsen drückt die Masse nach vorn, umso stärker, je höher der Schwerpunkt liegt. Mit der Last oben kippt der Stapler über die Vorderachse.", en: "When braking, the mass pushes forwards, and the higher the centre of gravity, the stronger. With the load up, the forklift tips over the front axle.", pl: "Przy hamowaniu masa napiera do przodu, tym mocniej, im wyżej leży środek ciężkości. Z ładunkiem w górze wózek przewraca się przez przednią oś.", uk: "Під час гальмування маса тисне вперед, і що вище центр ваги, то сильніше. З піднятим вантажем навантажувач перекидається через передню вісь." },
} satisfies Record<string, L4>;

/* Model w px projektu. FY posadzka, AX oś przednia (krawędź wywrotu), S środek ciężkości wózka, PV oś pochylenia masztu. */
const FY = 1652, AX = 1060, S: [number, number] = [1700, 1290], PV: [number, number] = [976, 1480], MS = 2.6, ML = 1, BREMS = 0.55;
type Z = { h: number; w: number; last: number; b: number; kipp: number };
const dreh = (p: [number, number], um: [number, number], grad: number): [number, number] => {
    const a = grad * Math.PI / 180, dx = p[0] - um[0], dy = p[1] - um[1];
    return [um[0] + dx * Math.cos(a) - dy * Math.sin(a), um[1] + dx * Math.sin(a) + dy * Math.cos(a)];
};
function rechne(z: Z) {
    const fy = 165 - z.h * 1065, L = dreh([500, 1394 + fy - 75 - 187], PV, z.w), m = z.last * ML;
    const G: [number, number] = [(MS * S[0] + m * L[0]) / (MS + m), (MS * S[1] + m * L[1]) / (MS + m)];
    const fuss = G[0] - z.b * BREMS * (FY - G[1]);
    return { fy, L, G, fuss, res: fuss - AX };
}
const FRAMES = { pc: { x: 40, y: 0, w: 2500, h: 1850 }, tel: { x: 60, y: 0, w: 2470, h: 1960 } };

export default function Wippe() {
    const { lang } = usePlayer();
    const t = (k: keyof typeof TX) => TX[k][lang] ?? TX[k].de;
    const uid = useId().replace(/:/g, "");
    const [z, setZ] = useState({ h: 0, w: 5, last: 1, b: 0 });
    const r = rechne({ ...z, kipp: 0 }), kippt = r.res <= 0;
    const soll = useRef<Z>({ ...z, kipp: 0 });
    soll.current = { ...z, kipp: kippt ? 1 : 0 };
    const ist = useRef<Z>({ ...soll.current });
    const langRef = useRef(lang);
    langRef.current = lang;
    const raum = useRef<HTMLDivElement>(null), welt = useRef<HTMLDivElement>(null), mass = useRef<SVGSVGElement>(null);
    const el = { hub: useRef<HTMLDivElement>(null), mast: useRef<HTMLImageElement>(null), neig: useRef<HTMLDivElement>(null), last: useRef<HTMLDivElement>(null), ls: useRef<HTMLDivElement>(null), st: useRef<HTMLDivElement>(null) };

    const zeichne = () => {
        const q = ist.current, rr = rechne(q), kg = -5 * q.kipp;
        const tt = (k: keyof typeof TX) => esc(TX[k][langRef.current] ?? TX[k].de);
        if (!el.hub.current) return;
        el.hub.current.style.transform = `translateY(${rr.fy.toFixed(1)}px)`;
        el.mast.current!.style.transform = `translateY(${(-Math.max(0, -rr.fy - 300) * .7).toFixed(1)}px)`;
        el.neig.current!.style.transform = `rotate(${q.w.toFixed(2)}deg)`;
        el.st.current!.style.transform = `rotate(${kg.toFixed(2)}deg)`;
        el.last.current!.style.opacity = q.last.toFixed(2);
        el.ls.current!.style.opacity = (q.last * .9 * (1 - .7 * q.h)).toFixed(2);
        const B = stage.current;
        if (!B || !mass.current) return;
        const K0: [number, number] = [AX, FY], k = (p: [number, number]) => B.p(...dreh(p, K0, kg));
        const s = k(S), l = k(rr.L), g = k(rr.G), f = B.p(rr.fuss, FY), a = B.p(AX, FY), tel = B.tel, gut = rr.res > 0, kl = gut ? "gut" : "schlecht";
        let h = "";
        if (q.last > .05) h += `<path class="linie" style="opacity:${q.last * .55}" d="M${s[0]} ${s[1]}L${l[0]} ${l[1]}"/>`;
        if (q.kipp < .5) {
            h += `<path class="linie strich ${kl}" style="stroke-width:2.2" d="M${g[0]} ${g[1]}L${f[0]} ${f[1]}"/>`;
            h += `<circle class="fl-${kl}" cx="${f[0]}" cy="${f[1]}" r="4.5"/>`;
            if (gut) h += masslinie(a[0], a[1] + 13, f[0], f[1] + 13, kl, true);
        }
        h += keil(a[0], a[1] + 3, tel ? 7 : 9);
        h += `<text class="fein" text-anchor="middle" x="${a[0]}" y="${a[1] + (tel ? 28 : 34)}">${tt("kanteK")}</text>`;
        h += sp(s[0], s[1], tel ? 7 : 9) + `<text x="${s[0] + 14}" y="${s[1] + 4}">${tt("stapler")}</text>`;
        if (q.last > .05) h += `<g style="opacity:${q.last}">${sp(l[0], l[1], tel ? 7 : 9)}<text text-anchor="middle" x="${l[0]}" y="${l[1] - 15}">${tt("last")}</text></g>`;
        h += sp(g[0], g[1], tel ? 9 : 12, true) + `<text text-anchor="middle" x="${g[0]}" y="${g[1] - 19}">${tel ? tt("gesamtK") : tt("gesamt")}</text>`;
        mass.current.innerHTML = h;
    };
    const stage = useStage(raum, welt, FRAMES, zeichne);
    const lauf = useLauf(ist, soll, zeichne);
    const erst = useRef(true);
    useEffect(() => { lauf(erst.current); erst.current = false; }, [z.h, z.w, z.last, z.b, kippt]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => { zeichne(); }, [lang]); // eslint-disable-line react-hooks/exhaustive-deps

    const text = kippt ? t("tKipp") : z.b ? t("tBrems") : !z.last ? t("tLeer") : z.w < 0 ? t("tVor") : z.h > .45 ? t("tHoch") : t("tTief");
    const v = Math.max(0.02, Math.min(1, r.res / 640));
    return <div className="b-bild">
        <div className="b-raum" ref={raum} role="img" aria-label={t("sp")} aria-describedby={`${uid}s ${uid}t`}>
            <div className="b-welt" ref={welt}>
                <div className="b-boden" style={{ top: 1560, height: 900 }} />
                <div className="schatten" style={{ left: 900, top: 1596, width: 1640, height: 120 }} />
                <div ref={el.ls} className="schatten" style={{ left: 90, top: 1604, width: 820, height: 96 }} />
                <div ref={el.st} style={{ left: 0, top: 0, width: 2560, height: 1780, transformOrigin: "1060px 1652px" }}>
                    <div ref={el.neig} style={{ left: 0, top: 0, width: 2560, height: 1780, transformOrigin: "976px 1480px" }}>
                        <img ref={el.mast} src={`${IMG}t-mast.webp`} alt="" decoding="async" style={{ left: 896, top: 480, width: 216, height: 720 }} />
                        <img src={`${IMG}mast-aussen.webp`} alt="" decoding="async" style={{ left: 896, top: 450, width: 240, height: 933 }} />
                        <div ref={el.hub} style={{ left: 0, top: 0, width: 1200, height: 1780 }}>
                            <div ref={el.last} style={{ left: 170, top: 945, width: 660, height: 449 }}>
                                <img src={`${IMG}crate3.webp`} alt="" decoding="async" style={{ left: 0, top: 0, width: 660, height: 187 }} />
                                <img src={`${IMG}crate2.webp`} alt="" decoding="async" style={{ left: 0, top: 187, width: 660, height: 187 }} />
                                <img src={`${IMG}pallet.webp`} alt="" decoding="async" style={{ left: 0, top: 374, width: 660, height: 75 }} />
                            </div>
                            <img src={`${IMG}t-fork.webp`} alt="" decoding="async" style={{ left: 200, top: 800, width: 696, height: 630 }} />
                        </div>
                    </div>
                    <img src={`${IMG}koerper.webp`} alt="" decoding="async" style={{ left: 896, top: 450, width: 1604, height: 1290 }} />
                </div>
            </div>
            <svg className="b-mass" ref={mass} aria-hidden="true" />
        </div>

        <ul className="b-legende">
            <li><LegSp />{t("sp")}</li><li><LegSp haupt />{t("gesamt")}</li><li><LegKeil />{t("kante")}</li>
        </ul>

        <div className="b-regler">
            <div className="b-zeile"><span>{t("last")}</span>
                <Wahl label={t("last")} items={[[0, t("ohne")], [1, t("mit")]]} value={z.last} onPick={last => setZ(o => ({ ...o, last }))} /></div>
            <div className="b-zeile"><label htmlFor={`${uid}h`}>{t("heben")}</label>
                <input id={`${uid}h`} type="range" min={0} max={100} value={Math.round(z.h * 100)} style={{ ["--f" as string]: `${Math.round(z.h * 100)}%` }}
                    onChange={e => setZ(o => ({ ...o, h: Number(e.target.value) / 100 }))} /></div>
            <div className="b-zeile"><span>{t("mast")}</span>
                <Wahl label={t("mast")} items={[[5, t("zur")], [0, t("senk")], [-5, t("vor")]]} value={z.w} onPick={w => setZ(o => ({ ...o, w }))} /></div>
            <div className="b-zeile"><span>{t("fahrt")}</span>
                <div className="b-wahl"><button className="chip-knopf" type="button" aria-pressed={!!z.b} onClick={() => setZ(o => ({ ...o, b: o.b ? 0 : 1 }))}>{t("bremse")}</button></div></div>
        </div>

        <div className="b-wert" data-s={kippt ? "schlecht" : "gut"} aria-live="polite">
            <strong id={`${uid}s`}>{kippt ? <Kreuz /> : <Haken />}{kippt ? t("kippt") : t("steht")}</strong>
            <div className="b-skala" aria-hidden="true"><i style={{ ["--v" as string]: v.toFixed(3) }} /></div>
            <div className="b-skala-text" aria-hidden="true"><span>{t("reserve")}</span><span>{kippt ? t("keine") : r.res > 420 ? t("gross") : ""}</span></div>
            <p id={`${uid}t`}>{text}</p>
        </div>
        <p className="b-modell">{UI4.modell[lang] ?? UI4.modell.de}</p>
    </div>;
}
