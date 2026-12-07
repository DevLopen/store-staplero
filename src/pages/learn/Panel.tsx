import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { getDashboard } from "@/api/dashboard.api";
import { DashboardCourse, DashboardData } from "@/types/dashboard";
import { useLanguage } from "@/contexts/LanguageContext";
import { useToast } from "@/hooks/use-toast";
import { Language } from "@/i18n/translations";
import { API, authHeaders, Booking, PanelCertificate, bookingsFromOrders, calendarUrl, fill, fmtDate, fmtMoney, routeUrl, verifyUrl } from "@/components/dashboard/panelUtils";
import { clearUserSession } from "@/utils/auth";
import { MyCourse, useMyCourses } from "@/learning/api";
import { Lang, tx } from "@/learning/types";
import WalletCard from "@/components/dashboard/WalletCard";
import OrderSeats from "@/components/dashboard/OrderSeats";
import FirmenKachel from "@/components/dashboard/FirmenKachel";
import { KasseSeite } from "@/components/staplero/Kasse";
import { ENDONYM } from "@/components/staplero/sprache";
import "@/styles/staplero/makieta-bereich.css";
import "@/styles/staplero/makieta-karte.css";
import "@/styles/staplero/konto-uklad.css";

// Konto kursanta (etap 4) w wyglądzie makiety konto.html (rundy 23-25): wąski nagłówek z „Kundenbereich”,
// wyborem języka strony (decyzja właściciela 5.12, zapis jak na reszcie strony: LanguageContext, localStorage)
// i imieniem; zakładki Übersicht, Kurse und Termine, Zertifikate, Bestellungen, Profil (na telefonie na dole).
// Dane i akcje bez zmian: /api/dashboard, /api/certificates/my, /api/learning/my, PDF i Wallet, miejsca zamówienia.

type Tab = "home" | "kurse" | "zert" | "best" | "profil";
const HASH: Record<Tab, string> = { home: "", kurse: "#kurse", zert: "#zertifikate", best: "#bestellungen", profil: "#profil" };
const tabOf = (h: string): Tab => (Object.entries(HASH).find(([, v]) => v && v === h)?.[0] as Tab) || "home";

