import { useState, useEffect } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { getToken } from "@/utils/auth";
import { KasseSeite } from "@/components/staplero/Kasse";
import { KASSE, tx } from "@/i18n/kasse.i18n";
import { formatCourseDate, grossOf, type CourseLanguage } from "@/types/product.types";
import { geldFormat } from "@/pages/kurse/kursDaten";
import { ENDONYM } from "@/components/staplero/sprache";
import { KURSSEITE } from "@/i18n/startseite.i18n";

// Kasa w nowym wyglądzie (makieta 2026-12-04, runda 19). Logika, walidacja, dane z location.state
// (ProductDetail) i wysyłka do /checkout/create-session bez zmian względem produkcji; zmieniony tylko wygląd.

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

interface CheckoutData {
    type: "online" | "practical";
    courseId?: string;
    // Produkt z panelu — backend na jego podstawie weryfikuje cenę
    productId?: string;
    courseName: string;
    price: number;          // brutto łącznie (online: cena × liczba dostępów)
    unitPrice?: number;     // online: cena brutto za jeden dostęp
    quantity?: number;      // online: liczba dostępów (1–6), backend liczy cenę sam
    // Opcjonalna cena netto kursu online (np. z konfiguracji Produktu, z uwzględnieniem promocji).
    // Jeśli pominięta, backend zastosuje domyślną cenę globalną.
    netPrice?: number;
    practicalCourse?: {
        locationId: string;
        locationName: string;
        locationAddress: string;
        // ProductDetail przekazuje startDate/endDate; `date` to stary format (fallback)
        date?: string;
        startDate?: string;
        endDate?: string;
        time: string;
        availableSpots: number;
        price: number;
        basePrice?: number;     // cena netto za osobę (ProductDetail), backend ją weryfikuje
        participantCount?: number;
    };
    includesOnlineAccess?: boolean; // pakiet: kurs praktyczny z dostępem online
    // Języki wybranego terminu: tylko do podsumowania kasy, nie idą do /checkout/create-session
    courseLanguages?: CourseLanguage[];
}

// Opcjonalny e-mail osoby na miejscu. Zaproszenie zawsze w języku kupującego (języku zamówienia).
type SeatEmail = { email: string };

const SEAT_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** E-mail (opcjonalny) dla jednego miejsca: pole na całą szerokość, błąd pod polem */
const SeatEmailFields = ({
    id, label, value, error, onChange, onBlur, t,
}: {
    id: string; label: string; value: SeatEmail; error?: string;
    onChange: (v: SeatEmail) => void; onBlur: () => void; t: (k: string) => string;
}) => (
    <label className="d-voll">
        {t("checkout.seatEmail")}
        <input
            id={`${id}-email`}
            type="email"
            inputMode="email"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            aria-label={`${t("checkout.seatEmail")}, ${label}`}
            value={value.email}
            onChange={(e) => onChange({ email: e.target.value })}
            onBlur={onBlur}
            aria-invalid={!!error || undefined}
            aria-describedby={error ? `${id}-error` : undefined}
        />
        {error && <span id={`${id}-error`} className="k-feldfehler">{error}</span>}
    </label>
);

type BuyerType = "private" | "company";

const MAX_ONLINE_QUANTITY = 6; // jak w backendzie (checkoutController)
const MAX_SEATS = 6;           // kurs praktyczny: najwyżej 6 osób w zamówieniu (checkoutController, MAX_SEATS_PER_ORDER)

