// Ruch strony głównej (makieta site.js), bez gsap: tylko transform i stroke-dashoffset, sterowane przewijaniem.
// Przy prefers-reduced-motion wszystko stoi w stanie końcowym (linia narysowana w całości, zdjęcie bez zbliżenia).
import { RefObject, useEffect, useRef } from "react";

const ruhig = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const telefon = () => matchMedia("(max-width: 860px)").matches;

/** Plany w pierwszym ekranie: zdjęcie hali przybliża się (data-kamera), tablica języków przesuwa się szybciej (data-tiefe) */
export function useHeroKamera(hero: RefObject<HTMLElement>) {
  useEffect(() => {
    const h = hero.current;
    if (!h || ruhig()) return;
    const kamera = Array.from(h.querySelectorAll<HTMLElement>("[data-kamera]"));
    const tiefe = Array.from(h.querySelectorAll<HTMLElement>("[data-tiefe]"));
    let raf = 0;
    const zeichne = () => {
      raf = 0;
      const k = !telefon();
      const p = Math.min(Math.max(window.scrollY / Math.max(h.offsetHeight, 1), 0), 1);
      kamera.forEach((el) => { el.style.transform = `translateY(${(p * (k ? 4 : 2)).toFixed(3)}%) scale(${(1 + p * (k ? 0.1 : 0.05)).toFixed(4)})`; });
      tiefe.forEach((el) => { const v = parseFloat(el.dataset.tiefe || "0"); el.style.transform = `translateY(${(p * (k ? v : v / 2)).toFixed(2)}px)`; });
    };
    const anstoss = () => { if (!raf) raf = requestAnimationFrame(zeichne); };
    addEventListener("scroll", anstoss, { passive: true });
    addEventListener("resize", anstoss);
    zeichne();
    return () => {
      removeEventListener("scroll", anstoss);
      removeEventListener("resize", anstoss);
      cancelAnimationFrame(raf);
      kamera.concat(tiefe).forEach((el) => { el.style.transform = ""; });
    };
  }, [hero]);
}

/**
 * Linia przewodnia (makieta: „Leitlinie”): punkty z elementów .wp, koniec przy przycisku #ziel.
 * Rysuje się przy przewijaniu; przy ograniczonym ruchu jest narysowana w całości.
 */
export function useLeitlinie(strecke: RefObject<HTMLElement>, linie: RefObject<SVGPathElement>, ziel: RefObject<HTMLElement>, bereit: unknown) {
  useEffect(() => {
    const s = strecke.current, l = linie.current, z = ziel.current;
    if (!s || !l || !z) return;
    let L = 1, jetzt = 0, raf = 0;

    const kurve = (p: { x: number; y: number }[]) => {
      let d = `M ${p[0].x} ${p[0].y}`;
      for (let i = 0; i < p.length - 1; i++) {
        const a = p[Math.max(i - 1, 0)], b = p[i], c = p[i + 1], e = p[Math.min(i + 2, p.length - 1)];
        d += ` C ${(b.x + (c.x - a.x) / 6).toFixed(1)} ${(b.y + (c.y - a.y) / 6).toFixed(1)} ${(c.x - (e.x - b.x) / 6).toFixed(1)} ${(c.y - (e.y - b.y) / 6).toFixed(1)} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`;
      }
      return d;
    };
    const spur = () => {
      const k = s.getBoundingClientRect();
      const p = Array.from(s.querySelectorAll<HTMLElement>(".wp"))
        .filter((el) => getComputedStyle(el).display !== "none")
        .map((el) => { const r = el.getBoundingClientRect(); return { x: r.left - k.left, y: r.top - k.top }; });
      const r = z.getBoundingClientRect(), zy = r.top - k.top + r.height / 2;
      if (telefon()) { p.push({ x: 5, y: zy - 70 }); p.push({ x: r.left - k.left + 2, y: zy }); }
      else {
        const sek = (z.closest("section") as HTMLElement).getBoundingClientRect(), gx = sek.left - k.left + sek.width * 0.47;
        p.push({ x: gx, y: zy - 150 }, { x: gx - 60, y: zy - 34 }, { x: r.right - k.left + 120, y: zy - 1 }, { x: r.right - k.left - 2, y: zy });
      }
      if (p.length < 2) return;
      p.sort((a, b) => a.y - b.y);
      l.setAttribute("d", kurve(p));
      l.setAttribute("pathLength", "1");
      L = l.getTotalLength();
    };
    spur();
    const ro = "ResizeObserver" in window ? new ResizeObserver(spur) : null;
    ro?.observe(s);
    document.fonts?.ready.then(spur);
    addEventListener("load", spur);

    if (ruhig()) { l.style.strokeDashoffset = "0"; return () => { ro?.disconnect(); removeEventListener("load", spur); }; }

    // Linia dochodzi do 80% (komputer) lub 86% (telefon) wysokości ekranu, z miękkim dojściem
    const schritt = () => {
      raf = 0;
      const y = innerHeight * (telefon() ? 0.86 : 0.8) - s.getBoundingClientRect().top;
      let a = 0, b = L;
      for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (l.getPointAtLength(m).y < y) a = m; else b = m; }
      const soll = L ? a / L : 0;
      if (Math.abs(soll - jetzt) < 0.0002) return;
      jetzt += (soll - jetzt) * 0.16;
      l.style.strokeDashoffset = (1 - jetzt).toFixed(4);
      raf = requestAnimationFrame(schritt);
    };
    const anstoss = () => { if (!raf) raf = requestAnimationFrame(schritt); };
    l.style.strokeDashoffset = "1";
    addEventListener("scroll", anstoss, { passive: true });
    addEventListener("resize", anstoss);
    anstoss();
    return () => {
      ro?.disconnect();
      removeEventListener("load", spur);
      removeEventListener("scroll", anstoss);
      removeEventListener("resize", anstoss);
      cancelAnimationFrame(raf);
    };
  }, [strecke, linie, ziel, bereit]);
}

/** „Termin wählen” tylko raz w kadrze: dopóki przycisk w hero jest widoczny, w belce go nie ma */
export function useHeroSichtbar(knopf: RefObject<HTMLElement>) {
  useEffect(() => {
    const k = knopf.current, html = document.documentElement;
    if (!k || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver((e) => html.classList.toggle("hero-sichtbar", e[0].isIntersecting), { rootMargin: "0px 0px -70px 0px" });
    io.observe(k);
    return () => { io.disconnect(); html.classList.remove("hero-sichtbar"); };
  }, [knopf]);
}

/** Telefon: dodatkowe listy startują zwinięte („Mehr anzeigen”); w HTML są rozwinięte (treść dla robota i bez JS) */
export function useTelefonZu(wurzel: RefObject<HTMLElement>) {
  useEffect(() => {
    if (!telefon()) return;
    wurzel.current?.querySelectorAll<HTMLDetailsElement>("details[data-telefon-zu]").forEach((x) => { x.open = false; });
  }, [wurzel]);
}

/** Wejście z innej strony na „/#sekcja”: przewinięcie do sekcji po wyrenderowaniu (tylko przy wejściu; kotwice na tej samej stronie obsługuje przeglądarka) */
export function useSprungZiel(hash: string) {
  const start = useRef(hash);
  useEffect(() => {
    const h = start.current;
    if (!h) return;
    const id = decodeURIComponent(h.slice(1));
    const t = window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: "instant" as ScrollBehavior, block: "start" }), 60);
    return () => window.clearTimeout(t);
  }, []);
}
