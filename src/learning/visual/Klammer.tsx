/**
 * Scena „klammer”: widły i chwytak na tym samym wózku (prototyp klammer-tragfaehigkeit.html, karta s23_01, pytanie).
 * Przed odpowiedzią podpisy części; po odpowiedzi środek ładunku, masa chwytaka i tabliczka z przykładem 2.500 / 1.700 kg
 * (przykład z symulacji „Anbaugerät montieren”, s23_03). Obraz z chwytakiem jest generowany, z widłami zmontowany z warstw.
 * `children` (odpowiedzi i werdykt pytania) stoją między obrazem a tabliczką, jak w prototypie.
 */
import { ReactNode, useEffect, useRef, useState } from "react";
import { usePlayer } from "../LessonPlayer";
import { esc, IMG, L4, masslinie, sp, useStage, Wahl } from "./shared";

const TX = {
    vorn: { de: "Vorn am Stapler", en: "On the front", pl: "Z przodu wózka", uk: "Спереду" },
    gabel: { de: "Gabel", en: "Forks", pl: "Widły", uk: "Вила" },
    klammer: { de: "Klammer", en: "Clamp", pl: "Chwytak", uk: "Захват" },
    zinken: { de: "Gabelzinken", en: "Fork tines", pl: "Zęby wideł", uk: "Зубці вил" },
    palette: { de: "Last auf Palette", en: "Load on a pallet", pl: "Ładunek na palecie", uk: "Вантаж на піддоні" },
    arm: { de: "Klammerarm", en: "Clamp arm", pl: "Ramię chwytaka", uk: "Лапа захвата" },
    ballen: { de: "Ballen ohne Palette", en: "Bale without a pallet", pl: "Bela bez palety", uk: "Тюк без піддона" },
    traeger: { de: "Gabelträger", en: "Fork carriage", pl: "Karetka wideł", uk: "Каретка вил" },
    mitte: { de: "Mitte der Last", en: "Middle of the load", pl: "Środek ładunku", uk: "Середина вантажу" },
    wiegt: { de: "Klammer wiegt mit", en: "The clamp’s weight counts", pl: "Chwytak też waży", uk: "Захват теж важить" },
    altGabel: { de: "Gabelstapler mit Gabel und Last auf Palette", en: "Forklift with forks and a load on a pallet", pl: "Wózek widłowy z widłami i ładunkiem na palecie", uk: "Навантажувач з вилами і вантажем на піддоні" },
    altKlammer: { de: "Gabelstapler mit Klammer, die einen Ballen ohne Palette hält", en: "Forklift with a clamp holding a bale without a pallet", pl: "Wózek widłowy z chwytakiem, który trzyma belę bez palety", uk: "Навантажувач із захватом, що тримає тюк без піддона" },
    sKopf: { de: "Tragfähigkeit", en: "Capacity", pl: "Udźwig", uk: "Вантажопідйомність" },
    s1: { de: "Nenn-Tragfähigkeit, nur Gabel", en: "Rated capacity, forks only", pl: "Udźwig nominalny, same widły", uk: "Номінальна, лише вила" },
    s2: { de: "Lastschwerpunktabstand", en: "Load centre distance", pl: "Odległość środka ciężkości", uk: "Відстань центру ваги" },
    s3: { de: "Mit Klammer", en: "With clamp", pl: "Z chwytakiem", uk: "Із захватом" },
    rest: { de: "So viel darfst du heben", en: "This is what you may lift", pl: "Tyle możesz podnieść", uk: "Стільки можна підняти" },
    restT: { de: "Beispielrechnung aus dem Kurs. Für deinen Stapler gelten sein Schild und das Lastschwerpunktdiagramm für das Anbaugerät.", en: "Example calculation from the course. For your forklift, its plate and the load centre diagram for the attachment apply.", pl: "Przykładowe obliczenie z kursu. Dla twojego wózka obowiązują jego tabliczka i wykres udźwigu dla osprzętu.", uk: "Приклад розрахунку з курсу. Для твого навантажувача діють його табличка і діаграма вантажопідйомності для навісного обладнання." },
    bild: { de: "Beispielbild, kein Foto aus einem Betrieb", en: "Example image, not a photo from a company", pl: "Obraz przykładowy, nie zdjęcie z zakładu", uk: "Приклад зображення, не фото з підприємства" },
} satisfies Record<string, L4>;

type Geraet = "gabel" | "klammer";
type Marke = [keyof typeof TX, number, number, number, number];
/* Punkty w obrazie 1600 × 797 px */
const G: Record<Geraet, { last: [number, number]; ger?: [number, number]; t1: Marke; t2: Marke }> = {
    gabel: { last: [466, 548], t1: ["zinken", 400, 722, 330, 772], t2: ["palette", 466, 410, 466, 440] },
    klammer: { last: [438, 502], ger: [596, 528], t1: ["arm", 349, 610, 300, 705], t2: ["ballen", 438, 312, 438, 340] },
};
const FRAMES = { pc: { x: 120, y: 150, w: 1400, h: 690 }, tel: { x: 180, y: 130, w: 900, h: 715 } };

