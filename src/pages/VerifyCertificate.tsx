import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import WalletCard from "@/components/dashboard/WalletCard";
import { PanelCertificate, THEORY_TOPICS, PRACTICE_TOPICS } from "@/components/dashboard/panelUtils";
import { KasseSeite } from "@/components/staplero/Kasse";
import Seo from "@/components/Seo";
import { VERIFY, seitenUrl } from "@/seo/seiten.seo";
import "@/styles/staplero/makieta-bereich.css";
import "@/styles/staplero/makieta-karte.css";
import "@/styles/staplero/konto-uklad.css";

/**
 * Publiczna strona weryfikacji (link z kodu QR na certyfikacie i w Wallet), wygląd makiety verify.html (runda 23).
 * Czyta ją najczęściej pracodawca: status musi być jednoznaczny w kilka sekund,
 * a certyfikat online musi wyraźnie mówić, że nie daje uprawnień do jazdy.
 * Treść jak na produkcji (po niemiecku, te same nagłówki i wiersze), karta certyfikatu jak dowód (etap 4).
 */

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

interface VerifyResult {
    valid: boolean;
    revoked?: boolean;
    revokedAt?: string;
    type?: "online" | "practical";
    userName?: string;
    courseName?: string;
    trainingDate?: string;
    trainingLocation?: string;
    issuedAt?: string;
    verificationCode?: string;
    score?: number;
    instructorName?: string;
    stufen?: string[];
    hasPhoto?: boolean;
    trainingTruck?: string;
    message?: string;
    networkError?: boolean;
}

const STUFEN_LABELS: Record<string, string> = {
    stufe1: "Stufe 1: Frontgabelstapler / Mitgänger-Flurförderzeuge",
    stufe2: "Stufe 2: Schubmaststapler / Teleskopstapler / Containerstapler",
    stufe2_anbau: "Stufe 2: Zusatzqualifizierung Anbaugeräte",
};

