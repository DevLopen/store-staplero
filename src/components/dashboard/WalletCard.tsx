import { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import logo from "@/assets/staplero/img/logo.svg";
import { useLanguage } from "@/contexts/LanguageContext";
import { PanelCertificate, verifyUrl } from "./panelUtils";
import "@/styles/staplero/makieta.css";
import "@/styles/staplero/makieta-konto.css";
import "@/styles/staplero/makieta-bereich.css";
import "@/styles/staplero/makieta-karte.css";
import "@/styles/staplero/konto-uklad.css";

/**
 * Staplerschein jako karta w formacie dowodu (ID-1, 85,6 x 54 mm), według makiety rundy 24 (zertifikat-karte.html).
 * Przód i tył, przełączane przyciskiem (konto, weryfikacja). Na karcie tylko dane, które system ma:
 * imię i nazwisko, data wydania, Ausbildungsstelle (stała, jak w PDF), Ausbilder (gdy wpisany), numer, stopnie (stufen), data kursu.
 * Od 7.12: data urodzenia (tylko w koncie; /verify jej nie dostaje z API) i wózek szkoleniowy z udźwigiem (kolumna na tyle karty, gdy wpisany).
 * Zdjęcie kursanta (7.12): adres obrazka podaje strona (konto: GET /certificates/:id/photo z sesją, /verify: /certificates/verify/:nr/photo).
 * Bez zdjęcia albo gdy obrazek się nie wczyta: zarys z podpisem „Lichtbild” jak w makiecie.
 * Teoria (online) i Staplerschein przed egzaminem: mała karta z makiety rundy 23 (schein-karte), bez wyglądu dowodu.
 * Tekst na karcie jest po niemiecku jak na dokumencie; przyciski i opisy w języku strony.
 */

const T = {
    rueck: { de: "Rückseite ansehen", en: "Show back", pl: "Pokaż tył", uk: "Показати зворотний бік" },
    vorn: { de: "Vorderseite ansehen", en: "Show front", pl: "Pokaż przód", uk: "Показати лицьовий бік" },
    vornAria: { de: "Fahrausweis für Flurförderzeuge, Vorderseite", en: "Forklift licence card, front", pl: "Karta Staplerschein, przód", uk: "Посвідчення Staplerschein, лицьовий бік" },
    rueckAria: { de: "Fahrausweis für Flurförderzeuge, Rückseite", en: "Forklift licence card, back", pl: "Karta Staplerschein, tył", uk: "Посвідчення Staplerschein, зворот" },
    vergeben: { de: "wird vergeben", en: "to be assigned", pl: "zostanie nadany", uk: "буде присвоєно" },
    foto: { de: "Lichtbild des Inhabers", en: "Photo of the holder", pl: "Zdjęcie posiadacza", uk: "Фото власника" },
    qr: { de: "QR-Code zur Echtheitsprüfung", en: "QR code to verify authenticity", pl: "Kod QR do sprawdzenia autentyczności", uk: "QR-код для перевірки справжності" },
} as const;

// Stopnie wg DGUV G 308-001 (jak w certificateController, bez półpauzy)
const GERAETE: Record<string, string> = {
    stufe1: "Frontgabelstapler / Mitgänger-Flurförderzeuge",
    stufe2: "Schubmaststapler / Teleskopstapler / Containerstapler",
    stufe2_anbau: "Zusatzqualifizierung Anbaugeräte",
};
const AUSBILDUNGSSTELLE = "STAPLERO Ausbildungszentrum";
/** „JJJJ-MM-TT” → „TT.MM.JJJJ” bez strefy czasowej */
const fmtTag = (v?: string) => { const m = v?.match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? `${m[3]}.${m[2]}.${m[1]}` : ""; };
const fmt = (d?: string | Date) =>
    d ? new Date(d).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Berlin" }) : "";

/** Linie bezpieczeństwa (guilloche) jak w makiecie: pasma fal, bez siatki */
const wellen = (cy: number, amp: number, freq: number, n: number, farbe: string, deck: number) =>
    Array.from({ length: n }, (_, k) => {
        const ph = (2 * Math.PI * k) / n;
        let d = "";
        for (let x = 0; x <= 856; x += 8) {
            const huelle = 0.55 + 0.45 * Math.sin(((2 * Math.PI * x) / 856) * 1.5 + ph * 0.5);
            const y = cy + amp * huelle * Math.sin((2 * Math.PI * freq * x) / 856 + ph);
            d += `${x ? "L" : "M"}${x} ${y.toFixed(1)}`;
        }
        return <path key={`${cy}-${k}`} d={d} fill="none" stroke={farbe} strokeOpacity={deck} strokeWidth={0.7} />;
    });
const Linien = ({ vorn }: { vorn: boolean }) => {
    const pfade = useMemo(
        () => (vorn
            ? [...wellen(250, 70, 3, 14, "#1D2125", 0.075), ...wellen(430, 46, 5, 12, "#F97706", 0.16), ...wellen(150, 30, 7, 8, "#1D2125", 0.05)]
            : [...wellen(420, 60, 4, 14, "#1D2125", 0.07), ...wellen(110, 40, 6, 10, "#F97706", 0.13)]),
        [vorn],
    );
    return <svg className="k-linien" viewBox="0 0 856 540" preserveAspectRatio="none" aria-hidden="true">{pfade}</svg>;
};
const Silhouette = () => (
    <svg viewBox="0 0 44 56" aria-hidden="true"><circle cx="22" cy="21" r="10" /><path d="M4 56c1.5-13 8.5-20 18-20s16.5 7 18 20z" /></svg>
);

const QrBild = ({ value, label }: { value: string; label: string }) => {
    const [src, setSrc] = useState("");
    useEffect(() => {
        QRCode.toDataURL(value, { width: 240, margin: 0, color: { dark: "#1D2125", light: "#ffffff" }, errorCorrectionLevel: "M" })
            .then(setSrc)
            .catch(() => setSrc(""));
    }, [value]);
    return src ? <img className="k-qr" src={src} alt={label} /> : <span className="k-qr" aria-hidden="true" />;
};

/** Karta w formacie dowodu: przód i tył (jedna strona naraz, jak w koncie makiety) */
export const Fahrausweis = ({ cert, fotoUrl }: { cert: PanelCertificate; fotoUrl?: string }) => {
    const { language } = useLanguage();
    const tr = (o: Record<string, string>) => o[language] ?? o.de;
    const [hinten, setHinten] = useState(false);
    const [fotoFehler, setFotoFehler] = useState(false);
    useEffect(() => setFotoFehler(false), [fotoUrl]);
    const foto = fotoUrl && !fotoFehler ? fotoUrl : "";
    const stufen = cert.stufen?.length ? cert.stufen : ["stufe1"];
    const hatStufe2 = stufen.some((s) => s.startsWith("stufe2"));
    const datum = fmt(cert.trainingDate || cert.issuedAt);
    // Numery pól jak w prawie jazdy: kolejne, bez pól, których system nie ma
    const geb = fmtTag(cert.birthDate);
    // Z datą urodzenia układ jak w makiecie: Name, Geburtsdatum, Ausgestellt am, Ausbildungsstelle, Ausbilder, Ausweis-Nr.
    const vorn: { name: string; wert: React.ReactNode; klasse?: string }[] = geb
        ? [
            { name: "Name", wert: cert.userName, klasse: "k-breit k-gross" },
            { name: "Geburtsdatum", wert: geb },
            { name: "Ausgestellt am", wert: fmt(cert.issuedAt) },
            { name: "Ausbildungsstelle", wert: AUSBILDUNGSSTELLE, klasse: "k-breit" },
            ...(cert.instructorName ? [{ name: "Ausbilder", wert: cert.instructorName }] : []),
            { name: "Ausweis-Nr.", wert: <span className="k-mono">{cert.verificationCode}</span>, klasse: cert.instructorName ? "" : "k-breit" },
        ]
        : [
            { name: "Name", wert: cert.userName, klasse: "k-breit k-gross" },
            { name: "Ausgestellt am", wert: fmt(cert.issuedAt) },
            ...(cert.instructorName ? [{ name: "Ausbilder", wert: cert.instructorName }] : []),
            { name: "Ausbildungsstelle", wert: AUSBILDUNGSSTELLE, klasse: "k-breit" },
            { name: "Ausweis-Nr.", wert: <span className="k-mono">{cert.verificationCode}</span>, klasse: cert.instructorName ? "k-breit" : "" },
        ];
    const n0 = vorn.length;
    const zeilen: { nr: string; text: string; erteilt: boolean }[] = [
        { nr: "1", text: GERAETE.stufe1, erteilt: stufen.includes("stufe1") || !hatStufe2 },
        { nr: "2", text: stufen.includes("stufe2_anbau") && !stufen.includes("stufe2") ? GERAETE.stufe2_anbau : GERAETE.stufe2, erteilt: hatStufe2 },
        { nr: "3", text: "Einweisung im Betrieb", erteilt: false },
    ];
    const url = verifyUrl(cert.verificationCode);
    // Wózek z udźwigiem: przy Stufe 1 + 2 części rozdzielone średnikiem idą kolejno do wydanych stopni, jedna wartość do wszystkich
    // „1,6 t” bez łamania między liczbą a jednostką
    const geraete = (cert.trainingTruck || "").split(";").map((x) => x.trim().replace(/(\d)\s+(t|kg)\b/g, "$1\u00a0$2")).filter(Boolean);
    const mitGeraet = geraete.length > 0;
    let gi = 0;
    const geraetFuer = () => (geraete.length > 1 ? geraete[gi++] || "" : geraete[0] || "");
    const sp = mitGeraet ? 1 : 0;

    return (
        <div className="kk-wender">
            {!hinten ? (
                <article className="karte karte-vorn" aria-label={tr(T.vornAria)}>
                    <Linien vorn />
                    <header className="k-kopf">
                        <div className="k-titel"><strong>Fahrausweis für Flurförderzeuge</strong><span>Staplerschein · Ausbildung nach DGUV Grundsatz 308-001</span></div>
                        <img className="k-logo" src={logo} alt="STAPLERO" />
                    </header>
                    {foto
                        ? <div className="k-foto k-foto-bild"><img src={foto} alt={tr(T.foto)} width={220} height={280} referrerPolicy="no-referrer" onError={() => setFotoFehler(true)} /></div>
                        : <div className="k-foto"><Silhouette /><span>Lichtbild</span></div>}
                    <div className="k-felder">
                        {vorn.map((f, i) => (
                            <div key={f.name} className={`k-feld ${f.klasse || ""}`}>
                                <span className="k-etikett"><b>{i + 1}</b> {f.name}</span>
                                <span className="k-wert">{f.wert}</span>
                            </div>
                        ))}
                    </div>
                    <footer className="k-fuss">
                        <span className="k-stufe">{hatStufe2 ? "Stufe 1 + 2" : "Stufe 1"}</span>
                        <span className="k-stufe-text">{hatStufe2 ? "Front- und Schubmaststapler" : GERAETE.stufe1}</span>
                    </footer>
                </article>
            ) : (
                <article className="karte karte-hinten" aria-label={tr(T.rueckAria)}>
                    <Linien vorn={false} />
                    <p className="k-rtitel">Ausbildung nach DGUV Grundsatz 308-001</p>
                    <table className={`k-tabelle${mitGeraet ? "" : " k-ohne-geraet"}`}>
                        <thead><tr>
                            <th><b>{n0 + 1}</b>&nbsp;Stufe</th><th><b>{n0 + 2}</b>&nbsp;Geräteart</th>
                            {mitGeraet && <th><b>{n0 + 3}</b>&nbsp;Gerät, Tragfähigkeit</th>}
                            <th><b>{n0 + 3 + sp}</b>&nbsp;Datum</th><th><b>{n0 + 4 + sp}</b>&nbsp;Stempel</th>
                        </tr></thead>
                        <tbody>
                            {zeilen.map((z) => (
                                <tr key={z.nr} className={z.erteilt ? "k-erteilt" : undefined}>
                                    <th>{z.nr}</th><td>{z.text}</td>{mitGeraet && <td>{z.erteilt ? geraetFuer() : ""}</td>}<td>{z.erteilt ? datum : ""}</td><td />
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    <div className="k-unten">
                        <div className="k-hinweise">
                            <p><strong>Kein Fahrauftrag.</strong> Fahren erst mit schriftlichem Auftrag des Arbeitgebers und Einweisung im Betrieb.</p>
                            <p><b>{n0 + 5 + sp}</b> Echtheit prüfen: {url.replace(/^https?:\/\//, "").replace(/\/verify\/.*$/, "/verify/")}<span className="k-mono">{cert.verificationCode}</span></p>
                            <p>DGUV Vorschrift 68 · DGUV Grundsatz 308-001</p>
                            <p>{AUSBILDUNGSSTELLE} · Jakobstr. 13 · 02826 Görlitz</p>
                        </div>
                        <QrBild value={url} label={tr(T.qr)} />
                    </div>
                </article>
            )}
            <button className="knopf knopf-rand" type="button" aria-pressed={hinten} onClick={() => setHinten((h) => !h)}>
                {tr(hinten ? T.vorn : T.rueck)}
            </button>
        </div>
    );
};

interface Props {
    cert?: PanelCertificate | null;
    /** Adres zdjęcia kursanta (tylko Staplerschein); bez niego zarys „Lichtbild” */
    fotoUrl?: string;
    holder: string;
    pendingDate?: Date;
    pendingCity?: string;
}

/**
 * Certyfikat w koncie i na stronie weryfikacji. Staplerschein (praktyka): karta jak dowód.
 * Teoria i stan przed egzaminem: mała ciemna karta (makieta, runda 23). pendingDate/pendingCity zostają w API komponentu
 * dla starych wywołań; termin praktyki stoi w tekście obok karty.
 */
const WalletCard = ({ cert, holder, fotoUrl }: Props) => {
    const { language } = useLanguage();
    const tr = (o: Record<string, string>) => o[language] ?? o.de;
    // Opakowanie .stp: style makiety działają także na starszych stronach bez nowego układu
    if (cert?.type === "practical") return <div className="stp stp-karte"><Fahrausweis cert={cert} fotoUrl={fotoUrl} /></div>;
    const offen = !cert;
    return (
        <div className="stp stp-karte"><div className={`schein-karte${offen ? " offen" : ""}`} aria-hidden="true">
            <span className="sk-marke">STAPLERO</span>
            <span className="sk-art">{cert ? "Theorienachweis" : "Staplerschein"}</span>
            <span className="sk-name">{holder}</span>
            <span className="sk-zeile">{cert ? cert.verificationCode : tr(T.vergeben)}</span>
            <span className="sk-foto"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4.5 20.5c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5" /></svg></span>
        </div></div>
    );
};

export default WalletCard;
