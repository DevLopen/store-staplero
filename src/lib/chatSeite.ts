/**
 * Czat a adres strony. Do backendu (i dalej do dostawcy AI) idzie tylko adres publicznej strony
 * bez parametrów osobistych. Adresy z tokenem lub kodem (reset hasła, zaproszenie, numer certyfikatu,
 * link panelu firmy, kod startowy, kasa ze session_id) nigdy nie wychodzą poza przeglądarkę.
 * Ta sama lista jest w backend/src/chat/prompt.ts (normSeite).
 */

/** Stałe, publiczne adresy bez parametrów */
const STALE_STRONY = new Set([
    "/",
    "/schulungen",
    "/practical-course",
    "/firmenschulung-berlin",
    "/staplerschein-test",
    "/verify",
    "/agb",
    "/impressum",
    "/datenschutz",
]);

/** Karta kursu: /schulungen/<slug> */
const KARTA_KURSU = /^\/schulungen\/[a-z0-9-]{1,80}$/;

/** Adres do wysłania z czatem albo undefined (wtedy nie wysyłamy nic) */
export const chatSeite = (pathname: string): string | undefined => {
    const p = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
    return STALE_STRONY.has(p) || KARTA_KURSU.test(p) ? p : undefined;
};

/** Trasy, na których czat jest ukryty: panele, kasa i każdy adres z tokenem lub kodem */
const BEZ_CZATU = [
    /^\/admin(\/|$)/,
    /^\/dashboard(\/|$)/,
    /^\/course(\/|$)/,
    /^\/lernen(\/|$)/,
    /^\/checkout(\/|$)/,       // kasa i /checkout/success?session_id=...
    /^\/firma(\/|$)/,          // /firma/:token, /firma/konto/:id, /firma/vorschau/:id
    /^\/start(\/|$)/,          // kod startowy (?code=)
    /^\/reset-password(\/|$)/, // /reset-password/:token
    /^\/einladung(\/|$)/,      // /einladung/:token
    /^\/verify\/./,            // /verify/:code (sama /verify bez numeru zostaje z czatem)
];

export const czatUkryty = (pathname: string): boolean => BEZ_CZATU.some((r) => r.test(pathname));
