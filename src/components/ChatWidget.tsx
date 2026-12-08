import { useState, useRef, useEffect, useCallback } from "react";
import { AlertCircle, ShieldAlert } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { CHAT, CHAT_TEL, CHAT_TEL_ANZEIGE, CHAT_MAIL } from "@/i18n/chat.i18n";
import {
    sendChatMessage,
    RateLimitError,
    SpamBlockError,
    formatBlockedTime
} from "@/services/chatApi";
import "@/styles/staplero/makieta.css";
import "@/styles/staplero/chat.css";
import { chatSeite } from "@/lib/chatSeite";

interface Message {
    id: string;
    content: string;
    role: "user" | "assistant";
    timestamp: Date;
}

// Renders assistant text — converts [label](url) markdown into clickable links
const renderMessage = (text: string): React.ReactNode => {
    const LINK_RE = /\[([^\]]+)\]\(([^)]+)\)/g;
    const nodes: React.ReactNode[] = [];
    let last = 0;
    let m: RegExpExecArray | null;
    // eslint-disable-next-line no-cond-assign
    while ((m = LINK_RE.exec(text)) !== null) {
        if (m.index > last) nodes.push(text.slice(last, m.index));
        const label = m[1];
        const href  = m[2];
        // Tylko linki strony, tel:, mailto: i https (backend też filtruje); inne zostają zwykłym tekstem
        if (!/^(\/(?!\/)|#|tel:|mailto:|https:\/\/)/i.test(href)) {
            nodes.push(m[0].slice(1, m[0].indexOf("](")));
            last = m.index + m[0].length;
            continue;
        }
        const isExternal = href.startsWith("http");
        nodes.push(
            <a
                key={m.index}
                href={href}
                target={isExternal ? "_blank" : "_self"}
                rel={isExternal ? "noopener noreferrer" : undefined}
            >
                {label}
            </a>
        );
        last = m.index + m[0].length;
    }
    if (last < text.length) nodes.push(text.slice(last));
    return nodes.length > 0 ? <>{nodes}</> : text;
};

// Proste ikony funkcjonalne (dymek rozmowy, zamknięcie, wysłanie, telefon, e-mail), bez gwiazdek i iskier
const IconDymek = () => (
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5h16v10.5H10l-4.5 3.5V16H4z" /><path d="M8 9.5h8M8 12.5h5" /></svg>
);
const IconZu = () => (
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
);
const IconSenden = () => (
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6" /></svg>
);
const IconTel = () => (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="sc-fill"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z" /></svg>
);
const IconMail = () => (
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 6h17v12h-17z" /><path d="M3.5 6.5l8.5 6.5 8.5-6.5" /></svg>
);

const istTelefon = () => window.matchMedia("(max-width: 860px)").matches;