export default function Klammer({ answered, children }: { answered: boolean; children?: ReactNode }) {
    const { lang } = usePlayer();
    const t = (k: keyof typeof TX) => TX[k][lang] ?? TX[k].de;
    const [geraet, setGeraet] = useState<Geraet>(answered ? "klammer" : "gabel");
    // po odpowiedzi obraz przechodzi na chwytak (to o nim jest pytanie)
    const bylo = useRef(answered);
    useEffect(() => { if (answered && !bylo.current) setGeraet("klammer"); bylo.current = answered; }, [answered]);
    const st = useRef({ geraet, answered, lang });
    st.current = { geraet, answered, lang };
    const raum = useRef<HTMLDivElement>(null), welt = useRef<HTMLDivElement>(null), mass = useRef<SVGSVGElement>(null);

    const zeichne = () => {
        const B = stage.current;
        if (!B || !mass.current) return;
        const { geraet: ge, answered: an, lang: lg } = st.current, g = G[ge], tel = B.tel;
        const tt = (k: keyof typeof TX) => esc(TX[k][lg] ?? TX[k].de);
        const marke = (txt: string, x: number, y: number, zx: number, zy: number) => {
            const a = B.p(x, y), z = B.p(zx, zy);
            return `<path class="linie" d="M${a[0]} ${a[1]}L${z[0]} ${z[1]}"/><circle cx="${a[0]}" cy="${a[1]}" r="3.5" fill="#1D2125"/>` +
                `<text text-anchor="middle" x="${z[0]}" y="${z[1] + (zy > y ? 16 : -7)}">${txt}</text>`;
        };
        let h = "";
        if (!an) {
            h += marke(tt(g.t1[0]), g.t1[1], g.t1[2], g.t1[3], g.t1[4]) + marke(tt(g.t2[0]), g.t2[1], g.t2[2], g.t2[3], g.t2[4] - 40);
        } else {
            const o = B.p(642, 360), u = B.p(642, 742), l = B.p(g.last[0], g.last[1]), my = u[1] + 2;
            h += `<path class="linie strich" style="stroke-width:2" d="M${o[0]} ${o[1]}V${u[1]}"/><text x="${u[0] + 8}" y="${my + 5}">${tt("traeger")}</text>`;
            h += masslinie(l[0], my, u[0], my, "", true);
            h += `<path class="linie strich" d="M${l[0]} ${l[1]}V${my}"/>`;
            h += sp(l[0], l[1], tel ? 8 : 10) + `<text text-anchor="middle" x="${l[0]}" y="${l[1] - 17}">${tt("mitte")}</text>`;
            if (g.ger) {
                const k = B.p(g.ger[0], g.ger[1]), kz = B.p(g.ger[0] - 110, 285);
                h += `<path class="linie" d="M${k[0]} ${k[1]}L${kz[0]} ${kz[1]}"/>` + sp(k[0], k[1], tel ? 9 : 11, true) + `<text text-anchor="middle" x="${kz[0]}" y="${kz[1] - 8}">${tt("wiegt")}</text>`;
            }
        }
        mass.current.innerHTML = h;
    };
    const stage = useStage(raum, welt, FRAMES, zeichne);
    useEffect(() => { zeichne(); }, [geraet, answered, lang]); // eslint-disable-line react-hooks/exhaustive-deps

    const kl = geraet === "klammer";
    const kg = (n: string) => `${lang === "en" ? n.replace(".", ",") : n} kg`;
    return <>
        <div className="b-bild b-klammer">
            <div className="b-raum" ref={raum} role="img" aria-label={kl ? t("altKlammer") : t("altGabel")}>
                <div className="b-welt" ref={welt}>
                    <img className="b-tausch" src={`${IMG}gabel.webp`} alt="" decoding="async" style={{ left: 0, top: 0, width: 1600, height: 797 }} />
                    <img className="b-tausch" src={`${IMG}klammer.webp`} alt="" decoding="async" style={{ left: 0, top: 0, width: 1600, height: 797, opacity: kl ? 1 : 0 }} />
                </div>
                <svg className="b-mass" ref={mass} aria-hidden="true" />
            </div>
            <div className="b-regler">
                <div className="b-zeile"><span>{t("vorn")}</span>
                    <Wahl<Geraet> label={t("vorn")} items={[["gabel", t("gabel")], ["klammer", t("klammer")]]} value={geraet} onPick={setGeraet} /></div>
            </div>
            {kl && <p className="b-modell">{t("bild")}.</p>}
        </div>
        {children}
        {answered && <div className="b-erkl">
            <div className="b-zwei">
                <div className="b-schild" data-geraet={geraet}>
                    <div className="s-titel">{t("sKopf")}</div>
                    <div className="reihen">
                        <div><span>{t("s1")}</span><b>{kg("2.500")}</b></div>
                        <div><span>{t("s2")}</span><b>500 mm</b></div>
                        <div className="zus"><span>{t("s3")}</span><b>{kg("1.700")}</b></div>
                    </div>
                </div>
                <div className="b-rest">
                    <b><span className="b-rest-l">{t("rest")}</span><span>{kg(kl ? "1.700" : "2.500")}</span></b>
                    <div className="b-skala" aria-hidden="true"><i style={{ ["--v" as string]: kl ? 0.68 : 1 }} /></div>
                    <p className="b-modell">{t("restT")}</p>
                </div>
            </div>
        </div>}
    </>;
}
