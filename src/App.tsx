import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation, useParams } from "react-router-dom";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { AuthProvider } from "@/context/AuthContext";

// Importy stron
import Index from "./pages/Index";
import Login from "./pages/Login";
import Register from "./pages/Register";
import CourseOverview from "./pages/CourseOverview";
import QuizView from "./pages/QuizView";
import FinalQuizView from "./pages/FinalQuizView";
import TopicView from "./pages/TopicView";
import TopicEditor from "./pages/TopicEditor";
import Admin from "./pages/Admin";
import PracticalCourse from "./pages/PracticalCourse";
import FirmenschulungBerlin from "./pages/FirmenschulungBerlin";
import StaplerQuiz from "./pages/StaplerQuiz";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import Products from "./pages/Products";
import ProductDetail from "./pages/ProductDetail";
import NotFound from "./pages/NotFound";
import LessonPage from "./pages/learn/LessonPage";
import TestsPage from "./pages/learn/TestsPage";
import CoursePage from "./pages/learn/CoursePage";
import Panel from "./pages/learn/Panel";
import BankPage from "./pages/learn/BankPage";
import AdminBank from "./pages/admin/AdminBank";
import AdminCourses from "./pages/admin/AdminCourses";
import Checkout from "./pages/Checkout";
import CheckoutSuccess from "./pages/CheckoutSuccess";
import Invitation from "./pages/Invitation";
import FirmaPanel from "./pages/firma/FirmaPanel";
import StartCode from "./pages/firma/StartCode";
import CheckoutCancel from "./pages/CheckoutCancel";
import ScrollToTop from "@/components/ScrollToTop";
import ChatWidget from "./components/ChatWidget";
import AGB from "./pages/AGB";
import Impressum from "./pages/Impressum";
import Datenschutz from "./pages/Datenschutz";
import CookieBanner from "./components/CookieBanner";
import VerifyCertificate from "./pages/VerifyCertificate";
import { ConfirmProvider } from "./components/ConfirmDialog";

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
const AppContent = () => {
  const location = useLocation();

  // Sprawdzamy, czy aktualna ścieżka powinna UKRYĆ czat.
  // Czat znika na: /admin, /dashboard, /course
  const isPanelArea =
      location.pathname.startsWith("/admin") ||
      location.pathname.startsWith("/dashboard") ||
      location.pathname.startsWith("/course") ||
      location.pathname.startsWith("/lernen");

  // Na kasie czat zasłania formularz i dolny pasek z ceną (zwłaszcza na mobile)
  const hideChat = isPanelArea || location.pathname === "/checkout" || location.pathname.startsWith("/firma/") || location.pathname === "/start";

  return (
      <>
        <ScrollToTop />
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
          <Route path="/start" element={<StartCode />} />

          {/* --- PANEL UŻYTKOWNIKA --- */}
          <Route path="/dashboard" element={<Panel />} />
          <Route path="/course/:courseId" element={<CourseOverview />} />
          <Route path="/course/:courseId/chapter/:chapterId/topic/:topicId" element={<TopicView />} />
          <Route path="/course/:courseId/chapter/:chapterId/quiz" element={<QuizView />} />
          <Route path="/course/:courseId/final-quiz" element={<FinalQuizView />} />

          <Route path="/verify/:code" element={<VerifyCertificate />} />
          {/* kursy v2 (odtwarzacz kroków), działa obok starego /course */}
          <Route path="/lernen/fragen/:bankId" element={<BankPage />} />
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
        {!isPanelArea && <CookieBanner />}
        {/* Renderuj czat tylko jeśli NIE jesteśmy w panelu */}
        {!hideChat && <ChatWidget />}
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