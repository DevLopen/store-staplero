import Markdown, { type Components } from "react-markdown";
import { Link } from "react-router-dom";

/**
 * Tekst odpowiedzi asystenta czatu: prosty markdown zamieniony na elementy React (react-markdown, bez rehype-raw,
 * więc surowy HTML z odpowiedzi nigdy nie trafia do strony). Zostają tylko: akapity, nowe linie, **pogrubienie**,
 * *kursywa*, listy „- ”, „* ”, „1. ” i linki. Nagłówki „#” stają się pogrubionym akapitem, reszta (obrazy, kod,
 * cytaty, linie) jest rozwijana do samego tekstu albo pomijana.
 */

const DOZWOLONE = ["p", "br", "strong", "em", "ul", "ol", "li", "a", "h1", "h2", "h3", "h4", "h5", "h6"];

/** Linki: ścieżki strony, #kotwice, tel:, mailto:, http(s). Inne (javascript:, data:, //host) dostają pusty adres i zostają tekstem. */
export const bezpiecznyLink = (href: string): string => {
    const h = href.trim();
    return /^(\/(?!\/)|#|tel:|mailto:|https?:\/\/)/i.test(h) ? h : "";
};

/**
 * Tekst w trakcie pisania: niedomknięte „**” (albo pojedyncza „*” kursywy) na końcu nie pokazuje gwiazdek.
 * Liczy tylko znaczniki poza początkiem linii listy („* ”).
 */
export const domknij = (text: string): string => {
    let t = text;
    const bold = t.match(/\*\*/g)?.length ?? 0;
    if (bold % 2 === 1) {
        const i = t.lastIndexOf("**");
        t = t.slice(0, i) + t.slice(i + 2);
    }
    const bezList = t.replace(/^(\s*)\* /gm, "$1  ").replace(/\*\*/g, "");
    const em = bezList.match(/\*/g)?.length ?? 0;
    if (em % 2 === 1) {
        const i = t.lastIndexOf("*");
        if (t[i - 1] !== "*" && t[i + 1] !== "*") t = t.slice(0, i) + t.slice(i + 1);
    }
    return t;
};

const naglowek: Components["h1"] = ({ children }) => <p><strong>{children}</strong></p>;

const zbuduj = (poLinku?: () => void): Components => ({
    h1: naglowek, h2: naglowek, h3: naglowek, h4: naglowek, h5: naglowek, h6: naglowek,
    a: ({ href, children }) => {
        const h = href ? bezpiecznyLink(href) : "";
        if (!h) return <>{children}</>;
        if (/^https?:\/\//i.test(h)) {
            return <a href={h} target="_blank" rel="noopener noreferrer">{children}</a>;
        }
        // Ścieżka strony bez kotwicy: przez router (bez przeładowania); kotwice, tel: i mailto: zwykłym linkiem
        if (h.startsWith("/") && !h.includes("#")) {
            return <Link to={h} onClick={poLinku}>{children}</Link>;
        }
        return <a href={h} onClick={h.startsWith("/") || h.startsWith("#") ? poLinku : undefined}>{children}</a>;
    },
});

const ChatText = ({ text, poLinku }: { text: string; poLinku?: () => void }) => (
    <div className="sc-text">
        <Markdown
            allowedElements={DOZWOLONE}
            unwrapDisallowed
            skipHtml
            urlTransform={bezpiecznyLink}
            components={zbuduj(poLinku)}
        >
            {domknij(text)}
        </Markdown>
    </div>
);

export default ChatText;