const P = {
    questionsOf: { de: "{a} von {b} Fragen beantwortet", en: "{a} of {b} questions answered", pl: "Odpowiedziano na {a} z {b} pytań", uk: "Відповіли на {a} з {b} питань" },
    resume:     { de: "Weiterlernen", en: "Continue learning", pl: "Kontynuuj naukę", uk: "Продовжити навчання" },
    start:      { de: "Kurs starten", en: "Start course", pl: "Rozpocznij kurs", uk: "Почати курс" },
    resumeLt:   { de: "Weiterlernen · {c}", en: "Continue · {c}", pl: "Kontynuuj · {c}", uk: "Продовжити · {c}" },
    topicsOf:   { de: "{a} von {b} Themen", en: "{a} of {b} topics", pl: "{a} z {b} tematów", uk: "{a} з {b} тем" },
    until:      { de: "Zugang bis {d}", en: "Access until {d}", pl: "Dostęp do {d}", uk: "Доступ до {d}" },
    daysLeft:   { de: "Zugang noch {n} Tage", en: "Access for {n} more days", pl: "Dostęp jeszcze {n} dni", uk: "Доступ ще {n} дн." },
    road:       { de: "Ihr Weg zum Staplerschein", en: "Your path to the forklift licence", pl: "Twoja droga do Staplerscheinu", uk: "Ваш шлях до Staplerschein" },
    stepOf:     { de: "Schritt {a} von 4", en: "Step {a} of 4", pl: "Krok {a} z 4", uk: "Крок {a} з 4" },
    rTheory:    { de: "Online-Theorie", en: "Online theory", pl: "Teoria online", uk: "Онлайн-теорія" },
    rExam:      { de: "Theorieprüfung", en: "Theory exam", pl: "Egzamin teoretyczny", uk: "Теоретичний іспит" },
    rExamTxt:   { de: "online, nach allen Kapiteln", en: "online, after all chapters", pl: "online, po wszystkich rozdziałach", uk: "онлайн, після всіх розділів" },
    rPractice:  { de: "Praxistag", en: "Practical day", pl: "Dzień praktyczny", uk: "Практичний день" },
    rNoDate:    { de: "noch kein Termin gebucht", en: "no date booked yet", pl: "brak zarezerwowanego terminu", uk: "дату ще не заброньовано" },
    rLicence:   { de: "Staplerschein", en: "Forklift licence", pl: "Staplerschein", uk: "Staplerschein" },
    rLicTxt:    { de: "als PDF und im Handy-Wallet", en: "as PDF and in the phone wallet", pl: "jako PDF i w portfelu w telefonie", uk: "як PDF і в гаманці телефону" },
    rIssued:    { de: "ausgestellt am {d}", en: "issued on {d}", pl: "wydany {d}", uk: "видано {d}" },
    toCourse:   { de: "Zum Kurs", en: "Go to course", pl: "Do kursu", uk: "До курсу" },
    bookDate:   { de: "Termin buchen", en: "Book a date", pl: "Zarezerwuj termin", uk: "Забронювати дату" },
    myCourses:  { de: "Meine Produkte", en: "My products", pl: "Moje produkty", uk: "Мої продукти" },
    secCourses: { de: "Online-Kurse", en: "Online courses", pl: "Kursy online", uk: "Онлайн-курси" },
    secTests:   { de: "Prüfungsfragen und Tests", en: "Exam questions and tests", pl: "Pytania egzaminacyjne i testy", uk: "Екзаменаційні питання та тести" },
    secDates:   { de: "Praxistermine", en: "Practical training dates", pl: "Terminy zajęć praktycznych", uk: "Дати практичних занять" },
    secExpired: { de: "Abgelaufen", en: "Expired", pl: "Wygasłe", uk: "Термін дії минув" },
    activeUntil:{ de: "Aktiv bis {d} · noch {n} Tage", en: "Active until {d} · {n} days left", pl: "Aktywny do {d} · zostało {n} dni", uk: "Активний до {d} · залишилось {n} дн." },
    activeOpen: { de: "Aktiv, unbegrenzt", en: "Active, no end date", pl: "Aktywny bez limitu", uk: "Активний без обмежень" },
    expiredOn:  { de: "Abgelaufen am {d}", en: "Expired on {d}", pl: "Wygasł {d}", uk: "Термін дії минув {d}" },
    buyAgain:   { de: "Erneut kaufen", en: "Buy again", pl: "Kup ponownie", uk: "Купити знову" },
    startTest:  { de: "Test machen", en: "Take a test", pl: "Zrób test", uk: "Пройти тест" },
    lastTest:   { de: "Letzter Test: {p} % · {v}", en: "Last test: {p} % · {v}", pl: "Ostatni test: {p} % · {v}", uk: "Останній тест: {p} % · {v}" },
    noTest:     { de: "Noch kein Test gemacht", en: "No test taken yet", pl: "Nie zrobiono jeszcze testu", uk: "Тест ще не пройдено" },
    tPassed:    { de: "bestanden", en: "passed", pl: "zaliczony", uk: "складено" },
    tFailed:    { de: "nicht bestanden", en: "not passed", pl: "niezaliczony", uk: "не складено" },
    orders:     { de: "Bestellungen", en: "Orders", pl: "Zamówienia", uk: "Замовлення" },
    certs:      { de: "Zertifikate", en: "Certificates", pl: "Certyfikaty", uk: "Сертифікати" },
    profile:    { de: "Profil", en: "Profile", pl: "Profil", uk: "Профіль" },
    overview:   { de: "Übersicht", en: "Overview", pl: "Przegląd", uk: "Огляд" },
    all:        { de: "Alle", en: "All", pl: "Wszystkie", uk: "Усі" },
    running:    { de: "Läuft", en: "In progress", pl: "W toku", uk: "Триває" },
    notStarted: { de: "Neu", en: "New", pl: "Nowy", uk: "Новий" },
    finished:   { de: "Abgeschlossen", en: "Completed", pl: "Ukończony", uk: "Завершено" },
    booked:     { de: "Gebucht", en: "Booked", pl: "Zarezerwowany", uk: "Заброньовано" },
    practicalDay: { de: "Praxistag Gabelstapler", en: "Forklift practical day", pl: "Dzień praktyczny na wózku", uk: "Практичний день на навантажувачі" },
    invoice:    { de: "Rechnung", en: "Invoice", pl: "Faktura", uk: "Рахунок" },
    invoicesHint: { de: "Rechnungen als PDF unter Bestellungen", en: "Invoices as PDF under Orders", pl: "Faktury PDF w zakładce Zamówienia", uk: "Рахунки PDF у розділі Замовлення" },
    tests:      { de: "Tests und Prüfung", en: "Tests and exam", pl: "Testy i egzamin", uk: "Тести та іспит" },
    toTests:    { de: "Zu den Tests", en: "Go to tests", pl: "Do testów", uk: "До тестів" },
    overviewC:  { de: "Kursübersicht", en: "Course overview", pl: "Przegląd kursu", uk: "Огляд курсу" },
    noCourses:  { de: "Noch kein Kurs", en: "No course yet", pl: "Brak kursów", uk: "Курсів ще немає" },
    certTheory: { de: "Theorienachweis Gabelstapler", en: "Forklift theory certificate", pl: "Zaświadczenie z teorii (wózek widłowy)", uk: "Сертифікат з теорії (навантажувач)" },
    certPract:  { de: "Staplerschein (Befähigungsnachweis)", en: "Forklift licence (certificate of competence)", pl: "Staplerschein (zaświadczenie kwalifikacji)", uk: "Staplerschein (посвідчення)" },
    pending:    { de: "Ausstehend", en: "Pending", pl: "Oczekuje", uk: "Очікується" },
    valid:      { de: "Gültig", en: "Valid", pl: "Ważny", uk: "Дійсний" },
    pendingTxt: { de: "Wird nach bestandener Prüfungsfahrt am Praxistag ausgestellt. Sie bekommen eine E-Mail.", en: "Issued after you pass the driving test on the practical day. You will receive an email.", pl: "Zostanie wydany po zdaniu jazdy egzaminacyjnej w dniu praktycznym. Dostaniesz e-mail.", uk: "Видається після складання практичного іспиту. Ви отримаєте лист." },
    theoryNote: { de: "Nur Theorieteil, kein Fahrausweis. Zum Führen eines Staplers brauchen Sie zusätzlich den Praxistag mit Prüfung.", en: "Theory part only, not a forklift licence. To operate a forklift you also need the practical day with an exam.", pl: "Tylko część teoretyczna, to nie są uprawnienia. Do prowadzenia wózka potrzebny jest jeszcze dzień praktyczny z egzaminem.", uk: "Лише теоретична частина, не посвідчення. Щоб керувати навантажувачем, потрібен ще практичний день з іспитом." },
    eyePract:   { de: "Befähigungsnachweis · DGUV Vorschrift 68", en: "Certificate of competence · DGUV Regulation 68", pl: "Zaświadczenie kwalifikacji · DGUV Vorschrift 68", uk: "Посвідчення · DGUV Vorschrift 68" },
    eyeTheory:  { de: "Theorieteil · DGUV Grundsatz 308-001", en: "Theory part · DGUV Principle 308-001", pl: "Część teoretyczna · DGUV Grundsatz 308-001", uk: "Теоретична частина · DGUV Grundsatz 308-001" },
    holder:     { de: "Inhaber", en: "Holder", pl: "Posiadacz", uk: "Власник" },
    issuedOn:   { de: "Ausgestellt", en: "Issued", pl: "Wydano", uk: "Видано" },
    place:      { de: "Ausbildungsort", en: "Training location", pl: "Miejsce szkolenia", uk: "Місце навчання" },
    result:     { de: "Prüfungsergebnis", en: "Exam result", pl: "Wynik egzaminu", uk: "Результат іспиту" },
    certNo:     { de: "Zertifikat-Nr.", en: "Certificate no.", pl: "Nr certyfikatu", uk: "№ сертифіката" },
    copy:       { de: "Kopieren", en: "Copy", pl: "Kopiuj", uk: "Копіювати" },
    copied:     { de: "Kopiert", en: "Copied", pl: "Skopiowano", uk: "Скопійовано" },
    verifyTxt:  { de: "Echtheit online prüfbar:", en: "Verify authenticity online:", pl: "Sprawdź autentyczność online:", uk: "Перевірка справжності онлайн:" },
    verify:     { de: "prüfbar unter", en: "verifiable at", pl: "do sprawdzenia na", uk: "перевірка на" },
    apple:      { de: "Zu Apple Wallet hinzufügen", en: "Add to Apple Wallet", pl: "Dodaj do Apple Wallet", uk: "Додати в Apple Wallet" },
    google:     { de: "Zu Google Wallet hinzufügen", en: "Add to Google Wallet", pl: "Dodaj do Google Wallet", uk: "Додати в Google Wallet" },
    score:      { de: "bestanden mit {s} %", en: "passed with {s} %", pl: "zdane z wynikiem {s} %", uk: "складено з результатом {s} %" },
    account:    { de: "Konto", en: "Account", pl: "Konto", uk: "Обліковий запис" },
    language:   { de: "Sprache", en: "Language", pl: "Język", uk: "Мова" },
    tabKurse:   { de: "Kurse und Termine", en: "Courses and dates", pl: "Kursy i terminy", uk: "Курси та дати" },
    tabKurz:    { de: "Kurse", en: "Courses", pl: "Kursy", uk: "Курси" },
    invoiceMail:{ de: "Rechnungen erhalten Sie jeweils per E-Mail.", en: "Each invoice is sent to you by email.", pl: "Każdą fakturę otrzymasz e-mailem.", uk: "Кожен рахунок ви отримаєте електронною поштою." },
    order:      { de: "Bestellung", en: "Order", pl: "Zamówienie", uk: "Замовлення" },
    product:    { de: "Produkt", en: "Product", pl: "Produkt", uk: "Продукт" },
    status:     { de: "Status", en: "Status", pl: "Status", uk: "Статус" },
    amount:     { de: "Betrag", en: "Amount", pl: "Kwota", uk: "Сума" },
    birth:      { de: "Geburtsdatum", en: "Date of birth", pl: "Data urodzenia", uk: "Дата народження" },
    truck:      { de: "Schulungsgerät", en: "Training forklift", pl: "Wózek szkoleniowy", uk: "Навчальний навантажувач" },
} satisfies Record<string, Record<Lang, string>>;