const Checkout = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { toast } = useToast();
    const auth = useAuth();
    const { language, t } = useLanguage(); // zapisywany w zamówieniu — w tym języku idą maile po zakupie

    const checkoutData = location.state as CheckoutData;

    // Krok 1: Privatperson / Unternehmen — widoczny od razu na górze formularza.
    // Wcześniej opcja "Firma" była schowana za checkboxem "abweichende Rechnungsadresse".
    const [buyerType, setBuyerType] = useState<BuyerType>("private");
    const isCompany = buyerType === "company";
    // „Ich nehme selbst teil”: domyślnie zaznaczone dla osoby prywatnej, odznaczone dla firmy.
    // Odznaczone = kupujący nie dostaje dostępu, wszystkie miejsca są dla innych osób.
    const [buyerParticipates, setBuyerParticipates] = useState(true);
    const chooseBuyerType = (value: BuyerType) => {
        if (value !== buyerType) setBuyerParticipates(value === "private");
        setBuyerType(value);
    };

    const [formData, setFormData] = useState({
        firstName: "",
        lastName: "",
        email: "",
        password: "",
        phone: "",
        address: "",
        city: "",
        postalCode: "",
    });

    const [company, setCompany] = useState({ name: "" });

    // Logowanie w miejscu — po zalogowaniu formularz nie pyta już o hasło
    const [showLogin, setShowLogin] = useState(false);
    const [loginData, setLoginData] = useState({ email: "", password: "" });
    const [loginError, setLoginError] = useState("");
    const [isLoggingIn, setIsLoggingIn] = useState(false);

    // Abweichende Rechnungsadresse — tylko dla osób prywatnych
    // (u firm adres firmy JEST adresem rozliczeniowym)
    const [billingAddressDifferent, setBillingAddressDifferent] = useState(false);
    const [billingAddress, setBillingAddress] = useState({
        name: "",
        address: "",
        city: "",
        postalCode: "",
    });

    // Liczba osób: startowo z karty kursu (ProductDetail), w kasie zmieniana licznikiem w podsumowaniu
    // (makieta, runda 19): od 1 do 6 (MAX_SEATS), przy kursie praktycznym najwyżej tyle, ile wolnych miejsc.
    // Cenę i tak liczy backend z liczby uczestników (checkoutController), tu tylko ją pokazujemy.
    const isOnlineOrder = checkoutData?.type === "online";
    const startCount = isOnlineOrder
        ? Math.floor(Number(checkoutData?.quantity) || 1)
        : checkoutData?.practicalCourse?.participantCount || 1;
    const maxCount = isOnlineOrder
        ? MAX_ONLINE_QUANTITY
        : Math.max(1, Math.min(MAX_SEATS, checkoutData?.practicalCourse?.availableSpots || 1));
    const [count, setCount] = useState(() => Math.min(maxCount, Math.max(1, startCount)));
    // Dla każdej osoby zbieramy osobno imię i nazwisko, tak samo jak dla głównego kupującego.
    // Gdy kupujący sam uczestniczy, jest Teilnehmer 1 i podaje się tylko pozostałe osoby;
    // gdy nie — trzeba podać imiona wszystkich (lista uczestników i certyfikat).
    // Pola trzymamy dla 6 osób, żeby wpisane imiona nie znikały przy zmianie licznika.
    const participantCount = count;
    const [participantNames, setParticipantNames] = useState<({ firstName: string; lastName: string } & SeatEmail)[]>(
        Array.from({ length: MAX_SEATS }, () => ({ firstName: "", lastName: "", email: "" }))
    );
    const additionalParticipants = buyerParticipates ? participantNames.slice(0, participantCount - 1) : participantNames.slice(0, participantCount);
    // numer osoby na liście: przy udziale kupującego pierwsza wpisywana osoba to Teilnehmer 2
    const participantNo = (i: number) => i + (buyerParticipates ? 2 : 1);

    const updateParticipant = (index: number, field: "firstName" | "lastName", value: string) => {
        setParticipantNames((prev) =>
            prev.map((p, i) => (i === index ? { ...p, [field]: value } : p))
        );
    };
    const updateParticipantSeat = (index: number, value: SeatEmail) => {
        setParticipantNames((prev) => prev.map((p, i) => (i === index ? { ...p, ...value } : p)));
    };

    // Kurs online: e-maile dla miejsc (indeks = seatIndex); miejsce 0 to kupujący, gdy sam uczestniczy
    const [onlineSeats, setOnlineSeats] = useState<SeatEmail[]>(
        Array.from({ length: MAX_ONLINE_QUANTITY }, () => ({ email: "" }))
    );
    // błędy e-maili miejsc po seatIndex; pokazywane po opuszczeniu pola albo po „Jetzt bezahlen”
    const [seatErrors, setSeatErrors] = useState<Record<number, string>>({});
    const [seatTouched, setSeatTouched] = useState<Record<number, boolean>>({});

    const [acceptTerms, setAcceptTerms] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);

    useEffect(() => {
        if (!checkoutData) {
            navigate("/");
        }
    }, [checkoutData, navigate]);

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleBillingInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setBillingAddress({ ...billingAddress, [e.target.name]: e.target.value });
    };

    // Kurs online: liczba dostępów (1–6), startowo z karty produktu, zmieniana licznikiem. Kwotę i tak liczy backend.
    const onlineQuantity = Math.min(MAX_ONLINE_QUANTITY, Math.max(1, count));
    const quantity = checkoutData?.type === "online" ? onlineQuantity : participantCount;

    // Wszystkie miejsca z polem e-mail (bez miejsca kupującego): seatIndex + wartość
    const seatEntries: { seatIndex: number; value: SeatEmail }[] = checkoutData?.type === "online"
        ? onlineSeats.slice(buyerParticipates ? 1 : 0, onlineQuantity).map((value, i) => ({ seatIndex: i + (buyerParticipates ? 1 : 0), value }))
        : additionalParticipants.map((p, i) => ({ seatIndex: participantNo(i) - 1, value: { email: p.email } }));
    const buyerEmail = (auth.isLoggedIn ? auth.userEmail : formData.email).trim().toLowerCase();

    /** Format i duplikaty w zamówieniu; puste pole jest w porządku */
    const validateSeats = (): Record<number, string> => {
        const errors: Record<number, string> = {};
        const seen = new Set<string>(buyerParticipates && buyerEmail ? [buyerEmail] : []);
        for (const { seatIndex, value } of seatEntries) {
            const email = value.email.trim().toLowerCase();
            if (!email) continue;
            if (!SEAT_EMAIL_RE.test(email) || email.length > 254) errors[seatIndex] = t("checkout.errSeatEmail");
            else if (seen.has(email)) errors[seatIndex] = t("checkout.errSeatDuplicate");
            seen.add(email);
        }
        return errors;
    };
    const touchSeat = (seatIndex: number) => {
        setSeatTouched((prev) => ({ ...prev, [seatIndex]: true }));
        setSeatErrors(validateSeats());
    };
    const clearSeatError = (seatIndex: number) =>
        setSeatErrors((prev) => { const n = { ...prev }; delete n[seatIndex]; return n; });
    const seatError = (seatIndex: number) => (seatTouched[seatIndex] ? seatErrors[seatIndex] : undefined);
    const setOnlineSeat = (seatIndex: number, value: SeatEmail) => {
        // błąd znika dopiero przy zmianie adresu (zmiana języka go nie kasuje)
        if (seatErrors[seatIndex] && value.email !== onlineSeats[seatIndex]?.email) clearSeatError(seatIndex);
        setOnlineSeats((prev) => prev.map((s, i) => (i === seatIndex ? value : s)));
    };
    const seatsHint = checkoutData?.type === "practical" && !checkoutData.includesOnlineAccess ? t("checkout.seatsHintPractical") : t("checkout.seatsHint");

    const calculateTotal = () => {
        if (checkoutData.type === "practical" && checkoutData.practicalCourse) {
            // Cena za osobę jak na karcie kursu (brutto z ceny netto), razy liczba osób z licznika
            const pc = checkoutData.practicalCourse;
            const unit = pc.basePrice != null ? grossOf(pc.basePrice) : pc.price / Math.max(1, startCount);
            return Math.round(unit * participantCount * 100) / 100;
        }
        const unit = checkoutData.unitPrice ?? checkoutData.price;
        return Math.round(unit * onlineQuantity * 100) / 100;
    };

    const openLogin = (email = formData.email, error = "") => {
        setLoginData({ email, password: "" });
        setLoginError(error);
        setShowLogin(true);
    };

    const handleLogin = async () => {
        if (!loginData.email || !loginData.password) {
            setLoginError(t("checkout.errLoginFields"));
            return;
        }
        setIsLoggingIn(true);
        setLoginError("");
        try {
            const res = await fetch(`${API_URL}/auth/login`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(loginData),
            });
            const data = await res.json();
            if (!res.ok) {
                setLoginError(data.message || t("checkout.errLoginWrong"));
                return;
            }
            auth.login(data.user, data.token);
            setShowLogin(false);
            toast({ title: t("checkout.loggedInTitle"), description: t("checkout.welcomeBack").replace("{name}", data.user.name) });
        } catch {
            setLoginError(t("checkout.errLoginFailed"));
        } finally {
            setIsLoggingIn(false);
        }
    };

    const fail = (description: string) => toast({ title: t("checkout.error"), description, variant: "destructive" });

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!acceptTerms) return fail(t("checkout.errTerms"));

        if (isCompany) {
            if (!company.name.trim()) {
                return fail(t("checkout.errCompany"));
            }
            if (!formData.address.trim() || !formData.city.trim() || !formData.postalCode.trim()) {
                return fail(t("checkout.errCompanyAddress"));
            }
        } else if (billingAddressDifferent) {
            if (!billingAddress.name.trim() || !billingAddress.address.trim() || !billingAddress.city.trim() || !billingAddress.postalCode.trim()) {
                return fail(t("checkout.errBilling"));
            }
        }

        if (checkoutData.type === "practical" && additionalParticipants.some((p) => !p.firstName.trim() || !p.lastName.trim())) {
            return fail(t("checkout.errParticipants"));
        }

        const seatErrs = validateSeats();
        if (Object.keys(seatErrs).length) {
            setSeatErrors(seatErrs);
            setSeatTouched(Object.fromEntries(Object.keys(seatErrs).map((k) => [k, true])));
            document.getElementById(`seat-${Object.keys(seatErrs)[0]}-email`)?.focus();
            return fail(t("checkout.errSeatsFix"));
        }

        setIsProcessing(true);

        try {
            const contactName = auth.isLoggedIn
                ? auth.userName
                : `${formData.firstName.trim()} ${formData.lastName.trim()}`.trim();

            // Firma: dane firmy wysyłamy jako adres rozliczeniowy (backend już to obsługuje)
            const billing = isCompany
                ? {
                    billingAddressDifferent: true,
                    billingAddress: {
                        isCompany: true,
                        company: company.name.trim(),
                        name: contactName,
                        address: formData.address,
                        city: formData.city,
                        postalCode: formData.postalCode,
                    },
                }
                : {
                    billingAddressDifferent,
                    billingAddress: billingAddressDifferent ? { ...billingAddress, isCompany: false } : undefined,
                };

            // Zalogowany użytkownik: backend rozpoznaje go po tokenie, więc nie wysyłamy hasła
            // ani pustych pól profilu (nie nadpisujemy zapisanych danych).
            const account = auth.isLoggedIn
                ? { email: auth.userEmail }
                : {
                    email: formData.email,
                    password: formData.password,
                    firstName: formData.firstName.trim(),
                    lastName: formData.lastName.trim(),
                    phone: formData.phone,
                    address: formData.address,
                    city: formData.city,
                    postalCode: formData.postalCode,
                };

            const token = auth.isLoggedIn ? getToken() : null;
            const response = await fetch(`${API_URL}/checkout/create-session`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    ...(token ? { Authorization: `Bearer ${token}` } : {}),
                },
                body: JSON.stringify({
                    ...account,
                    ...billing,
                    type: checkoutData.type,
                    courseId: checkoutData.courseId,
                    productId: checkoutData.productId,
                    language,
                    price: checkoutData.netPrice,
                    quantity: checkoutData.type === "online" ? onlineQuantity : undefined,
                    buyerParticipates,
                    seatInvites: seatEntries
                        .filter((s) => s.value.email.trim())
                        .map((s) => ({ seatIndex: s.seatIndex, email: s.value.email.trim() })),
                    practicalCourse: checkoutData.practicalCourse
                        ? {
                            ...checkoutData.practicalCourse,
                            // liczba osób z licznika w kasie (backend liczy cenę z liczby uczestników)
                            participantCount,
                            price: calculateTotal(),
                            additionalParticipants: additionalParticipants.map((p) => ({
                                firstName: p.firstName.trim(),
                                lastName: p.lastName.trim(),
                            })),
                        }
                        : undefined,
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                // E-Mail gehört zu einem bestehenden Konto → Anmeldung direkt anbieten
                if (response.status === 401 && data.existingAccount) {
                    openLogin(formData.email, t("checkout.existingAccount"));
                    window.scrollTo({ top: 0, behavior: "smooth" });
                } else if ((data.code === "INVALID_SEAT_EMAIL" || data.code === "DUPLICATE_SEAT_EMAIL") && Number.isInteger(data.seatIndex)) {
                    // błąd z backendu przy konkretnym miejscu — pokazujemy go przy polu
                    setSeatErrors({ [data.seatIndex]: t(data.code === "DUPLICATE_SEAT_EMAIL" ? "checkout.errSeatDuplicate" : "checkout.errSeatEmail") });
                    setSeatTouched({ [data.seatIndex]: true });
                    document.getElementById(`seat-${data.seatIndex}-email`)?.focus();
                    fail(t("checkout.errSeatsFix"));
                } else {
                    fail(data.message || t("checkout.errCheckout"));
                }
                setIsProcessing(false);
                return;
            }

            // Save token for auto-login after payment
            localStorage.setItem("token", data.token);

            // Redirect to Stripe Checkout
            if (data.sessionUrl) {
                window.location.href = data.sessionUrl;
            }
        } catch (err) {
            console.error(err);
            fail(err instanceof Error ? err.message : t("checkout.errCheckoutStart"));
            setIsProcessing(false);
        }
    };

    if (!checkoutData) return null;

    const pcInfo = checkoutData.practicalCourse;
    const total = calculateTotal();
    const courseDate = pcInfo
        ? pcInfo.startDate
            ? formatCourseDate(pcInfo.startDate, pcInfo.endDate || "", language).replace(" – ", " - ")
            : pcInfo.date
                ? new Date(pcInfo.date).toLocaleDateString(({ de: "de-DE", en: "en-GB", pl: "pl-PL", uk: "uk-UA" } as Record<string, string>)[language] || "de-DE", { weekday: "short", day: "numeric", month: "short" })
                : ""
        : "";
    // Krótka nazwa miejsca: "Berlin (auf Ukrainisch / Russisch) Stufe 1: …" → "Berlin (auf Ukrainisch / Russisch)"
    const placeShort = pcInfo?.locationName ? (pcInfo.locationName.match(/^[^)]*\)/)?.[0] ?? pcInfo.locationName) : "";
    // Ceny brutto zawierają 19% MwSt. — rozbijamy je tak samo jak na fakturze
    const VAT_RATE = 0.19;
    const net = Math.round((total / (1 + VAT_RATE)) * 100) / 100;
    const vat = Math.round((total - net) * 100) / 100;

    const L = (o: Parameters<typeof tx>[0]) => tx(o, language);
    // Kwoty jak na karcie kursu (format języka strony, np. „333,19 €”); liczby te same co na produkcji
    const geld = geldFormat(language);
    const opt = <span className="k-opt">{L(KASSE.freiwillig)}</span>;
    const personen = t("checkout.participantsN").replace("{n}", String(quantity));
    // Język kursu z karty kursu (języki terminu albo wybrany język); stary link bez tych danych: wiersza nie ma
    const kursSprachen = (checkoutData.courseLanguages ?? []).filter((l) => l in ENDONYM);
    const frei = pcInfo?.availableSpots;
    const freiText = !isOnlineOrder && frei ? t(frei < 5 ? "products.fewSpots" : "products.spotsLeft").replace("{n}", String(frei)) : "";
    const zaehler = (
        <div className="zaehler ka-zaehler">
            <button type="button" aria-label={L(KURSSEITE.weniger)} disabled={count <= 1} onClick={() => setCount((c) => Math.max(1, c - 1))}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12" /></svg>
            </button>
            <output aria-live="polite">{count}</output>
            <button type="button" aria-label={L(KURSSEITE.mehr)} disabled={count >= maxCount} onClick={() => setCount((c) => Math.min(maxCount, c + 1))}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12M12 6v12" /></svg>
            </button>
        </div>
    );
    const invoiceTo = isCompany ? company.name.trim() || t("checkout.yourCompany") : t("checkout.invoicePrivate");

    const buyerOptions: { value: BuyerType; title: string; text: string }[] = [
        { value: "private", title: t("checkout.private"), text: t("checkout.privateText") },
        { value: "company", title: t("checkout.company"), text: t("checkout.companyText") },
    ];

    /** Kurs, termin, miejsce, liczba osób: to samo na komputerze (z prawej) i w rozwijanym podsumowaniu na telefonie */
    const daten = (
        <dl className="ku-daten">
            {pcInfo ? (
                <>
                    {courseDate && <div><dt>{L(KASSE.termin)}</dt><dd>{courseDate}</dd></div>}
                    {pcInfo.time && <div><dt>{L(KASSE.zeit)}</dt><dd>{pcInfo.time}</dd></div>}
                    {kursSprachen.length > 0 && (
                        <div>
                            <dt>{t("products.courseLanguage")}</dt>
                            <dd className="ka-sprachen">
                                {kursSprachen.map((l) => (
                                    <span key={l} className="ku-fl"><i className={`fl fl-${l}`} aria-hidden="true" /><span lang={l}>{ENDONYM[l]}</span></span>
                                ))}
                            </dd>
                        </div>
                    )}
                    {placeShort && <div><dt>{L(KASSE.ort)}</dt><dd>{placeShort}{pcInfo.locationAddress && <span className="ka-adresse">{pcInfo.locationAddress}</span>}</dd></div>}
                </>
            ) : (
                <div><dt>{L(KASSE.kurs)}</dt><dd>{t("checkout.onlineAccess")}</dd></div>
            )}
            <div className="ka-personen-zeile">
                <dt>
                    {L(KASSE.teilnehmer)}
                    {freiText && <span className="ka-frei">{freiText}</span>}
                    {checkoutData.type === "online" && onlineQuantity > 1 && <span className="ka-frei">{onlineQuantity} × {geld(checkoutData.unitPrice ?? checkoutData.price)}</span>}
                </dt>
                <dd>{zaehler}</dd>
            </div>
            <div><dt>{L(KASSE.rechnungAn)}</dt><dd>{invoiceTo}</dd></div>
        </dl>
    );
    const summe = (
        <dl className="ku-summe">
            <div><dt>{t("checkout.courseNet")}{quantity > 1 && ` (${personen})`}</dt><dd>{geld(net)}</dd></div>
            <div><dt>{t("checkout.vat")}</dt><dd>{geld(vat)}</dd></div>
            <div className="ku-gesamt"><dt>{t("checkout.total")}</dt><dd>{geld(total)}</dd></div>
        </dl>
    );
    const hinweise = (
        <ul className="kauf-hinweise">
            <li>{t("checkout.secureStripe")}</li>
            <li>{t("checkout.ssl")}</li>
        </ul>
    );
    const zahlenText = isProcessing ? t("checkout.processing") : t("checkout.toPayment");

    return (
        <KasseSeite art="kasse">
            <main id="inhalt" className="kasse2 ka-kasse">
                <h1>{t("checkout.pageTitle")}</h1>

                {/* Telefon: zwarte podsumowanie w jednej linii, rozwijane; suma i przycisk w pasku na dole */}
                <details className="kurz-korb">
                    <summary>
                        <span className="ka-kk-text">
                            <strong>{checkoutData.courseName}</strong>
                            <span>{[courseDate, personen].filter(Boolean).join(", ")}</span>
                        </span>
                        <strong className="ka-kk-summe">{geld(total)}</strong>
                    </summary>
                    {daten}
                    {summe}
                </details>

                <div className="daten-raster">
                    <form id="checkout-form" onSubmit={handleSubmit} className="kasse-form daten-form blatt">
                        {/* ── Anmeldung: rozwijana w miejscu, jak na produkcji ── */}
                        {auth.isLoggedIn ? (
                            <div className="d-konto d-konto-an">
                                <p>
                                    <strong>{t("checkout.loggedInAs")}</strong> {auth.userName}
                                    {auth.userEmail && <span className="ka-mail"> ({auth.userEmail})</span>}
                                </p>
                                <button type="button" onClick={auth.logout} className="d-textknopf">
                                    {t("checkout.notYou")}
                                </button>
                            </div>
                        ) : (
                            <div className="d-konto">
                                <p><strong>{t("checkout.alreadyCustomer")}</strong> {t("checkout.alreadyCustomerText")}</p>
                                <button
                                    className="knopf knopf-dunkel"
                                    type="button"
                                    hidden={showLogin}
                                    aria-expanded={showLogin}
                                    aria-controls="login-feld"
                                    onClick={() => openLogin()}
                                >
                                    {t("checkout.login")}
                                </button>
                                {showLogin && (
                                    <div className="d-login" id="login-feld">
                                        <div className="k-felder d-felder">
                                            <label className="d-voll">
                                                {t("checkout.email")}
                                                <input
                                                    id="loginEmail"
                                                    type="email"
                                                    inputMode="email"
                                                    autoComplete="email"
                                                    autoCapitalize="none"
                                                    spellCheck={false}
                                                    autoFocus
                                                    value={loginData.email}
                                                    onChange={(e) => setLoginData({ ...loginData, email: e.target.value })}
                                                />
                                            </label>
                                            <label className="d-voll">
                                                {t("checkout.password")}
                                                <input
                                                    id="loginPassword"
                                                    type="password"
                                                    autoComplete="current-password"
                                                    value={loginData.password}
                                                    onChange={(e) => setLoginData({ ...loginData, password: e.target.value })}
                                                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleLogin(); } }}
                                                />
                                            </label>
                                        </div>
                                        {loginError && <p className="k-fehler ka-login-fehler" role="alert">{loginError}</p>}
                                        <p className="d-login-knoepfe">
                                            <button className="knopf knopf-dunkel" type="button" onClick={handleLogin} disabled={isLoggingIn}>
                                                {isLoggingIn ? t("checkout.loggingIn") : t("checkout.login")}
                                            </button>
                                            <a className="textlink" href="/forgot-password" target="_blank" rel="noopener noreferrer">
                                                {t("checkout.forgotPassword")}
                                            </a>
                                            <button type="button" className="d-textknopf" onClick={() => setShowLogin(false)}>
                                                {t("checkout.continueWithout")}
                                            </button>
                                        </p>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* ── Privatperson / Unternehmen ── */}
                        <fieldset className="d-gruppe">
                            <legend>{t("checkout.step1")}</legend>
                            <div className="k-art">
                                {buyerOptions.map(({ value, title, text }) => (
                                    <label key={value} className="k-wahl">
                                        <input
                                            type="radio"
                                            name="kaeufer"
                                            value={value}
                                            checked={buyerType === value}
                                            onChange={() => chooseBuyerType(value)}
                                        />
                                        <span><strong>{title}</strong>{text}</span>
                                    </label>
                                ))}
                            </div>
                            {isCompany && (
                                <p className="k-hilfe">
                                    {t("checkout.companyInfo")}{" "}
                                    {t("checkout.companyMore")}{" "}
                                    <Link to="/firmenschulung-berlin">{t("checkout.companyOffer")}</Link>
                                </p>
                            )}
                        </fieldset>

                        {/* ── Kontakt / Konto, „Ich nehme selbst teil” ── */}
                        <fieldset className="d-gruppe">
                            <legend>{isCompany ? t("checkout.step2Company") : t("checkout.step2Private")}</legend>
                            {isCompany && !auth.isLoggedIn && <p className="k-hilfe">{t("checkout.contactDesc")}</p>}
                            {auth.isLoggedIn ? (
                                <p className="d-gespeichert">
                                    {t("checkout.orderingAs")} <strong>{auth.userName}</strong>{auth.userEmail && ` (${auth.userEmail})`}.{" "}
                                    {t("checkout.savedData")}
                                </p>
                            ) : (
                                <div className="k-felder d-felder">
                                    <label>
                                        {t("checkout.firstName")}
                                        <input id="firstName" name="firstName" autoComplete="given-name" autoCapitalize="words" value={formData.firstName} onChange={handleInputChange} required />
                                    </label>
                                    <label>
                                        {t("checkout.lastName")}
                                        <input id="lastName" name="lastName" autoComplete="family-name" autoCapitalize="words" value={formData.lastName} onChange={handleInputChange} required />
                                    </label>
                                    <label className="d-voll">
                                        {t("checkout.email")}
                                        <input id="email" name="email" type="email" inputMode="email" autoCapitalize="none" spellCheck={false} autoComplete="email" value={formData.email} onChange={handleInputChange} required />
                                    </label>
                                    <label className="d-voll">
                                        <span>{t("checkout.phone")} {opt}</span>
                                        <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" value={formData.phone} onChange={handleInputChange} />
                                    </label>
                                    <label className="d-voll">
                                        {t("checkout.accountPassword")}
                                        <input id="password" name="password" type="password" autoComplete="new-password" value={formData.password} onChange={handleInputChange} required minLength={6} placeholder={t("checkout.passwordPh")} aria-describedby="password-hint" />
                                        <span className="k-hilfe" id="password-hint">
                                            {t("checkout.passwordHint")}{" "}
                                            {t("checkout.haveAccount")}{" "}
                                            <button type="button" className="d-textknopf" onClick={() => openLogin()}>{t("checkout.loginHere")}</button>
                                        </span>
                                    </label>
                                </div>
                            )}

                            <label className="k-haken d-haken d-selbst">
                                <input
                                    id="buyerParticipates"
                                    type="checkbox"
                                    checked={buyerParticipates}
                                    onChange={(e) => setBuyerParticipates(e.target.checked)}
                                    aria-describedby="buyerParticipates-hint"
                                />
                                <span>
                                    <strong>{t("checkout.buyerParticipates")}</strong>
                                    <span className="k-hilfe" id="buyerParticipates-hint">
                                        {checkoutData.type === "online"
                                            ? t(buyerParticipates ? "checkout.buyerYesOnline" : "checkout.buyerNoOnline")
                                            : t(buyerParticipates ? "checkout.buyerYesPractical" : "checkout.buyerNoPractical")}
                                    </span>
                                </span>
                            </label>
                        </fieldset>

                        {/* ── Teilnehmer (Namen für Teilnehmerliste / Zertifikat), E-Mail freiwillig ── */}
                        {checkoutData.type === "practical" && additionalParticipants.length > 0 && (
                            <fieldset className="d-gruppe">
                                <legend>
                                    {buyerParticipates ? t("checkout.additional") : t("checkout.participantsAll")} ({additionalParticipants.length})
                                </legend>
                                <p className="k-hilfe">
                                    {!buyerParticipates
                                        ? t("checkout.participantsAllDesc")
                                        : isCompany
                                            ? t("checkout.additionalCompany")
                                            : t("checkout.additionalPrivate")}
                                </p>
                                <div className="ka-personen">
                                    {additionalParticipants.map((p, i) => {
                                        const titel = t("checkout.participantN").replace("{n}", String(participantNo(i)));
                                        const k = participantNo(i) - 1;
                                        return (
                                            <div key={i} className="k-person">
                                                <p className="k-person-titel">{titel}</p>
                                                <div className="k-felder d-felder">
                                                    <label>
                                                        {t("checkout.firstName")}
                                                        <input
                                                            id={`participant-${i}-firstName`}
                                                            aria-label={`${t("checkout.firstName")}, ${titel}`}
                                                            autoComplete="off"
                                                            autoCapitalize="words"
                                                            value={p.firstName}
                                                            onChange={(e) => updateParticipant(i, "firstName", e.target.value)}
                                                            required
                                                        />
                                                    </label>
                                                    <label>
                                                        {t("checkout.lastName")}
                                                        <input
                                                            id={`participant-${i}-lastName`}
                                                            aria-label={`${t("checkout.lastName")}, ${titel}`}
                                                            autoComplete="off"
                                                            autoCapitalize="words"
                                                            value={p.lastName}
                                                            onChange={(e) => updateParticipant(i, "lastName", e.target.value)}
                                                            required
                                                        />
                                                    </label>
                                                    <SeatEmailFields
                                                        id={`seat-${k}`}
                                                        label={titel}
                                                        value={{ email: p.email }}
                                                        error={seatError(k)}
                                                        onChange={(v) => {
                                                            if (seatErrors[k] && v.email !== p.email) clearSeatError(k);
                                                            updateParticipantSeat(i, v);
                                                        }}
                                                        onBlur={() => touchSeat(k)}
                                                        t={t}
                                                    />
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                                <p className="k-hilfe k-mailhinweis">{seatsHint}</p>
                            </fieldset>
                        )}

                        {/* ── Kurs online: e-maile osób na pozostałych miejscach ── */}
                        {checkoutData.type === "online" && seatEntries.length > 0 && (
                            <fieldset className="d-gruppe">
                                <legend>{t("checkout.seatsTitle")} ({seatEntries.length})</legend>
                                <div className="ka-personen">
                                    {seatEntries.map(({ seatIndex, value }) => {
                                        const titel = t("checkout.seatN").replace("{n}", String(seatIndex + 1));
                                        return (
                                            <div key={seatIndex} className="k-person">
                                                <p className="k-person-titel">{titel}</p>
                                                <div className="k-felder d-felder">
                                                    <SeatEmailFields
                                                        id={`seat-${seatIndex}`}
                                                        label={titel}
                                                        value={value}
                                                        error={seatError(seatIndex)}
                                                        onChange={(v) => setOnlineSeat(seatIndex, v)}
                                                        onBlur={() => touchSeat(seatIndex)}
                                                        t={t}
                                                    />
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                                <p className="k-hilfe k-mailhinweis">{seatsHint}</p>
                            </fieldset>
                        )}

                        {/* ── Adresse und Rechnung ── */}
                        <fieldset className="d-gruppe">
                            <legend>{isCompany ? t("checkout.step3Company") : t("checkout.step3Private")}</legend>
                            {/* Adres: dla firmy wymagany (adres na fakturze), dla osoby prywatnej opcjonalny.
                                Zalogowana osoba prywatna ma adres w koncie, więc go nie pokazujemy. */}
                            {(isCompany || !auth.isLoggedIn) && (
                                <div className="k-felder d-felder">
                                    {isCompany && (
                                        <label className="d-voll">
                                            {t("checkout.companyName")}
                                            <input id="companyName" autoComplete="organization" value={company.name} onChange={(e) => setCompany({ ...company, name: e.target.value })} required />
                                        </label>
                                    )}
                                    <label className="d-voll">
                                        <span>{isCompany ? t("checkout.companyAddress") : <>{t("checkout.address")} {opt}</>}</span>
                                        <input id="address" name="address" autoComplete="street-address" value={formData.address} onChange={handleInputChange} required={isCompany} placeholder={t("checkout.streetPh")} />
                                    </label>
                                    <label>
                                        <span>{t("checkout.postalCode")}{!isCompany && <> {opt}</>}</span>
                                        <input id="postalCode" name="postalCode" inputMode="numeric" autoComplete="postal-code" value={formData.postalCode} onChange={handleInputChange} required={isCompany} />
                                    </label>
                                    <label>
                                        <span>{t("checkout.city")}{!isCompany && <> {opt}</>}</span>
                                        <input id="city" name="city" autoComplete="address-level2" value={formData.city} onChange={handleInputChange} required={isCompany} />
                                    </label>
                                </div>
                            )}

                            {!isCompany && (
                                <>
                                    <label className="k-haken d-haken">
                                        <input
                                            id="billingDifferent"
                                            type="checkbox"
                                            checked={billingAddressDifferent}
                                            onChange={(e) => setBillingAddressDifferent(e.target.checked)}
                                        />
                                        <span>{t("checkout.billingDifferent")}</span>
                                    </label>
                                    {billingAddressDifferent && (
                                        <>
                                            <div className="k-felder d-felder">
                                                <label className="d-voll">
                                                    {t("checkout.billingName")}
                                                    <input id="billingName" name="name" value={billingAddress.name} onChange={handleBillingInputChange} required />
                                                </label>
                                                <label className="d-voll">
                                                    {t("checkout.address")}
                                                    <input id="billingAddress" name="address" value={billingAddress.address} onChange={handleBillingInputChange} placeholder={t("checkout.streetPh")} required />
                                                </label>
                                                <label>
                                                    {t("checkout.postalCode")}
                                                    <input id="billingPostalCode" name="postalCode" inputMode="numeric" value={billingAddress.postalCode} onChange={handleBillingInputChange} required />
                                                </label>
                                                <label>
                                                    {t("checkout.city")}
                                                    <input id="billingCity" name="city" value={billingAddress.city} onChange={handleBillingInputChange} required />
                                                </label>
                                            </div>
                                            <p className="k-hilfe">
                                                {t("checkout.invoiceCompanyQ")}{" "}
                                                <button type="button" className="d-textknopf" onClick={() => { chooseBuyerType("company"); setBillingAddressDifferent(false); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
                                                    {t("checkout.orderAsCompany")}
                                                </button>
                                            </p>
                                        </>
                                    )}
                                </>
                            )}
                        </fieldset>

                        <label className="k-haken d-agb">
                            <input id="terms" type="checkbox" checked={acceptTerms} onChange={(e) => setAcceptTerms(e.target.checked)} />
                            <span>
                                {t("checkout.acceptPre")}{" "}
                                <Link to="/agb" target="_blank">{t("checkout.terms")}</Link>{" "}
                                {t("checkout.and")}{" "}
                                <Link to="/datenschutz" target="_blank">{t("checkout.privacy")}</Link>
                            </span>
                        </label>
                        {/* Telefon: zapewnienia przy końcu formularza (na komputerze są z prawej) */}
                        <div className="ka-nur-telefon">{hinweise}</div>
                    </form>

                    {/* Komputer: małe podsumowanie z przyciskiem, stoi przy przewijaniu */}
                    <aside className="daten-seite blatt" aria-labelledby="ds-titel">
                        <h2 id="ds-titel">{t("checkout.orderSummary")}</h2>
                        <p className="ds-kurs">{checkoutData.courseName}</p>
                        {daten}
                        {summe}
                        <button className="knopf knopf-signal k-zahlen" type="submit" form="checkout-form" disabled={isProcessing}>
                            {zahlenText}
                        </button>
                        {hinweise}
                    </aside>
                </div>
                <p className="klein k-klein">
                    {L(KASSE.hilfe)} <a href="tel:+4916092490070">+49 160 92490070</a>, <a href="mailto:info@staplero.de">info@staplero.de</a>
                </p>
            </main>

            {/* Telefon: suma i przycisk płatności zawsze na dole */}
            <div className="kasse-leiste">
                <p><span>{t("checkout.totalInclVat")}</span><strong>{geld(total)}</strong></p>
                <button className="knopf knopf-signal" type="submit" form="checkout-form" disabled={isProcessing}>
                    {zahlenText}
                </button>
            </div>
        </KasseSeite>
    );
};

export default Checkout;
