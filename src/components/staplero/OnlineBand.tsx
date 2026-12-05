import { useLanguage } from "@/contexts/LanguageContext";
import { KURSSEITE, fill } from "@/i18n/startseite.i18n";
import type { Product } from "@/types/product.types";

/**
 * Oznaczenie kursów z dostępem do kursu teorii online (tylko gdy kurs ma includesOnlineAccess, jak na produkcji).
 * Odcinek taśmy z ukośnym cięciem jak belka i przyciski: ikona ekranu, „Inkl. Online-Theoriekurs”, „14 Tage Zugang …”.
 */
const OnlineBand = ({ product, className = "" }: { product: Pick<Product, "includesOnlineAccess" | "onlineAccessDays">; className?: string }) => {
  const { language } = useLanguage();
  if (!product.includesOnlineAccess) return null;
  const tr = (o: Record<string, string>) => o[language] ?? o.de;
  return (
    <p className={`online-band ${className}`}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="1.5" /><path d="M8 20h8M12 16v4" /></svg>
      <span className="ob-text">
        <strong>{tr(KURSSEITE.onlineT)}</strong>
        <span>{product.onlineAccessDays ? fill(tr(KURSSEITE.onlineTage), { n: product.onlineAccessDays }) : tr(KURSSEITE.onlineOhneTage)}</span>
      </span>
    </p>
  );
};

export default OnlineBand;
