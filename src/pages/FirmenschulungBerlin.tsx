import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import Seo from "@/components/Seo";
import { useHeroCta } from "@/components/staplero/heroCta";
import { useToast } from "@/hooks/use-toast";
import { getRecaptchaToken, loadRecaptcha } from "@/lib/recaptcha";
import "@/styles/staplero/makieta-kurs.css";
import "@/styles/staplero/seiten-uklad.css";
import { CONTACT, FAQ, OG_IMAGE, PAGE_URL, SEO, buildJsonLd } from "@/seo/firmenschulung.seo";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// ─── Inhalte (nur Deutsch) ────────────────────────────────────────────────────

const FACTS = [
    { value: "1 bis 3 Tage", label: "je nach Vorerfahrung, Standard: 2 Tage" },
    { value: "Ort nach Wahl", label: "bei Ihnen im Betrieb oder in unserer Schulungshalle in Berlin" },
    { value: "6 Sprachen", label: "Deutsch, Englisch, Polnisch, Ukrainisch, Russisch, Rumänisch" },
    { value: "DGUV 68 & 308-001", label: "bundesweit anerkannter Staplerschein" },
];

const SERVICES = [
    {
        title: "Staplerschein für Gabelstaplerfahrer",
        text: "Erstausbildung nach DGUV Vorschrift 68 und DGUV Grundsatz 308-001: Theorie mit schriftlicher Prüfung, Praxis mit Fahrprüfung.",
    },
    {
        title: "Zusatzausbildung Flurförderzeuge",
        text: "Für weitere Gerätearten, z. B. Schubmaststapler oder Elektro-Ameise, abgestimmt auf Ihre Geräte und die Vorerfahrung Ihrer Mitarbeitenden.",
    },
    {
        title: "Jährliche Unterweisung",
        text: "Pflicht-Unterweisungen nach DGUV Vorschrift 1 für Ihre Belegschaft, auch als Inhouse-Variante direkt im Betrieb.",
    },
    {
        title: "Schulung in Ihrer Sprache",
        text: "Deutsch, Englisch, Polnisch, Ukrainisch, Russisch oder Rumänisch. Die Schulung findet vollständig in der gewünschten Sprache statt.",
    },
];

const STEPS = [
    { title: "Anfrage", text: "Sie nennen uns Mitarbeiterzahl, Ort, Geräteart und Vorerfahrung Ihrer Teilnehmenden." },
    { title: "Individuelles Angebot", text: "Wir planen Termin, Gruppengröße und Ablauf passend zu Ihrem Betrieb und erstellen Ihr Angebot." },
    { title: "Schulung am Ort Ihrer Wahl", text: "Bei Ihnen im Betrieb oder in unserer Schulungshalle in Berlin. Tag 1: Theorie mit schriftlicher Prüfung. Tag 2: Praxis mit Fahrprüfung." },
    { title: "Staplerschein", text: "Alle Teilnehmenden, die bestehen, erhalten den Staplerschein. Digital als PDF, für Apple Wallet und Google Wallet." },
];

const VARIANTS = [
    { days: "2 Tage", name: "Standard", text: "Gabelstapler: Tag 1 Theorie mit schriftlicher Prüfung, Tag 2 Praxis mit Fahrprüfung." },
    { days: "1 Tag", name: "Verkürzt", text: "Für Teilnehmende mit mindestens 6 Monaten Praxiserfahrung." },
    { days: "3 Tage", name: "Erweitert", text: "Z. B. bei Schubmaststaplern, mit mehr Zeit für Theorie und Fahrpraxis." },
];

const WE_BRING = [
    "Erfahrene Trainer",
    "Alle erforderlichen Schulungsunterlagen",
    "Theorieprüfung (schriftlich) und Fahrprüfung",
    "Staplerschein für alle, die bestehen",
];

const YOU_PROVIDE = [
    "Ruhiger Raum mit Tischen und Stühlen (Theorie)",
    "Geeigneter Übungsbereich, z. B. Lagerfläche oder Betriebshof",
    "Funktionsfähiger Gabelstapler",
    "Europaletten und idealerweise Gitterboxen",
];

const PARTICIPANTS_BRING = [
    "Gültiger Ausweis (Personalausweis oder Reisepass)",
    "Sicherheitsschuhe (Pflicht für den praktischen Teil)",
];

const LANGUAGES: { code: string; name: string }[] = [
    { code: "DE", name: "Deutsch" },
    { code: "EN", name: "English" },
    { code: "PL", name: "Polski" },
    { code: "UK", name: "Українська" },
    { code: "RU", name: "Русский" },
    { code: "RO", name: "Română" },
];

