import React, { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ListOrdered,
  Mic,
  Play,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import VoiceKiranaLogo from '../components/VoiceKiranaLogo';

const SAMPLE_PREVIEWS = [
  {
    id: 'en',
    label: 'English',
    spoken: '“Today I sold milk for 500 rupees via UPI”',
    type: 'Sale',
    amount: '₹500.00',
    category: 'Dairy · UPI',
    isSale: true,
  },
  {
    id: 'hi',
    label: 'हिन्दी',
    spoken: '“आज मैंने 1,200 रुपये का राशन खरीदा नकद में”',
    type: 'Expense',
    amount: '₹1,200.00',
    category: 'Inventory · Cash',
    isSale: false,
  },
  {
    id: 'bn',
    label: 'বাংলা',
    spoken: '“আজ চা পাতা বিক্রি করে ৩৫০ টাকা পেলাম”',
    type: 'Sale',
    amount: '₹350.00',
    category: 'Beverages · Cash',
    isSale: true,
  },
];

export function LandingPage({ onGetStarted }) {
  const [activeSampleId, setActiveSampleId] = useState('en');
  const activeSample =
    SAMPLE_PREVIEWS.find((s) => s.id === activeSampleId) || SAMPLE_PREVIEWS[0];

  return (
    <div id="home" className="min-h-screen bg-[#F7F9F7] text-[#172033]">
      {/* Sticky Top Navigation — 3-Zone Contract */}
      <header className="sticky top-0 z-40 border-b border-[#E5ECE8] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          <a
            href="#home"
            className="inline-flex shrink-0 items-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#087F5B]"
          >
            <VoiceKiranaLogo variant="full" theme="light" size="sm" />
          </a>

          <nav
            aria-label="Landing Navigation"
            className="hidden items-center gap-7 text-sm font-semibold text-[#64748B] md:flex"
          >
            <a
              href="#home"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[#087F5B]"
            >
              Home
            </a>
            <a
              href="#features"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[#087F5B]"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[#087F5B]"
            >
              How It Works
            </a>
            <a
              href="#about"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[#087F5B]"
            >
              About
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={onGetStarted}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#087F5B] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#064E3B] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087F5B]"
            >
              <span>Get Started</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-[#E5ECE8] bg-gradient-to-br from-[#FFFFFF] via-[#F2FBF6] to-[#DCF5E8]">
        {/* Architectural Ambient Backdrop */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 -right-24 h-[520px] w-[520px] rounded-full bg-radial from-[#087F5B]/16 via-[#059669]/8 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-40 left-1/3 h-[380px] w-[380px] rounded-full bg-radial from-[#D1FAE5]/70 to-transparent"
        />

        <div className="relative mx-auto grid max-w-[1280px] items-center gap-12 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:py-20">
          {/* Left Column: Prominent Brand Lockup, Headline, Description, Primary CTA */}
          <div className="lg:col-span-6">
            <div className="vk-enter-1">
              <VoiceKiranaLogo
                variant="full"
                theme="light"
                size="lg"
                showTagline
                tagline="Your Shop. Your Voice. Your Digital Khata."
              />
            </div>

            <h1 className="vk-enter-2 mt-7 font-display text-[clamp(2.15rem,3.6vw,3.25rem)] font-extrabold leading-[1.12] tracking-tight text-[#172033] text-balance">
              Manage Your Business by{' '}
              <span className="text-[#087F5B]">Simply Speaking.</span>
            </h1>

            <p className="vk-enter-3 mt-5 max-w-xl text-base leading-relaxed text-[#475569] sm:text-lg">
              Record sales, track expenses, manage budgets and understand your
              business — all through one voice-first digital khata built for
              Indian shopkeepers.
            </p>

            <div className="vk-enter-4 mt-8 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={onGetStarted}
                className="inline-flex min-h-[48px] items-center gap-2.5 rounded-xl bg-[#087F5B] px-7 py-3.5 text-base font-bold text-white shadow-[0_12px_26px_-10px_rgba(8,127,91,0.55)] transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#064E3B] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087F5B]"
              >
                <span>Get Started</span>
                <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
              </button>

              <a
                href="#features"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#CBD9D2] bg-white px-6 py-3.5 text-sm font-semibold text-[#172033] transition-colors hover:border-[#087F5B]/40 hover:bg-[#F7F9F7] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087F5B]"
              >
                <Play className="h-4 w-4 shrink-0 text-[#087F5B]" aria-hidden="true" />
                <span>Explore Features</span>
              </a>
            </div>

            <p className="vk-enter-4 mt-8 text-xs font-medium leading-relaxed text-[#64748B]">
              Supports 10 Indian languages · English · हिन्दी · বাংলা · मराठी ·
              ગુજરાતી · தமிழ் · తెలుగు · ಕನ್ನಡ · മലയാളം · ਪੰਜਾਬੀ
            </p>
          </div>

          {/* Right Column: Interactive Product Preview Card */}
          <div className="vk-enter-3 lg:col-span-6">
            <div className="rounded-3xl border border-[#D8E5DD] bg-white p-5 shadow-[0_24px_60px_-24px_rgba(6,78,59,0.24)] sm:p-6">
              {/* Preview Card Header */}
              <div className="flex items-center justify-between gap-3 border-b border-[#EEF3F0] pb-4">
                <VoiceKiranaLogo variant="full" theme="light" size="xs" />
                <span className="text-xs font-semibold text-[#64748B]">
                  Sample Shop Preview
                </span>
              </div>

              {/* 2x2 Summary KPI Preview */}
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-[#D1FAE5] bg-[#ECFDF5] p-3.5">
                  <p className="text-xs font-semibold text-[#064E3B]">Total Sales</p>
                  <p className="mt-1 font-mono text-lg font-bold text-[#172033] tabular-nums sm:text-xl">
                    ₹12,540.00
                  </p>
                </div>
                <div className="rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-3.5">
                  <p className="text-xs font-semibold text-[#991B1B]">Total Expenses</p>
                  <p className="mt-1 font-mono text-lg font-bold text-[#172033] tabular-nums sm:text-xl">
                    ₹4,230.00
                  </p>
                </div>
                <div className="rounded-2xl border border-[#DBEAFE] bg-[#EFF6FF] p-3.5">
                  <p className="text-xs font-semibold text-[#1E3A8A]">Net Balance</p>
                  <p className="mt-1 font-mono text-lg font-bold text-[#172033] tabular-nums sm:text-xl">
                    ₹8,310.00
                  </p>
                </div>
                <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                  <p className="text-xs font-semibold text-[#475569]">Transactions</p>
                  <p className="mt-1 font-mono text-lg font-bold text-[#172033] tabular-nums sm:text-xl">
                    24
                  </p>
                </div>
              </div>

              {/* Mini Sales vs Expenses SVG Chart */}
              <div className="mt-4 rounded-2xl border border-[#EEF3F0] bg-[#FAFDFB] p-4">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[#172033]">Sales vs Expenses</span>
                  <div className="flex items-center gap-4 font-semibold text-[#64748B]">
                    <span className="text-[#087F5B]">— Sales</span>
                    <span className="text-[#E05252]">— Expenses</span>
                  </div>
                </div>
                <svg
                  viewBox="0 0 360 88"
                  className="mt-3 h-20 w-full overflow-visible"
                  aria-hidden="true"
                >
                  <line x1="0" y1="22" x2="360" y2="22" stroke="#E5ECE8" strokeDasharray="3 3" />
                  <line x1="0" y1="54" x2="360" y2="54" stroke="#E5ECE8" strokeDasharray="3 3" />
                  <path
                    d="M12 62 C 65 44, 120 26, 178 36 C 236 46, 290 22, 348 14"
                    fill="none"
                    stroke="#087F5B"
                    strokeWidth="2.75"
                    strokeLinecap="round"
                  />
                  <path
                    d="M12 72 C 65 60, 120 50, 178 58 C 236 66, 290 46, 348 42"
                    fill="none"
                    stroke="#E05252"
                    strokeWidth="2.25"
                    strokeLinecap="round"
                  />
                  {[12, 96, 178, 264, 348].map((cx, i) => (
                    <circle
                      key={cx}
                      cx={cx}
                      cy={[62, 36, 36, 26, 14][i]}
                      r="4"
                      fill="#FFFFFF"
                      stroke="#087F5B"
                      strokeWidth="2.5"
                    />
                  ))}
                </svg>
                <div className="mt-1 flex justify-between text-[11px] font-medium text-[#64748B]">
                  <span>Apr</span>
                  <span>May</span>
                  <span>Jun</span>
                  <span>Jul</span>
                  <span>Aug</span>
                </div>
              </div>

              {/* Interactive Voice Extraction Preview */}
              <div className="mt-4 rounded-2xl border border-[#D1FAE5] bg-[#F2FBF6] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#087F5B] to-[#064E3B] text-white shadow-xs">
                      <Mic className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <span className="text-xs font-bold text-[#064E3B]">
                      Speak &amp; Review Before Saving
                    </span>
                  </div>

                  <div className="flex items-center gap-1 rounded-lg border border-[#D1FAE5] bg-white p-0.5">
                    {SAMPLE_PREVIEWS.map((sample) => (
                      <button
                        key={sample.id}
                        type="button"
                        onClick={() => setActiveSampleId(sample.id)}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                          activeSampleId === sample.id
                            ? 'bg-[#087F5B] text-white'
                            : 'text-[#64748B] hover:text-[#172033]'
                        }`}
                      >
                        {sample.label}
                      </button>
                    ))}
                  </div>
                </div>

                <p className="mt-3 text-sm font-semibold text-[#172033]">
                  {activeSample.spoken}
                </p>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#D1FAE5] pt-2.5 text-xs">
                  <span className="font-medium text-[#475569]">
                    {activeSample.type} · {activeSample.category}
                  </span>
                  <span
                    className={`font-mono text-sm font-bold tabular-nums ${
                      activeSample.isSale ? 'text-[#059669]' : 'text-[#E05252]'
                    }`}
                  >
                    {activeSample.amount}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features / Product Capabilities */}
      <section id="features" className="mx-auto max-w-[1280px] px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-bold tracking-wider text-[#087F5B] uppercase">
            Built for Indian Shopkeepers
          </p>
          <h2 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-[#172033] sm:text-3xl">
            Everything your kirana ledger needs, without accounting complexity.
          </h2>
          <p className="mt-3 text-base text-[#64748B]">
            VoiceKirana connects natural spoken entries directly to your shop’s
            transaction history, category budgets, and analytics.
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-12">
          {/* Featured Wide Card */}
          <div className="vk-card vk-card-interactive rounded-2xl p-6 lg:col-span-7">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#D1FAE5]/70 text-[#087F5B]">
              <Mic className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-5 font-display text-xl font-bold text-[#172033]">
              01. Voice-First Entry with Gnani Prisma v3.0
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
              Speak naturally in English, Hindi, Bengali, Marathi, Gujarati,
              Tamil, Telugu, Kannada, Malayalam, or Punjabi—including everyday
              code-mixed speech. VoiceKirana extracts amount, category, payment
              method, and type into an editable review screen.
            </p>
            <div className="mt-5 flex items-center gap-2 text-xs font-semibold text-[#064E3B]">
              <ShieldCheck className="h-4 w-4 text-[#087F5B]" aria-hidden="true" />
              <span>Nothing is saved until you review and confirm.</span>
            </div>
          </div>

          <div className="vk-card vk-card-interactive rounded-2xl p-6 lg:col-span-5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#1D4ED8]">
              <ListOrdered className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-5 font-display text-xl font-bold text-[#172033]">
              02. Searchable Digital Khata
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
              Filter by date, category, or sale/expense type, sort by newest or
              highest amount, edit entries anytime, and delete safely with
              explicit confirmation dialogs.
            </p>
          </div>

          <div className="vk-card vk-card-interactive rounded-2xl p-6 lg:col-span-5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#D97706]">
              <Wallet className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-5 font-display text-xl font-bold text-[#172033]">
              03. Real-Time Category Budgets
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
              Set daily, weekly, or monthly limits for Inventory, Dairy,
              Utilities, or Rent and monitor Normal, Approaching Limit, and
              Exceeded statuses computed directly from saved expenses.
            </p>
          </div>

          <div className="vk-card vk-card-interactive rounded-2xl p-6 lg:col-span-7">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#D1FAE5]/70 text-[#087F5B]">
              <BarChart3 className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-5 font-display text-xl font-bold text-[#172033]">
              04. Clear Financial Analytics
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
              Inspect Monthly Sales vs. Expenses, Net Balance trends, Payment
              Method breakdowns (Cash, UPI, Card), and Category Expense
              distribution across custom dates or quick presets.
            </p>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section
        id="how-it-works"
        className="border-y border-[#E5ECE8] bg-white py-16"
      >
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-bold tracking-wider text-[#087F5B] uppercase">
              Simple 3-Step Workflow
            </p>
            <h2 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-[#172033] sm:text-3xl">
              From spoken words to an accurate digital khata in seconds.
            </h2>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            <div className="rounded-2xl border border-[#E5ECE8] bg-[#FAFDFB] p-6">
              <span className="font-mono text-xs font-bold text-[#087F5B]">
                STEP 01
              </span>
              <h3 className="mt-2 font-display text-lg font-bold text-[#172033]">
                Tap &amp; Speak Naturally
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
                Press the emerald microphone orb and speak in your preferred
                language—whether Hindi, English, regional languages, or
                code-mixed speech.
              </p>
            </div>

            <div className="rounded-2xl border border-[#E5ECE8] bg-[#FAFDFB] p-6">
              <span className="font-mono text-xs font-bold text-[#087F5B]">
                STEP 02
              </span>
              <h3 className="mt-2 font-display text-lg font-bold text-[#172033]">
                Review &amp; Adjust Details
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
                Check the recognized transcript alongside extracted type, amount,
                category, payment mode, and date. Edit anything before saving.
              </p>
            </div>

            <div className="rounded-2xl border border-[#E5ECE8] bg-[#FAFDFB] p-6">
              <span className="font-mono text-xs font-bold text-[#087F5B]">
                STEP 03
              </span>
              <h3 className="mt-2 font-display text-lg font-bold text-[#172033]">
                Confirm &amp; Track Automatically
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
                Click Confirm &amp; Save to persist your entry into your khata.
                Dashboard KPIs, budgets, and analytics charts update
                immediately.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* About & Dark-Background Brand Showcase */}
      <section id="about" className="mx-auto max-w-[1280px] px-4 py-16 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#064E3B] to-[#087F5B] px-6 py-10 text-white shadow-xl sm:px-10 sm:py-12">
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <VoiceKiranaLogo
                variant="full"
                theme="dark"
                size="lg"
                showTagline
                tagline="Your Shop. Your Voice. Your Digital Khata."
              />
              <h2 className="mt-6 font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                Ready to open your VoiceKirana ledger?
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#D1FAE5] sm:text-base">
                Jump straight into your existing dashboard with all saved
                transactions, budgets, and analytics intact—ready for your next
                voice or manual entry.
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-[#D1FAE5]">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#6EE7B7]" aria-hidden="true" />
                  Gnani Prisma v3.0 Speech Recognition
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#6EE7B7]" aria-hidden="true" />
                  10 Indian Languages Supported
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#6EE7B7]" aria-hidden="true" />
                  Manual Review Before Saving
                </span>
              </div>
            </div>

            <div className="flex lg:col-span-4 lg:justify-end">
              <button
                type="button"
                onClick={onGetStarted}
                className="inline-flex min-h-[50px] items-center gap-2.5 rounded-xl bg-white px-7 py-3.5 text-base font-bold text-[#064E3B] shadow-md transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#ECFDF5] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <span>Get Started</span>
                <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-[#E5ECE8] bg-white">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <VoiceKiranaLogo
            variant="full"
            theme="light"
            size="sm"
            showTagline
            tagline="Your Shop. Your Voice. Your Digital Khata."
          />

          <div className="flex flex-wrap items-center gap-6 text-xs font-semibold text-[#64748B]">
            <a href="#home" className="hover:text-[#087F5B]">
              Home
            </a>
            <a href="#features" className="hover:text-[#087F5B]">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-[#087F5B]">
              How It Works
            </a>
            <button
              type="button"
              onClick={onGetStarted}
              className="font-bold text-[#087F5B] hover:underline"
            >
              Open Application
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default LandingPage;
