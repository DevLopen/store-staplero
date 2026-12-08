import { lazy, Suspense, useEffect, useState, type ReactElement } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation, useParams } from "react-router-dom";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { AuthProvider } from "@/context/AuthContext";
import ScrollToTop from "@/components/ScrollToTop";
import RobotsMeta from "@/components/RobotsMeta";
import CookieBanner from "./components/CookieBanner";
import { ConfirmProvider } from "./components/ConfirmDialog";
import { czatUkryty } from "@/lib/chatSeite";
import BladLadowania from "@/components/BladLadowania";

// Importy stron: strona główna w głównym pliku, pozostałe ładowane dopiero przy wejściu na nie (mniej JS na pierwszym ekranie)
import Index from "./pages/Index";
// Czat (axios, scroll-area) ładuje się po wczytaniu strony, w czasie bezczynności przeglądarki
const ChatWidget = lazy(() => import("./components/ChatWidget"));
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const CourseOverview = lazy(() => import("./pages/CourseOverview"));
const QuizView = lazy(() => import("./pages/QuizView"));
const FinalQuizView = lazy(() => import("./pages/FinalQuizView"));
const TopicView = lazy(() => import("./pages/TopicView"));
const TopicEditor = lazy(() => import("./pages/TopicEditor"));
const Admin = lazy(() => import("./pages/Admin"));
const PracticalCourse = lazy(() => import("./pages/PracticalCourse"));
const FirmenschulungBerlin = lazy(() => import("./pages/FirmenschulungBerlin"));
const StaplerQuiz = lazy(() => import("./pages/StaplerQuiz"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const Products = lazy(() => import("./pages/Products"));
const ProductDetail = lazy(() => import("./pages/ProductDetail"));
const NotFound = lazy(() => import("./pages/NotFound"));
const LessonPage = lazy(() => import("./pages/learn/LessonPage"));
const TestsPage = lazy(() => import("./pages/learn/TestsPage"));
const CoursePage = lazy(() => import("./pages/learn/CoursePage"));
const Panel = lazy(() => import("./pages/learn/Panel"));
const BankPage = lazy(() => import("./pages/learn/BankPage"));
const AdminBank = lazy(() => import("./pages/admin/AdminBank"));
const AdminCourses = lazy(() => import("./pages/admin/AdminCourses"));

/** Strona tylko dla admina; kursant wraca do swojego panelu. Prawdziwa blokada jest w API (403 dla nie-admina). */
const TylkoAdmin = ({ children }: { children: ReactElement }) =>
  localStorage.getItem("isAdmin") === "true" ? children : <Navigate to="/dashboard" replace />;
const Checkout = lazy(() => import("./pages/Checkout"));
const CheckoutSuccess = lazy(() => import("./pages/CheckoutSuccess"));
const Invitation = lazy(() => import("./pages/Invitation"));
const FirmaPanel = lazy(() => import("./pages/firma/FirmaPanel"));
const StartCode = lazy(() => import("./pages/firma/StartCode"));
const CheckoutCancel = lazy(() => import("./pages/CheckoutCancel"));
const AGB = lazy(() => import("./pages/AGB"));
const Impressum = lazy(() => import("./pages/Impressum"));
const Datenschutz = lazy(() => import("./pages/Datenschutz"));
const VerifyCertificate = lazy(() => import("./pages/VerifyCertificate"));

function LegacyCourseRedirect() {
    const { slug } = useParams();
    return <Navigate to={`/schulungen/${slug}`} replace />;
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 2 * 60 * 1000 },
  },
});

/**
 * Komponent pomocniczy, który ma dostęp do Routera.
 * Tutaj decydujemy, co pokazać (np. Chat).
 */
/** true po zdarzeniu load i chwili bezczynności: wtedy dopiero ładuje się czat */
const usePoLadowaniu = () => {
  const [gotowe, setGotowe] = useState(false);
  useEffect(() => {
    let id = 0;
    const start = () => {
      const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
      id = w.requestIdleCallback ? w.requestIdleCallback(() => setGotowe(true), { timeout: 3000 }) : window.setTimeout(() => setGotowe(true), 1500);
    };
    if (document.readyState === "complete") start(); else addEventListener("load", start, { once: true });
    return () => { removeEventListener("load", start); window.clearTimeout(id); };
  }, []);
  return gotowe;
};