const BENEFITS = [
    "Individuelle Preisgestaltung je nach Mitarbeiteranzahl",
    "Schulung bei Ihnen im Betrieb (deutschlandweit) oder in unserer Schulungshalle in Berlin",
    "Flexible Terminplanung nach Ihren Bedürfnissen",
    "Jährliche Unterweisungen für Ihre gesamte Belegschaft",
    "Mehrsprachige Ausbildung in sechs Sprachen",
    "Persönlicher Ansprechpartner für Ihr Unternehmen",
];

// ─── Seite ────────────────────────────────────────────────────────────────────

const FirmenschulungBerlin = () => {
    const { toast } = useToast();
    const jsonLd = useMemo(() => buildJsonLd(), []);

    const [form, setForm] = useState({
        name: "", company: "", email: "", phone: "",
        employees: "", equipment: "", venue: "Noch offen", location: "Berlin", message: "", website: "",
    });
    const [sending, setSending] = useState(false);
    const formLoadedAtRef = useRef(Date.now());
    // Telefon: dolna belka wjeżdża dopiero po przewinięciu poniżej przycisków hero
    const heroAktion = useRef<HTMLDivElement>(null);
    useHeroCta(heroAktion);

    useEffect(() => { loadRecaptcha(); }, []);

    const set = (field: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        setForm((prev) => ({ ...prev, [field]: e.target.value }));

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSending(true);
        try {
            const recaptchaToken = await getRecaptchaToken("contact");

            // Der Kontakt-Endpoint kennt nur "message" — Zusatzangaben hängen wir als Block an.
            const details = [
                form.employees && `Anzahl Teilnehmende (zu schulen): ${form.employees}`,
                form.equipment && `Geräteart: ${form.equipment}`,
                form.venue && `Gewünschter Ort der Schulung: ${form.venue}`,
                form.location && `Stadt: ${form.location}`,
            ].filter(Boolean).join("\n");
            const message = [
                "[Anfrage Firmenschulung Berlin]",
                form.message.trim(),
                details && `\nAngaben zur Schulung:\n${details}`,
            ].filter(Boolean).join("\n");

            const response = await fetch(`${API_URL}/contact`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: form.name,
                    email: form.email,
                    phone: form.phone,
                    company: form.company,
                    message,
                    website: form.website,
                    formRenderedAt: formLoadedAtRef.current,
                    recaptchaToken,
                }),
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || "Fehler");

            toast({ title: "Anfrage gesendet", description: "Vielen Dank! Wir melden uns schnellstmöglich mit Ihrem Angebot." });
            setForm({ name: "", company: "", email: "", phone: "", employees: "", equipment: "", venue: "Noch offen", location: "Berlin", message: "", website: "" });
            formLoadedAtRef.current = Date.now();
        } catch {
            toast({
                title: "Senden fehlgeschlagen",
                description: `Bitte versuchen Sie es erneut oder schreiben Sie uns an ${CONTACT.email}.`,
                variant: "destructive",
            });
        } finally {
            setSending(false);
        }
    };

    const B = "/img/start/";
    const feld = (id: string, text: string, node: React.ReactNode, breit = false) => (
        <label htmlFor={id} className={breit ? "fa-breit" : undefined}>{text}{node}</label>
    );

    // Układ: nowy wygląd (.stp). Treść, FAQ i formularz jak na produkcji; bez etykiet nad nagłówkami.
    return (
        <div className="stp firmenseite">
            <Seo title={SEO.title} description={SEO.description} url={PAGE_URL} image={OG_IMAGE} jsonLd={jsonLd} />
            <Navbar cta={{ href: "#anfrage", label: "Angebot anfordern" }} />

            <main id="inhalt" className="strecke">
                {/* ── Pierwszy ekran: co, dla kogo, dowód (tabliczka faktów), jeden przycisk i telefon ── */}
                <section className="fa-hero" id="top">
                    <div className="fa-hero-text">
                        <nav aria-label="Breadcrumb" className="fa-pfad">
                            <Link to="/">Startseite</Link>
                            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
                            <span aria-current="page">Firmenschulung Berlin</span>
                        </nav>
                        <h1>{SEO.h1}</h1>
                        <p className="gross">
                            Wir schulen Ihre Mitarbeitenden bei Ihnen im Betrieb oder in unserer eigenen Schulungshalle
                            in Berlin, nach DGUV Vorschrift 68 und DGUV Grundsatz 308-001. Mehrsprachig, flexibel geplant und mit
                            bundesweit anerkanntem Staplerschein.
                        </p>
                        <div className="hero-aktion" ref={heroAktion}>
                            <a className="knopf knopf-signal knopf-gross" href="#anfrage">Angebot anfordern</a>
                            <a className="knopf knopf-glas knopf-gross" href={`tel:${CONTACT.phones[0].href}`}>{CONTACT.phones[0].display}</a>
                        </div>
                    </div>
                    <figure className="fa-bild duo">
                        <img src={`${B}echt-parcours.webp`} alt="Schulungshalle von Staplero in Berlin: Übungsparcours mit Pylonen, Absperrpfosten und Bodenmarkierungen"
                            width={680} height={510} decoding="async" {...{ fetchpriority: "high" }} />
                    </figure>
                    <ul className="fakten beleg fa-beleg" aria-label="Auf einen Blick">
                        {FACTS.map(({ value, label }) => <li key={value}><strong>{value}</strong><span>{label}</span></li>)}
                    </ul>
                </section>

                {/* ── Dwie drogi do szkolenia + „Auf einen Blick” ── */}
                <section className="fa-wege papier" id="wege">
                    <div className="fa-wege-text">
                        <h2>Gabelstaplerschulung für Firmen in Berlin</h2>
                        <p className="gross">
                            Sie möchten Mitarbeitende zum Staplerfahrer qualifizieren? Sie haben die Wahl: Wir schulen
                            direkt bei Ihnen im Betrieb in Berlin, an Ihren Geräten und zu einem Zeitpunkt, der zu Ihrem
                            Betriebsablauf passt. Oder Ihr Team trainiert in unserer eigenen Schulungshalle in Berlin.
                        </p>
                        <p>
                            Die Ausbildung besteht aus einem Theorieteil mit schriftlicher Prüfung und einem Praxisteil
                            mit Fahrprüfung. Unsere Trainer bringen alle erforderlichen Schulungsunterlagen mit.
                            Ob einzelne Neueinsteiger oder ganze Schichtteams: Termin, Gruppengröße und Geräteart
                            planen wir individuell mit Ihnen.
                        </p>
                        <div className="fa-zwei">
                            <article>
                                <h3>Bei Ihnen im Betrieb</h3>
                                <p>Wir kommen in Ihr Lager, Ihre Produktionshalle oder auf Ihren Betriebshof. Ihr Team bleibt vor Ort und übt an Ihren eigenen Geräten.</p>
                            </article>
                            <article>
                                <h3>In unserer Schulungshalle in Berlin</h3>
                                <p>Ihr Team trainiert in unserer eigenen Halle, an klassischen Frontstaplern und Schubmaststaplern (Hochregalstaplern). Sie müssen weder Raum noch Übungsbereich noch Stapler bereitstellen.</p>
                            </article>
                        </div>
                    </div>
                    <aside className="blatt fa-blick">
                        <h3>Auf einen Blick</h3>
                        <dl className="fa-daten">
                            {[
                                ["Ort", "Bei Ihnen im Betrieb (Berlin, auf Wunsch deutschlandweit) oder in unserer Schulungshalle in Berlin"],
                                ["Dauer", "1 bis 3 Tage, Standard: 2 Tage"],
                                ["Sprachen", "Deutsch, Englisch, Polnisch, Ukrainisch, Russisch, Rumänisch"],
                                ["Abschluss", "Staplerschein nach DGUV Vorschrift 68 / Grundsatz 308-001"],
                                ["Preis", "Individuelles Angebot nach Teilnehmerzahl"],
                            ].map(([dt, dd]) => <div key={dt}><dt>{dt}</dt><dd>{dd}</dd></div>)}
                        </dl>
                        <a className="knopf knopf-dunkel" href="#anfrage">Angebot anfordern</a>
                    </aside>
                </section>

                {/* ── Szkolenia i czas trwania ── */}
                <section className="inhalte beton fa-leistungen" id="leistungen">
                    <div className="inh-leistungen">
                        <h2>Unsere Firmenschulungen im Überblick</h2>
                        <ul className="inh-vier">
                            {SERVICES.map(({ title, text }) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}
                        </ul>
                    </div>
                    <div className="inh-themen blatt">
                        <h2>Wie lange dauert die Staplerschulung?</h2>
                        <ul className="fa-dauer">
                            {VARIANTS.map(({ days, name, text }) => (
                                <li key={days}><p className="fa-tage">{days}</p><div><h3>{name}</h3><p>{text}</p></div></li>
                            ))}
                        </ul>
                    </div>
                </section>

                {/* ── Przebieg: kolejność ma znaczenie, więc zwykłe 1 2 3 4 ── */}
                <section className="fa-ablauf dunkel" id="ablauf">
                    <h2>So läuft Ihre Firmenschulung ab</h2>
                    <ol className="fa-schritte">
                        {STEPS.map(({ title, text }) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}
                    </ol>
                </section>

                {/* ── Kto co zapewnia ── */}
                <section className="fa-mit papier" id="vorbereitung">
                    <div className="fa-mit-kopf">
                        <div className="fa-kopf">
                            <h2>Wer bringt was mit?</h2>
                            <p className="gross">
                                Bei einer Schulung in unserer Schulungshalle in Berlin entfällt die Bereitstellung von Raum, Übungsbereich und Stapler. Wir schulen an klassischen Frontstaplern und Schubmaststaplern (Hochregalstaplern).
                            </p>
                        </div>
                        <div className="fa-fotos">
                            <figure className="duo fa-foto-1">
                                <img src={`${B}sala.webp`} srcSet={`${B}sala-640.webp 640w, ${B}sala.webp 1013w`} sizes="(max-width: 860px) 60vw, 26vw"
                                    alt="Theorieunterricht bei einer Staplerschulung" width={1013} height={779} loading="lazy" decoding="async" />
                            </figure>
                            <figure className="duo fa-foto-2">
                                <img src={`${B}echt-praxis-rueckblick.webp`} srcSet={`${B}echt-praxis-rueckblick-640.webp 640w, ${B}echt-praxis-rueckblick.webp 1200w`} sizes="(max-width: 860px) 60vw, 26vw"
                                    alt="Schulungshalle für die praktische Staplerausbildung: Elektro-Gabelstapler im Parcours mit Pylonen" width={1200} height={900} loading="lazy" decoding="async" />
                            </figure>
                        </div>
                    </div>
                    <div className="fa-drei">
                        {[
                            { title: "Das bringt STAPLERO mit", items: WE_BRING },
                            { title: "Das stellen Sie im Betrieb bereit", items: YOU_PROVIDE },
                            { title: "Das bringen Teilnehmende mit", items: PARTICIPANTS_BRING },
                        ].map(({ title, items }) => (
                            <article key={title}><h3>{title}</h3><ul className="punkte">{items.map((i) => <li key={i}>{i}</li>)}</ul></article>
                        ))}
                    </div>
                </section>

                {/* ── Języki, zasięg, korzyści ── */}
                <section className="fa-sprache beton" id="sprachen">
                    <div>
                        <h2>Schulung in Ihrer Sprache</h2>
                        <p className="gross">
                            Verständnis ist die Grundlage für sicheres Arbeiten. Deshalb führen wir die Schulung
                            vollständig in der Sprache Ihrer Mitarbeitenden durch. Für Schulungen in rumänischer Sprache
                            fällt ein Dolmetscherzuschlag von 179,99 € netto pro Tag an.
                        </p>
                        <ul className="fa-sprachen" aria-label="Verfügbare Sprachen">
                            {LANGUAGES.map((l) => <li key={l.code} lang={l.code.toLowerCase()}>{l.name}</li>)}
                        </ul>
                    </div>
                    <div>
                        <h2>Firmenschulungen in Berlin und deutschlandweit</h2>
                        <p>
                            Unsere Firmenschulungen finden dort statt, wo Sie es möchten: bei Ihnen im Lager, in Ihrer
                            Produktionshalle oder auf Ihrem Betriebshof in Berlin, oder in unserer eigenen Schulungshalle in Berlin.
                            Ob Logistik, Produktion oder Handel: Wir stimmen Inhalte und Praxisübungen auf Ihre Geräte
                            und Abläufe ab.
                        </p>
                        <p>Darüber hinaus schulen wir Unternehmen deutschlandweit. Unsere Standorte: {CONTACT.locations.join(", ")}</p>
                    </div>
                    <div className="fa-vorteile-block">
                        <h3>Ihre Vorteile</h3>
                        <ul className="punkte fa-vorteile">{BENEFITS.map((b) => <li key={b}>{b}</li>)}</ul>
                    </div>
                </section>

                {/* ── FAQ: treść z produkcji (firmenschulung.seo.ts), ta sama co w JSON-LD ── */}
                <section className="fa-fragen papier" id="fragen">
                    <div className="fa-fragen-kopf">
                        <h2>Häufige Fragen zur Firmenschulung</h2>
                        <p><Link className="textlink" to="/#fragen">Fragen von Privatpersonen</Link></p>
                    </div>
                    {[FAQ.slice(0, Math.floor(FAQ.length / 2)), FAQ.slice(Math.floor(FAQ.length / 2))].map((teil, t) => (
                        <div className="fragen-liste blatt" key={t}>
                            {teil.map((item, i) => (
                                <details key={item.q} open={t === 0 && i === 0}>
                                    <summary><h3>{item.q}</h3></summary>
                                    <p>{item.a}</p>
                                    {item.bullets && <ul className="punkte">{item.bullets.map((b) => <li key={b}>{b}</li>)}</ul>}
                                </details>
                            ))}
                        </div>
                    ))}
                </section>

                {/* ── Zapytanie: formularz jak na produkcji (te same pola i ten sam endpoint) ── */}
                <section className="kontakt dunkel" id="anfrage">
                    <div className="kontakt-text">
                        <h2>Jetzt Angebot für Ihre Firmenschulung anfordern</h2>
                        <p className="gross">Schildern Sie uns kurz Ihren Bedarf. Wir melden uns schnellstmöglich mit einem individuellen Angebot.</p>
                        <ul className="kontakt-wege">
                            {CONTACT.phones.map((p) => <li key={p.href}><a href={`tel:${p.href}`}>{p.display}</a></li>)}
                            <li><a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a></li>
                        </ul>
                        <p className="klein">{CONTACT.hours}</p>
                    </div>

                    <form onSubmit={handleSubmit} className="formular fa-formular">
                        {/* Honeypot — für Menschen unsichtbar */}
                        <div className="falle" aria-hidden>
                            <label htmlFor="b2b-website">Website</label>
                            <input id="b2b-website" tabIndex={-1} autoComplete="off" value={form.website} onChange={set("website")} />
                        </div>
                        {feld("b2b-name", "Ansprechpartner *", <input id="b2b-name" type="text" autoComplete="name" value={form.name} onChange={set("name")} required maxLength={150} />)}
                        {feld("b2b-company", "Unternehmen", <input id="b2b-company" type="text" autoComplete="organization" value={form.company} onChange={set("company")} />)}
                        {feld("b2b-email", "E-Mail *", <input id="b2b-email" type="email" autoComplete="email" value={form.email} onChange={set("email")} required />)}
                        {feld("b2b-phone", "Telefon", <input id="b2b-phone" type="tel" autoComplete="tel" value={form.phone} onChange={set("phone")} />)}
                        {feld("b2b-employees", "Anzahl Teilnehmende", <input id="b2b-employees" type="text" inputMode="numeric" value={form.employees} onChange={set("employees")} placeholder="Wie viele Personen sollen geschult werden?" />)}
                        {feld("b2b-equipment", "Geräteart", <input id="b2b-equipment" type="text" value={form.equipment} onChange={set("equipment")} placeholder="z. B. Frontstapler" />)}
                        {feld("b2b-venue", "Wo soll die Schulung stattfinden?", (
                            <select id="b2b-venue" value={form.venue} onChange={(e) => setForm((prev) => ({ ...prev, venue: e.target.value }))}>
                                <option>Noch offen</option>
                                <option>Bei uns im Betrieb</option>
                                <option>In Ihrer Schulungshalle (Berlin)</option>
                            </select>
                        ))}
                        {feld("b2b-location", "Stadt", <input id="b2b-location" type="text" value={form.location} onChange={set("location")} />)}
                        {feld("b2b-message", "Ihre Nachricht *", <textarea id="b2b-message" rows={4} value={form.message} onChange={set("message")} required placeholder="Wunschtermin, Sprache, Vorerfahrung der Teilnehmenden …" />, true)}
                        <button type="submit" className="knopf knopf-signal fa-breit" disabled={sending}>{sending ? "Wird gesendet …" : "Angebot anfordern"}</button>
                        <p className="klein fa-breit">
                            Mit dem Absenden stimmen Sie der Verarbeitung Ihrer Angaben zur Bearbeitung Ihrer Anfrage zu.
                            Details in unserer <Link to="/datenschutz">Datenschutzerklärung</Link>.
                        </p>
                    </form>
                </section>
            </main>

            <Footer />
        </div>
    );
};

export default FirmenschulungBerlin;
