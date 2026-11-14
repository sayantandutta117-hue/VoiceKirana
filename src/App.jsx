import React, { useCallback, useEffect, useRef, useState } from 'react';
import AppShell from './components/AppShell';
import ErrorBoundary from './components/ErrorBoundary';
import ManualTransactionModal from './components/ManualTransactionModal';
import VoiceKiranaLogo from './components/VoiceKiranaLogo';
import { SUPPORTED_LANGUAGES } from './i18n/languages';
import { getTranslations } from './i18n/translations';
import AnalyticsPage from './pages/AnalyticsPage';
import AuthPage from './pages/AuthPage';
import BudgetPage from './pages/BudgetPage';
import DashboardPage from './pages/DashboardPage';
import LandingPage from './pages/LandingPage';
import TransactionsPage from './pages/TransactionsPage';
import { api, clearCsrfToken, onApiUnauthorized } from './services/api';

const PATH_TO_PAGE = {
  '/': 'landing',
  '/login': 'login',
  '/register': 'register',
  '/app': 'dashboard',
  '/app/dashboard': 'dashboard',
  '/dashboard': 'dashboard',
  '/app/transactions': 'transactions',
  '/transactions': 'transactions',
  '/app/budget': 'budget',
  '/app/budgets': 'budget',
  '/budget': 'budget',
  '/budgets': 'budget',
  '/app/analytics': 'analytics',
  '/analytics': 'analytics',
};

const PAGE_TO_PATH = {
  landing: '/',
  login: '/login',
  register: '/register',
  dashboard: '/app',
  transactions: '/app/transactions',
  budget: '/app/budgets',
  analytics: '/app/analytics',
};

const PROTECTED_PAGES = new Set(['dashboard', 'transactions', 'budget', 'analytics']);

function readInitialPage() {
  if (typeof window === 'undefined') return 'landing';
  const normalized = window.location.pathname.toLowerCase().replace(/\/+$/, '') || '/';
  return PATH_TO_PAGE[normalized] || 'landing';
}

function readInitialLanguage() {
  if (typeof window === 'undefined') return 'en-IN';
  try {
    const saved = window.localStorage.getItem('voicekirana_lang');
    if (saved && SUPPORTED_LANGUAGES.some((l) => l.code === saved)) {
      return saved;
    }
  } catch {
    // Ignore storage errors in restricted iframes
  }
  return 'en-IN';
}

