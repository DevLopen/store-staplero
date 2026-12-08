import express from "express";
import { protect, admin } from "../middleware/authMiddleware";
import {
    companyCodeRateLimiter, companyPanelRateLimiter, myCompanyIpRateLimiter, myCompanyUserRateLimiter, loginRateLimiter, registerRateLimiter, forgotPasswordRateLimiter,
} from "../middleware/rateLimiter";
import {
    adminListCompanies, adminCourseOptions, adminGetCompany, adminCreateCompany, adminUpdateCompany, adminSendLink, adminRevokeLink,
    adminResetCode, adminReleaseSeat, adminResetPin, adminPdf, panelGet, panelPdf, codeCheck, codeClaim, codeLogin, codeSetPin,
    linkStatus, linkLogin, linkRegister, linkForgot, myCompanies, myCompanyGet, myCompanyPdf, adminPreview, adminUnlinkAccount,
} from "../controllers/companyController";

// Firmenzugang: /api/firmen. Admin tylko z flagą isAdmin w bazie; panel firmy tokenem z linku (nagłówek „Authorization: Firma …”);
// pracownik kodem i PIN-em (limit prób per IP + blokada PIN-u na miejscu).
const router = express.Router();
const wrap = (fn: (req: any, res: any) => Promise<any>) => (req: any, res: any) =>
    fn(req, res).catch((e) => { console.error("[Firmen]", e); if (!res.headersSent) res.status(500).json({ message: "Serverfehler" }); });

router.get("/admin", protect, admin, wrap(adminListCompanies));
router.get("/admin/courses", protect, admin, wrap(adminCourseOptions));
router.post("/admin", protect, admin, wrap(adminCreateCompany));
router.get("/admin/:id", protect, admin, wrap(adminGetCompany));
router.patch("/admin/:id", protect, admin, wrap(adminUpdateCompany));
router.post("/admin/:id/link", protect, admin, wrap(adminSendLink));
router.delete("/admin/:id/link", protect, admin, wrap(adminRevokeLink));
router.get("/admin/:id/pdf", protect, admin, wrap(adminPdf));
router.post("/admin/:id/seats/:seatId/code", protect, admin, wrap(adminResetCode));
router.post("/admin/:id/seats/:seatId/release", protect, admin, wrap(adminReleaseSeat));
router.post("/admin/:id/seats/:seatId/pin", protect, admin, wrap(adminResetPin));
// 7.12: podgląd panelu firmy przez sesję admina (tylko odczyt) i połączone konta osoby kontaktowej
router.get("/admin/:id/vorschau", protect, admin, wrap(adminPreview));
router.delete("/admin/:id/konten/:userId", protect, admin, wrap(adminUnlinkAccount));

router.get("/panel", companyPanelRateLimiter, wrap(panelGet));
router.get("/panel/pdf", companyPanelRateLimiter, wrap(panelPdf));
// 7.12: panel z linku + konto osoby kontaktowej (token z linku w treści, sesja konta opcjonalnie w Bearer)
router.post("/panel/konto", companyPanelRateLimiter, wrap(linkStatus));
router.post("/panel/anmelden", companyPanelRateLimiter, loginRateLimiter, wrap(linkLogin));
router.post("/panel/registrieren", companyPanelRateLimiter, registerRateLimiter, wrap(linkRegister));
router.post("/panel/passwort", companyPanelRateLimiter, forgotPasswordRateLimiter, wrap(linkForgot));

// 7.12: panel firmy z konta (sesja), tylko firmy połączone z kontem.
// Własne limity (IP + na konto), panel z linku (/panel) zostaje na companyPanelRateLimiter.
router.get("/meine", myCompanyIpRateLimiter, protect, myCompanyUserRateLimiter, wrap(myCompanies));
router.get("/meine/:id", myCompanyIpRateLimiter, protect, myCompanyUserRateLimiter, wrap(myCompanyGet));
router.get("/meine/:id/pdf", myCompanyIpRateLimiter, protect, myCompanyUserRateLimiter, wrap(myCompanyPdf));

router.post("/code/check", companyCodeRateLimiter, wrap(codeCheck));
router.post("/code/claim", companyCodeRateLimiter, wrap(codeClaim));
router.post("/code/login", companyCodeRateLimiter, wrap(codeLogin));
router.post("/code/pin", companyCodeRateLimiter, wrap(codeSetPin));

export default router;