const Icon = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;
const ICH = "M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4.5 20.5c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5";

export default function Panel() {
    const { t, language } = useLanguage();
    const lang = language as Lang;
    const p = (k: keyof typeof P, v: Record<string, string | number> = {}) => fill(P[k][lang] ?? P[k].de, v);
    const nav = useNavigate();
    const loc = useLocation();
    const { toast } = useToast();
    const [data, setData] = useState<DashboardData | null>(null);
    const [certs, setCerts] = useState<PanelCertificate[]>([]);
    const [loading, setLoading] = useState(true);
    const my = useMyCourses(true);
    const tab = tabOf(loc.hash);
    const h1Ref = useRef<HTMLHeadingElement>(null);

    useEffect(() => {
        if (!localStorage.getItem("token")) { nav("/login"); return; }
        Promise.all([
            getDashboard(),
            fetch(`${API}/certificates/my`, { headers: authHeaders() }).then(r => (r.ok ? r.json() : [])).catch(() => []),
        ])
            .then(([d, list]) => { setData(d); setCerts(Array.isArray(list) ? list : []); })
            .catch(err => {
                if (err?.status === 401) { localStorage.removeItem("token"); nav("/login"); return; }
                toast({ title: t("panel.loadError"), variant: "destructive" });
            })
            .finally(() => setLoading(false));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    useEffect(() => { window.scrollTo({ top: 0 }); }, [tab]);

    // własne zamówienia + miejsca na kursie praktycznym z zaproszenia (kupił ktoś inny)
    const bookings: Booking[] = useMemo(() => (data ? bookingsFromOrders([...data.orders, ...(((data as any).seatBookings as any[]) || [])], data.user.name) : []), [data]);
    const seite = (inhalt: React.ReactNode, name?: string) => (
        <KasseSeite art="konto" klasse="bereich-seite konto-bereich" wo={t("panel.area")}
            rechts={name ? <Link className="b-ich" to="/dashboard#profil" aria-label={name}><Icon d={ICH} /><span>{name}</span></Link> : null}>
            {inhalt}
        </KasseSeite>
    );
    if (loading) return seite(<main id="inhalt" className="kasse2 konto bereich"><p className="ko-laden" role="status">{t("panel.loading")}</p></main>);
    if (!data) return seite(<main id="inhalt" className="kasse2 konto bereich"><h1 className="nur-leser">{t("panel.area")}</h1><p className="k-fehler" role="alert">{t("panel.loadError")}</p></main>);

    const { user, orders } = data;
    const L = language as Language;
    const everything = my.data ?? [];
    // wygasłe zakupy tylko w „Kurse und Termine” → Abgelaufen; reszta konta widzi wyłącznie aktywne
    const expired = everything.filter(c => c.expired);
    const all = everything.filter(c => !c.expired);
    const courses = all.filter(c => c.kind !== "bank");
    // katalogi pytań (osobny produkt): pokazywane w „Kurse”, ale nie w drodze do Staplerschein
    const banks = all.filter(c => c.kind === "bank");
    const bankHref = (c: MyCourse) => `/lernen/fragen/${c.id}`;
    // kursy ze starego systemu (/course/...), żeby po przełączeniu konta nikomu nic nie zniknęło
    const legacy = (data.courses ?? []) as DashboardCourse[];
    const main = courses[0] as MyCourse | undefined;
    const practicalCert = certs.find(c => c.type === "practical");
    const theoryCert = certs.find(c => c.type === "online");
    const nextBooking = bookings.find(b => !b.finished);
    const firstName = user.name.split(" ")[0];
    const coursePct = (c: MyCourse) => (c.lessonCount ? Math.round(c.lessonsDone / c.lessonCount * 100) : 0);
    const daysTo = (d: string) => Math.max(0, Math.ceil((new Date(d).getTime() - Date.now()) / 864e5));
    const lessonHref = (c: MyCourse) => (c.lastLessonId ? `/lernen/${c.id}/${c.lastLessonId}` : `/lernen/${c.id}`);
    const subtitle = practicalCert ? t("panel.subCert")
        : nextBooking ? (nextBooking.daysLeft > 1 ? fill(t("panel.subDays"), { n: nextBooking.daysLeft }) : nextBooking.daysLeft === 1 ? t("panel.subTomorrow") : t("panel.subToday"))
            : t("panel.subDefault");
    // Zamówienia z kilkoma miejscami (albo kupujący bez udziału): lista miejsc w „Bestellungen”
    const seatCount = (o: any) => o.type === "online"
        ? Math.max(1, (o.items || []).find((it: any) => it.courseId)?.quantity || 1)
        : (o.buyerParticipates === false ? 0 : 1) + (o.practicalCourseDetails?.additionalParticipants?.length || 0);
    const seatOrders = orders.filter((o: any) => o.status === "paid" && (seatCount(o) > 1 || o.buyerParticipates === false));
    const showToast = (title: string, error?: boolean) => toast({ title, variant: error ? "destructive" : undefined });
    // stan zamówienia: kolor i słowo (zielony zapłacone, pomarańczowy otwarte, szary reszta)
    const orderStand = (s: string) => (s === "paid" ? "fertig" : s === "pending" ? "offen" : "gebucht");
    const orderTitle = (o: any) => (o.items || []).filter((it: any) => it.type !== "practical-addon").map((it: any) => it.courseName).join(", ") || "";
    const progressStand = (pct: number, started: boolean) => (pct === 100 ? "fertig" : started ? "laeuft" : "gebucht");
    const progressText = (pct: number, started: boolean) => p(pct === 100 ? "finished" : started ? "running" : "notStarted");

    // stan dostępu do zakupionego produktu: do kiedy aktywny albo kiedy wygasł
    const access = (c: MyCourse) => (c.expired
        ? p("expiredOn", { d: fmtDate(c.expiresAt!, L) })
        : c.expiresAt ? p("activeUntil", { d: fmtDate(c.expiresAt, L), n: daysTo(c.expiresAt) }) : p("activeOpen"));
    const tabs: { id: Tab; label: React.ReactNode }[] = [
        { id: "home", label: p("overview") },
        { id: "kurse", label: <><span className="nur-desktop">{p("tabKurse")}</span><span className="nur-telefon">{p("tabKurz")}</span></> },
        { id: "zert", label: p("certs") },
        { id: "best", label: p("orders") },
        { id: "profil", label: p("profile") },
    ];
    const href = (id: Tab) => `/dashboard${HASH[id]}`;
    const balken = (pct: number) => (
        <div className="b-balken" role="img" aria-label={`${pct} %`}><i style={{ width: `${Math.max(2, pct)}%` }} /></div>
    );

    /* ───────── Übersicht ───────── */
    const theoryDone = !!theoryCert || (main ? coursePct(main) === 100 : false);
    const roadIndex = practicalCert ? 4 : nextBooking && theoryDone ? 3 : theoryDone ? 2 : 1;
    const schritt = (nr: number, done: boolean, title: string, text: string, action?: React.ReactNode) => (
        <li data-stand={done ? "fertig" : nr === roadIndex ? "jetzt" : undefined}>
            <strong>{title}</strong><span>{text}</span>{action}
        </li>
    );
    const produkte = [
        ...courses.map(c => ({ key: c.id, to: lessonHref(c), title: tx(c.title, lang), sub: p("topicsOf", { a: c.lessonsDone, b: c.lessonCount }), pct: coursePct(c), started: !!(c.lessonsDone || c.lastStep) })),
        ...banks.map(c => ({ key: c.id, to: bankHref(c), title: tx(c.title, lang), sub: p("questionsOf", { a: c.lessonsDone, b: c.lessonCount }), pct: coursePct(c), started: !!c.lessonsDone })),
        ...legacy.map(c => ({ key: c._id, to: `/course/${c._id}`, title: c.title, sub: p("topicsOf", { a: c.completedTopics, b: c.totalTopics }), pct: c.progressPercent, started: !!c.completedTopics })),
    ];
    const uebersicht = (
        <section aria-labelledby="t-start">
            <div className="b-kopf">
                <h1 id="t-start" ref={h1Ref}>{fill(t("panel.hello"), { name: firstName })}</h1>
                <p className="konto-lead">{subtitle}</p>
            </div>

            {/* 7.12: panel firmy osoby kontaktowej (tylko firmy połączone z kontem) */}
            <FirmenKachel lang={lang as Language} />

            {main && (
                <div className="blatt b-weiter">
                    <div>
                        <h2>{tx(main.title, lang)}</h2>
                        <p className="k-hilfe">{p("topicsOf", { a: main.lessonsDone, b: main.lessonCount })}{main.expiresAt ? ` · ${p("until", { d: fmtDate(main.expiresAt, L) })}` : ""}</p>
                        {balken(coursePct(main))}
                    </div>
                    <Link className="knopf knopf-signal" to={lessonHref(main)}>{p(main.lessonsDone || main.lastStep ? "resume" : "start")}</Link>
                </div>
            )}

            <div className={`blatt b-weg${practicalCert ? " kb-weg-fertig" : ""}`}>
                <div className="b-titelzeile"><h2>{p("road")}</h2><span className="k-hilfe">{p("stepOf", { a: roadIndex })}</span></div>
                <ol className="b-schritte">
                    {schritt(1, theoryDone, p("rTheory"),
                        main ? `${p("topicsOf", { a: main.lessonsDone, b: main.lessonCount })}` : p("noCourses"),
                        main ? <Link to={`/lernen/${main.id}`}>{p("toCourse")}</Link> : <Link to="/schulungen">{t("panel.browse")}</Link>)}
                    {schritt(2, !!theoryCert, p("rExam"), theoryCert?.score !== undefined ? p("score", { s: theoryCert.score }) : p("rExamTxt"),
                        main && !theoryCert ? <Link to={`/lernen/${main.id}/tests`}>{p("toTests")}</Link> : undefined)}
                    {schritt(3, !!practicalCert, p("rPractice"),
                        practicalCert ? `${fmtDate(practicalCert.trainingDate, L)}${practicalCert.trainingLocation ? ` · ${practicalCert.trainingLocation.split("–")[0].trim()}` : ""}`
                            : nextBooking ? `${fmtDate(nextBooking.start, L, { weekday: "short", day: "numeric", month: "long" })} · ${nextBooking.city}` : p("rNoDate"),
                        nextBooking ? <Link to={href("kurse")}>{t("panel.toBooking")}</Link> : !practicalCert ? <Link to="/schulungen">{p("bookDate")}</Link> : undefined)}
                    {schritt(4, !!practicalCert, p("rLicence"), practicalCert ? p("rIssued", { d: fmtDate(practicalCert.issuedAt, L) }) : p("rLicTxt"),
                        <Link to={href("zert")}>{p("certs")}</Link>)}
                </ol>
            </div>

            <div className="b-zwei">
                <div className="blatt">
                    <div className="b-titelzeile"><h2>{p("myCourses")}</h2><Link to={href("kurse")}>{p("all")}</Link></div>
                    {produkte.length || bookings.length ? (
                        <ul className="b-liste">
                            {produkte.map(x => (
                                <li key={x.key}><Link to={x.to}><strong>{x.title}</strong><span>{x.sub}</span></Link><em data-stand={progressStand(x.pct, x.started)}>{progressText(x.pct, x.started)}</em></li>
                            ))}
                            {bookings.slice(0, 2).map(b => (
                                <li key={b.orderNumber}><Link to={href("kurse")}><strong>{p("practicalDay")} · {b.city}</strong><span>{fmtDate(b.start, L, { weekday: "short", day: "numeric", month: "long" })}</span></Link><em data-stand={b.finished ? "fertig" : "gebucht"}>{p(b.finished ? "finished" : "booked")}</em></li>
                            ))}
                        </ul>
                    ) : (
                        <div className="b-leer"><strong>{t("panel.noCoursesTitle")}</strong><Link className="knopf knopf-dunkel" to="/schulungen">{t("panel.browse")}</Link></div>
                    )}
                </div>
                <div className="blatt">
                    <div className="b-titelzeile"><h2>{p("orders")}</h2><Link to={href("best")}>{p("all")}</Link></div>
                    {orders.length ? (
                        <ul className="b-liste">
                            {orders.slice(0, 3).map((o: any) => (
                                <li key={o._id}><Link to={href("best")}><strong>{orderTitle(o)}</strong><span>{o.orderNumber} · {fmtMoney(o.totalAmount, L)}</span></Link><em data-stand={orderStand(o.status)}>{t(`panel.status_${o.status}`)}</em></li>
                            ))}
                        </ul>
                    ) : <div className="b-leer"><strong>{t("panel.noOrdersTitle")}</strong></div>}
                </div>
            </div>
        </section>
    );

    /* ───────── Kurse und Termine ───────── */
    const produkt = (key: string, title: string, info: string, pct: number | null, knoepfe: React.ReactNode, cls = "") => (
        <div key={key} className={`blatt b-produkt ${cls}`}>
            <div><h3>{title}</h3><p className="k-hilfe">{info}</p>{pct !== null && balken(pct)}</div>
            <div className="b-knoepfe">{knoepfe}</div>
        </div>
    );
    const kurse = (
        <section aria-labelledby="t-kurse">
            <div className="b-kopf"><h1 id="t-kurse">{p("myCourses")}</h1><p className="konto-lead">{t("panel.coursesSub")}</p></div>
            {(courses.length > 0 || legacy.length > 0) && <h2 className="b-gruppe">{p("secCourses")}</h2>}
            {courses.map(c => produkt(c.id, tx(c.title, lang), `${p("topicsOf", { a: c.lessonsDone, b: c.lessonCount })} · ${access(c)}`, coursePct(c), <>
                <Link className="knopf knopf-signal" to={lessonHref(c)}>{p(c.lessonsDone || c.lastStep ? "resume" : "start")}</Link>
                <Link className="knopf knopf-rand" to={`/lernen/${c.id}`}>{p("overviewC")}</Link>
            </>))}
            {legacy.map(c => produkt(c._id, c.title, `${p("topicsOf", { a: c.completedTopics, b: c.totalTopics })}${c.expiresAt ? ` · ${p("until", { d: fmtDate(c.expiresAt, L) })}` : ""}`, c.progressPercent,
                <Link className="knopf knopf-signal" to={`/course/${c._id}`}>{p(c.completedTopics ? "resume" : "start")}</Link>))}
            {banks.length > 0 && <h2 className="b-gruppe">{p("secTests")}</h2>}
            {banks.map(c => produkt(c.id, tx(c.title, lang),
                `${c.lastTest ? p("lastTest", { p: Math.round(c.lastTest.right / c.lastTest.n * 100), v: p(c.lastTest.passed ? "tPassed" : "tFailed") }) : p("noTest")} · ${p("questionsOf", { a: c.lessonsDone, b: c.lessonCount })} · ${access(c)}`, null,
                <Link className="knopf knopf-signal" to={bankHref(c)}>{p("startTest")}</Link>))}
            {bookings.length > 0 && <h2 className="b-gruppe">{p("secDates")}</h2>}
            {bookings.map(b => (
                <div key={b.orderNumber} className="blatt b-termin">
                    <div className="b-tag" aria-hidden="true"><b>{b.start.getDate()}</b><span>{fmtDate(b.start, L, { month: "short" }).replace(".", "")}</span></div>
                    <div>
                        <h3>{p("practicalDay")} · {b.city}</h3>
                        <p>{fmtDate(b.start, L, { weekday: "long", day: "numeric", month: "long", year: "numeric" })} · {b.address}</p>
                        {b.participants.length > 0 && <p className="k-hilfe">{fill(t("panel.participants"), { n: b.participants.length })}: {b.participants.join(", ")}</p>}
                    </div>
                    <em data-stand={b.finished ? "fertig" : "gebucht"}>{p(b.finished ? "finished" : "booked")}</em>
                    {!b.finished && <div className="b-knoepfe">
                        <a className="knopf knopf-dunkel" href={calendarUrl(b.start, b.address, b.orderNumber)} target="_blank" rel="noopener noreferrer">{t("panel.addCalendar")}</a>
                        <a className="knopf knopf-rand" href={routeUrl(b.address)} target="_blank" rel="noopener noreferrer">{t("panel.route")}</a>
                    </div>}
                </div>
            ))}
            {expired.length > 0 && <h2 className="b-gruppe">{p("secExpired")}</h2>}
            {expired.map(c => produkt(c.id, tx(c.title, lang), access(c), null, <Link className="knopf knopf-rand" to="/schulungen">{p("buyAgain")}</Link>, "kb-abgelaufen"))}
            {!courses.length && !banks.length && !legacy.length && !bookings.length && !expired.length && (
                <div className="blatt b-leer"><strong>{t("panel.noCoursesTitle")}</strong><p>{t("panel.noCoursesText")}</p><Link className="knopf knopf-signal" to="/schulungen">{t("panel.browse")}</Link></div>
            )}
        </section>
    );

    /* ───────── Zertifikate ───────── */
    const zertifikate = (
        <section aria-labelledby="t-zert">
            <div className="b-kopf"><h1 id="t-zert">{p("certs")}</h1><p className="konto-lead">{t("panel.certsSub")}</p></div>
            {certs.map(c => <CertCard key={c._id} cert={c} p={p} language={L} />)}
            {!practicalCert && <PendingCert holder={user.name} booking={nextBooking} p={p} />}
        </section>
    );

    /* ───────── Bestellungen ───────── */
    const bestellungen = (
        <section aria-labelledby="t-best">
            <div className="b-kopf"><h1 id="t-best">{p("orders")}</h1><p className="konto-lead">{p("invoiceMail")}</p></div>
            {orders.length ? orders.map((o: any) => (
                <div key={o._id} className="blatt b-bestellung">
                    <dl>
                        <div><dt>{p("order")}</dt><dd><strong>{o.orderNumber}</strong><span>{fmtDate(o.createdAt, L)}</span></dd></div>
                        <div><dt>{p("product")}</dt><dd><span className="kb-produkt">{orderTitle(o)}</span>{o.practicalCourseDetails && <span>{fill(t("panel.participants"), { n: (o.buyerParticipates === false ? 0 : 1) + (o.practicalCourseDetails.additionalParticipants?.length || 0) })} · {o.practicalCourseDetails.locationName}</span>}</dd></div>
                        <div><dt>{p("status")}</dt><dd><em data-stand={orderStand(o.status)}>{t(`panel.status_${o.status}`)}</em></dd></div>
                        <div><dt>{p("amount")}</dt><dd><strong>{fmtMoney(o.totalAmount, L)}</strong></dd></div>
                    </dl>
                    {o.invoicePdfUrl && <a className="knopf knopf-rand" href={o.invoicePdfUrl} target="_blank" rel="noopener noreferrer">{p("invoice")}</a>}
                </div>
            )) : <div className="blatt b-leer"><strong>{t("panel.noOrdersTitle")}</strong><p>{t("panel.noOrdersText")}</p></div>}
            {seatOrders.map((o: any) => <OrderSeats key={o._id} orderId={o._id} title={orderTitle(o)} orderNumber={o.orderNumber} onToast={showToast} />)}
        </section>
    );

    /* ───────── Profil ───────── */
    const profil = (
        <section aria-labelledby="t-profil">
            <div className="b-kopf"><h1 id="t-profil">{p("profile")}</h1><p className="konto-lead">{t("panel.profileSub")}</p></div>
            <div className="blatt b-profil">
                <h2>{p("account")}</h2>
                <dl className="ku-daten">
                    <div><dt>{t("panel.name")}</dt><dd>{user.name}</dd></div>
                    {user.email && <div><dt>{t("panel.email")}</dt><dd className="kb-mail">{user.email}</dd></div>}
                    <div><dt>{p("language")}</dt><dd><span className="ku-fl"><i className={`fl fl-${lang}`} aria-hidden="true" /><span lang={lang}>{ENDONYM[lang] ?? "Deutsch"}</span></span></dd></div>
                </dl>
                <div className="b-knoepfe">
                    {!(user as any).companyAccess && <Link className="knopf knopf-rand" to="/forgot-password">{t("panel.changePassword")}</Link>}
                    <button type="button" className="knopf knopf-dunkel" onClick={() => { clearUserSession(); nav("/login"); }}>{t("panel.logout")}</button>
                    {user.isAdmin && <Link className="knopf knopf-rand" to="/admin">{t("panel.adminPanel")}</Link>}
                </div>
                <p className="k-hilfe"><Link to="/">{t("panel.website")}</Link></p>
            </div>
        </section>
    );

    return seite(
        <main id="inhalt" className="kasse2 konto bereich">
            <nav className="b-tabs" aria-label={t("panel.area")}>
                {tabs.map(x => <Link key={x.id} to={href(x.id)} aria-current={tab === x.id ? "page" : undefined}>{x.label}</Link>)}
            </nav>
            {tab === "home" && uebersicht}
            {tab === "kurse" && kurse}
            {tab === "zert" && zertifikate}
            {tab === "best" && bestellungen}
            {tab === "profil" && profil}
        </main>,
        user.name,
    );
}

/** Staplerschein jeszcze niewystawiony: szara karta i co trzeba zrobić. */
function PendingCert({ holder, booking, p }: { holder: string; booking?: Booking; p: PFn }) {
    const { language } = useLanguage();
    return (
        <div className="blatt b-schein">
            <WalletCard holder={holder} />
            <div>
                <h2>{p("certPract")} <em data-stand="offen">{p("pending")}</em></h2>
                <p className="k-hilfe">{p("eyePract")}</p>
                <p>{p("pendingTxt")}</p>
                {booking
                    ? <p>{p("practicalDay")}: <strong>{fmtDate(booking.start, language as Language, { weekday: "long", day: "numeric", month: "long" })} · {booking.city}</strong></p>
                    : <div className="b-knoepfe"><Link className="knopf knopf-signal" to="/schulungen">{p("bookDate")}</Link></div>}
            </div>
        </div>
    );
}

/** Certyfikat: karta (Staplerschein jak dowód, teoria jako mała karta), dane, PDF + Apple/Google Wallet (te same endpointy co dotąd). */
type PFn = (k: keyof typeof P, v?: Record<string, string | number>) => string;
function CertCard({ cert, p, language }: { cert: PanelCertificate; p: PFn; language: Language }) {
    const { t } = useLanguage();
    const { toast } = useToast();
    const [busy, setBusy] = useState("");
    const practical = cert.type === "practical";
    const fail = (m?: string) => toast({ title: m || t("panel.loadError"), variant: "destructive" });
    const save = (blob: Blob, name: string) => {
        const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    };
    const pdf = async () => {
        setBusy("pdf");
        try {
            const r = await fetch(`${API}/certificates/${cert._id}/download`, { headers: authHeaders() });
            if (!r.ok) throw new Error();
            save(await r.blob(), `${practical ? "Staplerschein" : "Theorienachweis"}-${cert.verificationCode}.pdf`);
        } catch { fail(); } finally { setBusy(""); }
    };
    const wallet = async (type: "apple" | "google") => {
        setBusy(type);
        try {
            const r = await fetch(`${API}/certificates/${cert._id}/wallet/${type}`, { headers: authHeaders() });
            if (r.status === 503) return fail(t("panel.walletUnavailable"));
            if (!r.ok) throw new Error();
            if (type === "apple") save(await r.blob(), `Staplerschein-${cert.verificationCode}.pkpass`);
            else window.location.href = (await r.json()).url;
        } catch { fail(); } finally { setBusy(""); }
    };
    const [copied, setCopied] = useState(false);
    const copy = () => navigator.clipboard?.writeText(cert.verificationCode).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1600); }).catch(() => {});
    const place = cert.trainingLocation?.split("–")[0].trim();
    const url = verifyUrl(cert.verificationCode);
    // Zdjęcie na karcie: obrazek z sesją (nagłówek Authorization), więc pobieramy go jako blob, bez zapisu w cache
    const [foto, setFoto] = useState("");
    useEffect(() => {
        if (!practical || !cert.hasPhoto) return;
        let adres = "";
        let aus = false;
        fetch(`${API}/certificates/${cert._id}/photo`, { headers: authHeaders(), cache: "no-store" })
            .then((r) => (r.ok ? r.blob() : null))
            .then((b) => { if (b && !aus) { adres = URL.createObjectURL(b); setFoto(adres); } })
            .catch(() => {});
        return () => { aus = true; if (adres) URL.revokeObjectURL(adres); };
    }, [cert._id, cert.hasPhoto, practical]);
    return (
        <div className="blatt b-schein">
            <WalletCard cert={cert} holder={cert.userName} fotoUrl={foto || undefined} />
            <div>
                <h2>{p(practical ? "certPract" : "certTheory")} <em data-stand="fertig">{p("valid")}</em></h2>
                <p className="k-hilfe">{practical ? p("eyePract") : p("eyeTheory")}</p>
                <dl className="ku-daten">
                    <div><dt>{p("holder")}</dt><dd>{cert.userName}</dd></div>
                    <div><dt>{p("issuedOn")}</dt><dd>{fmtDate(cert.issuedAt, language)}</dd></div>
                    {practical && cert.birthDate && <div><dt>{p("birth")}</dt><dd>{fmtDate(`${cert.birthDate}T12:00:00`, language)}</dd></div>}
                    {practical && cert.trainingTruck && <div><dt>{p("truck")}</dt><dd>{cert.trainingTruck.split(";").map(g => <span key={g} className="kb-block">{g.trim()}</span>)}</dd></div>}
                    {practical
                        ? <div><dt>{p("place")}</dt><dd>{place || "STAPLERO"}</dd></div>
                        : cert.score !== undefined && <div><dt>{p("result")}</dt><dd>{p("score", { s: cert.score })}</dd></div>}
                    <div><dt>{p("certNo")}</dt><dd><span className="b-code">{cert.verificationCode}</span>
                        <button type="button" className="d-textknopf" onClick={copy} aria-live="polite">{copied ? p("copied") : p("copy")}</button></dd></div>
                </dl>
                {!practical && <p className="kb-hinweis">{p("theoryNote")}</p>}
                <p className="k-hilfe">{p("verifyTxt")} <a href={url} target="_blank" rel="noopener noreferrer">{url.replace(/^https?:\/\//, "")}</a></p>
                <div className="b-knoepfe">
                    <button type="button" className="knopf knopf-signal" disabled={!!busy} onClick={pdf}>{t("panel.downloadPdf")}</button>
                    <button type="button" className="knopf knopf-rand" disabled={!!busy} onClick={() => wallet("apple")}>{p("apple")}</button>
                    <button type="button" className="knopf knopf-rand" disabled={!!busy} onClick={() => wallet("google")}>{p("google")}</button>
                </div>
            </div>
        </div>
    );
}
