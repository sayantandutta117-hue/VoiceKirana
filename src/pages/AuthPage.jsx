import React, { useEffect, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Globe, Lock, Mail, ShieldCheck, Store, User } from 'lucide-react';
import VoiceKiranaLogo from '../components/VoiceKiranaLogo';
import { SUPPORTED_LANGUAGES } from '../i18n/languages';
import { api } from '../services/api';

export function AuthPage({
  mode = 'login',
  language,
  onLanguageChange,
  onSwitchMode,
  onBackHome,
  onAuthenticated,
  t,
}) {
  const isRegister = mode === 'register';
  const [shopkeeperName, setShopkeeperName] = useState('');
  const [shopName, setShopName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setError('');
  }, [mode]);

  function validateForm() {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return 'Please enter a valid email address.';
    }
    if (isRegister) {
      if (shopkeeperName.trim().length < 2) {
        return 'Shopkeeper name must be at least 2 characters.';
      }
      if (shopName.trim().length < 2) {
        return 'Shop name must be at least 2 characters.';
      }
      if (password.length < 8 || !/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
        return t.auth.passwordHint;
      }
    } else if (!password) {
      return 'Please enter your password.';
    }
    return '';
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (submitting) return;

    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const result = isRegister
        ? await api.register({
            shopkeeper_name: shopkeeperName.trim(),
            shop_name: shopName.trim(),
            email: email.trim().toLowerCase(),
            password,
          })
        : await api.login({
            email: email.trim().toLowerCase(),
            password,
          });
      if (result?.user) {
        onAuthenticated(result.user);
      }
    } catch (err) {
      setError(err?.message || t.errors.generic);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#FFFFFF] via-[#F2FBF6] to-[#E2F5EB] text-[#172033]">
      {/* Top Bar */}
      <header className="border-b border-[#E5ECE8] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1160px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#475569] transition-colors hover:text-[#087F5B]"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t.auth.backToHome}</span>
          </button>

          <div className="relative flex items-center">
            <Globe
              className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#087F5B]"
              aria-hidden="true"
            />
            <label htmlFor="auth-language-select" className="sr-only">
              {t.header.languageLabel}
            </label>
            <select
              id="auth-language-select"
              aria-label={t.header.languageLabel}
              value={language}
              onChange={(e) => onLanguageChange(e.target.value)}
              className="h-9 cursor-pointer rounded-lg border border-[#E5ECE8] bg-[#F7F9F7] pr-7 pl-8 text-xs font-semibold text-[#172033] transition-colors hover:border-[#087F5B]/40 focus:border-[#087F5B] focus:bg-white focus:outline-none sm:text-sm"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.nativeName} · {lang.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1160px] items-center gap-10 px-4 py-10 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-16">
        {/* Left Brand Context Column */}
        <div className="lg:col-span-6">
          <VoiceKiranaLogo
            variant="full"
            theme="light"
            size="lg"
            showTagline
            tagline={t.tagline}
          />
          <h1 className="mt-7 font-display text-3xl font-extrabold tracking-tight text-[#172033] sm:text-4xl">
            {isRegister ? t.auth.registerTitle : t.auth.signInTitle}
          </h1>
          <p className="mt-3 max-w-lg text-base leading-relaxed text-[#475569]">
            {isRegister ? t.auth.registerSubtitle : t.auth.signInSubtitle}
          </p>

          <div className="mt-8 space-y-3.5 rounded-2xl border border-[#D8E5DD] bg-white/85 p-5 shadow-xs">
            <div className="flex items-start gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#D1FAE5] text-[#087F5B]">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-bold text-[#172033]">Private Shopkeeper Accounts</p>
                <p className="text-xs leading-relaxed text-[#64748B]">
                  Your transactions, budgets, and analytics are isolated strictly to your own shop account.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Auth Form Card */}
        <div className="lg:col-span-6">
          <div className="mx-auto max-w-md rounded-3xl border border-[#D8E5DD] bg-white p-6 shadow-[0_24px_60px_-24px_rgba(6,78,59,0.22)] sm:p-8">
            {/* Mode Switch Tabs */}
            <div className="grid grid-cols-2 gap-1 rounded-xl border border-[#E5ECE8] bg-[#F7F9F7] p-1">
              <button
                type="button"
                onClick={() => onSwitchMode('login')}
                className={`rounded-lg py-2 text-sm font-semibold transition-colors ${
                  !isRegister
                    ? 'bg-[#087F5B] text-white shadow-xs'
                    : 'text-[#64748B] hover:text-[#172033]'
                }`}
              >
                {t.auth.signInButton}
              </button>
              <button
                type="button"
                onClick={() => onSwitchMode('register')}
                className={`rounded-lg py-2 text-sm font-semibold transition-colors ${
                  isRegister
                    ? 'bg-[#087F5B] text-white shadow-xs'
                    : 'text-[#64748B] hover:text-[#172033]'
                }`}
              >
                {t.auth.createAccountButton}
              </button>
            </div>

            {error ? (
              <div
                role="alert"
                className="mt-5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm font-medium text-[#991B1B]"
              >
                {error}
              </div>
            ) : null}

            <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
              {isRegister ? (
                <>
                  <div>
                    <label
                      htmlFor="auth-shopkeeper-name"
                      className="block text-xs font-semibold tracking-wide text-[#475569] uppercase"
                    >
                      {t.auth.shopkeeperNameLabel}
                    </label>
                    <div className="relative mt-1.5">
                      <User
                        className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                        aria-hidden="true"
                      />
                      <input
                        id="auth-shopkeeper-name"
                        name="shopkeeper_name"
                        type="text"
                        required
                        autoComplete="name"
                        value={shopkeeperName}
                        onChange={(e) => setShopkeeperName(e.target.value)}
                        placeholder={t.auth.shopkeeperNamePlaceholder}
                        className="w-full rounded-xl border border-[#D8E5DD] bg-[#FAFDFB] py-2.5 pr-4 pl-10 text-sm text-[#172033] transition-colors focus:border-[#087F5B] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="auth-shop-name"
                      className="block text-xs font-semibold tracking-wide text-[#475569] uppercase"
                    >
                      {t.auth.shopNameLabel}
                    </label>
                    <div className="relative mt-1.5">
                      <Store
                        className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                        aria-hidden="true"
                      />
                      <input
                        id="auth-shop-name"
                        name="shop_name"
                        type="text"
                        required
                        autoComplete="organization"
                        value={shopName}
                        onChange={(e) => setShopName(e.target.value)}
                        placeholder={t.auth.shopNamePlaceholder}
                        className="w-full rounded-xl border border-[#D8E5DD] bg-[#FAFDFB] py-2.5 pr-4 pl-10 text-sm text-[#172033] transition-colors focus:border-[#087F5B] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>
                </>
              ) : null}

              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-xs font-semibold tracking-wide text-[#475569] uppercase"
                >
                  {t.auth.emailLabel}
                </label>
                <div className="relative mt-1.5">
                  <Mail
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-email"
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t.auth.emailPlaceholder}
                    className="w-full rounded-xl border border-[#D8E5DD] bg-[#FAFDFB] py-2.5 pr-4 pl-10 text-sm text-[#172033] transition-colors focus:border-[#087F5B] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-semibold tracking-wide text-[#475569] uppercase"
                >
                  {t.auth.passwordLabel}
                </label>
                <div className="relative mt-1.5">
                  <Lock
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete={isRegister ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t.auth.passwordPlaceholder}
                    className="w-full rounded-xl border border-[#D8E5DD] bg-[#FAFDFB] py-2.5 pr-11 pl-10 text-sm text-[#172033] transition-colors focus:border-[#087F5B] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute top-1/2 right-3 -translate-y-1/2 rounded-md p-1 text-[#64748B] hover:text-[#172033]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {isRegister ? (
                  <p className="mt-1.5 text-xs text-[#64748B]">{t.auth.passwordHint}</p>
                ) : null}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="mt-2 flex min-h-[46px] w-full items-center justify-center rounded-xl bg-[#087F5B] px-5 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#064E3B] disabled:cursor-not-allowed disabled:opacity-65"
              >
                {submitting
                  ? isRegister
                    ? t.auth.creatingAccountButton
                    : t.auth.signingInButton
                  : isRegister
                  ? t.auth.createAccountButton
                  : t.auth.signInButton}
              </button>
            </form>

            <div className="mt-6 border-t border-[#EEF3F0] pt-4 text-center text-xs text-[#64748B]">
              <span>
                {isRegister ? t.auth.switchToLoginPrompt : t.auth.switchToRegisterPrompt}{' '}
              </span>
              <button
                type="button"
                onClick={() => onSwitchMode(isRegister ? 'login' : 'register')}
                className="font-bold text-[#087F5B] hover:underline"
              >
                {isRegister ? t.auth.switchToLoginLink : t.auth.switchToRegisterLink}
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default AuthPage;
