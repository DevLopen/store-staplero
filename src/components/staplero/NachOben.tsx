import { useEffect, useState } from "react";

/**
 * „Nach oben” (makieta, runda 20): tylko na stronach dłuższych niż 1,5 ekranu, widoczny po ok. 0,9 ekranu.
 * Klik: płynnie do góry (przy ograniczonym ruchu bez animacji), fokus wraca na logo.
 */
const NachOben = ({ label }: { label: string }) => {
  const [lang, setLang] = useState(false);

  useEffect(() => {
    const html = document.documentElement;
    let an = false;
    const pruefe = () => {
      const hoch = html.scrollHeight >= innerHeight * 1.5;
      setLang(hoch);
      const soll = hoch && scrollY > Math.min(innerHeight * 0.9, (html.scrollHeight - innerHeight) * 0.7);
      if (soll !== an) { an = soll; html.classList.toggle("weit-unten", an); }
    };
    addEventListener("scroll", pruefe, { passive: true });
    addEventListener("resize", pruefe);
    const ro = "ResizeObserver" in window ? new ResizeObserver(pruefe) : null;
    ro?.observe(document.body);
    pruefe();
    return () => {
      removeEventListener("scroll", pruefe);
      removeEventListener("resize", pruefe);
      ro?.disconnect();
      html.classList.remove("weit-unten");
    };
  }, []);

  if (!lang) return null;
  return (
    <button
      type="button"
      className="nach-oben"
      aria-label={label}
      onClick={() => {
        const ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;
        document.querySelector<HTMLElement>(".kopf .logo")?.focus({ preventScroll: true });
        window.scrollTo({ top: 0, behavior: ruhig ? "instant" : "smooth" });
      }}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V6M6 11.5l6-6 6 6" /></svg>
    </button>
  );
};

export default NachOben;
