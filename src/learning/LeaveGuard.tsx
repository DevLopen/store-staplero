import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

/**
 * Potwierdzenie wyjścia z testu, gdy odpowiedzi przepadną (test modułu, egzamin, test w katalogu pytań).
 * Postęp testu nie jest nigdzie zapisywany: odpowiedzi są tylko w pamięci strony, serwer dostaje je dopiero przy „Abgeben”.
 * Aplikacja używa BrowserRouter (bez useBlocker), więc przechwytujemy kliknięcia w linki wewnętrzne na stronie
 * (ścieżka, spis treści, nagłówek) i pokazujemy własne okno. Odświeżenie i zamknięcie karty: zwykłe pytanie przeglądarki.
 * Przycisk „wstecz” przeglądarki nie jest zatrzymywany (bez routera danych nie da się tego zrobić czysto).
 */
export interface LeaveText { title: string; text: string; stay: string; leave: string }

export function useLeaveGuard(active: boolean, txt: LeaveText) {
    const nav = useNavigate();
    const [ziel, setZiel] = useState<string | (() => void) | null>(null);
    const activeRef = useRef(active);
    activeRef.current = active;

    useEffect(() => {
        if (!active) return;
        const click = (e: MouseEvent) => {
            if (!activeRef.current || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            const a = (e.target as HTMLElement).closest?.("a[href]") as HTMLAnchorElement | null;
            if (!a || a.target === "_blank" || a.closest(".l-dialog")) return;
            const url = new URL(a.href, location.href);
            if (url.origin !== location.origin || (url.pathname === location.pathname && url.search === location.search)) return;
            e.preventDefault();
            e.stopPropagation();
            setZiel(url.pathname + url.search + url.hash);
        };
        const unload = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
        document.addEventListener("click", click, true);
        addEventListener("beforeunload", unload);
        return () => { document.removeEventListener("click", click, true); removeEventListener("beforeunload", unload); };
    }, [active]);

    /** Wyjście z przycisku (np. „Prüfung verlassen”): z oknem, jeśli test trwa, inaczej od razu. */
    const leave = useCallback((to: string | (() => void)) => {
        if (activeRef.current) { setZiel(() => to); return; }
        if (typeof to === "function") to(); else nav(to);
    }, [nav]);

    const dialog = ziel !== null ? (
        <div className="l-dialog" role="dialog" aria-modal="true" aria-labelledby="l-verlassen-t" onKeyDown={e => { if (e.key === "Escape") setZiel(null); }}>
            <div>
                <h2 id="l-verlassen-t">{txt.title}</h2>
                <p>{txt.text}</p>
                <div className="b-knoepfe">
                    <button type="button" className="knopf knopf-dunkel" autoFocus onClick={() => setZiel(null)}>{txt.stay}</button>
                    <button type="button" className="knopf knopf-rand" onClick={() => { const z = ziel; setZiel(null); activeRef.current = false; if (typeof z === "function") z(); else nav(z); }}>{txt.leave}</button>
                </div>
            </div>
        </div>
    ) : null;
    return { dialog, leave };
}
