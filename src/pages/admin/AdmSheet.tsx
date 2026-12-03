/**
 * Panel wysuwany z prawej (inspektor) dla wszystkich podglądów i edycji w adminie (decyzja właściciela 3.12:
 * „nie popup, tylko wysuwany z prawej, większy”). Oparty na Radix Dialog (jak shadcn Sheet): Esc, focus trap,
 * blokada przewijania strony, aria-modal. Lista zostaje widoczna pod lekkim przyciemnieniem.
 * Komputer: 600 px (m) albo 760 px (l) od prawej krawędzi. Telefon: pełny ekran, zamknięcie u góry, akcje na dole.
 * Niezapisane zmiany (`dirty`): „Nicht gespeichert” w stopce i pytanie przed zamknięciem (Esc, tło, X, Abbrechen, Wstecz).
 * Adres: useSheetParam trzyma otwarty rekord w ?parametrze, więc odświeżenie i przycisk Wstecz działają.
 */
import * as D from "@radix-ui/react-dialog";
import { ReactNode, useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useConfirm } from "@/components/ConfirmDialog";
import "./admin-sheet.css";

const X = "M6 6l12 12M18 6 6 18";

export default function AdmSheet({
    open, onClose, title, sub, lead, aside, footer, dirty = false, size = "m", busy = false, children, label,
}: {
    open: boolean;
    onClose: () => void;
    title: ReactNode;
    sub?: ReactNode;
    lead?: ReactNode;          // awatar / ikona przed tytułem
    aside?: ReactNode;         // np. status w nagłówku
    footer?: ReactNode;        // przyciski akcji (prawa strona stopki)
    dirty?: boolean;
    size?: "m" | "l" | "xl";
    busy?: boolean;            // zapis w toku: zamknięcie zablokowane
    label?: string;            // nazwa dla czytników, gdy tytuł nie jest tekstem
    children: ReactNode;
}) {
    const confirm = useConfirm();
    const requestClose = useCallback(async () => {
        if (busy) return;
        if (dirty && !(await confirm({
            title: "Änderungen verwerfen?",
            description: "Die Änderungen wurden noch nicht gespeichert.",
            confirmLabel: "Verwerfen", cancelLabel: "Weiter bearbeiten",
        }))) return;
        onClose();
    }, [busy, dirty, confirm, onClose]);

    return <D.Root open={open} onOpenChange={o => { if (!o) requestClose(); }}>
        <D.Portal>
            <D.Overlay className="adm-sh-scrim" />
            <D.Content className={`adm-sh ${size}`} aria-label={label} aria-describedby={undefined}
                onOpenAutoFocus={e => {
                    // fokus na pierwsze pole formularza; w podglądzie na nagłówek (bez wyskakującej klawiatury na telefonie)
                    const root = e.currentTarget as HTMLElement | null;
                    const field = root?.querySelector<HTMLElement>(".adm-sh-bd :is(input, textarea, select):not([disabled]):not([type=hidden])");
                    e.preventDefault();
                    if (field && window.matchMedia("(hover: hover)").matches) field.focus();
                    else root?.focus({ preventScroll: true });   // podgląd: fokus na panelu (Tab prowadzi dalej), bez pierścienia na X
                }}>
                <header className="adm-sh-hd">
                    {lead && <span className="adm-sh-lead">{lead}</span>}
                    <div className="adm-sh-t">
                        <D.Title asChild><h2>{title}</h2></D.Title>
                        {sub && <p>{sub}</p>}
                    </div>
                    {aside && <div className="adm-sh-aside">{aside}</div>}
                    <button type="button" className="adm-sh-x" aria-label="Schließen" title="Schließen (Esc)" onClick={requestClose}>
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d={X} /></svg>
                    </button>
                </header>
                <div className="adm-sh-bd">{children}</div>
                {(footer || dirty) && <footer className="adm-sh-ft">
                    <span className="adm-sh-state" aria-live="polite">{dirty && <span className="adm-st none">Nicht gespeichert</span>}</span>
                    <div className="adm-sh-acts">{footer}</div>
                </footer>}
            </D.Content>
        </D.Portal>
    </D.Root>;
}

/** Sekcja w panelu: tytuł 15 px + biały materiał (karta 10 px). */
export function SheetSection({ title, action, children, flush }: { title?: ReactNode; action?: ReactNode; children: ReactNode; flush?: boolean }) {
    return <section className="adm-sh-sec">
        {(title || action) && <div className="adm-sh-sec-hd">{title && <h3>{title}</h3>}{action}</div>}
        <div className={`adm-sh-box ${flush ? "flush" : ""}`}>{children}</div>
    </section>;
}

/** Wiersze „etykieta: wartość” (jak Informacje w macOS). Puste wartości pokazują kreskę. */
export function KV({ rows }: { rows: [ReactNode, ReactNode][] }) {
    return <dl className="adm-kv">
        {rows.map(([k, v], i) => <div key={i}><dt>{k}</dt><dd>{v === undefined || v === null || v === "" ? <span className="adm-kv-none">–</span> : v}</dd></div>)}
    </dl>;
}

/**
 * Otwarty rekord w adresie: /admin?bestellung=…#orders. Otwarcie dodaje wpis w historii (Wstecz zamyka panel),
 * przejście do innego rekordu przy otwartym panelu podmienia wpis, zamknięcie cofa albo czyści parametr.
 */
export function useSheetParam(key: string) {
    const loc = useLocation();
    const nav = useNavigate();
    const value = new URLSearchParams(loc.search).get(key);
    const go = (v: string | null, replace: boolean, state?: unknown) => {
        const sp = new URLSearchParams(loc.search);
        if (v === null) sp.delete(key); else sp.set(key, v);
        const q = sp.toString();
        nav({ pathname: loc.pathname, search: q ? `?${q}` : "", hash: loc.hash }, { replace, state });
    };
    const open = (v: string) => go(v, !!value, { admSheet: true });
    const close = () => {
        if ((loc.state as any)?.admSheet && window.history.length > 1) nav(-1);
        else go(null, true);
    };
    return [value, open, close] as const;
}
