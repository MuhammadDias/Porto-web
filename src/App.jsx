import React, { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter as Router, Route, Routes, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AnimatePresence } from 'framer-motion';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ThemeLoader from './components/ThemeLoader';
import { AnimatedPage } from './components/AnimatedPage';
import { LanguageProvider, useLanguage } from './i18n';
import { ThemeProvider as ColorModeProvider, useTheme } from './theme';
import { ThemeProvider as AppThemeProvider, useAppTheme } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import './index.css';

// Route-level code splitting: visitors never download the admin dashboard or
// the layouts of themes that are not active.
const Home = lazy(() => import('./pages/Home'));
const About = lazy(() => import('./pages/About'));
const Projects = lazy(() => import('./pages/Projects'));
const Contact = lazy(() => import('./pages/Contact'));
const ProjectCategory = lazy(() => import('./pages/ProjectCategory'));
const Project = lazy(() => import('./pages/Project'));
const StatusPage = lazy(() => import('./pages/StatusPage'));
const SavedProjects = lazy(() => import('./pages/SavedProjects'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const ErrorPage = lazy(() => import('./components/ErrorPage'));
const AdminDashboard = lazy(() => import('./admin/AdminDashboard'));
const ProtectedRoute = lazy(() => import('./admin/ProtectedRoute'));
const Login = lazy(() => import('./admin/Login'));
const SpotifyPortfolio = lazy(() => import('./components/layouts/SpotifyPortfolio'));
const MaterialPortfolio = lazy(() => import('./components/layouts/MaterialPortfolio'));
const ApplePortfolio = lazy(() => import('./components/layouts/ApplePortfolio'));
const CvPage = lazy(() => import('./cv/CvPage'));

const toastStyles = {
  default: {
    dark: { background: '#0b0b0b', color: '#ffffff', border: '1px solid rgba(255,255,255,0.35)' },
    light: { background: '#ffffff', color: '#0f172a', border: '1px solid rgba(15,23,42,0.2)' },
  },
  spotify_ui: {
    dark: { background: '#282828', color: '#ffffff', border: '1px solid #3e3e3e' },
    light: { background: '#282828', color: '#ffffff', border: '1px solid #3e3e3e' },
  },
  material_ui: {
    dark: { background: '#202b38', color: '#f1f5f9', border: '1px solid rgba(203,213,225,0.18)' },
    light: { background: '#ffffff', color: '#0f172a', border: '1px solid rgba(100,116,139,0.3)' },
  },
  apple_ui: {
    dark: { background: 'rgba(29,29,31,0.92)', color: '#f5f5f7', border: '1px solid #424245' },
    light: { background: 'rgba(255,255,255,0.92)', color: '#1d1d1f', border: '1px solid #d2d2d7' },
  },
};

const toastAccent = { default: '#ff9a3c', spotify_ui: '#1db954', material_ui: '#0d9488', apple_ui: '#0071e3' };

function ThemedToaster() {
  const { activeTheme } = useAppTheme();
  const { theme } = useTheme();
  const palette = toastStyles[activeTheme] || toastStyles.default;
  const style = palette[theme === 'light' ? 'light' : 'dark'];

  return (
    <Toaster
      position="top-center"
      gutter={10}
      toastOptions={{
        duration: 3500,
        style: {
          ...style,
          borderRadius: activeTheme === 'apple_ui' ? '980px' : activeTheme === 'material_ui' ? '14px' : '12px',
          fontSize: '14px',
          maxWidth: 'min(92vw, 420px)',
          boxShadow: '0 12px 32px rgba(0,0,0,0.18)',
        },
        success: { iconTheme: { primary: toastAccent[activeTheme] || toastAccent.default, secondary: style.background } },
      }}
    />
  );
}

const isAuthPath = (pathname) =>
  pathname.startsWith('/admin') || pathname.startsWith('/login') || pathname.startsWith('/register');

function ClassicShell() {
  const location = useLocation();
  const { t } = useLanguage();
  const isAdminPage = location.pathname.startsWith('/admin');

  const page = (element) => (
    <AnimatedPage>
      <Suspense fallback={<ThemeLoader fullScreen={false} variant="default" />}>{element}</Suspense>
    </AnimatedPage>
  );

  return (
    <div className="app-shell flex min-h-screen flex-col">
      {!isAdminPage && <Navbar />}
      <main className="flex-1">
        <AnimatePresence mode="wait" initial={false} onExitComplete={() => window.scrollTo(0, 0)}>
          <Routes location={location} key={location.pathname}>
            <Route path="/" element={page(<Home />)} />
            <Route path="/about" element={page(<About />)} />
            <Route path="/projects" element={page(<Projects />)} />
            <Route path="/projects/:category" element={page(<ProjectCategory />)} />
            <Route path="/project" element={page(<Project />)} />
            <Route path="/contact" element={page(<Contact />)} />
            <Route path="/saved-projects" element={page(<SavedProjects />)} />
            <Route
              path="/offline"
              element={page(
                <StatusPage
                  code="OFFLINE"
                  title={t('status.offlineTitle')}
                  message={t('status.offlineMessage')}
                  retryLabel={t('status.retry')}
                  homeLabel={t('common.backHome')}
                />
              )}
            />
            <Route path="/405" element={page(<ErrorPage code="405" />)} />
            <Route path="/500" element={page(<ErrorPage code="500" />)} />
            <Route path="/admin/login" element={page(<Login />)} />
            <Route path="/admin/forgot-password" element={page(<ForgotPassword />)} />
            <Route path="/admin/reset-password" element={page(<ResetPassword />)} />
            <Route
              path="/admin"
              element={page(
                <ProtectedRoute>
                  <AdminDashboard />
                </ProtectedRoute>
              )}
            />
            <Route path="*" element={page(<ErrorPage code="404" />)} />
          </Routes>
        </AnimatePresence>
      </main>
      {!isAdminPage && <Footer />}
    </div>
  );
}

function AppContent() {
  const location = useLocation();
  const { activeTheme, loading: themeLoading } = useAppTheme();
  const useCustomLayout = !isAuthPath(location.pathname);

  // Theme layouts render their own pages; reset scroll on every navigation.
  useEffect(() => {
    if (useCustomLayout && activeTheme !== 'default') window.scrollTo(0, 0);
  }, [location.pathname, activeTheme, useCustomLayout]);

  let content;
  if (location.pathname === '/cv' || location.pathname === '/cv/') {
    // The CV is a standalone document page, identical in every theme.
    content = <CvPage />;
  } else if (themeLoading) {
    content = <ThemeLoader />;
  } else if (activeTheme === 'spotify_ui' && useCustomLayout) {
    content = <SpotifyPortfolio />;
  } else if (activeTheme === 'material_ui' && useCustomLayout) {
    content = <MaterialPortfolio />;
  } else if (activeTheme === 'apple_ui' && useCustomLayout) {
    content = <ApplePortfolio />;
  } else {
    content = <ClassicShell />;
  }

  return (
    <>
      <Suspense fallback={<ThemeLoader />}>{content}</Suspense>
      <ThemedToaster />
    </>
  );
}

function App() {
  return (
    <AppThemeProvider>
      <ColorModeProvider>
        <LanguageProvider>
          <AuthProvider>
            <Router>
              <AppContent />
            </Router>
          </AuthProvider>
        </LanguageProvider>
      </ColorModeProvider>
    </AppThemeProvider>
  );
}

export default App;
