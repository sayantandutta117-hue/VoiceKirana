import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDownLeft, TrendingUp, Wallet } from 'lucide-react';
import ChartCard from '../components/ChartCard';
import ErrorBanner from '../components/ErrorBanner';
import SummaryCard from '../components/SummaryCard';
import { api } from '../services/api';
import { normalizeDashboardSummary } from '../utils/analyticsHelpers';
import {
  formatINR,
  formatSafePercentage,
  getDatePresetBounds,
  toSafeNumber,
} from '../utils/formatters';

const CATEGORY_PALETTE = [
  '#087F5B',
  '#059669',
  '#0284C7',
  '#D97706',
  '#E05252',
  '#4F46E5',
  '#64748B',
];

export function AnalyticsPage({ t, refreshVersion }) {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activePreset, setActivePreset] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [appliedRange, setAppliedRange] = useState({ startDate: '', endDate: '' });

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const raw = await api.getAnalyticsSummary({
        start_date: appliedRange.startDate || undefined,
        end_date: appliedRange.endDate || undefined,
      });
      setSummary(normalizeDashboardSummary(raw));
    } catch (err) {
      setError(err?.message || t.errors.generic);
    } finally {
      setLoading(false);
    }
  }, [appliedRange.startDate, appliedRange.endDate, t.errors.generic]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics, refreshVersion]);

  const data = useMemo(() => normalizeDashboardSummary(summary), [summary]);

  const monthlyLabels = useMemo(
    () => data.monthly_overview.map((m) => m.month),
    [data.monthly_overview]
  );

  const monthlySalesChartData = useMemo(
    () => ({
      labels: monthlyLabels,
      datasets: [
        {
          label: t.dashboard.salesLabel,
          data: data.monthly_overview.map((m) => m.sales),
          backgroundColor: '#087F5B',
          borderRadius: 8,
        },
        {
          label: t.dashboard.expensesLabel,
          data: data.monthly_overview.map((m) => m.expenses),
          backgroundColor: '#E05252',
          borderRadius: 8,
        },
      ],
    }),
    [monthlyLabels, data.monthly_overview, t.dashboard.salesLabel, t.dashboard.expensesLabel]
  );

  const netTrendChartData = useMemo(
    () => ({
      labels: monthlyLabels,
      datasets: [
        {
          label: t.dashboard.netBalance,
          data: data.monthly_overview.map((m) => m.cumulative_net),
          borderColor: '#087F5B',
          backgroundColor: 'rgba(8, 127, 91, 0.12)',
          tension: 0.35,
          fill: true,
          pointRadius: 4,
          pointBackgroundColor: '#087F5B',
        },
      ],
    }),
    [monthlyLabels, data.monthly_overview, t.dashboard.netBalance]
  );

  const totalCategoryExpense = useMemo(
    () => data.category_expenses.reduce((sum, item) => sum + toSafeNumber(item.amount, 0), 0),
    [data.category_expenses]
  );

  const categoryChartData = useMemo(
    () => ({
      labels: data.category_expenses.map((c) => c.category),
      datasets: [
        {
          data: data.category_expenses.map((c) => c.amount),
          backgroundColor: data.category_expenses.map(
            (_c, idx) => CATEGORY_PALETTE[idx % CATEGORY_PALETTE.length]
          ),
          borderWidth: 2,
          borderColor: '#FFFFFF',
          cutout: '66%',
        },
      ],
    }),
    [data.category_expenses]
  );

  const paymentChartData = useMemo(
    () => ({
      labels: data.payment_methods.map((p) => p.payment_method),
      datasets: [
        {
          label: t.dashboard.salesLabel,
          data: data.payment_methods.map((p) => p.sales),
          backgroundColor: '#087F5B',
          borderRadius: 8,
        },
        {
          label: t.dashboard.expensesLabel,
          data: data.payment_methods.map((p) => p.expenses),
          backgroundColor: '#E05252',
          borderRadius: 8,
        },
      ],
    }),
    [data.payment_methods, t.dashboard.salesLabel, t.dashboard.expensesLabel]
  );

  const budgetChartData = useMemo(
    () => ({
      labels: data.budgets.map((b) => b.category),
      datasets: [
        {
          label: t.budget.limitAmount,
          data: data.budgets.map((b) => toSafeNumber(b.amount, 0)),
          backgroundColor: '#CBD5E1',
          borderRadius: 8,
        },
        {
          label: t.budget.actualSpent,
          data: data.budgets.map((b) => toSafeNumber(b.actual_spent, 0)),
          backgroundColor: '#D97706',
          borderRadius: 8,
        },
      ],
    }),
    [data.budgets, t.budget.limitAmount, t.budget.actualSpent]
  );

  const barOptions = useMemo(
    () => ({
      scales: {
        x: { grid: { display: false }, ticks: { color: '#64748B' } },
        y: { beginAtZero: true, grid: { color: '#EEF3F0' }, ticks: { color: '#64748B' } },
      },
    }),
    []
  );

  const doughnutOptions = useMemo(
    () => ({
      plugins: { legend: { position: 'bottom' } },
    }),
    []
  );

  function selectPreset(presetId) {
    setActivePreset(presetId);
    const bounds = getDatePresetBounds(presetId);
    setStartDate(bounds.startDate);
    setEndDate(bounds.endDate);
    setAppliedRange(bounds);
  }

  function handleApplyDates(e) {
    e.preventDefault();
    setActivePreset('custom');
    setAppliedRange({ startDate, endDate });
  }

  const presets = [
    { id: 'week', label: t.analytics.presetWeek },
    { id: 'this_month', label: t.analytics.presetMonth },
    { id: 'last_month', label: t.analytics.presetLastMonth },
    { id: 'this_year', label: t.analytics.presetYear },
    { id: 'all', label: t.analytics.presetAll },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#172033]">
            {t.analytics.title}
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">{t.analytics.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[#E5ECE8] bg-white p-1">
            {presets.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => selectPreset(p.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activePreset === p.id
                    ? 'bg-[#087F5B] text-white'
                    : 'text-[#64748B] hover:bg-[#F7F9F7] hover:text-[#172033]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleApplyDates} className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              aria-label={t.transactions.fromDate}
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="h-9 rounded-xl border border-[#E5ECE8] bg-white px-2.5 font-mono text-xs text-[#172033]"
            />
            <input
              type="date"
              aria-label={t.transactions.toDate}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="h-9 rounded-xl border border-[#E5ECE8] bg-white px-2.5 font-mono text-xs text-[#172033]"
            />
            <button
              type="submit"
              className="h-9 rounded-xl bg-[#172033] px-3.5 text-xs font-semibold text-white hover:bg-[#0F172A] whitespace-nowrap"
            >
              {t.analytics.applyDates}
            </button>
          </form>
        </div>
      </div>

      <ErrorBanner message={error} onRetry={loadAnalytics} retryLabel={t.errors.retry} />

      <section className="grid gap-4 sm:grid-cols-3">
        <SummaryCard
          title={t.dashboard.totalSales}
          value={formatINR(data.total_sales)}
          icon={TrendingUp}
          tone="emerald"
          loading={loading && !summary}
        />
        <SummaryCard
          title={t.dashboard.totalExpenses}
          value={formatINR(data.total_expenses)}
          icon={ArrowDownLeft}
          tone="coral"
          loading={loading && !summary}
        />
        <SummaryCard
          title={t.dashboard.netBalance}
          value={formatINR(data.net_balance)}
          icon={Wallet}
          tone={data.net_balance >= 0 ? 'navy' : 'coral'}
          loading={loading && !summary}
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard
          title={t.analytics.monthlyComparison}
          type="bar"
          data={monthlySalesChartData}
          options={barOptions}
          hasData={data.monthly_overview.length > 0}
          emptyMessage={t.analytics.noChartData}
          errorLabel={t.analytics.chartError}
        />

        <ChartCard
          title={t.analytics.netTrend}
          type="line"
          data={netTrendChartData}
          options={barOptions}
          hasData={data.monthly_overview.length > 0}
          emptyMessage={t.analytics.noChartData}
          errorLabel={t.analytics.chartError}
        />

        <ChartCard
          title={t.analytics.categoryExpenses}
          type="doughnut"
          data={categoryChartData}
          options={doughnutOptions}
          hasData={data.category_expenses.length > 0}
          emptyMessage={t.analytics.noChartData}
          errorLabel={t.analytics.chartError}
          centerLabel={t.dashboard.totalExpenses}
          centerValue={formatINR(totalCategoryExpense)}
          footerContent={
            data.category_expenses.length > 0 ? (
              <ul className="space-y-2 text-xs">
                {data.category_expenses.slice(0, 5).map((cat, idx) => {
                  const amt = toSafeNumber(cat.amount, 0);
                  const share = totalCategoryExpense > 0 ? (amt / totalCategoryExpense) * 100 : 0;
                  return (
                    <li key={cat.category} className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 font-semibold text-[#172033]">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{
                            backgroundColor: CATEGORY_PALETTE[idx % CATEGORY_PALETTE.length],
                          }}
                          aria-hidden="true"
                        />
                        <span>{cat.category}</span>
                      </span>
                      <span className="font-mono text-[#64748B] tabular-nums">
                        {formatINR(amt)} · {formatSafePercentage(share)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : null
          }
        />

        <ChartCard
          title={t.analytics.paymentBreakdown}
          type="bar"
          data={paymentChartData}
          options={barOptions}
          hasData={data.payment_methods.length > 0}
          emptyMessage={t.analytics.noChartData}
          errorLabel={t.analytics.chartError}
        />

        <div className="lg:col-span-2">
          <ChartCard
            title={t.analytics.budgetUsageChart}
            type="bar"
            data={budgetChartData}
            options={barOptions}
            hasData={data.budgets.length > 0}
            emptyMessage={t.dashboard.noBudgetsYet}
            errorLabel={t.analytics.chartError}
          />
        </div>
      </div>
    </div>
  );
}

export default AnalyticsPage;
