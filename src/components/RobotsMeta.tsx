import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { istNoindex, ROBOTS_NOINDEX } from "@/seo/noindex";

/**
 * meta robots „noindex, nofollow” na stronach z listy src/seo/noindex.ts (kasa, konto, logowanie, /verify/<numer> …).
 * Na pozostałych adresach tagu nie ma (jak dotąd: index, follow domyślnie).
 * Statyczny HTML tych stałych adresów ma ten sam tag już w <head> (vite.config.ts), serwer dodaje nagłówek X-Robots-Tag.
 */
const RobotsMeta = () => {
    const { pathname } = useLocation();
    const noindex = istNoindex(pathname);
    useEffect(() => {
        let el = document.head.querySelector<HTMLMetaElement>('meta[name="robots"]');
        if (!noindex) {
            el?.remove();
            return;
        }
        if (!el) {
            el = document.createElement("meta");
            el.name = "robots";
            document.head.appendChild(el);
        }
        el.content = ROBOTS_NOINDEX;
    }, [noindex]);
    return null;
};

export default RobotsMeta;