export default function App() {
  const [activePage, setActivePage] = useState(readInitialPage);
  const [language, setLanguage] = useState(readInitialLanguage);
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const [postAuthPage, setPostAuthPage] = useState('dashboard');
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState(null);
  const recorderAnchorRef = useRef(null);

  const t = getTranslations(language);

  const syncHistoryPath = useCallback((pageId, replace = false) => {
    const targetPath = PAGE_TO_PATH[pageId] || '/';
    if (typeof window !== 'undefined' && window.location.pathname !== targetPath) {
      if (replace) {
        window.history.replaceState({ page: pageId }, '', targetPath);
      } else {
        window.history.pushState({ page: pageId }, '', targetPath);
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    }
  }, []);

  const handleNavigate = useCallback(
    (pageId) => {
      const validPage = PAGE_TO_PATH[pageId] ? pageId : 'landing';
      if (PROTECTED_PAGES.has(validPage) && !user && !authChecking) {
        setPostAuthPage(validPage);
        setActivePage('login');
        syncHistoryPath('login');
        return;
      }
      setActivePage(validPage);
      syncHistoryPath(validPage);
    },
    [authChecking, syncHistoryPath, user]
  );

  // Bootstrap persistent cookie session once on load
  useEffect(() => {
    let cancelled = false;
    async function checkSession() {
      try {
        const res = await api.getCurrentUser();
        if (!cancelled) {
          setUser(res?.user || null);
        }
      } catch {
        if (!cancelled) {
          clearCsrfToken();
          setUser(null);
        }
      } finally {
        if (!cancelled) {
          setAuthChecking(false);
        }
      }
    }
    checkSession();
    return () => {
      cancelled = true;
    };
  }, []);

  // Listen for 401 session expiry on private API calls
  useEffect(() => {
    return onApiUnauthorized(() => {
      setUser(null);
      setManualModalOpen(false);
      setEditingTx(null);
      setActivePage((current) => {
        if (PROTECTED_PAGES.has(current)) {
          setPostAuthPage(current);
          syncHistoryPath('login', true);
          return 'login';
        }
        return current;
      });
    });
  }, [syncHistoryPath]);

  // Redirect unauthenticated direct visits on /app* -> /login once authCheck finishes
  useEffect(() => {
    if (authChecking) return;
    if (PROTECTED_PAGES.has(activePage) && !user) {
      setPostAuthPage(activePage);
      setActivePage('login');
      syncHistoryPath('login', true);
    } else if ((activePage === 'login' || activePage === 'register') && user) {
      const dest = PROTECTED_PAGES.has(postAuthPage) ? postAuthPage : 'dashboard';
      setActivePage(dest);
      syncHistoryPath(dest, true);
    }
  }, [activePage, authChecking, postAuthPage, syncHistoryPath, user]);

  useEffect(() => {
    function handlePopState() {
      setActivePage(readInitialPage());
    }
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleLanguageChange = useCallback((newLang) => {
    setLanguage(newLang);
    try {
      window.localStorage.setItem('voicekirana_lang', newLang);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const triggerRefresh = useCallback(() => {
    setRefreshVersion((v) => v + 1);
  }, []);

  const handleGetStarted = useCallback(() => {
    if (user) {
      handleNavigate('dashboard');
    } else {
      setPostAuthPage('dashboard');
      setActivePage('login');
      syncHistoryPath('login');
    }
  }, [handleNavigate, syncHistoryPath, user]);

  const handleAuthenticated = useCallback(
    (authenticatedUser) => {
      setUser(authenticatedUser);
      setAuthChecking(false);
      setRefreshVersion((v) => v + 1);
      const dest = PROTECTED_PAGES.has(postAuthPage) ? postAuthPage : 'dashboard';
      setActivePage(dest);
      syncHistoryPath(dest);
    },
    [postAuthPage, syncHistoryPath]
  );

  const handleLogout = useCallback(async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await api.logout();
    } catch {
      // Clear local session state even if cookie was already expired
    } finally {
      clearCsrfToken();
      setUser(null);
      setManualModalOpen(false);
      setEditingTx(null);
      setLoggingOut(false);
      setPostAuthPage('dashboard');
      setActivePage('login');
      syncHistoryPath('login');
    }
  }, [loggingOut, syncHistoryPath]);

  const handleOpenManualCreate = useCallback(() => {
    setEditingTx(null);
    setManualModalOpen(true);
  }, []);

  const handleOpenManualEdit = useCallback((tx) => {
    setEditingTx(tx);
    setManualModalOpen(true);
  }, []);

  const handleQuickVoice = useCallback(() => {
    handleNavigate('dashboard');
    setTimeout(() => {
      if (recorderAnchorRef.current && typeof recorderAnchorRef.current.scrollIntoView === 'function') {
        recorderAnchorRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 60);
  }, [handleNavigate]);

  const handleManualSaved = useCallback(() => {
    setManualModalOpen(false);
    setEditingTx(null);
    triggerRefresh();
  }, [triggerRefresh]);

  if (activePage === 'landing') {
    return (
      <ErrorBoundary
        resetKey="landing"
        title={t.errors.boundaryTitle}
        hint={t.errors.boundaryHint}
        recoverLabel={t.errors.recover}
      >
        <LandingPage onGetStarted={handleGetStarted} />
      </ErrorBoundary>
    );
  }

  // Never render private ledger routes or fire private API calls while auth is unverified
  if (authChecking) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#F7F9F7] px-4 text-[#172033]">
        <VoiceKiranaLogo variant="full" theme="light" size="md" />
        <p className="text-sm font-medium text-[#64748B]">{t.auth.checkingSession}</p>
      </div>
    );
  }

  if (activePage === 'login' || activePage === 'register' || !user) {
    const authMode = activePage === 'register' ? 'register' : 'login';
    return (
      <ErrorBoundary
        resetKey={`auth-${authMode}`}
        title={t.errors.boundaryTitle}
        hint={t.errors.boundaryHint}
        recoverLabel={t.errors.recover}
      >
        <AuthPage
          mode={authMode}
          language={language}
          onLanguageChange={handleLanguageChange}
          onSwitchMode={(nextMode) => {
            setActivePage(nextMode);
            syncHistoryPath(nextMode);
          }}
          onBackHome={() => {
            setActivePage('landing');
            syncHistoryPath('landing');
          }}
          onAuthenticated={handleAuthenticated}
          t={t}
        />
      </ErrorBoundary>
    );
  }

  return (
    <AppShell
      activePage={activePage}
      onNavigate={handleNavigate}
      language={language}
      onLanguageChange={handleLanguageChange}
      onQuickAdd={handleOpenManualCreate}
      onQuickVoice={handleQuickVoice}
      user={user}
      onLogout={handleLogout}
      loggingOut={loggingOut}
      t={t}
    >
      <ErrorBoundary
        resetKey={activePage}
        title={t.errors.boundaryTitle}
        hint={t.errors.boundaryHint}
        recoverLabel={t.errors.recover}
      >
        {activePage === 'dashboard' ? (
          <DashboardPage
            language={language}
            t={t}
            refreshVersion={refreshVersion}
            onDataChanged={triggerRefresh}
            onNavigate={handleNavigate}
            onOpenManual={handleOpenManualCreate}
            recorderAnchorRef={recorderAnchorRef}
          />
        ) : null}

        {activePage === 'transactions' ? (
          <TransactionsPage
            language={language}
            t={t}
            refreshVersion={refreshVersion}
            onDataChanged={triggerRefresh}
            onOpenManual={handleOpenManualCreate}
            onEditTransaction={handleOpenManualEdit}
          />
        ) : null}

        {activePage === 'budget' ? (
          <BudgetPage
            language={language}
            t={t}
            refreshVersion={refreshVersion}
            onDataChanged={triggerRefresh}
          />
        ) : null}

        {activePage === 'analytics' ? (
          <AnalyticsPage t={t} refreshVersion={refreshVersion} />
        ) : null}
      </ErrorBoundary>

      <ManualTransactionModal
        open={manualModalOpen}
        editingTx={editingTx}
        t={t}
        onClose={() => {
          setManualModalOpen(false);
          setEditingTx(null);
        }}
        onSaved={handleManualSaved}
      />
    </AppShell>
  );
}
