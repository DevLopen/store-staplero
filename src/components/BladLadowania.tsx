import { Component, type ErrorInfo, type ReactNode } from "react";
import { czyBladLadowaniaPliku, przeladowanieTrwa, sprobujPrzeladowac } from "@/lib/przeladowaniePoWdrozeniu";

interface Props {
    children: ReactNode;
    /** Co pokazać, gdy przeładowanie nie pomogło. Domyślnie krótki komunikat z przyciskiem. */
    fallback?: ReactNode;
    /** Zmiana tej wartości (np. adresu strony) czyści błąd, bez przemontowania dzieci przy zwykłej nawigacji */
    resetKey?: string;
}

/**
 * Łapie błąd leniwego ładowania strony (np. stary plik po wdrożeniu) i przeładowuje stronę raz.
 * Gdy to nie pomoże albo błąd jest inny, zamiast pustego ekranu pokazuje komunikat z przyciskiem.
 */
export default class BladLadowania extends Component<Props, { blad: boolean }> {
    state = { blad: false };

    static getDerivedStateFromError() {
        return { blad: true };
    }

    componentDidUpdate(prev: Props) {
        if (this.state.blad && prev.resetKey !== this.props.resetKey) this.setState({ blad: false });
    }

    componentDidCatch(error: unknown, info: ErrorInfo) {
        if (przeladowanieTrwa() || (czyBladLadowaniaPliku(error) && sprobujPrzeladowac())) return;
        console.error("[BladLadowania]", error, info.componentStack);
    }

    render() {
        if (!this.state.blad) return this.props.children;
        if (this.props.fallback !== undefined) return this.props.fallback;
        // Strona już się przeładowuje (vite:preloadError albo błąd import()): bez migania komunikatu
        if (przeladowanieTrwa()) return <div className="min-h-screen" aria-busy="true" />;
        return (
            <div role="alert" style={{ minHeight: "60vh", display: "grid", placeItems: "center", padding: "2rem", textAlign: "center", fontFamily: "inherit" }}>
                <div>
                    <p style={{ fontSize: "1.125rem", fontWeight: 600, marginBottom: "0.5rem" }}>Die Seite konnte nicht geladen werden</p>
                    <p style={{ color: "#555", marginBottom: "1.25rem" }}>Bitte laden Sie die Seite neu.</p>
                    <button
                        type="button"
                        onClick={() => window.location.reload()}
                        style={{ padding: "0.75rem 1.5rem", borderRadius: "0.5rem", background: "#1f2937", color: "#fff", fontWeight: 600, border: 0, cursor: "pointer" }}
                    >
                        Seite neu laden
                    </button>
                </div>
            </div>
        );
    }
}
