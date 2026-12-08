import { useEffect, type DependencyList, type RefObject } from "react";

/**
 * Telefon i tablet: dolna belka (Menü / Anrufen / Termin wählen) nie zasłania przycisków pierwszego ekranu
 * (właściciel, 8.12.2026). Dopóki przyciski hero są w kadrze albo jeszcze pod nim, <html> ma klasę „stp-hero-cta”
 * i belka stoi schowana pod ekranem; po przewinięciu poniżej przycisków wjeżdża (CSS w anpassungen.css).
 * Menu jest wtedy w górnym nagłówku. Karta kursu ma własne chowanie belki przy pasku zakupu (ProductDetail, KaufLeiste).
 * deps: gdy element pojawia się dopiero po wczytaniu danych.
 */
export function useHeroCta(ref: RefObject<HTMLElement>, deps: DependencyList = []) {
  useEffect(() => {
    const el = ref.current, html = document.documentElement;
    if (!el || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(([e]) => {
      html.classList.toggle("stp-hero-cta", e.isIntersecting || e.boundingClientRect.top > 0);
    });
    io.observe(el);
    return () => { io.disconnect(); html.classList.remove("stp-hero-cta"); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref, ...deps]);
}
