import { useState, useEffect } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { getToken } from "@/utils/auth";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { formatCourseDate, formatEuro } from "@/types/product.types";
import { Language } from "@/i18n/translations";
import {
    CreditCard, Lock, ArrowRight, CheckCircle, Users, User, Building2, LogIn, UserCheck, FileText,
} from "lucide-react";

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
        participantCount?: number;
    };
    includesOnlineAccess?: boolean; // pakiet: kurs praktyczny z dostępem online
}

// Opcjonalny e-mail osoby na miejscu. Zaproszenie zawsze w języku kupującego (języku zamówienia).
type SeatEmail = { email: string };

const SEAT_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** E-mail (opcjonalny) dla jednego miejsca */
const SeatEmailFields = ({
    id, label, value, error, onChange, onBlur, t,
}: {
    id: string; label: string; value: SeatEmail; error?: string;
    onChange: (v: SeatEmail) => void; onBlur: () => void; t: (k: string) => string;
}) => (
    <div className="space-y-1.5">
        <Label htmlFor={`${id}-email`} className="text-xs font-medium text-muted-foreground">{t("checkout.seatEmail")}</Label>
        <Input
            id={`${id}-email`}
            type="email"
            inputMode="email"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder={t("checkout.seatEmailPh")}
            aria-label={`${t("checkout.seatEmail")} – ${label}`}
            value={value.email}
            onChange={(e) => onChange({ email: e.target.value })}
            onBlur={onBlur}
            aria-invalid={!!error || undefined}
            aria-describedby={error ? `${id}-error` : undefined}
            className={error ? "border-destructive focus-visible:ring-destructive" : undefined}
        />
        {error && <p id={`${id}-error`} className="text-xs text-destructive">{error}</p>}
    </div>
);

type BuyerType = "private" | "company";

const MAX_ONLINE_QUANTITY = 6; // jak w backendzie (checkoutController)