const fmt = (d?: string) => (d ? new Date(d).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Berlin" }) : "");

const Row = ({ label, children, alert }: { label: string; children: React.ReactNode; alert?: boolean }) => (
    <div><dt>{label}</dt><dd className={alert ? "v-nein" : undefined}>{children}</dd></div>
);

const Status = ({ result }: { result: VerifyResult }) => {
    const theory = result.valid && result.type === "online";
    if (result.valid && !theory) {
        return (
            <div className="v-urteil gut" role="status">
                <strong>Echt und gültig</strong>
                <p>Befähigungsnachweis Gabelstapler nach DGUV Grundsatz 308-001. Der Inhaber ist berechtigt, Flurförderzeuge (Gabelstapler) selbstständig zu führen.</p>
            </div>
        );
    }
    if (theory) {
        return (
            <div className="kb-urteile">
                <div className="v-urteil gut" role="status"><strong>Echt: Dieser Theorienachweis wurde von STAPLERO ausgestellt.</strong></div>
                <div className="v-urteil warn" role="status">
                    <strong>Keine Fahrberechtigung</strong>
                    <p><b>Nur Theorieteil, kein Fahrausweis.</b> Dieser Nachweis berechtigt nicht zum Führen von Gabelstaplern oder anderen Flurförderzeugen. Dafür ist zusätzlich eine praktische Ausbildung mit Prüfung nach DGUV Grundsatz 308-001 nötig.</p>
                </div>
            </div>
        );
    }
    if (result.revoked) {
        return (
            <div className="v-urteil schlecht" role="alert">
                <strong>Widerrufen</strong>
                <p>Dieses Zertifikat ist nicht mehr gültig{result.revokedAt ? ` (widerrufen am ${fmt(result.revokedAt)})` : ""}. Es berechtigt nicht zum Führen von Flurförderzeugen.</p>
            </div>
        );
    }
    return (
        <div className="v-urteil schlecht" role="alert">
            <strong>{result.networkError ? "Prüfung nicht möglich" : "Nicht gefunden"}</strong>
            <p>{result.networkError
                ? "Die Verbindung zum Server ist fehlgeschlagen. Bitte versuchen Sie es in einem Moment erneut."
                : "Zu dieser Nummer gibt es kein STAPLERO-Zertifikat. Prüfen Sie die Schreibweise (12 Zeichen, auf dem Zertifikat unter dem QR-Code). Wird die Nummer weiterhin nicht gefunden, ist das Dokument nicht von uns ausgestellt."}</p>
        </div>
    );
};

const VerifyCertificate = () => {
    const { code } = useParams<{ code: string }>();
    const navigate = useNavigate();
    const [result, setResult] = useState<VerifyResult | null>(null);
    const [loading, setLoading] = useState(false);
    const [manualCode, setManualCode] = useState(code?.toUpperCase() || "");
    const [checkedAt, setCheckedAt] = useState<Date | null>(null);
    const [leer, setLeer] = useState(false);

    const verify = async (c: string) => {
        const clean = c.trim().toUpperCase();
        if (!clean) return;
        setLoading(true);
        try {
            const res = await fetch(`${API_URL}/certificates/verify/${encodeURIComponent(clean)}`);
            setResult(await res.json());
        } catch {
            setResult({ valid: false, networkError: true });
        } finally {
            setCheckedAt(new Date());
            setLoading(false);
        }
    };

    useEffect(() => {
        if (code) { setManualCode(code.toUpperCase()); verify(code); }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [code]);

    const onSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const clean = manualCode.trim().toUpperCase();
        setLeer(!clean);
        if (!clean) return;
        if (clean === code?.toUpperCase()) verify(clean);
        else navigate(`/verify/${clean}`);
    };

    const isP = result?.type === "practical";
    const card: PanelCertificate | null = result?.valid && result.verificationCode
        ? {
            _id: result.verificationCode,
            verificationCode: result.verificationCode,
            type: result.type || "online",
            userName: result.userName || "",
            courseName: result.courseName || "",
            trainingDate: result.trainingDate || "",
            trainingLocation: result.trainingLocation,
            issuedAt: result.issuedAt || result.trainingDate || "",
            score: result.score,
            instructorName: result.instructorName,
            stufen: result.stufen,
            trainingTruck: result.trainingTruck,
            // birthDate celowo brak: data urodzenia nigdy na publicznej stronie weryfikacji
        }
        : null;

    return (
        <KasseSeite art="konto" klasse="bereich-seite verify-bereich" wo="Echtheitsprüfung" sprachwahl={false} rechts={null}>
            {/* /verify bez numeru: własny title i canonical (strona publiczna, indeksowana) */}
            {!code && <Seo title={VERIFY.title} description={VERIFY.description} url={seitenUrl(VERIFY)} />}
            <main id="inhalt" className="kasse2 konto bereich" lang="de">
                <div className="b-kopf v-kopf">
                    <h1>Zertifikat prüfen</h1>
                    <p className="konto-lead">Arbeitgeber und Behörden prüfen hier kostenlos und ohne Anmeldung, ob ein Nachweis von STAPLERO ausgestellt wurde und wozu er berechtigt.</p>
                </div>

                <form className="blatt v-form" onSubmit={onSubmit} noValidate>
                    <label htmlFor="v-code">Zertifikat-Nr.</label>
                    <div className="v-zeile">
                        <input id="v-code" type="text" className="b-codefeld" inputMode="text" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={24}
                            value={manualCode} onChange={(e) => { setManualCode(e.target.value.toUpperCase()); setLeer(false); }}
                            placeholder="z. B. K7QX2M9PLA4B" aria-describedby="v-hilfe" aria-invalid={leer || undefined} />
                        <button className="knopf knopf-dunkel" type="submit" disabled={loading}>Prüfen</button>
                    </div>
                    <p className="k-hilfe" id="v-hilfe">Die Nummer steht auf dem Zertifikat unter dem QR-Code. Beim Scannen des QR-Codes wird sie automatisch geprüft.</p>
                    {leer && <p className="k-feldfehler" role="alert">Bitte geben Sie die Zertifikat-Nr. ein.</p>}
                </form>

                {loading && <p className="k-status" role="status">Zertifikat wird geprüft…</p>}

                {!loading && result && (
                    <>
                        <Status result={result} />

                        {card && (
                            <section className="blatt v-angaben" aria-labelledby="v-ang">
                                <div>
                                    <h2 id="v-ang">Angaben zum Zertifikat</h2>
                                    <dl className="ku-daten">
                                        <Row label="Inhaber">{result.userName}</Row>
                                        <Row label="Nachweis">{isP ? "Befähigungsnachweis Gabelstapler (Theorie und Praxis)" : "Theorienachweis Gabelstapler (online)"}</Row>
                                        {isP
                                            ? <Row label="Qualifizierung">{(result.stufen?.length ? result.stufen : ["stufe1"]).map((s) => <span key={s} className="kb-block">{STUFEN_LABELS[s] || s}</span>)}</Row>
                                            : <Row label="Fahrberechtigung" alert>Nein, nur Theorieteil</Row>}
                                        <Row label={isP ? "Kursdatum" : "Prüfungsdatum"}>{fmt(result.trainingDate)}</Row>
                                        {result.trainingLocation && <Row label="Ausbildungsort">{result.trainingLocation.replace(" – ", ", ")}</Row>}
                                        {isP && result.trainingTruck && <Row label="Schulungsgerät, Tragfähigkeit">{result.trainingTruck.split(";").map((g) => <span key={g} className="kb-block">{g.trim()}</span>)}</Row>}
                                        {result.instructorName && <Row label="Ausbilder">{result.instructorName}</Row>}
                                        {result.score !== undefined && <Row label="Prüfungsergebnis Theorie">{result.score} %</Row>}
                                        <Row label="Ausgestellt am">{fmt(result.issuedAt)}</Row>
                                        <Row label="Zertifikat-Nr."><span className="b-code">{result.verificationCode}</span></Row>
                                        <Row label="Rechtsgrundlage">DGUV Vorschrift 68 · DGUV Grundsatz 308-001</Row>
                                    </dl>
                                    <details className="v-inhalte">
                                        <summary>{isP ? "Ausbildungsinhalte Theorie und Praxis" : "Theoretische Ausbildungsinhalte"}</summary>
                                        <div className="v-listen">
                                            {[["Theorie", THEORY_TOPICS], ...(isP ? [["Praxis", PRACTICE_TOPICS]] : [])].map(([title, items]) => (
                                                <div key={title as string}>
                                                    <h3>{title as string}</h3>
                                                    <ul>{(items as string[]).map((it) => <li key={it}>{it.replace("–", "-")}</li>)}</ul>
                                                </div>
                                            ))}
                                        </div>
                                    </details>
                                </div>
                                <div className="v-karte">
                                    <WalletCard cert={card} holder={card.userName}
                                        fotoUrl={isP && result.hasPhoto ? `${API_URL}/certificates/verify/${encodeURIComponent(result.verificationCode || "")}/photo` : undefined} />
                                    <p className="k-hilfe">{isP ? "Digitaler Staplerschein mit Foto des Inhabers. Bitte mit dem Ausweis der Person abgleichen." : "Digitaler Theorienachweis. Kein Fahrausweis."}</p>
                                    {/* Angaben, die bisher in der alten Karte standen (Nummer, Ort, „nur Theorie”): bleiben als Text unter der Karte */}
                                    <p className="k-hilfe">{isP
                                        ? `Karte zum Zertifikat ${result.verificationCode}${result.trainingLocation ? `, Ausbildung in ${result.trainingLocation.split("–")[0].replace(/\s*\(.*$/, "").trim()}` : ""}.`
                                        : `Zertifikat ${result.verificationCode}: nur Theorie, Theorieprüfung online bestanden, keine Fahrberechtigung.`}</p>
                                </div>
                            </section>
                        )}

                        {checkedAt && (
                            <p className="k-hilfe">
                                Geprüft am {checkedAt.toLocaleDateString("de-DE")} um {checkedAt.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })} Uhr über die STAPLERO-Datenbank.
                            </p>
                        )}
                    </>
                )}

                {/* Kontakt erst nach der Prüfung: sonst springt er beim Laden nach unten (CLS) */}
                {(!code || (result && !loading)) && <section className="v-fragen" aria-labelledby="v-fr">
                    <h2 id="v-fr">Fragen zur Echtheit?</h2>
                    <p>STAPLERO Ausbildungszentrum · Jakobstr. 13, 02826 Görlitz</p>
                    <p className="v-kontakt">
                        <a href="tel:+4916092490070">+49 160 92490070</a>
                        <a href="tel:+4917622067783">+49 176 22067783</a>
                        <a href="mailto:info@staplero.de">info@staplero.de</a>
                    </p>
                </section>}
            </main>
        </KasseSeite>
    );
};

export default VerifyCertificate;
