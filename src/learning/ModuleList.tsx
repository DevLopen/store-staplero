import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CourseOutline } from "./api";
import { Lang, tx } from "./types";
import { ui } from "./ui";
import { clean, IC } from "./LearnShell";

/** Spis modułów i tematów z linią (makieta lernen.html i panel „Kursinhalt” w lekcji). Bez numerów rozdziałów (decyzja 3). */
const T = {
    meta:      { de: "{n} Themen · {m} min", en: "{n} topics · {m} min", pl: "{n} tematów · {m} min", uk: "{n} тем · {m} хв" },
    metaExam:  { de: "{n} Fragen · {m} Minuten · bestanden ab {p} %", en: "{n} questions · {m} minutes · pass mark {p} %", pl: "{n} pytań · {m} minut · zaliczenie od {p} %", uk: "{n} питань · {m} хвилин · складено від {p} %" },
    min:       { de: "{n} min", en: "{n} min", pl: "{n} min", uk: "{n} хв" },
    done:      { de: "Fertig", en: "Done", pl: "Gotowe", uk: "Готово" },
    partial:   { de: "{a} von {b} Themen", en: "{a} of {b} topics", pl: "{a} z {b} tematów", uk: "{a} з {b} тем" },
    open:      { de: "Offen", en: "Open", pl: "Do zrobienia", uk: "Відкрито" },
    passed:    { de: "Bestanden · {s} von {t}", en: "Passed · {s} of {t}", pl: "Zaliczony · {s} z {t}", uk: "Складено · {s} з {t}" },
    failed:    { de: "Noch nicht bestanden · {s} von {t}", en: "Not passed yet · {s} of {t}", pl: "Jeszcze niezaliczony · {s} z {t}", uk: "Ще не складено · {s} з {t}" },
    completed: { de: "Abgeschlossen", en: "Completed", pl: "Ukończony", uk: "Завершено" },
} satisfies Record<string, Record<Lang, string>>;
const f = (k: keyof typeof T, lang: Lang, v: Record<string, string | number> = {}) => T[k][lang].replace(/\{(\w+)\}/g, (_, x) => String(v[x] ?? ""));

type Ch = CourseOutline["chapters"][number];
type St = "fertig" | "jetzt" | "gesperrt" | "offen";

/** Stan modułu jak w makiecie: przerobiony, tu jesteś, zablokowany, otwarty. */
export function chapterState(c: Ch, outline: CourseOutline, currentId?: string | null): St {
    if (c.locked) return "gesperrt";
    if (c.lessons.length > 0 && c.lessons.every(l => outline.progress[l.id]?.completed)) return "fertig";
    return c.lessons.some(l => l.id === currentId) ? "jetzt" : "offen";
}

