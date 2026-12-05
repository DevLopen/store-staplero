import { useEffect } from "react";
import { useLocation } from "react-router-dom";

export default function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    // Adres z kotwicą („/#kurse” z menu na innej stronie): przewija strona docelowa, nie wracamy na górę
    if (hash) return;
    // „instant”: strona główna ma płynne przewijanie w CSS, zmiana strony ma być bez animacji
    window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
  }, [pathname, hash]);

  return null;
}