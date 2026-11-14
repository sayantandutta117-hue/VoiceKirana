import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ListOrdered,
  Mic,
  Plus,
  Receipt,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import BudgetCard from '../components/BudgetCard';
import ChartCard from '../components/ChartCard';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import ErrorBanner from '../components/ErrorBanner';
import SummaryCard from '../components/SummaryCard';
import TransactionReviewForm from '../components/TransactionReviewForm';
import VoiceRecorder from '../components/VoiceRecorder';
import { getLanguageMeta } from '../i18n/languages';
import { api } from '../services/api';
import {
  buildDailyPerformanceSeries,
  computeRealMonthDelta,
  normalizeDashboardSummary,
} from '../utils/analyticsHelpers';
import {
  formatDisplayDate,
  formatFullCurrentDate,
  formatINR,
  getDatePresetBounds,
  getTimeOfDayKey,
} from '../utils/formatters';

export function DashboardPage({
  language,
  t,
  refreshVersion,
  onDataChanged,
  onNavigate,
  onOpenManual,
  recorderAnchorRef,
}) {
  const [summary, setSummary] = useState(null);
  const [perfTransactions, setPerfTransactions] = useState([]);
  const [perfRange, setPerfRange] = useState('all'); // 7d | 30d | this_year | all
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [extractedEntry, setExtractedEntry] = useState(null);
  const [voiceDeleteTarget, setVoiceDeleteTarget] = useState(null);
  const [isDeletingVoice, setIsDeletingVoice] = useState(false);
  const [banner, setBanner] = useState('');

  const langMeta = getLanguageMeta(language);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const bounds = getDatePresetBounds(perfRange);
      const [dashRaw, txList] = await Promise.all([
        api.getDashboardSummary(),
        api.getTransactions({
          start_date: bounds.startDate || undefined,
          end_date: bounds.endDate || undefined,
        }),
      ]);
      setSummary(normalizeDashboardSummary(dashRaw));
      setPerfTransactions(Array.isArray(txList) ? txList : []);
    } catch (err) {
      setError(err?.message || t.errors.generic);
    } finally {
      setLoading(false);
    }
  }, [perfRange, t.errors.generic]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard, refreshVersion]);

  async function handleExtracted(extracted) {
    setBanner('');
    if (extracted && extracted.intent === 'delete_last') {
      try {
        const recentList = await api.getTransactions();
        if (Array.isArray(recentList) && recentList.length > 0) {
          setVoiceDeleteTarget(recentList[0]);
        } else {
          setBanner(t.dashboard.noTransactionsYet);
        }
      } catch (err) {
        setError(err?.message || t.errors.generic);
      }
      return;
    }
    setExtractedEntry(extracted);
  }

  async function handleVoiceConfirmDelete() {
    if (!voiceDeleteTarget || isDeletingVoice) return;
    setIsDeletingVoice(true);
    try {
      await api.deleteTransaction(voiceDeleteTarget.id);
      setVoiceDeleteTarget(null);
      setBanner(t.transactions.deletedSuccess);
      onDataChanged();
    } catch (err) {
      setError(err?.message || t.errors.generic);
    } finally {
      setIsDeletingVoice(false);
    }
  }

  async function handleReviewSaved() {
    setExtractedEntry(null);
    setBanner(t.review.savedSuccess);
    onDataChanged();
  }

  function scrollToRecorder() {
    if (recorderAnchorRef?.current && typeof recorderAnchorRef.current.scrollIntoView === 'function') {
      recorderAnchorRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  const data = useMemo(() => normalizeDashboardSummary(summary), [summary]);
  const timeKey = getTimeOfDayKey();
  const greetingText =
    timeKey === 'morning'
      ? t.dashboard.greetingMorning
      : timeKey === 'afternoon'
      ? t.dashboard.greetingAfternoon
      : t.dashboard.greetingEvening;

  const salesDelta = useMemo(
    () => computeRealMonthDelta(data.monthly_overview, 'sales'),
    [data.monthly_overview]
  );
  const expenseDelta = useMemo(
    () => computeRealMonthDelta(data.monthly_overview, 'expenses'),
    [data.monthly_overview]
  );

  const dailySeries = useMemo(
    () => buildDailyPerformanceSeries(perfTransactions),
    [perfTransactions]
  );

  const performanceChartData = useMemo(
    () => ({
      labels: dailySeries.map((d) => formatDisplayDate(d.date, langMeta.locale)),
      datasets: [
        {
          label: t.dashboard.salesLabel,
          data: dailySeries.map((d) => d.sales),
          borderColor: '#087F5B',
          backgroundColor: 'rgba(8, 127, 91, 0.10)',
          fill: true,
          tension: 0.35,
          pointRadius: 3.5,
          pointHoverRadius: 6,
          pointBackgroundColor: '#087F5B',
        },
        {
          label: t.dashboard.expensesLabel,
          data: dailySeries.map((d) => d.expenses),
          borderColor: '#E05252',
          backgroundColor: 'rgba(224, 82, 82, 0.06)',
          fill: true,
          tension: 0.35,
          pointRadius: 3.5,
          pointHoverRadius: 6,
          pointBackgroundColor: '#E05252',
        },
      ],
    }),
    [dailySeries, langMeta.locale, t.dashboard.salesLabel, t.dashboard.expensesLabel]
  );

  const performanceOptions = useMemo(
    () => ({
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: '#64748B', maxRotation: 0, autoSkip: true },
        },
        y: {
          beginAtZero: true,
          grid: { color: '#EEF3F0' },
          ticks: { color: '#64748B' },
        },
      },
    }),
    []
  );

  const salesSpark = useMemo(
    () => dailySeries.map((d) => d.sales),
    [dailySeries]
  );
  const expenseSpark = useMemo(
    () => dailySeries.map((d) => d.expenses),
    [dailySeries]
  );
  const netSpark = useMemo(
    () => dailySeries.map((d) => d.sales - d.expenses),
    [dailySeries]
  );

  const rangeButtons = [
    { id: '7d', label: t.dashboard.range7d },
    { id: '30d', label: t.dashboard.range30d },
    { id: 'this_year', label: t.dashboard.rangeYear },
    { id: 'all', label: t.dashboard.rangeAll },
  ];

  return (
    <div className="space-y-6">
      {/* Hero Greeting & Primary Actions */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold text-[#087F5B]">
            {formatFullCurrentDate(langMeta.locale)}
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-[#172033] sm:text-[28px]">
            {greetingText}
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">{t.dashboard.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={scrollToRecorder}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#087F5B] to-[#064E3B] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:opacity-95 whitespace-nowrap"
          >
            <Mic className="h-4 w-4" aria-hidden="true" />
            <span>{t.header.recordQuickAction}</span>
          </button>
          <button
            type="button"
            onClick={onOpenManual}
            className="inline-flex items-center gap-2 rounded-xl border border-[#E5ECE8] bg-white px-4 py-2.5 text-sm font-semibold text-[#172033] shadow-2xs transition-colors hover:bg-[#F7F9F7] whitespace-nowrap"
          >
            <Plus className="h-4 w-4 text-[#087F5B]" aria-hidden="true" />
            <span>{t.transactions.addManual}</span>
          </button>
        </div>
      </section>

      {banner ? (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3 text-sm font-semibold text-[#064E3B]"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#059669]" aria-hidden="true" />
            <span>{banner}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner('')}
            className="text-xs font-bold text-[#087F5B] hover:underline"
          >
            OK
          </button>
        </div>
      ) : null}

      <ErrorBanner
        message={error}
        onRetry={loadDashboard}
        retryLabel={t.errors.retry}
      />

      {/* 4 Sophisticated Financial Summary Cards */}
      <section aria-label="Financial Summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          title={t.dashboard.totalSales}
          value={formatINR(data.total_sales)}
          icon={TrendingUp}
          tone="emerald"
          deltaPct={salesDelta}
          deltaLabel={t.dashboard.vsPrevMonth}
          subtitle={`${data.sale_count} ${t.dashboard.salesLabel.toLowerCase()}`}
          sparklinePoints={salesSpark}
          loading={loading && !summary}
        />

        <SummaryCard
          title={t.dashboard.totalExpenses}
          value={formatINR(data.total_expenses)}
          icon={ArrowDownLeft}
          tone="coral"
          deltaPct={expenseDelta}
          deltaLabel={t.dashboard.vsPrevMonth}
          subtitle={`${data.expense_count} ${t.dashboard.expensesLabel.toLowerCase()}`}
          sparklinePoints={expenseSpark}
          loading={loading && !summary}
        />

        <SummaryCard
          title={t.dashboard.netBalance}
          value={formatINR(data.net_balance)}
          icon={Wallet}
          tone={data.net_balance >= 0 ? 'navy' : 'coral'}
          subtitle={
            data.net_balance >= 0 ? t.dashboard.salesLabel : t.dashboard.expensesLabel
          }
          sparklinePoints={netSpark}
          loading={loading && !summary}
        />

        <SummaryCard
          title={t.dashboard.totalEntries}
          value={String(data.transaction_count)}
          icon={Activity}
          tone="neutral"
          subtitle={t.dashboard.savedEntriesHint}
          loading={loading && !summary}
        />
      </section>

      {/* Signature Voice Recorder + Editable Review Screen */}
      <div ref={recorderAnchorRef} className="space-y-6">
        <VoiceRecorder
          language={language}
          t={t}
          onExtracted={handleExtracted}
          onFallbackManual={onOpenManual}
        />

        {extractedEntry ? (
          <TransactionReviewForm
            extracted={extractedEntry}
            t={t}
            onSaved={handleReviewSaved}
            onCancel={() => setExtractedEntry(null)}
          />
        ) : null}
      </div>

      {/* Business Performance Chart + Quick Actions */}
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <ChartCard
            title={t.dashboard.businessPerformance}
            subtitle={t.dashboard.businessPerformanceSub}
            type="line"
            data={performanceChartData}
            options={performanceOptions}
            hasData={dailySeries.length > 0}
            emptyMessage={t.dashboard.noTransactionsHint}
            errorLabel={t.analytics.chartError}
            headerAction={
              <div className="inline-flex items-center gap-1 rounded-xl border border-[#E5ECE8] bg-[#F7F9F7] p-1">
                {rangeButtons.map((btn) => (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => setPerfRange(btn.id)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                      perfRange === btn.id
                        ? 'bg-white text-[#087F5B] shadow-2xs'
                        : 'text-[#64748B] hover:text-[#172033]'
                    }`}
                  >
                    {btn.label}
                  </button>
                ))}
              </div>
            }
          />
        </div>

        {/* Quick Actions Panel */}
        <section className="vk-card flex flex-col justify-between rounded-2xl p-6">
          <div>
            <h2 className="font-display text-base font-bold text-[#172033]">
              {t.dashboard.quickActions}
            </h2>
            <div className="mt-4 space-y-3">
              <button
                type="button"
                onClick={scrollToRecorder}
                className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#D1FAE5] bg-[#F2FBF6] p-3.5 text-left transition-colors hover:bg-[#E4F7ED]"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#087F5B] text-white">
                    <Mic className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#172033]">
                      {t.dashboard.recordVoiceAction}
                    </p>
                    <p className="text-xs text-[#64748B]">{t.dashboard.recordVoiceSub}</p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#087F5B]" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onOpenManual}
                className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#E5ECE8] bg-white p-3.5 text-left transition-colors hover:bg-[#F7F9F7]"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F1F5F9] text-[#172033]">
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#172033]">
                      {t.dashboard.addManualAction}
                    </p>
                    <p className="text-xs text-[#64748B]">{t.dashboard.addManualSub}</p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#64748B]" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('transactions')}
                className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#E5ECE8] bg-white p-3.5 text-left transition-colors hover:bg-[#F7F9F7]"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F1F5F9] text-[#172033]">
                    <ListOrdered className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#172033]">
                      {t.dashboard.viewTransactionsAction}
                    </p>
                    <p className="text-xs text-[#64748B]">{t.dashboard.viewTransactionsSub}</p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#64748B]" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Recent Transactions & Budget Overview */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="vk-card rounded-2xl p-6">
          <div className="flex items-center justify-between gap-4 border-b border-[#EEF3F0] pb-3.5">
            <h2 className="font-display text-base font-bold text-[#172033]">
              {t.dashboard.recentTransactions}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="text-xs font-semibold text-[#087F5B] hover:underline whitespace-nowrap"
            >
              {t.dashboard.viewAll}
            </button>
          </div>

          {data.recent_transactions.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                icon={Receipt}
                title={t.dashboard.noTransactionsYet}
                description={t.dashboard.noTransactionsHint}
              />
            </div>
          ) : (
            <ul className="divide-y divide-[#EEF3F0]">
              {data.recent_transactions.map((tx) => {
                const isSale = tx.transaction_type === 'sale';
                return (
                  <li key={tx.id} className="flex items-center justify-between gap-4 py-3.5">
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                          isSale
                            ? 'bg-[#D1FAE5]/70 text-[#087F5B]'
                            : 'bg-[#FEE2E2]/70 text-[#E05252]'
                        }`}
                      >
                        {isSale ? (
                          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <ArrowDownLeft className="h-4 w-4" aria-hidden="true" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#172033]">
                          {tx.description}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-[#64748B]">
                          <span className={isSale ? 'font-semibold text-[#059669]' : 'font-semibold text-[#E05252]'}>
                            {isSale ? t.dashboard.salesLabel : t.dashboard.expensesLabel}
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span>{tx.category}</span>
                          <span aria-hidden="true"> · </span>
                          <span>{tx.payment_method}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="tabular-nums">
                            {formatDisplayDate(tx.transaction_date, langMeta.locale)}
                          </span>
                        </p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 font-mono text-sm font-bold tabular-nums ${
                        isSale ? 'text-[#059669]' : 'text-[#E05252]'
                      }`}
                    >
                      {isSale ? '+' : '-'}
                      {formatINR(tx.amount)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="vk-card rounded-2xl p-6">
          <div className="flex items-center justify-between gap-4 border-b border-[#EEF3F0] pb-3.5">
            <h2 className="font-display text-base font-bold text-[#172033]">
              {t.dashboard.budgetOverview}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('budget')}
              className="text-xs font-semibold text-[#087F5B] hover:underline whitespace-nowrap"
            >
              {t.dashboard.manageBudgets}
            </button>
          </div>

          {data.budgets.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                icon={Wallet}
                title={t.dashboard.noBudgetsYet}
                description={t.dashboard.noBudgetsHint}
                actionLabel={t.dashboard.createFirstBudget}
                onAction={() => onNavigate('budget')}
              />
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {data.budgets.slice(0, 3).map((b) => (
                <BudgetCard
                  key={b.id}
                  budget={b}
                  locale={langMeta.locale}
                  t={t}
                />
              ))}
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(voiceDeleteTarget)}
        title={t.review.voiceDeleteTitle}
        message={t.review.voiceDeleteDesc}
        details={
          voiceDeleteTarget ? (
            <div className="space-y-1">
              <p className="font-semibold text-[#172033]">{voiceDeleteTarget.description}</p>
              <p className="font-mono text-xs text-[#64748B]">
                {voiceDeleteTarget.transaction_type.toUpperCase()} · {formatINR(voiceDeleteTarget.amount)} ·{' '}
                {voiceDeleteTarget.transaction_date}
              </p>
            </div>
          ) : null
        }
        confirmLabel={isDeletingVoice ? t.transactions.deleting : t.transactions.confirmDelete}
        cancelLabel={t.transactions.cancel}
        isBusy={isDeletingVoice}
        onConfirm={handleVoiceConfirmDelete}
        onCancel={() => setVoiceDeleteTarget(null)}
      />
    </div>
  );
}

export default DashboardPage;
