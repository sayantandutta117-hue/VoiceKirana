import React from 'react';
import { Globe, Menu, Plus } from 'lucide-react';
import { SUPPORTED_LANGUAGES } from '../i18n/languages';
import VoiceKiranaLogo from './VoiceKiranaLogo';

export function Header({
  activePage,
  language,
  onLanguageChange,
  onQuickAdd,
  onOpenMobileMenu,
  t,
}) {
  const activeNavLabel = t.nav[activePage] || t.nav.dashboard;

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#E5ECE8] bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="rounded-lg p-2 text-[#64748B] transition-colors hover:bg-[#F1F6F3] hover:text-[#172033] lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>
        <VoiceKiranaLogo variant="symbol" theme="light" size="xs" className="lg:hidden" />
        <div className="flex min-w-0 flex-col">
          <div className="hidden items-center gap-1.5 text-xs font-medium text-[#64748B] sm:flex">
            <span>{t.appName}</span>
            <span aria-hidden="true">/</span>
            <span className="text-[#087F5B]">{activeNavLabel}</span>
          </div>
          <span className="truncate font-display text-base font-bold text-[#172033] sm:text-sm sm:leading-tight">
            {activeNavLabel}
          </span>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
        <div className="relative flex items-center">
          <Globe
            className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#087F5B]"
            aria-hidden="true"
          />
          <label htmlFor="language-select" className="sr-only">
            {t.header.languageLabel}
          </label>
          <select
            id="language-select"
            aria-label={t.header.languageLabel}
            value={language}
            onChange={(e) => onLanguageChange(e.target.value)}
            className="h-9 max-w-[160px] cursor-pointer rounded-lg border border-[#E5ECE8] bg-[#F7F9F7] pr-7 pl-8 text-xs font-semibold text-[#172033] transition-colors hover:border-[#087F5B]/40 focus:border-[#087F5B] focus:bg-white focus:outline-none sm:max-w-[210px] sm:text-sm"
          >
            {SUPPORTED_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.nativeName} · {lang.name}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={onQuickAdd}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#087F5B] px-3.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#064E3B] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087F5B] sm:text-sm"
        >
          <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">{t.header.addManualAction}</span>
        </button>
      </div>
    </header>
  );
}

export default Header;
