import express from "express";
import { register, login, me, getAllUsers, getUserAdmin, updateUserAdmin, forgotPassword, validateResetToken, resetPassword } from "../controllers/authController";
import { forgotPasswordRateLimiter, resetPasswordRateLimiter, loginRateLimiter, registerRateLimiter } from "../middleware/rateLimiter";
import { protect, admin } from "../middleware/authMiddleware";

const router = express.Router();

router.post("/register", registerRateLimiter, register);
router.post("/login", loginRateLimiter, login);
router.get("/me", me);

// Reset hasła (publiczne, z limitami)
router.post("/forgot-password", forgotPasswordRateLimiter, forgotPassword);
router.get("/reset-password/:token", resetPasswordRateLimiter, validateResetToken);
router.post("/reset-password", resetPasswordRateLimiter, resetPassword);

// ⚠️ NOWA ROUTE - wymaga autoryzacji i uprawnień admina
router.get("/users", protect, admin, getAllUsers);
// Admin: Benutzer ansehen / Stammdaten ändern (ohne Passwort und ohne Rolle)
router.get("/users/:id", protect, admin, getUserAdmin);
router.patch("/users/:id", protect, admin, updateUserAdmin);

export default router;