const AppContent = () => {
  const location = useLocation();
  const chatGotowy = usePoLadowaniu();

  // Panel kursanta i admin: bez czatu i bez baneru cookies
  const isPanelArea =
      location.pathname.startsWith("/admin") ||
      location.pathname.startsWith("/dashboard") ||
      location.pathname.startsWith("/course") ||
      location.pathname.startsWith("/lernen");

  // Czat znika w panelach, w kasie (zasłania pasek z ceną) i na każdej trasie z tokenem lub kodem w adresie
  const hideChat = czatUkryty(location.pathname);

  return (
      <>
        <ScrollToTop />
        <RobotsMeta />
        {/* Błąd ładowania strony (np. stary plik po wdrożeniu): jedno przeładowanie, potem komunikat zamiast pustego ekranu */}
        <BladLadowania resetKey={location.pathname}>
        <Suspense fallback={<div className="min-h-screen" aria-busy="true" />}>
        <Routes>
          {/* --- FRONTEND --- */}
          <Route path="/" element={<Index />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password/:token" element={<ResetPassword />} />
          <Route path="/practical-course" element={<PracticalCourse />} />
          <Route path="/schulungen" element={<Products />} />
          <Route path="/firmenschulung-berlin" element={<FirmenschulungBerlin />} />
          <Route path="/staplerschein-test" element={<StaplerQuiz />} />
          <Route path="/schulungen/:slug" element={<ProductDetail />} />
          {/* stary adres /kursy, przekierowanie dla linków z Google i maili */}
          <Route path="/kursy" element={<Navigate to="/schulungen" replace />} />
          <Route path="/kursy/:slug" element={<LegacyCourseRedirect />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/checkout/success" element={<CheckoutSuccess />} />
          <Route path="/checkout/cancel" element={<CheckoutCancel />} />
          <Route path="/einladung/:token" element={<Invitation />} />
          {/* Firmenzugang: panel firmy (link z maila) i start pracownika kodem z karty */}
          <Route path="/firma/:token" element={<FirmaPanel />} />
          {/* 7.12: ten sam panel z konta osoby kontaktowej (sesja) i podgląd admina (tylko odczyt); /firma/... jest noindex */}
          <Route path="/firma/konto/:id" element={<FirmaPanel modus="konto" />} />
          <Route path="/firma/vorschau/:id" element={<FirmaPanel modus="admin" />} />
          <Route path="/start" element={<StartCode />} />

          {/* --- PANEL UŻYTKOWNIKA --- */}
          <Route path="/dashboard" element={<Panel />} />
          <Route path="/course/:courseId" element={<CourseOverview />} />
          <Route path="/course/:courseId/chapter/:chapterId/topic/:topicId" element={<TopicView />} />
          <Route path="/course/:courseId/chapter/:chapterId/quiz" element={<QuizView />} />
          <Route path="/course/:courseId/final-quiz" element={<FinalQuizView />} />

          {/* /verify bez numeru: sam formularz (makieta verify.html), wpisany numer prowadzi do /verify/<numer> */}
          <Route path="/verify" element={<VerifyCertificate />} />
          <Route path="/verify/:code" element={<VerifyCertificate />} />
          {/* kursy v2 (odtwarzacz kroków), działa obok starego /course */}
          {/* katalog pytań z odpowiedziami tylko dla admina: kursant poznaje pytania dopiero na egzaminie (właściciel, 7.12.2026) */}
          <Route path="/lernen/fragen/:bankId" element={<TylkoAdmin><BankPage /></TylkoAdmin>} />
          <Route path="/lernen/:courseId/tests" element={<TestsPage />} />
          <Route path="/lernen/:courseId" element={<CoursePage />} />
          <Route path="/lernen/:courseId/:lessonId" element={<LessonPage />} />

          {/* --- ADMIN --- */}
          <Route path="/admin" element={<Admin />} />
          <Route path="/admin/kurse" element={<AdminCourses />} />
          <Route path="/admin/kurse/:courseId" element={<AdminCourses />} />
          <Route path="/admin/fragen" element={<AdminBank />} />
          <Route path="/admin/fragen/:qid" element={<AdminBank />} />
          <Route path="/admin/topic-editor/:courseId/:chapterId" element={<TopicEditor />} />
          <Route path="/admin/topic-editor/:courseId/:chapterId/:topicId" element={<TopicEditor />} />

          <Route path="/agb" element={<AGB />} />
          <Route path="/impressum" element={<Impressum />} />
          <Route path="/datenschutz" element={<Datenschutz />} />

          {/* --- 404 --- */}
          <Route path="*" element={<NotFound />} />
        </Routes>
        </Suspense>
        </BladLadowania>
        {!isPanelArea && <CookieBanner />}
        {/* Renderuj czat tylko jeśli NIE jesteśmy w panelu */}
        {!hideChat && chatGotowy && <BladLadowania fallback={null}><Suspense fallback={null}><ChatWidget /></Suspense></BladLadowania>}
      </>
  );
};

// Główny komponent App (Czysta konfiguracja)
const App = () => (
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <AuthProvider>
          <TooltipProvider>
            <Toaster />
            <Sonner />
            <ConfirmProvider>
              <BrowserRouter>
                <AppContent />
              </BrowserRouter>
            </ConfirmProvider>
          </TooltipProvider>
        </AuthProvider>
      </LanguageProvider>
    </QueryClientProvider>
);

export default App;