import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import { istBreite, istDatei, wariantAktuell } from "../services/bildWarianten";

// Kontaktowy limiter: max 5 wysłanych wiadomości / 15 minut z jednego IP.
export const contactRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
    message: {
        error: "Zu viele Anfragen über das Kontaktformular. Bitte versuchen Sie es später erneut.",
        retryAfter: "15 Minuten"
    },
    standardHeaders: true,
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
    skip: (req) => {
        return process.env.NODE_ENV === "development" &&
            (req.ip === "127.0.0.1" || req.ip === "::1");
    }
});

export const chatRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 20,
    message: {
        error: "Zu viele Anfragen. Bitte versuchen Sie es später erneut.",
        retryAfter: "15 Minuten"
    },
    standardHeaders: true,
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
    skip: (req) => {
        return process.env.NODE_ENV === "development" &&
            (req.ip === "127.0.0.1" || req.ip === "::1");
    }
});

// Dodatkowy, luźniejszy limit per-IP dla zgłoszeń "powiadom mnie o terminach"
// (publiczny endpoint, mniej krytyczny niż kontakt, ale też bez ochrony).
export const notifyRequestRateLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 60 minut
    max: 10,
    message: {
        error: "Zu viele Anfragen. Bitte versuchen Sie es später erneut.",
        retryAfter: "60 Minuten"
    },
    standardHeaders: true,
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
    skip: (req) => {
        return process.env.NODE_ENV === "development" &&
            (req.ip === "127.0.0.1" || req.ip === "::1");
    }
});


// Reset hasła: max 5 próśb o link / godzinę z jednego IP (ochrona przed spamowaniem skrzynek).
export const forgotPasswordRateLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: 5,
    message: {
        message: "Zu viele Anfragen. Bitte versuchen Sie es später erneut.",
        retryAfter: "60 Minuten"
    },
    standardHeaders: true,
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
    skip: (req) => {
        return process.env.NODE_ENV === "development" &&
            (req.ip === "127.0.0.1" || req.ip === "::1");
    }
});

// Ustawianie nowego hasła: max 10 prób / godzinę z jednego IP (ochrona przed zgadywaniem tokenów).
export const resetPasswordRateLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: 10,
    message: {
        message: "Zu viele Versuche. Bitte versuchen Sie es später erneut.",
        retryAfter: "60 Minuten"
    },
    standardHeaders: true,
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
    skip: (req) => {
        return process.env.NODE_ENV === "development" &&
            (req.ip === "127.0.0.1" || req.ip === "::1");
    }
});

// Logowanie i rejestracja: lokalnie (adres pętli zwrotnej, NODE_ENV inny niż production) limit jest
// wyłączony, żeby nie blokować testów; RATE_LIMIT_LOCAL=1 włącza go także lokalnie (do sprawdzenia 429).
const isLoopback = (ip?: string) => ip === "127.0.0.1" || ip === "::1" || ip === "::ffff:127.0.0.1";
const skipLocalAuth = (req: { ip?: string }) =>
    process.env.NODE_ENV !== "production" && process.env.RATE_LIMIT_LOCAL !== "1" && isLoopback(req.ip);

// Logowanie: max 10 nieudanych prób / 15 minut z jednego IP (udane logowania się nie liczą,
// więc kilka osób z jednej firmy za wspólnym IP nie blokuje się nawzajem).
export const loginRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    skipSuccessfulRequests: true,
    message: {
        code: "RATE_LIMITED",
        message: "Zu viele Anmeldeversuche. Bitte versuchen Sie es in 15 Minuten erneut.",
        retryAfter: "15 Minuten"
    },
    standardHeaders: true,
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
    skip: skipLocalAuth,
});

// Rejestracja: max 5 kont / godzinę z jednego IP.
export const registerRateLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: 5,
    message: {
        code: "RATE_LIMITED",
        message: "Zu viele Registrierungen. Bitte versuchen Sie es später erneut.",
        retryAfter: "60 Minuten"
    },
    standardHeaders: true,
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
    skip: skipLocalAuth,
});

// Strona zaproszenia /einladung/:token: odczyt max 60 / 15 min z jednego IP (ochrona przed zgadywaniem tokenów).
export const invitationInfoRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 60,
    message: { code: "RATE_LIMITED", message: "Zu viele Anfragen. Bitte versuchen Sie es später erneut." },
    standardHeaders: true,
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
    skip: skipLocalAuth,
});

