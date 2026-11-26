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
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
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

  const netBalanceTone = data.net_balance >= 0 ? 'emerald' : 'coral';

  return (
    <div className="space-y-8">
      {/* Welcome Header */}
      <section className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between lg:items-center">
        <div className="flex flex-col gap-2">
          <p className="text-xs font-semibold tracking-wider text-brand-500 uppercase">
            {formatFullCurrentDate(langMeta.locale)}
          </p>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink-primary sm:text-[28px]">
            {greetingText}
          </h1>
          <p className="text-sm text-ink-muted">{t.dashboard.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          <Button
            variant="primary"
            size="medium"
            onClick={scrollToRecorder}
            startIcon={<Mic className="h-4 w-4" aria-hidden="true" />}
          >
            {t.header.recordQuickAction}
          </Button>
          <Button
            variant="outline"
            size="medium"
            onClick={onOpenManual}
            startIcon={<Plus className="h-4 w-4 text-brand-primary" aria-hidden="true" />}
          >
            {t.transactions.addManual}
          </Button>
        </div>
      </section>

      {/* Status Banner */}
      {banner ? (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-brand-100 bg-brand-50 px-4 py-3 text-sm font-semibold text-brand-dark"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
            <span>{banner}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner('')}
            className="text-xs font-bold text-brand-primary hover:underline"
          >
            OK
          </button>
        </div>
      ) : null}

      {/* Error Banner */}
      <ErrorBanner
        message={error}
        onRetry={loadDashboard}
        retryLabel={t.errors.retry}
      />

      {/* Financial KPI Cards */}
      <section aria-label="Financial Summary" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
          tone={netBalanceTone}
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

      {/* Voice Assistant Section */}
      <Card className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-border-primary pb-4">
          <div>
            <h2 className="font-display text-lg font-bold text-ink-primary">
              {t.voice.title}
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              {t.voice.subtitle}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="small"
              onClick={scrollToRecorder}
              startIcon={<Mic className="h-3 w-3" aria-hidden="true" />}
            >
              {t.header.recordQuickAction}
            </Button>
          </div>
        </div>

        <div ref={recorderAnchorRef} className="space-y-4">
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
      </Card>

      {/* Business Performance + Quick Actions */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card>
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border-primary pb-4 mb-6">
              <div>
                <h3 className="font-display text-base font-bold text-ink-primary">
                  {t.dashboard.businessPerformance}
                </h3>
                <p className="mt-0.5 text-xs text-ink-muted">
                  {t.dashboard.businessPerformanceSub}
                </p>
              </div>
              <div className="inline-flex items-center gap-1 rounded-lg border border-border-primary bg-canvas p-1">
                {rangeButtons.map((btn) => (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => setPerfRange(btn.id)}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                      perfRange === btn.id
                        ? 'bg-surface text-brand-primary shadow-sm'
                        : 'text-ink-muted hover:text-ink-primary'
                    }`}
                  >
                    {btn.label}
                  </button>
                ))}
              </div>
            </div>
            <ChartCard
              title={t.dashboard.businessPerformance}
              subtitle={t.dashboard.businessPerformanceSub}
              type="line"
              data={performanceChartData}
              options={performanceOptions}
              hasData={dailySeries.length > 0}
              emptyMessage={t.dashboard.noTransactionsHint}
              errorLabel={t.analytics.chartError}
              headerAction={null}
            />
          </Card>
        </div>

        {/* Quick Actions Panel */}
        <Card className="flex flex-col h-full justify-between p-6">
          <div>
            <h3 className="font-display text-base font-bold text-ink-primary">
              {t.dashboard.quickActions}
            </h3>
            <div className="mt-5 space-y-3">
              <Button
                variant="outline"
                onClick={scrollToRecorder}
                className="w-full items-center gap-3"
                startIcon={
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-dark">
                    <Mic className="h-4 w-4" aria-hidden="true" />
                  </div>
                }
              >
                <div className="flex w-full items-center justify-between">
                  <div className="text-left">
                    <p className="text-sm font-bold text-ink-primary">
                      {t.dashboard.recordVoiceAction}
                    </p>
                    <p className="text-xs text-ink-muted">
                      {t.dashboard.recordVoiceSub}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-brand-primary" aria-hidden="true" />
                </div>
              </Button>

              <Button
                variant="outline"
                onClick={onOpenManual}
                className="w-full items-center gap-3"
                startIcon={
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ink-tertiary/10 text-ink-primary">
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </div>
                }
              >
                <div className="flex w-full items-center justify-between">
                  <div className="text-left">
                    <p className="text-sm font-bold text-ink-primary">
                      {t.dashboard.addManualAction}
                    </p>
                    <p className="text-xs text-ink-muted">
                      {t.dashboard.addManualSub}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                </div>
              </Button>

              <Button
                variant="outline"
                onClick={() => onNavigate('transactions')}
                className="w-full items-center gap-3"
                startIcon={
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ink-tertiary/10 text-ink-primary">
                    <ListOrdered className="h-4 w-4" aria-hidden="true" />
                  </div>
                }
              >
                <div className="flex w-full items-center justify-between">
                  <div className="text-left">
                    <p className="text-sm font-bold text-ink-primary">
                      {t.dashboard.viewTransactionsAction}
                    </p>
                    <p className="text-xs text-ink-muted">
                      {t.dashboard.viewTransactionsSub}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                </div>
              </Button>

              <Button
                variant="outline"
                onClick={() => onNavigate('budget')}
                className="w-full items-center gap-3"
                startIcon={
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ink-tertiary/10 text-ink-primary">
                    <Wallet className="h-4 w-4" aria-hidden="true" />
                  </div>
                }
              >
                <div className="flex w-full items-center justify-between">
                  <div className="text-left">
                    <p className="text-sm font-bold text-ink-primary">
                      {t.dashboard.manageBudgets}
                    </p>
                    <p className="text-xs text-ink-muted">
                      {t.dashboard.budgetOverview}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                </div>
              </Button>
            </div>
          </div>
        </Card>
      </div>

      {/* Recent Transactions & Budget Overview */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <div className="flex items-center justify-between gap-4 border-b border-border-primary pb-4">
            <h3 className="font-display text-base font-bold text-ink-primary">
              {t.dashboard.recentTransactions}
            </h3>
            <Button
              variant="ghost"
              size="small"
              onClick={() => onNavigate('transactions')}
            >
              {t.dashboard.viewAll}
            </Button>
          </div>

          {data.recent_transactions.length === 0 ? (
            <div className="mt-6">
              <EmptyState
                icon={Receipt}
                title={t.dashboard.noTransactionsYet}
                description={t.dashboard.noTransactionsHint}
              />
            </div>
          ) : (
            <ul className="divide-y divide-border-primary mt-6">
              {data.recent_transactions.map((tx) => {
                const isSale = tx.transaction_type === 'sale';
                return (
                  <li key={tx.id} className="flex items-center justify-between gap-4 py-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                          isSale
                            ? 'bg-brand-50 text-brand-dark'
                            : 'bg-semantic-danger/10 text-semantic-danger'
                        }`}
                      >
                        {isSale ? (
                          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <ArrowDownLeft className="h-4 w-4" aria-hidden="true" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink-primary">
                          {tx.description}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-ink-muted">
                          <span
                            className={`font-semibold ${
                              isSale
                                ? 'text-semantic-success'
                                : 'text-semantic-danger'
                            }`}
                          >
                            {isSale ? t.dashboard.salesLabel : t.dashboard.expensesLabel}
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span className="text-ink-muted">{tx.category}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="text-ink-muted">{tx.payment_method}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="tabular-nums text-ink-tertiary">
                            {formatDisplayDate(tx.transaction_date, langMeta.locale)}
                          </span>
                        </p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 font-mono text-sm font-bold tabular-nums ${
                        isSale ? 'text-semantic-success' : 'text-semantic-danger'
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
        </Card>

        <Card>
          <div className="flex items-center justify-between gap-4 border-b border-border-primary pb-4">
            <h3 className="font-display text-base font-bold text-ink-primary">
              {t.dashboard.budgetOverview}
            </h3>
            <Button
              variant="ghost"
              size="small"
              onClick={() => onNavigate('budget')}
            >
              {t.dashboard.manageBudgets}
            </Button>
          </div>

          {data.budgets.length === 0 ? (
            <div className="mt-6">
              <EmptyState
                icon={Wallet}
                title={t.dashboard.noBudgetsYet}
                description={t.dashboard.noBudgetsHint}
                actionLabel={t.dashboard.createFirstBudget}
                onAction={() => onNavigate('budget')}
              />
            </div>
          ) : (
            <div className="mt-5 space-y-3">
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
        </Card>
      </div>

      {/* Voice Delete Confirm Dialog */}
      <ConfirmDialog
        open={Boolean(voiceDeleteTarget)}
        title={t.review.voiceDeleteTitle}
        message={t.review.voiceDeleteDesc}
        details={
          voiceDeleteTarget ? (
            <div className="space-y-1">
              <p className="font-semibold text-ink-primary">
                {voiceDeleteTarget.description}
              </p>
              <p className="font-mono text-xs text-ink-muted tabular-nums">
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