/** Lista modułów z linią (makieta lernen.html i spis w lekcji). `hier`: bieżący temat lekcji, wtedy pod nim „Schritt a von b”. */
export function ModuleList({ outline, lang, currentId, hier, kurz, q = "", onPick }: {
    outline: CourseOutline; lang: Lang; currentId?: string | null; hier?: { id: string; a: number; b: number }; kurz?: boolean; q?: string; onPick?: () => void;
}) {
    const [auf, setAuf] = useState<Record<string, boolean>>({});
    // rozdział bieżącego tematu jest zawsze rozwinięty, także gdy jest już przerobiony; przy zmianie tematu
    // ręczne zwinięcie jego rozdziału przestaje obowiązywać (pozostałe rozdziały zostają tak, jak je ustawił kursant)
    const aktiv = hier?.id ?? currentId ?? null;
    const aktivCh = aktiv ? outline.chapters.find(c => !c.locked && c.lessons.some(l => l.id === aktiv))?.id : undefined;
    const [bylAktiv, setBylAktiv] = useState(aktiv);
    if (bylAktiv !== aktiv) {
        setBylAktiv(aktiv);
        if (aktivCh && aktivCh in auf) setAuf(a => { const n = { ...a }; delete n[aktivCh]; return n; });
    }
    const listRef = useRef<HTMLOListElement>(null);
    // spis w lekcji: bieżący temat przewinięty do widoku panelu (na komputerze od razu, na telefonie przy otwarciu szuflady)
    useEffect(() => {
        const ol = listRef.current;
        if (!hier || !ol) return;
        const zeig = () => {
            const el = ol.querySelector<HTMLElement>('.l-thema[aria-current="page"]');
            let box = ol.parentElement;
            while (box && !/(auto|scroll)/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
            if (!el || !box || box.clientHeight === 0) return;
            const r = el.getBoundingClientRect(), b = box.getBoundingClientRect();
            const oben = Math.max(b.top, 0), unten = Math.min(b.bottom, window.innerHeight);
            if (r.top >= oben + 8 && r.bottom <= unten - 8) return;
            box.scrollTop += r.top - oben - (unten - oben - r.height) / 2;
        };
        zeig();
        const io = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) zeig(); });
        io.observe(ol);
        return () => io.disconnect();
    }, [hier?.id, aktivCh]); // eslint-disable-line react-hooks/exhaustive-deps
    let firstLocked = true;
    return <ol className="l-module" ref={listRef}>{outline.chapters.map(c => {
        const st = chapterState(c, outline, hier?.id ?? currentId);
        const test = c.test;
        const min = c.lessons.reduce((a, l) => a + (l.durationMin ?? 0), 0);
        const meta = test?.kind === "exam" ? f("metaExam", lang, { n: test.count, m: test.minutes ?? 45, p: test.passPercent }) : f("meta", lang, { n: c.lessons.length, m: min });
        const title = clean(tx(c.title, lang));
        const marke = <span className="l-marke">{st === "fertig" ? IC.haken : st === "gesperrt" ? IC.schloss : null}</span>;
        if (st === "gesperrt") {
            const erstes = firstLocked; firstLocked = false;
            return <li key={c.id} className="l-modul" data-s="gesperrt">{marke}
                <div className="l-modul-zu"><span className="titel"><b>{title}<span className="nur-leser">, {ui("lockedSr", lang)}</span></b><span>{erstes ? ui("locked1", lang) : meta}</span></span></div>
            </li>;
        }
        const fertig = c.lessons.filter(l => outline.progress[l.id]?.completed && (hier || l.id !== currentId)).length;
        const wort = st === "fertig" ? f("done", lang) : fertig ? f("partial", lang, { a: fertig, b: c.lessons.length }) : f("open", lang);
        const offen = auf[c.id] ?? (c.id === aktivCh || st === "jetzt");
        return <li key={c.id} className="l-modul" data-s={st}>{marke}
            <details open={offen} onToggle={e => { const o = (e.currentTarget as HTMLDetailsElement).open; if (o !== offen) setAuf(a => ({ ...a, [c.id]: o })); }}>
                <summary><span className="titel"><b>{title}</b><span>{meta}</span></span><span className="stand">{wort}</span>{IC.unten}</summary>
                {!kurz && tx(c.description, lang) && <p className="l-modul-text">{tx(c.description, lang)}</p>}
                <ul className="l-themen">{c.lessons.map(l => {
                    const p = outline.progress[l.id];
                    // bieżący temat przed „fertig”: temat, w którym kursant przerwał, bywa oznaczony jako ukończony przez stary front
                    const ls = l.id === hier?.id || (l.id === currentId && !hier) ? "jetzt" : p?.completed ? "fertig" : undefined;
                    const isTest = test?.lessonId === l.id;
                    let unter = "";
                    if (ls === "jetzt") unter = hier ? ui("stepOf", lang, { a: hier.a, b: hier.b }) : ui("hereNext", lang);
                    else if (isTest && test?.kind === "gate" && p?.total) unter = f(p.passed ? "passed" : "failed", lang, { s: p.score ?? 0, t: p.total });
                    else if (isTest && test?.kind === "exam" && p?.completed) unter = f("completed", lang);
                    return <li key={l.id}>
                        <Link className="l-thema" to={`/lernen/${outline.id}/${l.id}${q}`} data-s={ls} aria-current={ls === "jetzt" && hier ? "page" : undefined} onClick={onPick}>
                            <span className="pkt" aria-hidden="true" />
                            <span className="t">{tx(l.title, lang)}{unter && <small>{unter}</small>}{ls === "fertig" && <span className="nur-leser">, {ui("learnedSr", lang)}</span>}</span>
                            {l.durationMin ? <span className="dauer">{f("min", lang, { n: l.durationMin })}</span> : <span className="dauer" />}
                        </Link>
                    </li>;
                })}</ul>
            </details>
        </li>;
    })}</ol>;
}