/** Numerowany nagłówek kroku — kupujący od razu widzi, ile kroków go czeka */
const StepTitle = ({ n, children }: { n: number; children: React.ReactNode }) => (
    <CardTitle className="flex items-center gap-3 text-xl">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-[hsl(var(--on-primary))]">
            {n}
        </span>
        {children}
    </CardTitle>
);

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

    // Dane dodatkowych uczestników — liczba osób została ustalona na poprzednim kroku
    // (ProductDetail). Dla każdej osoby zbieramy osobno imię i nazwisko,
    // tak samo jak dla głównego kupującego.
    // Gdy kupujący sam uczestniczy, jest Teilnehmer 1 i podaje się tylko pozostałe osoby;
    // gdy nie — trzeba podać imiona wszystkich (lista uczestników i certyfikat).
    const participantCount = checkoutData?.practicalCourse?.participantCount || 1;
    const [participantNames, setParticipantNames] = useState<({ firstName: string; lastName: string } & SeatEmail)[]>(
        Array.from({ length: participantCount }, () => ({ firstName: "", lastName: "", email: "" }))
    );
    const additionalParticipants = buyerParticipates ? participantNames.slice(0, participantCount - 1) : participantNames;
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

    // Kurs online: liczba dostępów z karty produktu (1–6). Kwotę i tak liczy backend.
    const onlineQuantity = Math.min(MAX_ONLINE_QUANTITY, Math.max(1, Math.floor(Number(checkoutData?.quantity) || 1)));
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
            return checkoutData.practicalCourse.price;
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
            ? formatCourseDate(pcInfo.startDate, pcInfo.endDate || "", language)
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

    const buyerOptions: { value: BuyerType; Icon: typeof User; title: string; text: string }[] = [
        { value: "private", Icon: User, title: t("checkout.private"), text: t("checkout.privateText") },
        { value: "company", Icon: Building2, title: t("checkout.company"), text: t("checkout.companyText") },
    ];

    return (
        <div className="min-h-screen bg-background flex flex-col">
            <Navbar variante="kasse" cta={false} />

            <main className="flex-1 pt-24 pb-12 lg:pb-12">
                <div className="container mx-auto px-4">
                    <div className="max-w-5xl mx-auto">
                        <div className="text-center mb-6 lg:mb-8">
                            <h1 className="font-display text-2xl sm:text-3xl font-bold text-foreground mb-2">
                                {t("checkout.pageTitle")}
                            </h1>
                            <p className="text-muted-foreground">
                                {t("checkout.pageSub")}
                            </p>
                        </div>

                        {/* Mobile: kompaktowe podsumowanie od razu na górze — klient widzi co i za ile kupuje */}
                        <div className="lg:hidden mb-6 rounded-lg border border-border bg-muted/40 p-4">
                            <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{t("checkout.yourOrder")}</p>
                                    <h2 className="mt-1 font-semibold leading-snug text-foreground">{checkoutData.courseName}</h2>
                                </div>
                                <div className="shrink-0 text-right">
                                    <p className="font-display text-xl font-bold leading-none text-primary">{formatEuro(total)}</p>
                                    <p className="mt-1 text-xs text-muted-foreground">{t("checkout.inclVat")}</p>
                                </div>
                            </div>
                            {pcInfo ? (
                                <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
                                    {courseDate && <li><span className="font-medium text-foreground">{courseDate}</span>{pcInfo.time && ` · ${pcInfo.time}`}</li>}
                                    {placeShort && <li>{placeShort}</li>}
                                    <li>{t("checkout.participantsN").replace("{n}", String(participantCount))}</li>
                                </ul>
                            ) : (
                                <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
                                    <li>{t("checkout.onlineAccess")}</li>
                                    <li>
                                        {t("checkout.participantsN").replace("{n}", String(onlineQuantity))}
                                        {onlineQuantity > 1 && ` · ${onlineQuantity} × ${formatEuro(checkoutData.unitPrice ?? checkoutData.price)}`}
                                    </li>
                                </ul>
                            )}
                            <dl className="mt-3 space-y-1 border-t border-border pt-3 text-sm">
                                <div className="flex justify-between"><dt className="text-muted-foreground">{t("checkout.net")}</dt><dd>{formatEuro(net)}</dd></div>
                                <div className="flex justify-between"><dt className="text-muted-foreground">{t("checkout.vat")}</dt><dd>{formatEuro(vat)}</dd></div>
                                <div className="flex justify-between font-semibold"><dt>{t("checkout.total")}</dt><dd className="text-primary">{formatEuro(total)}</dd></div>
                            </dl>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                            {/* Left Column - Form */}
                            <form id="checkout-form" onSubmit={handleSubmit} className="lg:col-span-2 space-y-6">
                                {/* ── Anmeldung ────────────────────────────────────────────── */}
                                {auth.isLoggedIn ? (
                                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-success/30 bg-success/5 px-4 py-3">
                                        <p className="flex items-center gap-2 text-sm text-foreground">
                                            <UserCheck className="h-5 w-5 text-success" aria-hidden />
                                            {t("checkout.loggedInAs")} <strong>{auth.userName}</strong>
                                            <span className="text-muted-foreground">({auth.userEmail})</span>
                                        </p>
                                        <button type="button" onClick={auth.logout} className="text-sm text-muted-foreground underline hover:text-foreground">
                                            {t("checkout.notYou")}
                                        </button>
                                    </div>
                                ) : !showLogin ? (
                                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/40 bg-primary/5 px-4 py-3">
                                        <p className="flex items-center gap-2 text-sm text-foreground">
                                            <LogIn className="h-5 w-5 text-primary" aria-hidden />
                                            <span><strong>{t("checkout.alreadyCustomer")}</strong> {t("checkout.alreadyCustomerText")}</span>
                                        </p>
                                        <Button type="button" variant="outline" size="sm" onClick={() => openLogin()}>
                                            {t("checkout.login")}
                                        </Button>
                                    </div>
                                ) : (
                                    <Card className="border-primary/40">
                                        <CardHeader className="pb-4">
                                            <CardTitle className="flex items-center gap-2 text-xl">
                                                <LogIn className="h-5 w-5 text-primary" aria-hidden /> {t("checkout.login")}
                                            </CardTitle>
                                            <CardDescription>{t("checkout.loginDesc")}</CardDescription>
                                        </CardHeader>
                                        <CardContent className="space-y-4">
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                <div className="space-y-2">
                                                    <Label htmlFor="loginEmail">{t("checkout.email")}</Label>
                                                    <Input
                                                        id="loginEmail"
                                                        type="email"
                                                        autoComplete="email"
                                                        value={loginData.email}
                                                        onChange={(e) => setLoginData({ ...loginData, email: e.target.value })}
                                                    />
                                                </div>
                                                <div className="space-y-2">
                                                    <Label htmlFor="loginPassword">{t("checkout.password")}</Label>
                                                    <Input
                                                        id="loginPassword"
                                                        type="password"
                                                        autoComplete="current-password"
                                                        value={loginData.password}
                                                        onChange={(e) => setLoginData({ ...loginData, password: e.target.value })}
                                                        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleLogin(); } }}
                                                    />
                                                </div>
                                            </div>
                                            {loginError && <p className="text-sm font-medium text-destructive" role="alert">{loginError}</p>}
                                            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                                                <Button type="button" onClick={handleLogin} disabled={isLoggingIn}>
                                                    {isLoggingIn ? t("checkout.loggingIn") : t("checkout.login")}
                                                </Button>
                                                <a href="/forgot-password" target="_blank" rel="noopener noreferrer" className="text-sm text-primary underline">
                                                    {t("checkout.forgotPassword")}
                                                </a>
                                                <button type="button" onClick={() => setShowLogin(false)} className="text-sm text-muted-foreground underline hover:text-foreground">
                                                    {t("checkout.continueWithout")}
                                                </button>
                                            </div>
                                        </CardContent>
                                    </Card>
                                )}

                                {/* ── 1. Privatperson / Unternehmen ────────────────────────── */}
                                <Card>
                                    <CardHeader className="pb-4">
                                        <StepTitle n={1}>{t("checkout.step1")}</StepTitle>
                                    </CardHeader>
                                    <CardContent>
                                        <div role="radiogroup" aria-label={t("checkout.buyerType")} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            {buyerOptions.map(({ value, Icon, title, text }) => {
                                                const selected = buyerType === value;
                                                return (
                                                    <button
                                                        key={value}
                                                        type="button"
                                                        role="radio"
                                                        aria-checked={selected}
                                                        onClick={() => chooseBuyerType(value)}
                                                        className={`flex items-start gap-3 rounded-lg border-2 p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                                                            selected ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"
                                                        }`}
                                                    >
                                                        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md ${selected ? "bg-primary text-[hsl(var(--on-primary))]" : "bg-muted text-muted-foreground"}`}>
                                                            <Icon className="h-5 w-5" aria-hidden />
                                                        </span>
                                                        <span className="flex-1">
                                                            <span className="block font-semibold text-foreground">{title}</span>
                                                            <span className="block text-sm text-muted-foreground">{text}</span>
                                                        </span>
                                                        <span
                                                            aria-hidden
                                                            className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${selected ? "border-primary" : "border-muted-foreground/40"}`}
                                                        >
                                                            {selected && <span className="h-2.5 w-2.5 rounded-full bg-primary" />}
                                                        </span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                        {isCompany && (
                                            <p className="mt-3 text-sm text-muted-foreground">
                                                {t("checkout.companyInfo")}{" "}
                                                {t("checkout.companyMore")}{" "}
                                                <Link to="/firmenschulung-berlin" className="text-primary underline">{t("checkout.companyOffer")}</Link>
                                            </p>
                                        )}
                                    </CardContent>
                                </Card>

                                {/* ── 2. Kontakt / Konto ───────────────────────────────────── */}
                                <Card>
                                    <CardHeader className="pb-4">
                                        <StepTitle n={2}>{isCompany ? t("checkout.step2Company") : t("checkout.step2Private")}</StepTitle>
                                        {isCompany && !auth.isLoggedIn && (
                                            <CardDescription>
                                                {t("checkout.contactDesc")}
                                            </CardDescription>
                                        )}
                                    </CardHeader>
                                    <CardContent className="space-y-4">
                                        {auth.isLoggedIn ? (
                                            <p className="text-sm text-muted-foreground">
                                                {t("checkout.orderingAs")} <strong className="text-foreground">{auth.userName}</strong> ({auth.userEmail}).{" "}
                                                {t("checkout.savedData")}
                                            </p>
                                        ) : (
                                            <>
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                    <div className="space-y-2">
                                                        <Label htmlFor="firstName">{t("checkout.firstName")} *</Label>
                                                        <Input id="firstName" name="firstName" autoComplete="given-name" value={formData.firstName} onChange={handleInputChange} required placeholder="Max" />
                                                    </div>
                                                    <div className="space-y-2">
                                                        <Label htmlFor="lastName">{t("checkout.lastName")} *</Label>
                                                        <Input id="lastName" name="lastName" autoComplete="family-name" value={formData.lastName} onChange={handleInputChange} required placeholder="Mustermann" />
                                                    </div>
                                                    <div className="space-y-2">
                                                        <Label htmlFor="email">{t("checkout.email")} *</Label>
                                                        <Input id="email" name="email" type="email" autoComplete="email" value={formData.email} onChange={handleInputChange} required placeholder={isCompany ? "max@firma.de" : "max@example.com"} />
                                                    </div>
                                                    <div className="space-y-2">
                                                        <Label htmlFor="phone">{t("checkout.phone")}</Label>
                                                        <Input id="phone" name="phone" type="tel" autoComplete="tel" value={formData.phone} onChange={handleInputChange} placeholder="+49 170 1234567" />
                                                    </div>
                                                </div>
                                                <div className="space-y-2">
                                                    <Label htmlFor="password">{t("checkout.accountPassword")} *</Label>
                                                    <Input id="password" name="password" type="password" autoComplete="new-password" value={formData.password} onChange={handleInputChange} required minLength={6} placeholder={t("checkout.passwordPh")} />
                                                    <p className="text-xs text-muted-foreground">
                                                        {t("checkout.passwordHint")}{" "}
                                                        {t("checkout.haveAccount")}{" "}
                                                        <button type="button" onClick={() => openLogin()} className="text-primary underline">{t("checkout.loginHere")}</button>
                                                    </p>
                                                </div>
                                            </>
                                        )}

                                        {/* ── Ich nehme selbst teil ─────────────────────────── */}
                                        <div className="flex items-start gap-3 rounded-lg border border-border p-4">
                                            <Checkbox
                                                id="buyerParticipates"
                                                checked={buyerParticipates}
                                                onCheckedChange={(checked) => setBuyerParticipates(checked === true)}
                                                aria-describedby="buyerParticipates-hint"
                                                className="mt-0.5"
                                            />
                                            <div className="min-w-0">
                                                <Label htmlFor="buyerParticipates" className="cursor-pointer font-semibold">
                                                    {t("checkout.buyerParticipates")}
                                                </Label>
                                                <p id="buyerParticipates-hint" className="mt-0.5 text-sm text-muted-foreground">
                                                    {checkoutData.type === "online"
                                                        ? t(buyerParticipates ? "checkout.buyerYesOnline" : "checkout.buyerNoOnline")
                                                        : t(buyerParticipates ? "checkout.buyerYesPractical" : "checkout.buyerNoPractical")}
                                                </p>
                                            </div>
                                        </div>

                                        {/* ── Teilnehmer (Namen für Teilnehmerliste / Zertifikat) ─── */}
                                        {checkoutData.type === "practical" && additionalParticipants.length > 0 && (
                                            <div className="p-4 bg-muted/50 rounded-lg border border-border space-y-3">
                                                <div>
                                                    <Label className="text-sm font-semibold flex items-center gap-2">
                                                        <Users className="w-4 h-4 text-primary" />
                                                        {buyerParticipates ? t("checkout.additional") : t("checkout.participantsAll")} ({additionalParticipants.length})
                                                    </Label>
                                                    <p className="text-xs text-muted-foreground mt-0.5">
                                                        {!buyerParticipates
                                                            ? t("checkout.participantsAllDesc")
                                                            : isCompany
                                                                ? t("checkout.additionalCompany")
                                                                : t("checkout.additionalPrivate")}
                                                    </p>
                                                    <p className="text-sm text-muted-foreground mt-2">{seatsHint}</p>
                                                </div>
                                                {additionalParticipants.map((p, i) => (
                                                    <div key={i} className="space-y-2 border-t border-border pt-3">
                                                        <p className="text-sm font-semibold text-foreground">{t("checkout.participantN").replace("{n}", String(participantNo(i)))}</p>
                                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                            <Input
                                                                id={`participant-${i}-firstName`}
                                                                aria-label={`${t("checkout.firstName")} – ${t("checkout.participantN").replace("{n}", String(participantNo(i)))}`}
                                                                placeholder={t("checkout.firstName")}
                                                                value={p.firstName}
                                                                onChange={(e) => updateParticipant(i, "firstName", e.target.value)}
                                                                required
                                                            />
                                                            <Input
                                                                id={`participant-${i}-lastName`}
                                                                aria-label={`${t("checkout.lastName")} – ${t("checkout.participantN").replace("{n}", String(participantNo(i)))}`}
                                                                placeholder={t("checkout.lastName")}
                                                                value={p.lastName}
                                                                onChange={(e) => updateParticipant(i, "lastName", e.target.value)}
                                                                required
                                                            />
                                                        </div>
                                                        <SeatEmailFields
                                                            id={`seat-${participantNo(i) - 1}`}
                                                            label={t("checkout.participantN").replace("{n}", String(participantNo(i)))}
                                                            value={{ email: p.email }}
                                                            error={seatError(participantNo(i) - 1)}
                                                            onChange={(v) => {
                                                                const k = participantNo(i) - 1;
                                                                if (seatErrors[k] && v.email !== p.email) clearSeatError(k);
                                                                updateParticipantSeat(i, v);
                                                            }}
                                                            onBlur={() => touchSeat(participantNo(i) - 1)}
                                                            t={t}
                                                        />
                                                    </div>
                                                ))}
                                            </div>
                                        )}

                                        {/* ── Kurs online: e-maile osób na pozostałych miejscach ─── */}
                                        {checkoutData.type === "online" && seatEntries.length > 0 && (
                                            <div className="p-4 bg-muted/50 rounded-lg border border-border space-y-3">
                                                <div>
                                                    <Label className="text-sm font-semibold flex items-center gap-2">
                                                        <Users className="w-4 h-4 text-primary" />
                                                        {t("checkout.seatsTitle")} ({seatEntries.length})
                                                    </Label>
                                                    <p className="text-sm text-muted-foreground mt-1">{seatsHint}</p>
                                                </div>
                                                {seatEntries.map(({ seatIndex, value }) => (
                                                    <div key={seatIndex} className="space-y-2 border-t border-border pt-3">
                                                        <p className="text-sm font-semibold text-foreground">{t("checkout.seatN").replace("{n}", String(seatIndex + 1))}</p>
                                                        <SeatEmailFields
                                                            id={`seat-${seatIndex}`}
                                                            label={t("checkout.seatN").replace("{n}", String(seatIndex + 1))}
                                                            value={value}
                                                            error={seatError(seatIndex)}
                                                            onChange={(v) => setOnlineSeat(seatIndex, v)}
                                                            onBlur={() => touchSeat(seatIndex)}
                                                            t={t}
                                                        />
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </CardContent>
                                </Card>

                                {/* ── 3. Rechnung ──────────────────────────────────────────── */}
                                <Card>
                                    <CardHeader className="pb-4">
                                        <StepTitle n={3}>{isCompany ? t("checkout.step3Company") : t("checkout.step3Private")}</StepTitle>
                                    </CardHeader>
                                    <CardContent className="space-y-4">
                                        {isCompany && (
                                            <div className="space-y-2">
                                                <Label htmlFor="companyName">{t("checkout.companyName")} *</Label>
                                                <Input id="companyName" autoComplete="organization" value={company.name} onChange={(e) => setCompany({ ...company, name: e.target.value })} required placeholder="Muster GmbH" />
                                            </div>
                                        )}

                                        {/* Adres: dla firmy wymagany (adres na fakturze), dla osoby prywatnej opcjonalny.
                                            Zalogowana osoba prywatna ma adres w koncie, więc go nie pokazujemy. */}
                                        {(isCompany || !auth.isLoggedIn) && (
                                            <>
                                                <div className="space-y-2">
                                                    <Label htmlFor="address">{isCompany ? `${t("checkout.companyAddress")} *` : t("checkout.address")}</Label>
                                                    <Input id="address" name="address" autoComplete="street-address" value={formData.address} onChange={handleInputChange} required={isCompany} placeholder={t("checkout.streetPh")} />
                                                </div>
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                    <div className="space-y-2">
                                                        <Label htmlFor="postalCode">{t("checkout.postalCode")}{isCompany && " *"}</Label>
                                                        <Input id="postalCode" name="postalCode" autoComplete="postal-code" value={formData.postalCode} onChange={handleInputChange} required={isCompany} placeholder="12345" />
                                                    </div>
                                                    <div className="space-y-2">
                                                        <Label htmlFor="city">{t("checkout.city")}{isCompany && " *"}</Label>
                                                        <Input id="city" name="city" autoComplete="address-level2" value={formData.city} onChange={handleInputChange} required={isCompany} placeholder="Berlin" />
                                                    </div>
                                                </div>
                                            </>
                                        )}

                                        {!isCompany && (
                                            <div>
                                                <div className="flex items-start space-x-3">
                                                    <Checkbox
                                                        id="billingDifferent"
                                                        checked={billingAddressDifferent}
                                                        onCheckedChange={(checked) => setBillingAddressDifferent(checked === true)}
                                                    />
                                                    <Label htmlFor="billingDifferent" className="cursor-pointer text-sm">
                                                        {t("checkout.billingDifferent")}
                                                    </Label>
                                                </div>

                                                {billingAddressDifferent && (
                                                    <div className="mt-4 space-y-4 p-4 bg-muted/50 rounded-lg">
                                                        <div className="space-y-2">
                                                            <Label htmlFor="billingName">{t("checkout.billingName")} *</Label>
                                                            <Input id="billingName" name="name" value={billingAddress.name} onChange={handleBillingInputChange} placeholder="Max Mustermann" required />
                                                        </div>
                                                        <div className="space-y-2">
                                                            <Label htmlFor="billingAddress">{t("checkout.address")} *</Label>
                                                            <Input id="billingAddress" name="address" value={billingAddress.address} onChange={handleBillingInputChange} placeholder={t("checkout.streetPh")} required />
                                                        </div>
                                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                            <div className="space-y-2">
                                                                <Label htmlFor="billingPostalCode">{t("checkout.postalCode")} *</Label>
                                                                <Input id="billingPostalCode" name="postalCode" value={billingAddress.postalCode} onChange={handleBillingInputChange} placeholder="12345" required />
                                                            </div>
                                                            <div className="space-y-2">
                                                                <Label htmlFor="billingCity">{t("checkout.city")} *</Label>
                                                                <Input id="billingCity" name="city" value={billingAddress.city} onChange={handleBillingInputChange} placeholder="Berlin" required />
                                                            </div>
                                                        </div>
                                                        <p className="text-xs text-muted-foreground">
                                                            {t("checkout.invoiceCompanyQ")}{" "}
                                                            <button type="button" onClick={() => { chooseBuyerType("company"); setBillingAddressDifferent(false); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="text-primary underline">
                                                                {t("checkout.orderAsCompany")}
                                                            </button>
                                                        </p>
                                                    </div>
                                                )}
                                            </div>
                                        )}

                                        <div className="flex items-start space-x-3 pt-4 border-t">
                                            <Checkbox
                                                id="terms"
                                                checked={acceptTerms}
                                                onCheckedChange={(checked) => setAcceptTerms(checked === true)}
                                            />
                                            <Label htmlFor="terms" className="cursor-pointer text-sm">
                                                {t("checkout.acceptPre")}{" "}
                                                <Link to="/agb" target="_blank" className="text-primary hover:underline">{t("checkout.terms")}</Link>{" "}
                                                {t("checkout.and")}{" "}
                                                <Link to="/datenschutz" target="_blank" className="text-primary hover:underline">{t("checkout.privacy")}</Link>
                                            </Label>
                                        </div>

                                        {/* Na mobile przycisk jest w stałym pasku na dole */}
                                        <Button type="submit" className="hidden lg:flex w-full" size="lg" disabled={isProcessing}>
                                            {isProcessing ? (
                                                t("checkout.processing")
                                            ) : (
                                                <>
                                                    <CreditCard className="w-4 h-4 mr-2" />
                                                    {t("checkout.toPayment")}
                                                    <ArrowRight className="w-4 h-4 ml-2" />
                                                </>
                                            )}
                                        </Button>
                                    </CardContent>
                                </Card>
                            </form>

                            {/* Right Column - Summary */}
                            <div className="hidden lg:block lg:col-span-1">
                                <Card className="lg:sticky lg:top-24">
                                    <CardHeader>
                                        <CardTitle>{t("checkout.orderSummary")}</CardTitle>
                                    </CardHeader>
                                    <CardContent className="space-y-4">
                                        <div className="p-4 bg-muted rounded-lg">
                                            <h3 className="font-semibold text-foreground mb-2">
                                                {checkoutData.courseName}
                                            </h3>
                                            {checkoutData.type === "online" && (
                                                <>
                                                    <p className="text-sm text-muted-foreground">
                                                        {t("checkout.onlineAccess")}
                                                    </p>
                                                    <p className="text-sm text-muted-foreground mt-1">
                                                        {t("checkout.participantsN").replace("{n}", String(onlineQuantity))}
                                                        {onlineQuantity > 1 && ` · ${onlineQuantity} × ${formatEuro(checkoutData.unitPrice ?? checkoutData.price)}`}
                                                    </p>
                                                </>
                                            )}
                                            {checkoutData.type === "practical" && checkoutData.practicalCourse && (
                                                <>
                                                    <p className="text-sm text-muted-foreground">
                                                        {checkoutData.practicalCourse.locationName}
                                                    </p>
                                                    <p className="text-sm text-muted-foreground">{courseDate}</p>
                                                    <p className="text-sm text-muted-foreground">
                                                        {checkoutData.practicalCourse.time}
                                                    </p>
                                                    <p className="text-sm text-muted-foreground mt-1">
                                                        {t("checkout.participantsN").replace("{n}", String(participantCount))}
                                                    </p>
                                                    {additionalParticipants.length > 0 && (
                                                        <ul className="text-xs text-muted-foreground mt-1 space-y-0.5">
                                                            {buyerParticipates && (
                                                                <li>• {(auth.isLoggedIn ? auth.userName : `${formData.firstName} ${formData.lastName}`.trim()) || t("checkout.you")} ({t("checkout.participantN").replace("{n}", "1")})</li>
                                                            )}
                                                            {additionalParticipants.map((p, i) => (
                                                                <li key={i}>• {`${p.firstName} ${p.lastName}`.trim() || t("checkout.participantN").replace("{n}", String(participantNo(i)))}</li>
                                                            ))}
                                                        </ul>
                                                    )}
                                                </>
                                            )}
                                        </div>

                                        <div className="flex items-start gap-2 text-sm">
                                            {isCompany ? <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> : <FileText className="mt-0.5 h-4 w-4 shrink-0 text-primary" />}
                                            <span className="text-muted-foreground">
                                                {t("checkout.invoiceTo")}{" "}
                                                <span className="font-medium text-foreground">
                                                    {isCompany ? company.name.trim() || t("checkout.yourCompany") : t("checkout.invoicePrivate")}
                                                </span>
                                            </span>
                                        </div>

                                        <div className="space-y-2 pt-4 border-t">
                                            <div className="flex justify-between text-sm">
                                                <span className="text-muted-foreground">
                                                    {t("checkout.courseNet")}{quantity > 1 && ` (${t("checkout.participantsN").replace("{n}", String(quantity))})`}
                                                </span>
                                                <span className="font-medium">{formatEuro(net)}</span>
                                            </div>
                                            <div className="flex justify-between text-sm">
                                                <span className="text-muted-foreground">{t("checkout.vat")}</span>
                                                <span className="font-medium">{formatEuro(vat)}</span>
                                            </div>

                                            <div className="flex justify-between font-bold text-lg pt-2 border-t">
                                                <span>{t("checkout.total")}</span>
                                                <span className="text-primary">{formatEuro(total)}</span>
                                            </div>
                                        </div>

                                        <div className="space-y-3 pt-4 border-t">
                                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                                <CheckCircle className="w-4 h-4 text-success" />
                                                <span>{t("checkout.secureStripe")}</span>
                                            </div>
                                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                                <Lock className="w-4 h-4 text-success" />
                                                <span>{t("checkout.ssl")}</span>
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>
                            </div>
                        </div>
                    </div>
                </div>
            </main>

            {/* Mobile: stały pasek z kwotą i przyciskiem płatności */}
            <div className="lg:hidden fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 backdrop-blur px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
                <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                        <p className="text-xs text-muted-foreground">{t("checkout.totalInclVat")}</p>
                        <p className="font-display text-xl font-bold leading-none text-foreground">{formatEuro(total)}</p>
                    </div>
                    <Button type="submit" form="checkout-form" size="lg" className="shrink-0" disabled={isProcessing}>
                        {isProcessing ? t("checkout.processing") : (
                            <>
                                <Lock className="w-4 h-4 mr-2" aria-hidden />
                                {t("checkout.toPayment")}
                            </>
                        )}
                    </Button>
                </div>
            </div>

            <Footer />
            {/* Miejsce na dolny pasek, żeby nie zasłaniał końca stopki */}
            <div aria-hidden className="lg:hidden h-20 bg-industrial" />
        </div>
    );
};

export default Checkout;
