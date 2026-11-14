import React, { useState } from 'react';
import { LogOut, Store, X } from 'lucide-react';
import Header from './Header';
import Sidebar, { NAV_ITEMS } from './Sidebar';
import VoiceKiranaLogo from './VoiceKiranaLogo';

export function AppShell({
  activePage,
  onNavigate,
  language,
  onLanguageChange,
  onQuickAdd,
  onQuickVoice,
  user,
  onLogout,
  loggingOut,
  t,
  children,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNavClick = (pageId) => {
    setMobileMenuOpen(false);
    onNavigate(pageId);
  };

  return (
    <div className="flex min-h-screen bg-[#F7F9F7] text-[#172033]">
      <Sidebar
        activePage={activePage}
        onNavigate={handleNavClick}
        onQuickVoice={onQuickVoice}
        user={user}
        onLogout={onLogout}
        loggingOut={loggingOut}
        t={t}
      />

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-[#172033]/40 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative flex w-72 max-w-[85vw] flex-col bg-white shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-[#EEF3F0] px-5">
              <button
                type="button"
                onClick={() => handleNavClick('landing')}
                className="inline-flex items-center"
              >
                <VoiceKiranaLogo variant="full" theme="light" size="xs" />
              </button>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-lg p-2 text-[#64748B] hover:bg-[#F1F6F3] hover:text-[#172033]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1.5 p-4">
              {NAV_ITEMS.map(({ id, icon: Icon }) => {
                const isActive = activePage === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleNavClick(id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-left text-sm font-semibold transition-colors ${
                      isActive
                        ? 'bg-gradient-to-r from-[#087F5B] to-[#064E3B] text-white'
                        : 'text-[#64748B] hover:bg-[#F1F6F3] hover:text-[#172033]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t.nav[id]}</span>
                  </button>
                );
              })}
            </nav>

            {user ? (
              <div className="border-t border-[#EEF3F0] p-4">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#087F5B]/12 text-[#087F5B]">
                    <Store className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-[#172033]">{user.shop_name}</p>
                    <p className="truncate text-[11px] text-[#64748B]">{user.shopkeeper_name}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onLogout();
                  }}
                  disabled={loggingOut}
                  className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#E5ECE8] bg-[#FAFDFB] px-3 py-2 text-xs font-semibold text-[#475569] hover:border-[#FECACA] hover:bg-[#FEF2F2] hover:text-[#991B1B]"
                >
                  <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{loggingOut ? t.auth.loggingOut : t.auth.logoutButton}</span>
                </button>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          activePage={activePage}
          language={language}
          onLanguageChange={onLanguageChange}
          onQuickAdd={onQuickAdd}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          t={t}
        />

        <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:py-8 lg:pb-12">
          {children}
        </main>

        {/* Mobile Bottom Navigation */}
        <nav
          aria-label="Mobile Navigation"
          className="fixed inset-x-0 bottom-0 z-30 flex h-16 items-center justify-around border-t border-[#E5ECE8] bg-white/95 backdrop-blur-sm lg:hidden"
        >
          {NAV_ITEMS.map(({ id, icon: Icon }) => {
            const isActive = activePage === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleNavClick(id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex min-h-[44px] min-w-[68px] flex-col items-center justify-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors ${
                  isActive ? 'text-[#087F5B]' : 'text-[#64748B]'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span className="truncate">{t.nav[id]}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}

export default AppShell;
