/**
 * Otoczka panelu admina, krok 1 przebudowy (koncepcja: public/demo/admin-koncepcja.html, docs/research-panel-admina.md).
 * Plany głębi: tło ze światłem i znakiem słownym STAPLERO (logo strony; warianty ?tlo=a|b) → szkło (pasek boczny, pasek narzędzi, pasek kart)
 * → biały materiał treści → elementy aktywne. Sekcje i trasy bez zmian (hashe /admin#…, /admin/kurse, /admin/fragen).
 * Telefon: pasek kart na dole (Bestellungen, Termine, Produkte, Suchen, Alle), „Alle” wysuwa pasek boczny jako arkusz.
 * Miejsca dla sekcji: #adm-actions (akcje w pasku narzędzi) i #adm-crumb (okruszek za tytułem), wypełniane portalem.
 * Klasa `adm-theme` na <body> nadaje wygląd także oknom dialogowym i listom rozwijanym (renderowanym poza panelem).
 */
import { ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import AdminSearch from "./AdminSearch";
import { WORDMARK_VIEWBOX, WORDMARK_LETTERS, WORDMARK_RAMP } from "./stapleroWordmark";
import "./admin-theme.css";

export type AdminSection = "firmen" | "mails" | "vorlagen" | "kurse" | "products" | "courses" | "content" | "tests" | "fragen" | "locations" | "orders" | "users" | "certificates" | "participants" | "stats";

// okrąg jako ścieżka (ikony przyjmują jedną ścieżkę)
const o = (cx: number, cy: number, r: number) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
export const I: Record<string, string> = {
    bag: "M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2",
    box: "M21 8 12 3 3 8v8l9 5 9-5zM3 8l9 5 9-5M12 13v8",
    lib: "M4 4h3v16H4zM9.5 4h3v16h-3zM15 5.2l2.8-.9 4 15.2-2.8.8z",
    book: "M3 5.5C5.5 4 8.5 4 12 6c3.5-2 6.5-2 9-.5V19c-2.5-1.5-5.5-1.5-9 .5-3.5-2-6.5-2-9-.5zM12 6v13.5",
    quiz: "M8 4H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2M9 3h6v3H9zM8.5 13l2.5 2.5 4.5-5",
    cards: "M4 7h13a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zM7 4h13a2 2 0 0 1 2 2v9M6.5 13.5h8M6.5 16.5h5",
    pin: "M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" + o(12, 9.5, 2.5),
    cal: "M6 5h12a2.5 2.5 0 0 1 2.5 2.5v10A2.5 2.5 0 0 1 18 20H6a2.5 2.5 0 0 1-2.5-2.5v-10A2.5 2.5 0 0 1 6 5zM3.5 10h17M8 3v4M16 3v4",
    user: o(12, 8, 4) + "M4 21c.8-4 4-6 8-6s7.2 2 8 6",
    people: o(9, 8, 3.5) + "M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.7c2 .6 3.2 2.4 3.5 5.3",
    seal: o(12, 9.5, 6) + "M9.5 9.6l1.8 1.8 3.3-3.4M8.6 14.5 7 22l5-2.6 5 2.6-1.6-7.5",
    chart: "M4 20V10M10 20V4M16 20v-7M22 20H2",
    arch: "M3 4h18v4H3zM5 8v12h14V8M10 12h4",
    menu: "M4 7h16M4 12h16M4 17h16",
    out: "M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H3",
    mail: "M5.5 5h13A2.5 2.5 0 0 1 21 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5v-9A2.5 2.5 0 0 1 5.5 5zM3.5 7l8.5 6.5L20.5 7",
    tpl: "M6 3h9l4 4v14H6zM15 3v4h4M9 11h7M9 15h7M9 19h4",
    web: o(12, 12, 9) + "M3.6 9h16.8M3.6 15h16.8M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18",
    search: o(11, 11, 7) + "M20 20l-3.5-3.5",
    side: "M5.5 4.5h13A2.5 2.5 0 0 1 21 7v10a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17V7a2.5 2.5 0 0 1 2.5-2.5zM9 4.5v15",
    x: "M6 6l12 12M18 6 6 18",
    grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
    firm: "M4 21V5.5A1.5 1.5 0 0 1 5.5 4h8A1.5 1.5 0 0 1 15 5.5V21M15 10h3.5a1.5 1.5 0 0 1 1.5 1.5V21M2.5 21h19M7.5 8h4M7.5 12h4M7.5 16h4",
};

type NavItem = { id: AdminSection; label: string; icon: string };
// kolejność grup: decyzja właściciela 3.12 (Verkauf na górze); Firmen (Firmenzugang z kodami) w grupie Verkauf
const GROUPS: { title: string; archive?: boolean; items: NavItem[] }[] = [
    { title: "Verkauf", items: [
        { id: "orders", label: "Bestellungen", icon: I.bag },
        { id: "products", label: "Produkte", icon: I.box },
        { id: "firmen", label: "Firmen", icon: I.firm },
    ] },
    { title: "Ausbildung", items: [
        { id: "locations", label: "Standorte & Termine", icon: I.pin },
        { id: "participants", label: "Teilnehmer", icon: I.people },
        { id: "certificates", label: "Zertifikate", icon: I.seal },
        { id: "users", label: "Benutzer", icon: I.user },
    ] },
    { title: "Kommunikation", items: [
        { id: "mails", label: "E-Mails", icon: I.mail },
        { id: "vorlagen", label: "E-Mail-Vorlagen", icon: I.tpl },
    ] },
    { title: "Inhalte", items: [
        { id: "kurse", label: "Kurse", icon: I.book },
        { id: "fragen", label: "Fragenkatalog", icon: I.cards },
    ] },
    { title: "Auswertung", items: [{ id: "stats", label: "Statistiken", icon: I.chart }] },
    // alter Kurs (vor dem Online-Kurs v2): bleibt erreichbar, aber eingeklappt
    { title: "Alter Kurs (Archiv)", archive: true, items: [
        { id: "courses", label: "Kurse (alt)", icon: I.lib },
        { id: "content", label: "Inhalte (alt)", icon: I.book },
        { id: "tests", label: "Tests (alt)", icon: I.quiz },
    ] },
];
const ALL_ITEMS = GROUPS.flatMap(g => g.items);
export const SECTION_TITLES: Record<AdminSection, string> = Object.fromEntries(ALL_ITEMS.map(i => [i.id, i.label])) as Record<AdminSection, string>;
export const sectionHref = (id: AdminSection) => (id === "fragen" ? "/admin/fragen" : id === "kurse" ? "/admin/kurse" : `/admin#${id}`);
const OWN_PAGE: AdminSection[] = ["fragen", "kurse"];
const ARCHIVE: AdminSection[] = ["courses", "content", "tests"];
export const SEARCH_NAV = ALL_ITEMS.map(i => ({ ...i, href: sectionHref(i.id) }));
// pasek kart na telefonie: trzy najczęstsze sekcje, Suchen i Alle (pasek boczny jako arkusz)
const TABS: { id: AdminSection; label: string; icon: string }[] = [
    { id: "orders", label: "Bestellungen", icon: I.bag },
    { id: "locations", label: "Termine", icon: I.cal },
    { id: "products", label: "Produkte", icon: I.box },
];

export const Ico = ({ d, className = "ic" }: { d: string; className?: string }) =>
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;

/* Znak słowny STAPLERO: wektor z logo strony (src/assets/staplero-white-cropped.svg), tu bez czarnej tabliczki. */
export const Wordmark = ({ className, grad }: { className?: string; grad?: boolean }) =>
    <svg className={className} viewBox={WORDMARK_VIEWBOX} aria-hidden="true" focusable="false">
        {/* gradienty wariantów tła: w jednostkach rysunku, więc biegną przez cały napis; kolory przystanków ustawia CSS (--g1…--g5) */}
        {grad && <defs>
            <linearGradient id="adm-wm-gx" gradientUnits="userSpaceOnUse" x1="498" y1="0" x2="1490" y2="0">
                <stop offset="0" className="g1" /><stop offset=".28" className="g2" /><stop offset=".5" className="g3" /><stop offset=".72" className="g4" /><stop offset="1" className="g5" />
            </linearGradient>
            <linearGradient id="adm-wm-gy" gradientUnits="userSpaceOnUse" x1="0" y1="888" x2="0" y2="1110">
                <stop offset="0" className="y1" /><stop offset="1" className="y2" />
            </linearGradient>
        </defs>}
        <path className="wm-l" fillRule="evenodd" d={WORDMARK_LETTERS} />
        <path className="wm-r" fillRule="evenodd" d={WORDMARK_RAMP} />
    </svg>;

const TLA = ["a", "b", "c", "d", "e", "f"] as const;
type Tlo = (typeof TLA)[number];
/* Plan tła: jedno światło z lewej góry i znak słowny STAPLERO jako część podłoża. Leży pod wszystkim, nie przewija się.
   Warianty (?tlo=…, zapamiętywane): a = tłoczony w podłożu, b = tłoczony z przygaszoną rampą,
   c = kolory logo (białe litery, pomarańczowa rampa), d = gradient marki (pomarańcz → bursztyn),
   e = pastelowe szkło z kolorowym światłem, f = kolor tylko w środku napisu. */
function Backdrop({ v }: { v: Tlo }) {
    return <div className={`adm-bg adm-bg-${v}`} aria-hidden="true">
        <div className="adm-wm">
            <Wordmark className="lo" /><Wordmark className="hi" /><Wordmark className="face" grad />
        </div>
    </div>;
}

const readTlo = (): Tlo => {
    try {
        const p = new URLSearchParams(window.location.search).get("tlo");
        if (p && (TLA as readonly string[]).includes(p)) localStorage.setItem("adm-tlo", p);
        const v = localStorage.getItem("adm-tlo");
        return (TLA as readonly string[]).includes(v ?? "") ? (v as Tlo) : "a";
    } catch { return "a"; }
};

/* Skróty: N = „neu” w bieżącej sekcji (sekcja słucha zdarzenia adm:new), / = wyszukiwarka. Nie działają podczas pisania ani przy otwartym oknie. */
const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
const overlayOpen = () => !!document.querySelector('[role="dialog"], [role="alertdialog"], [role="listbox"], [role="menu"]');
export const ADM_NEW = "adm:new";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const auth = () => ({ Authorization: `Bearer ${localStorage.getItem("token")}` });
const initials = (n: string) => n.trim().split(/\s+/).filter(Boolean).map(x => x[0]).join("").slice(0, 2).toUpperCase() || "A";

export default function AdminShell({ active, onSelect, onLogout, children, actions }: {
    active: AdminSection; onSelect?: (s: AdminSection) => void; onLogout?: () => void; children: ReactNode; actions?: ReactNode;
}) {
    const loc = useLocation();
    const [open, setOpen] = useState(false);          // pasek boczny wysunięty (tablet, telefon)
    const [hidden, setHidden] = useState(() => localStorage.getItem("adm-side-off") === "1"); // ukryty na komputerze
    const [arch, setArch] = useState(() => ARCHIVE.includes(active));
    const [unread, setUnread] = useState(0);
    const [me, setMe] = useState<{ name: string; email: string } | null>(null);
    const [tlo] = useState<Tlo>(readTlo);
    const [searchOpen, setSearchOpen] = useState(false);
    const page = useRef<HTMLElement>(null);

    useEffect(() => {
        const load = () => fetch(`${API}/inbox/stats`, { headers: auth() })
            .then(r => (r.ok ? r.json() : null)).then(d => d && setUnread(d.unread || 0)).catch(() => {});
        load();
        const t = window.setInterval(load, 60000);
        return () => clearInterval(t);
    }, [active]);
    useEffect(() => {
        fetch(`${API}/auth/me`, { headers: auth() }).then(r => (r.ok ? r.json() : null))
            .then(d => d?.user && setMe({ name: d.user.name || d.user.email, email: d.user.email })).catch(() => {});
    }, []);
    useEffect(() => {
        document.body.classList.add("adm-theme");
        return () => document.body.classList.remove("adm-theme");
    }, []);
    useEffect(() => { if (ARCHIVE.includes(active)) setArch(true); }, [active]);
    // wejście treści po zmianie sekcji: tylko transform/opacity, bez ruchu przy ograniczonym ruchu
    useLayoutEffect(() => {
        setOpen(false);
        window.scrollTo({ top: 0 });
        const el = page.current;
        if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches || !el.animate) return;
        el.animate([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 220, easing: "cubic-bezier(.2,.8,.2,1)" });
    }, [active, loc.pathname]);
    useEffect(() => {
        if (!open) return;
        const k = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
        window.addEventListener("keydown", k);
        return () => window.removeEventListener("keydown", k);
    }, [open]);

    useEffect(() => {
        const k = (e: KeyboardEvent) => {
            if (e.metaKey || e.ctrlKey || e.altKey || typing(e.target) || overlayOpen()) return;
            if (e.key === "n" || e.key === "N") { e.preventDefault(); window.dispatchEvent(new Event(ADM_NEW)); }
            else if (e.key === "/") { e.preventDefault(); setSearchOpen(true); }
        };
        window.addEventListener("keydown", k);
        return () => window.removeEventListener("keydown", k);
    }, []);
    // pasek narzędzi: mocniejszy cień, gdy treść jest pod nim (po przewinięciu)
    const [scrolled, setScrolled] = useState(false);
    useEffect(() => {
        const s = () => setScrolled(window.scrollY > 8);
        s();
        window.addEventListener("scroll", s, { passive: true });
        return () => window.removeEventListener("scroll", s);
    }, []);

    const logout = () => { if (onLogout) onLogout(); else { localStorage.removeItem("token"); window.location.href = "/login"; } };
    const toggleSide = () => {
        if (window.matchMedia("(max-width: 1080px)").matches) { setOpen(x => !x); return; }
        setHidden(h => { localStorage.setItem("adm-side-off", h ? "0" : "1"); return !h; });
    };
    const navTo = (id: AdminSection, cls: string, inner: ReactNode, key?: string) => onSelect && !OWN_PAGE.includes(id)
        ? <button key={key} type="button" className={cls} aria-current={active === id ? "page" : undefined} onClick={() => onSelect(id)}>{inner}</button>
        : <Link key={key} to={sectionHref(id)} className={cls} aria-current={active === id ? "page" : undefined} onClick={() => setOpen(false)}>{inner}</Link>;
    const inTabs = TABS.some(t => t.id === active);

    return <div className={`adm ${hidden ? "side-off" : ""} ${open ? "side-on" : ""}`}>
        <Backdrop v={tlo} />
        <aside className="adm-side adm-glass" aria-label="Bereiche" id="adm-side">
            <div className="adm-side-grab" aria-hidden="true" />
            <Link to="/admin#orders" className="adm-brand" aria-label="Staplero, zu den Bestellungen" onClick={() => onSelect?.("orders")}>
                <span className="adm-logo"><Wordmark /></span>
            </Link>
            <nav className="adm-navs">
                {GROUPS.map(g => <div key={g.title} className={`adm-grp ${g.archive ? "arch" : ""}`}>
                    {g.archive
                        ? <button type="button" className="adm-grp-t adm-grp-btn" aria-expanded={arch} onClick={() => setArch(a => !a)}>{g.title}<Ico d={arch ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6"} /></button>
                        : <div className="adm-grp-t">{g.title}</div>}
                    {(!g.archive || arch) && g.items.map(it => navTo(it.id, "adm-nav",
                        <><Ico d={it.icon} /><span className="adm-nav-l">{it.label}</span>{it.id === "mails" && unread > 0 && <span className="adm-cnt" aria-label={`${unread} ungelesen`}>{unread}</span>}</>, it.id))}
                </div>)}
            </nav>
            <div className="adm-sp" />
            <a href="/" className="adm-nav"><Ico d={I.web} /><span className="adm-nav-l">Zur Website</span></a>
            <div className="adm-me">
                <span className="adm-me-av" aria-hidden="true">{initials(me?.name || "Admin")}</span>
                <span className="adm-me-t"><b>{me?.name || "Admin"}</b><small>{me?.email || "Administrator"}</small></span>
                <button type="button" className="adm-tb" onClick={logout} aria-label="Abmelden" title="Abmelden"><Ico d={I.out} /></button>
            </div>
        </aside>
        <div className="adm-scrim" onClick={() => setOpen(false)} aria-hidden="true" />
        <div className="adm-main">
            <header className="adm-top adm-glass" data-scrolled={scrolled || undefined}>
                <div className="adm-top-lead">
                    <button type="button" className="adm-tb adm-side-tg" aria-label="Seitenleiste ein- oder ausblenden" aria-controls="adm-side" onClick={toggleSide}><Ico d={I.side} /></button>
                    {/* logo w pasku narzędzi, gdy pasek boczny jest schowany (komputer) albo jest arkuszem (telefon, tablet) */}
                    <Link to="/admin#orders" className="adm-brand adm-brand-top" aria-label="Staplero, zu den Bestellungen" onClick={() => onSelect?.("orders")}><span className="adm-logo"><Wordmark /></span></Link>
                    <h1 className="adm-title">{SECTION_TITLES[active]}</h1>
                    <span className="adm-crumb" id="adm-crumb" />
                </div>
                <div className="adm-top-mid"><AdminSearch nav={SEARCH_NAV} onSelect={onSelect} open={searchOpen} setOpen={setSearchOpen} /></div>
                <div className="adm-top-trail" id="adm-actions">
                    {actions}
                </div>
            </header>
            <main className="adm-page" ref={page}>{children}</main>
        </div>
        <nav className="adm-tabbar adm-glass" aria-label="Hauptbereiche">
            {TABS.map(t => navTo(t.id, "adm-tab", <><Ico d={t.icon} /><span>{t.label}</span></>, t.id))}
            <button type="button" className="adm-tab adm-tab-search" onClick={() => setSearchOpen(true)}><Ico d={I.search} /><span>Suchen</span></button>
            <button type="button" className="adm-tab adm-tab-more" aria-expanded={open} aria-controls="adm-side" aria-current={!inTabs ? "page" : undefined} onClick={() => setOpen(x => !x)}><Ico d={I.grid} /><span>Alle</span></button>
        </nav>
    </div>;
}
