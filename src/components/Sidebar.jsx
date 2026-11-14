import React from 'react';
import {
  BarChart3,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  Mic,
  Store,
  Wallet,
} from 'lucide-react';
import VoiceKiranaLogo from './VoiceKiranaLogo';

export const NAV_ITEMS = [
  { id: 'dashboard', icon: LayoutDashboard },
  { id: 'transactions', icon: ListOrdered },
  { id: 'budget', icon: Wallet },
  { id: 'analytics', icon: BarChart3 },
];

export function Sidebar({
  activePage,
  onNavigate,
  onQuickVoice,
  user,
  onLogout,
  loggingOut,
  t,
}) {
  return (
    <aside
      aria-label="Primary Sidebar"
      className="hidden w-64 shrink-0 flex-col border-r border-[#E5ECE8] bg-white lg:sticky lg:top-0 lg:flex lg:h-screen"
    >
      {/* Brand Header */}
      <div className="border-b border-[#EEF3F0] px-5 py-5">
        <button
          type="button"
          onClick={() => onNavigate('landing')}
          className="flex w-full items-center text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087F5B]"
          title={t.appName}
        >
          <VoiceKiranaLogo
            variant="full"
            theme="light"
            size="sm"
            showTagline
            tagline={t.appSubtitle}
          />
        </button>
        <p className="mt-3 text-[11px] leading-relaxed text-[#64748B]">
          {t.tagline}
        </p>
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto px-3.5 py-5">
        <p className="px-3 text-[11px] font-semibold tracking-wider text-[#64748B] uppercase">
          {t.nav.menuLabel}
        </p>
        <nav className="mt-2.5 space-y-1" aria-label="Main Navigation">
          {NAV_ITEMS.map(({ id, icon: Icon }) => {
            const isActive = activePage === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onNavigate(id)}
                aria-current={isActive ? 'page' : undefined}
                className={`group relative flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold transition-all duration-150 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087F5B] ${
                  isActive
                    ? 'bg-gradient-to-r from-[#087F5B] to-[#064E3B] text-white shadow-sm'
                    : 'text-[#64748B] hover:bg-[#F1F6F3] hover:text-[#172033]'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 transition-colors ${
                    isActive ? 'text-[#D1FAE5]' : 'text-[#64748B] group-hover:text-[#087F5B]'
                  }`}
                  aria-hidden="true"
                />
                <span className="truncate">{t.nav[id]}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Primary Sidebar Voice CTA + Shopkeeper Account Footer */}
      <div className="space-y-3 border-t border-[#EEF3F0] p-4">
        <button
          type="button"
          onClick={onQuickVoice}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#D1FAE5]/70 px-4 py-2.5 text-sm font-semibold text-[#064E3B] transition-colors hover:bg-[#D1FAE5] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087F5B]"
        >
          <Mic className="h-4 w-4 shrink-0 text-[#087F5B]" aria-hidden="true" />
          <span>{t.header.recordQuickAction}</span>
        </button>

        {user ? (
          <div className="rounded-xl border border-[#E5ECE8] bg-[#FAFDFB] p-3">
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
              onClick={onLogout}
              disabled={loggingOut}
              className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#E5ECE8] bg-white px-3 py-1.5 text-xs font-semibold text-[#475569] transition-colors hover:border-[#FECACA] hover:bg-[#FEF2F2] hover:text-[#991B1B] disabled:opacity-60"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{loggingOut ? t.auth.loggingOut : t.auth.logoutButton}</span>
            </button>
          </div>
        ) : null}
      </div>
    </aside>
  );
}

export default Sidebar;
