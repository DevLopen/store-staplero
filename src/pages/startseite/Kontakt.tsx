import { forwardRef, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useLanguage } from "@/contexts/LanguageContext";
import { HERO, KONTAKT, KOPF } from "@/i18n/startseite.i18n";
import type { CourseLanguage } from "@/types/product.types";
import { ENDONYM } from "@/components/staplero/sprache";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const RECAPTCHA_SITE_KEY = import.meta.env.VITE_RECAPTCHA_SITE_KEY as string | undefined;

/**
 * Kontakt: przycisk „Termin wählen” (tu kończy się linia przewodnia), telefon i e-mail jednym dotknięciem, krótki formularz.
 * Formularz wysyła to samo co produkcja: POST /contact z reCAPTCHA v3, polem-pułapką i czasem wypełnienia.
 */
const Kontakt = forwardRef<HTMLAnchorElement, { kurssprache: CourseLanguage }>(function Kontakt({ kurssprache }, ziel) {
  const { language, t } = useLanguage();
  const tr = (o: Record<string, string>) => o[language] ?? o.de;
  const [form, setForm] = useState({ name: "", email: "", phone: "", message: "", website: "" });
  const [status, setStatus] = useState<"" | "senden" | "ok" | "fehler" | "pflicht">("");
  const geladen = useRef(Date.now());
  const erstesFeld = useRef<HTMLInputElement>(null);

  // reCAPTCHA ładuje się dopiero, gdy ktoś zacznie wypełniać formularz (mniej skryptów przy pierwszym ładowaniu)
  const ladeRecaptcha = () => {
    if (!RECAPTCHA_SITE_KEY || document.querySelector('script[src*="recaptcha/api.js"]')) return;
    const s = document.createElement("script");
    s.src = `https://www.google.com/recaptcha/api.js?render=${RECAPTCHA_SITE_KEY}`;
    s.async = true;
    document.body.appendChild(s);
  };
  useEffect(() => { geladen.current = Date.now(); }, []);

  const token = async (): Promise<string> => {
    if (!RECAPTCHA_SITE_KEY || !window.grecaptcha) return "";
    return new Promise((resolve) => {
      window.grecaptcha!.ready(async () => {
        try { resolve(await window.grecaptcha!.execute(RECAPTCHA_SITE_KEY, { action: "contact" })); } catch { resolve(""); }
      });
    });
  };

  const senden = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim() || form.message.trim().length < 2) { setStatus("pflicht"); erstesFeld.current?.focus(); return; }
    setStatus("senden");
    try {
      const recaptchaToken = await token();
      const res = await fetch(`${API_URL}/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, company: "", formRenderedAt: geladen.current, recaptchaToken }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setStatus("ok");
      setForm({ name: "", email: "", phone: "", message: "", website: "" });
    } catch {
      setStatus("fehler");
    }
  };

  const feld = (k: keyof typeof form) => ({
    value: form[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => { setForm((f) => ({ ...f, [k]: e.target.value })); if (status === "pflicht") setStatus(""); },
    onFocus: ladeRecaptcha,
  });

  return (
    <section className="kontakt dunkel" id="kontakt">
      <span id="contact" className="anker-alt" aria-hidden="true" />
      <div className="kontakt-text">
        <h2>{tr(KONTAKT.titel)}</h2>
        <p className="gross kontakt-satz">{tr(KONTAKT.text)}</p>
        <p className="kontakt-aktion">
          <Link className="knopf knopf-signal knopf-gross" id="ziel" to="/schulungen" ref={ziel}>
            {tr(KOPF.termin)}
            <svg className="pfeil" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6" /></svg>
          </Link>
        </p>
        <p className="kontakt-sprache">
          {tr(HERO.kurssprache)} <strong lang={kurssprache}>{ENDONYM[kurssprache]}</strong>.{" "}
          <button className="textlink sprache-aendern" type="button" onClick={() => {
            const ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;
            document.getElementById("sprachen")?.scrollIntoView({ behavior: ruhig ? "auto" : "smooth", block: "center" });
            document.querySelector<HTMLInputElement>('#sprachen input:checked')?.focus({ preventScroll: true });
          }}>{tr(KONTAKT.aendern)}</button>
        </p>
        <ul className="kontakt-wege">
          <li><a href="tel:+4916092490070">+49 160 92490070</a></li>
          <li><a href="tel:+4917622067783">+49 176 22067783</a></li>
          <li><a href="mailto:info@staplero.de">info@staplero.de</a></li>
        </ul>
        <p className="klein">{tr(KONTAKT.orte)}</p>
      </div>
      <form className="formular" onSubmit={senden} noValidate>
        <h3>{tr(KONTAKT.formular)}</h3>
        {/* Pole-pułapka: niewidoczne dla ludzi, boty je wypełniają */}
        <div className="falle" aria-hidden="true">
          <label htmlFor="kontakt-website">Website</label>
          <input id="kontakt-website" name="website" type="text" tabIndex={-1} autoComplete="off" {...feld("website")} />
        </div>
        <label>{tr(KONTAKT.name)}<input ref={erstesFeld} type="text" name="name" autoComplete="name" required {...feld("name")} /></label>
        <label>{tr(KONTAKT.email)}<input type="email" name="email" autoComplete="email" required {...feld("email")} /></label>
        <label>{tr(KONTAKT.telefon)}<input type="tel" name="phone" autoComplete="tel" {...feld("phone")} /></label>
        <label>{tr(KONTAKT.nachricht)}<textarea name="message" rows={3} required {...feld("message")} /></label>
        <button className="knopf knopf-hell" type="submit" disabled={status === "senden"}>
          {status === "senden" ? t("contact.sending") : t("contact.send")}
        </button>
        <p className="formular-status" role="status" aria-live="polite">
          {status === "ok" && <><strong>{t("contact.successTitle")}</strong> {t("contact.successDesc")}</>}
          {status === "fehler" && <><strong>{t("contact.errorTitle")}:</strong> {t("contact.errorDesc")}</>}
          {status === "pflicht" && tr(KONTAKT.pflicht)}
        </p>
      </form>
    </section>
  );
});

export default Kontakt;