// Zaproszenie: rejestracja / logowanie / zajęcie miejsca / „Passwort vergessen” — max 20 / 15 min z jednego IP.
export const invitationActionRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 20,
    message: { code: "RATE_LIMITED", message: "Zu viele Versuche. Bitte versuchen Sie es später erneut." },
    standardHeaders: true,
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
    skip: skipLocalAuth,
});

// Panel kupującego: zmiany miejsc (e-mail, wysyłka, cofnięcie) — max 40 / 15 min z jednego IP.
// Limity wysyłek na miejsce (5 / 24 h) i na zamówienie (20 / 24 h) pilnuje seatInvite.service.
export const seatActionRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 40,
    message: { code: "RATE_LIMITED", message: "Zu viele Änderungen. Bitte versuchen Sie es später erneut." },
    standardHeaders: true,
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
    skip: skipLocalAuth,
});

// Firmenzugang: wpisywanie kodu i PIN-u (/api/firmen/code/*): max 120 zapytań / 15 minut z jednego IP.
// Do tego blokada PIN-u na miejscu (company.service: po 5 błędach 15 min, potem coraz dłużej).
export const companyCodeRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 120, // cała sala szkoleniowa za jednym NAT-em (ok. 3 zapytania na osobę); 31^8 kodów i tak nie da się zgadnąć
    message: { code: "RATE_LIMITED", message: "Zu viele Versuche. Bitte versuchen Sie es in 15 Minuten erneut." },
    standardHeaders: true,
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
});

// Panel firmy (link z maila): max 120 zapytań / 15 minut z jednego IP (zgadywanie tokenu nie ma szans, to tylko hamulec).
export const companyPanelRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 120,
    message: { code: "RATE_LIMITED", message: "Zu viele Anfragen. Bitte versuchen Sie es später erneut." },
    standardHeaders: true,
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
});

// Panel firmy z konta (/api/firmen/meine*, kafelek „Firmenbereich” na /dashboard): osobne liczniki,
// niezależne od panelu z linku. Dwa progi:
// 1) przed `protect`: hamulec na IP, wysoki, bo cała sala szkoleniowa siedzi za jednym NAT-em
//    (każde wejście na /dashboard to jedno zapytanie); chroni bazę przed zalewem zapytań z fałszywym tokenem;
// 2) po `protect`: limit na zalogowanego użytkownika (id konta), więc jedna osoba nie zużywa limitu innych.
export const myCompanyIpRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 600,
    message: { code: "RATE_LIMITED", message: "Zu viele Anfragen. Bitte versuchen Sie es später erneut." },
    standardHeaders: true,
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
    skip: skipLocalAuth,
});

export const myCompanyUserRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 120,
    message: { code: "RATE_LIMITED", message: "Zu viele Anfragen. Bitte versuchen Sie es später erneut." },
    standardHeaders: true,
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
    // Wymaga wcześniej `protect` (req.user); bez użytkownika liczymy po IP
    keyGenerator: (req) => {
        const id = (req as { user?: { _id?: unknown } }).user?._id;
        return id ? `u:${String(id)}` : `ip:${ipKeyGenerator(req.ip ?? "")}`;
    },
    skip: skipLocalAuth,
});

// Warianty zdjęć (/api/bild): liczą się tylko zapytania, dla których wariant trzeba dopiero przeliczyć
// (gotowe idą z dysku bez limitu). 300 przeliczeń / 15 min na IP chroni procesor przed zalewem.
export const bildRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    message: { code: "RATE_LIMITED", message: "Zu viele Anfragen. Bitte versuchen Sie es später erneut." },
    standardHeaders: true,
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
    skip: (req) => {
        const breite = Number(req.params?.breite);
        const datei = String(req.params?.datei ?? "");
        return istBreite(breite) && istDatei(datei) && wariantAktuell(breite, datei);
    },
});

// Zdjęcie na /verify/<numer>: max 60 / 15 min z jednego IP (numery są losowe, limit utrudnia zgadywanie)
export const verifyPhotoRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 60,
    message: { code: "RATE_LIMITED", message: "Zu viele Anfragen. Bitte versuchen Sie es später erneut." },
    standardHeaders: true,
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
    skip: skipLocalAuth,
});