const ChatWidget = () => {
    const { language } = useLanguage();
    const tr = (l: Record<string, string>) => l[language] || l.de;

    const [isOpen, setIsOpen] = useState(false);
    const [messages, setMessages] = useState<Message[]>([
        {
            id: "welcome",
            content: "", // powitanie w języku strony (CHAT.willkommen), patrz render
            role: "assistant",
            timestamp: new Date(),
        },
    ]);
    const [inputValue, setInputValue] = useState("");
    const [isTyping, setIsTyping] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [isBlocked, setIsBlocked] = useState(false);
    const [blockedUntil, setBlockedUntil] = useState<string | null>(null);
    const [rateLimited, setRateLimited] = useState(false);
    const scrollRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const knopfRef = useRef<HTMLButtonElement>(null);
    const fensterRef = useRef<HTMLDivElement>(null);

    // Nowa belka: „Nach oben” ustawia się obok przycisku czatu (klasa w <html>, CSS w styles/staplero/anpassungen.css)
    useEffect(() => {
        document.documentElement.classList.add("stp-mit-chat");
        return () => document.documentElement.classList.remove("stp-mit-chat");
    }, []);

    // Otwarte okno: fokus w oknie (na telefonie bez wysuwania klawiatury), na telefonie strona pod spodem stoi
    useEffect(() => {
        const html = document.documentElement;
        html.classList.toggle("chat-offen", isOpen);
        if (isOpen) {
            if (istTelefon()) fensterRef.current?.focus({ preventScroll: true });
            else inputRef.current?.focus({ preventScroll: true });
        }
        return () => html.classList.remove("chat-offen");
    }, [isOpen]);

    // Telefon: wysokość okna = widoczna część ekranu, więc klawiatura nie zasłania pola wpisywania
    useEffect(() => {
        const vv = window.visualViewport;
        const el = fensterRef.current;
        if (!isOpen || !vv || !el) return;
        const f = () => {
            el.style.setProperty("--sc-vh", `${vv.height}px`);
            el.style.setProperty("--sc-top", `${vv.offsetTop}px`);
        };
        f();
        vv.addEventListener("resize", f);
        vv.addEventListener("scroll", f);
        return () => {
            vv.removeEventListener("resize", f);
            vv.removeEventListener("scroll", f);
            el.style.removeProperty("--sc-vh");
            el.style.removeProperty("--sc-top");
        };
    }, [isOpen]);

    const schliessen = useCallback(() => {
        setIsOpen(false);
        // po zamknięciu przycisk jest znów widoczny (na telefonie był schowany pod oknem), dopiero wtedy fokus
        requestAnimationFrame(() => knopfRef.current?.focus({ preventScroll: true }));
    }, []);

    // Esc zamyka okno, fokus wraca na przycisk czatu
    useEffect(() => {
        if (!isOpen) return;
        const f = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                e.preventDefault();
                schliessen();
            }
        };
        document.addEventListener("keydown", f);
        return () => document.removeEventListener("keydown", f);
    }, [isOpen, schliessen]);

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [messages, isTyping]);

    // Sprawdź czy blokada już minęła
    useEffect(() => {
        if (blockedUntil) {
            const checkInterval = setInterval(() => {
                const now = new Date();
                const until = new Date(blockedUntil);

                if (now >= until) {
                    setIsBlocked(false);
                    setBlockedUntil(null);
                    setError(null);
                    clearInterval(checkInterval);
                }
            }, 1000);

            return () => clearInterval(checkInterval);
        }
    }, [blockedUntil]);

    // vorgabe: tekst szybkiego pytania (ta sama ścieżka co pytanie wpisane)
    const handleSend = async (vorgabe?: string) => {
        const text = vorgabe ?? inputValue;
        if (!text.trim() || isTyping || isBlocked) return;

        const userMessage: Message = {
            id: Date.now().toString(),
            content: text,
            role: "user",
            timestamp: new Date(),
        };

        setMessages((prev) => [...prev, userMessage]);
        setInputValue("");
        setIsTyping(true);
        setError(null);
        setRateLimited(false);

        try {
            // Przygotuj historię konwersacji
            const conversationHistory = messages
                .filter(msg => msg.id !== "welcome")
                .slice(-10)
                .map(msg => ({
                    role: msg.role,
                    content: msg.content
                }));

            // Wywołaj AI API
            const aiResponse = await sendChatMessage(text, conversationHistory, { language, page: chatSeite(window.location.pathname) });

            const assistantMessage: Message = {
                id: (Date.now() + 1).toString(),
                content: aiResponse,
                role: "assistant",
                timestamp: new Date(),
            };

            setMessages((prev) => [...prev, assistantMessage]);
        } catch (error: any) {
            console.error("Chat error:", error);

            // Obsługa różnych typów błędów
            if (error instanceof SpamBlockError) {
                // Trwała blokada
                setIsBlocked(true);
                setBlockedUntil(error.blockedUntil || null);
                setError(error.message);

                const blockMessage: Message = {
                    id: (Date.now() + 1).toString(),
                    content: `${error.message}\n\n${error.blockedUntil ? formatBlockedTime(error.blockedUntil) : ''}`,
                    role: "assistant",
                    timestamp: new Date(),
                };
                setMessages((prev) => [...prev, blockMessage]);
            } else if (error instanceof RateLimitError) {
                // Rate limit
                setRateLimited(true);
                setError(error.message);

                const rateLimitMessage: Message = {
                    id: (Date.now() + 1).toString(),
                    content: `${error.message}\n\n${tr(CHAT.warten)}`,
                    role: "assistant",
                    timestamp: new Date(),
                };
                setMessages((prev) => [...prev, rateLimitMessage]);

                // Auto-reset rate limit po 2 sekundach
                setTimeout(() => {
                    setRateLimited(false);
                    setError(null);
                }, 2000);
            } else {
                // Inny błąd
                setError(error.message);

                const errorMessage: Message = {
                    id: (Date.now() + 1).toString(),
                    content: tr(CHAT.fehler),
                    role: "assistant",
                    timestamp: new Date(),
                };
                setMessages((prev) => [...prev, errorMessage]);
            }
        } finally {
            setIsTyping(false);
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    // Telefon (okno na cały ekran): Tab krąży w oknie
    const fokusFalle = (e: React.KeyboardEvent) => {
        if (e.key !== "Tab" || !istTelefon() || !fensterRef.current) return;
        const el = Array.from(fensterRef.current.querySelectorAll<HTMLElement>("a[href],button:not([disabled]),input:not([disabled])"));
        if (!el.length) return;
        const erst = el[0], letzt = el[el.length - 1];
        if (e.shiftKey && (document.activeElement === erst || document.activeElement === fensterRef.current)) { e.preventDefault(); letzt.focus(); }
        else if (!e.shiftKey && document.activeElement === letzt) { e.preventDefault(); erst.focus(); }
    };

    const ohneFrage = !messages.some((m) => m.role === "user");
    const zeichen = inputValue.length;

    return (
        <div className="stp stp-chat">
            {/* Przycisk czatu: ciemny ukośny odcinek jak „Nach oben” i belka, na komputerze z napisem */}
            <button
                ref={knopfRef}
                type="button"
                onClick={() => (isOpen ? schliessen() : setIsOpen(true))}
                className="chat-knopf sc-knopf"
                aria-label={isOpen ? tr(CHAT.schliessen) : tr(CHAT.oeffnen)}
                aria-expanded={isOpen}
                aria-controls="stp-chat-fenster"
                disabled={isBlocked && !isOpen}
                data-gesperrt={isBlocked || undefined}
            >
                {isOpen ? <IconZu /> : isBlocked ? <ShieldAlert aria-hidden="true" /> : <IconDymek />}
                <span className="sc-knopf-text" aria-hidden="true">{isOpen ? tr(CHAT.schliessen) : tr(CHAT.oeffnen)}</span>
            </button>

            {/* Telefon: zaciemnienie pod oknem, dotknięcie zamyka */}
            <div className="sc-schleier" data-offen={isOpen} onClick={schliessen} aria-hidden="true" />

            {/* Okno czatu: biały arkusz ze ściętym rogiem jak menu, nagłówek w antracycie */}
            <div
                id="stp-chat-fenster"
                ref={fensterRef}
                className="sc-fenster"
                data-offen={isOpen}
                role="dialog"
                aria-labelledby="stp-chat-titel"
                aria-describedby="stp-chat-hinweis"
                tabIndex={-1}
                onKeyDown={fokusFalle}
            >
                <div className="sc-blatt">
                    <div className="sc-kopf" data-gesperrt={isBlocked || undefined}>
                        <div className="sc-kopf-zeile">
                            <h2 id="stp-chat-titel" className="sc-titel">
                                {isBlocked ? tr(CHAT.gesperrt) : tr(CHAT.titel)}
                            </h2>
                            <button type="button" className="sc-zu" onClick={schliessen} aria-label={tr(CHAT.schliessen)}>
                                <IconZu />
                            </button>
                        </div>
                        <p id="stp-chat-hinweis" className="sc-hinweis">
                            {isBlocked && blockedUntil ? formatBlockedTime(blockedUntil) : tr(CHAT.hinweis)}
                        </p>
                        <div className="sc-kontakt">
                            <a href={`tel:${CHAT_TEL}`}><IconTel />{CHAT_TEL_ANZEIGE}</a>
                            <a href={`mailto:${CHAT_MAIL}`}><IconMail />{CHAT_MAIL}</a>
                        </div>
                    </div>

                    {/* Ostrzeżenie: za dużo wiadomości albo błąd */}
                    {(error || rateLimited) && !isBlocked && (
                        <div className="sc-meldung" data-art={rateLimited ? "warten" : "fehler"}>
                            <AlertCircle aria-hidden="true" />
                            <p>{error}</p>
                        </div>
                    )}

                    <div ref={scrollRef} className="sc-verlauf" role="log" aria-live="polite" aria-relevant="additions">
                        {messages.map((message) => (
                            <div key={message.id} className="sc-nachricht" data-von={message.role}>
                                <span className="nur-leser">{message.role === "user" ? tr(CHAT.du) : tr(CHAT.assistent)}: </span>
                                {message.id === "welcome"
                                    ? tr(CHAT.willkommen)
                                    : message.role === "assistant"
                                        ? renderMessage(message.content)
                                        : message.content}
                            </div>
                        ))}

                        {/* Szybkie pytania: zwykłe przyciski, znikają po pierwszym pytaniu */}
                        {ohneFrage && !isBlocked && (
                            <div className="sc-fragen" role="group" aria-label={tr(CHAT.fragenTitel)}>
                                {CHAT.fragen.map((f, i) => (
                                    <button key={i} type="button" onClick={() => handleSend(tr(f))} disabled={isTyping || rateLimited}>
                                        {tr(f)}
                                    </button>
                                ))}
                            </div>
                        )}

                        {isTyping && (
                            <div className="sc-nachricht sc-tippt" data-von="assistant">
                                <span className="nur-leser">{tr(CHAT.schreibt)}</span>
                                <i aria-hidden="true" /><i aria-hidden="true" /><i aria-hidden="true" />
                            </div>
                        )}
                    </div>

                    <div className="sc-eingabe">
                        {isBlocked ? (
                            <div className="sc-gesperrt">
                                <ShieldAlert aria-hidden="true" />
                                <div>
                                    <p><strong>{tr(CHAT.gesperrt)}</strong></p>
                                    {blockedUntil && <p>{formatBlockedTime(blockedUntil)}</p>}
                                    <p>{tr(CHAT.gesperrtTel)}</p>
                                </div>
                            </div>
                        ) : (
                            <>
                                <div className="sc-feld">
                                    <label htmlFor="stp-chat-feld" className="nur-leser">{tr(CHAT.feldLabel)}</label>
                                    <input
                                        id="stp-chat-feld"
                                        ref={inputRef}
                                        value={inputValue}
                                        onChange={(e) => setInputValue(e.target.value)}
                                        onKeyDown={handleKeyDown}
                                        placeholder={tr(CHAT.feld)}
                                        readOnly={isTyping || rateLimited}
                                        maxLength={500}
                                        enterKeyHint="send"
                                        autoComplete="off"
                                    />
                                    <button
                                        type="button"
                                        className="sc-senden"
                                        onClick={() => handleSend()}
                                        aria-label={tr(CHAT.senden)}
                                        disabled={!inputValue.trim() || isTyping || rateLimited}
                                    >
                                        <IconSenden />
                                    </button>
                                </div>
                                {zeichen > 400 && (
                                    <p className="sc-zeichen">{tr(CHAT.zeichen).replace("{n}", String(zeichen))}</p>
                                )}
                            </>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ChatWidget;
