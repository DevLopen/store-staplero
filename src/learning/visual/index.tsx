/**
 * Obraz z warstwą miarową w karcie wiedzy i w pytaniu (pole `visual` w danych kroku, opcjonalne).
 * Sceny ładowane leniwie: kod i obrazy (public/kurs/messebene) pobierane dopiero, gdy kursant otworzy kartę z obrazem.
 */
import { lazy, ReactNode, Suspense } from "react";
import "./visual.css";

export const VISUAL_TYPES = ["wippe", "stapel61", "klammer"] as const;
export type VisualTyp = (typeof VISUAL_TYPES)[number];
export interface VisualData { typ: VisualTyp }

/** Nazwy w panelu admina (Kurse › Thema › Schritt). */
export const VISUAL_LABEL: Record<VisualTyp, string> = {
    wippe: "Gegengewicht: Stapler von der Seite, Schwerpunkt und Kippkante",
    stapel61: "Stapel 6 : 1 und Lot",
    klammer: "Gabel oder Klammer: Tragfähigkeit (für Fragen, Schild nach der Antwort)",
};
/** Proporcje kadru na komputerze: miejsce zarezerwowane, zanim scena się wczyta. */
const AR: Record<VisualTyp, number> = { wippe: 2500 / 1850, stapel61: 1850 / 1440, klammer: 1400 / 690 };

const SCENE = {
    wippe: lazy(() => import("./Wippe")),
    stapel61: lazy(() => import("./Stapel")),
    klammer: lazy(() => import("./Klammer")),
};

export const isVisual = (v: unknown): v is VisualData => !!v && typeof v === "object" && (VISUAL_TYPES as readonly string[]).includes((v as VisualData).typ);

/** Scena + `children` (w pytaniu: odpowiedzi i werdykt; scena „klammer” wstawia je między obraz a tabliczkę). */
export function StepVisual({ v, answered = false, children }: { v?: unknown; answered?: boolean; children?: ReactNode }) {
    if (!isVisual(v)) return <>{children}</>;
    const fallback = <><div className="b-bild"><div className="b-raum b-laedt" style={{ aspectRatio: String(AR[v.typ]) }} /></div>{children}</>;
    return <Suspense fallback={fallback}>
        {v.typ === "klammer" ? <SCENE.klammer answered={answered}>{children}</SCENE.klammer> : <>{v.typ === "wippe" ? <SCENE.wippe /> : <SCENE.stapel61 />}{children}</>}
    </Suspense>;
}
