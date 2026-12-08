import dotenv from "dotenv";
import path from "path";
dotenv.config({ path: path.resolve(__dirname, "../.env") });

import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import cron from "node-cron";

import authRoutes        from "./routes/auth";
import orderRoutes       from "./routes/orderRoutes";
import invitationRoutes  from "./routes/invitationRoutes";
import progressRoutes    from "./routes/progressRoutes";
import courseRoutes      from "./routes/courseRoutes";
import dashboardRoutes   from "./routes/dashboardRoutes";
import aiRoutes          from "./routes/aiRoutes";
import checkoutRoutes    from "./routes/checkout";
import PracticalCourseParticipant from "./models/PracticalCourseParticipant";
import webhookRoutes     from "./routes/webhooks";
import locationRoutes    from "./routes/location.routes";
import contactRoutes     from "./routes/contact.routes";
import chatRoutes        from "./routes/chatRoutes";
import practicalCourseRoutes from "./routes/practicalcourseRoutes";
import emailTemplateRoutes from "./routes/emailTemplate.routes";
import certificateRoutes from "./routes/certificateRoutes";
import uploadRoutes      from "./routes/uploadRoutes";
import productRoutes     from "./routes/productRoutes";
import learningRoutes    from "./routes/learningRoutes";
import inboxRoutes       from "./routes/inbox.routes";
import companyRoutes     from "./routes/company.routes";
import bildRoutes        from "./routes/bild.routes";

import orderService from "./services/order.service";
import { pollInbox, imapEnabled } from "./services/inboxImap.service";

const app = express();

// Za reverse proxy (nginx itp.) req.ip musi być adresem klienta z X-Forwarded-For, inaczej limity
// per IP liczą wszystkich razem. Domyślnie "loopback": ufamy nagłówkowi tylko, gdy połączenie
// przychodzi z tej samej maszyny (nginx na tym serwerze). Inny proxy/PaaS: TRUST_PROXY=1 (liczba skoków) lub lista IP.
const trustProxy = process.env.TRUST_PROXY?.trim() || "loopback";
app.set("trust proxy", /^\d+$/.test(trustProxy) ? Number(trustProxy) : trustProxy === "false" ? false : trustProxy);

// ── Webhooks need raw body ────────────────────────────────────────────────────
app.use("/api/webhooks", webhookRoutes);

// ── CORS ──────────────────────────────────────────────────────────────────────
const allowedOrigins = [
  "http://localhost:8080",
  "http://localhost:5173",
  "http://localhost:3000",
  ...(process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(",").map(o => o.trim()) : []),
  ...(process.env.CLIENT_URL ? [process.env.CLIENT_URL.trim()] : []),
];

// Dev only: localhost plus private network addresses (LAN / VPN, e.g. 10.8.0.1)
const isLocalhostOrigin = (origin: string) =>
  /^https?:\/\/(localhost|127\.0\.0\.1|10(\.\d{1,3}){3}|192\.168(\.\d{1,3}){2}|172\.(1[6-9]|2\d|3[01])(\.\d{1,3}){2}):\d+$/.test(origin);

app.use(cors({
  origin: (origin, cb) => {
    if (!origin || allowedOrigins.includes(origin) || (process.env.NODE_ENV !== "production" && isLocalhostOrigin(origin))) {
      cb(null, true);
    } else {
      console.error(`[CORS] Blocked origin: ${origin} | Allowed: ${allowedOrigins.join(", ")}`);
      cb(new Error(`CORS: Unauthorized origin ${origin}`));
    }
  },
  credentials: true,
  allowedHeaders: ["Content-Type", "Authorization"],
}));

// Skrzynka przed globalnym parserem: n8n wysyła maile z załącznikami (base64) większe niż 10 MB
app.use("/api/inbox", inboxRoutes);

app.use(express.json({ limit: "10mb" }));

// ── Static file serving for uploads ──────────────────────────────────────────
const UPLOADS_DIR = process.env.UPLOADS_DIR || path.join(process.cwd(), "uploads");
app.use("/uploads", (_req, res, next) => {
  res.setHeader("Accept-Ranges", "bytes");
  next();
}, express.static(UPLOADS_DIR, {
  acceptRanges: true,
  // Nazwy uploadów są unikalne (czas + losowy hex), więc przeglądarka może trzymać plik 7 dni bez ponownego pytania
  maxAge: "7d",
}));

// ── Routes ────────────────────────────────────────────────────────────────────
app.use("/api/auth",                   authRoutes);
app.use("/api/dashboard",              dashboardRoutes);
app.use("/api/courses",                courseRoutes);
app.use("/api/orders",                 orderRoutes);
app.use("/api/invitations",            invitationRoutes);
app.use("/api/progress",               progressRoutes);
app.use("/api/ai",                     aiRoutes);
app.use("/api/checkout",               checkoutRoutes);
app.use("/api/locations",              locationRoutes);
app.use("/api",                        contactRoutes);
app.use("/api/chat",                   chatRoutes);
app.use("/api/admin/practical-courses", practicalCourseRoutes);
app.use("/api/admin/email-templates",  emailTemplateRoutes);
app.use("/api/certificates",           certificateRoutes);
app.use("/api/upload",                 uploadRoutes);
app.use("/api/products",               productRoutes);
app.use("/api/learning",               learningRoutes);
app.use("/api/firmen",                 companyRoutes);
app.use("/api/bild",                   bildRoutes);   // mniejsze wersje WebP zdjęć z /uploads (srcset)

// ── MongoDB ───────────────────────────────────────────────────────────────────
const MONGO_URI = process.env.MONGO_URI || "mongodb://localhost:27017/staplerschein";
mongoose
    .connect(MONGO_URI)
    .then(async () => {
      console.log("✅ MongoDB connected");
      // Jedno zamówienie = wielu uczestników: stare unikalne indeksy (orderId, orderNumber,
      // userId+locationId+dateId) muszą zniknąć, a nowy (orderId+seatIndex) powstać.
      try {
        await PracticalCourseParticipant.syncIndexes();
        console.log("✅ PracticalCourseParticipant indexes synced");
      } catch (err: any) {
        console.error("❌ Failed to sync PracticalCourseParticipant indexes:", err.message);
      }
    })
    .catch(err => console.error("❌ MongoDB connection error:", err));

// ── Cron jobs ─────────────────────────────────────────────────────────────────
cron.schedule("0 0 * * *", async () => {
  console.log("🔄 Running course expiration check...");
  try { await orderService.expireOldCourses(); }
  catch (err) { console.error("❌ Expiration check failed:", err); }
});

// Przypomnienie „kurs wygasa za 3 dni” wyłączone (niepotrzebne).

// Postfach: nowe maile z info@ co 2 minuty (gdy ustawione dane IMAP/SMTP w .env)
if (imapEnabled()) {
  cron.schedule("*/2 * * * *", () => { void pollInbox(); });
  mongoose.connection.once("open", () => setTimeout(() => void pollInbox(), 5000));
  console.log("📬 Postfach: IMAP-Abruf alle 2 Minuten aktiv");
}

// ── Graceful shutdown ─────────────────────────────────────────────────────────
process.on("SIGTERM", () => {
  console.log("SIGTERM received, closing...");
  mongoose.connection.close();
  process.exit(0);
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));

export default app;