import { Link } from "react-router-dom";
import { Lang } from "./types";
import { datumLang } from "./LearnShell";

/**
 * Brak dostępu (makieta lernen.html ?zustand=abgelaufen|kein-zugriff): po wygaśnięciu zakupu data i droga do sklepu,
 * inaczej krótka informacja z drogą do konta. Kurs mówi „du” (decyzja właściciela 7.12.2026), konto zostaje na „Sie”.
 */
const T = {
    expired: { de: "Zugang abgelaufen am {d}", en: "Access expired on {d}", pl: "Dostęp wygasł {d}", uk: "Доступ закінчився {d}" },
    expiredKurs: { de: "Dein Zugang zu diesem Kurs ist abgelaufen. Du kannst ihn im Shop erneut kaufen.", en: "Your access to this course has expired. You can buy it again in the shop.", pl: "Twój dostęp do tego kursu wygasł. Możesz kupić go ponownie w sklepie.", uk: "Твій доступ до цього курсу закінчився. Його можна знову придбати в магазині." },
    expiredBank: { de: "Dein Zugang zu diesem Fragenkatalog ist abgelaufen. Du kannst ihn im Shop erneut kaufen.", en: "Your access to this question catalogue has expired. You can buy it again in the shop.", pl: "Twój dostęp do tego katalogu pytań wygasł. Możesz kupić go ponownie w sklepie.", uk: "Твій доступ до цього каталогу питань закінчився. Його можна знову придбати в магазині." },
    noAccess: { de: "Kein Zugriff auf diesen Kurs", en: "No access to this course", pl: "Brak dostępu do tego kursu", uk: "Немає доступу до цього курсу" },
    noAccessBank: { de: "Kein Zugriff auf diesen Fragenkatalog", en: "No access to this question catalogue", pl: "Brak dostępu do tego katalogu pytań", uk: "Немає доступу до цього каталогу питань" },
    notFound: { de: "Kurs nicht gefunden", en: "Course not found", pl: "Nie znaleziono kursu", uk: "Курс не знайдено" },
    notFoundBank: { de: "Fragenkatalog nicht gefunden", en: "Question catalogue not found", pl: "Nie znaleziono katalogu pytań", uk: "Каталог питань не знайдено" },
    toShop: { de: "Zum Shop", en: "Go to the shop", pl: "Do sklepu", uk: "До магазину" },
    toPanel: { de: "Meine Produkte", en: "My products", pl: "Moje produkty", uk: "Мої продукти" },
    toAccount: { de: "Zum Kundenbereich", en: "Go to customer area", pl: "Do strefy klienta", uk: "До кабінету клієнта" },
} satisfies Record<string, Record<Lang, string>>;

export default function Denied({ error, lang, was = "kurs", titel }: { error: unknown; lang: Lang; was?: "kurs" | "bank"; titel?: string }) {
    const e = error as { status?: number; body?: { expired?: boolean; expiredAt?: string } } | null;
    const body = e?.body;
    if (body?.expired && body.expiredAt) {
        return <main id="inhalt" className="kasse2 konto bereich lern">
            <div className="blatt l-hinweis">
                <h1>{T.expired[lang].replace("{d}", datumLang(body.expiredAt, lang))}</h1>
                <p className="konto-lead">{T[was === "bank" ? "expiredBank" : "expiredKurs"][lang]}</p>
                <div className="b-knoepfe">
                    <Link className="knopf knopf-signal" to="/schulungen">{T.toShop[lang]}</Link>
                    <Link className="knopf knopf-rand" to="/dashboard#kurse">{T.toPanel[lang]}</Link>
                </div>
            </div>
        </main>;
    }
    const k = e?.status === 403 ? (was === "bank" ? "noAccessBank" : "noAccess") : (was === "bank" ? "notFoundBank" : "notFound");
    return <main id="inhalt" className="kasse2 konto bereich lern">
        <div className="blatt l-hinweis">
            <h1>{titel ?? T[k][lang]}</h1>
            <div className="b-knoepfe"><Link className="knopf knopf-dunkel" to="/dashboard">{T.toAccount[lang]}</Link></div>
        </div>
    </main>;
}
