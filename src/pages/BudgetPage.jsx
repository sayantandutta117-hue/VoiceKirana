import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Layers, PiggyBank, Plus, TrendingDown, Wallet, X } from 'lucide-react';
import BudgetCard from '../components/BudgetCard';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import ErrorBanner from '../components/ErrorBanner';
import { CardGridSkeleton } from '../components/Skeletons';
import SummaryCard from '../components/SummaryCard';
import { DEFAULT_CATEGORIES, getLanguageMeta } from '../i18n/languages';
import { api } from '../services/api';
import {
  formatINR,
  getMonthBoundsISO,
  parseSafeNumber,
  toSafeNumber,
} from '../utils/formatters';

const BUDGET_CATEGORIES = ['All Expenses', ...DEFAULT_CATEGORIES];
const PERIODS = ['daily', 'weekly', 'monthly', 'quarterly', 'yearly', 'custom'];

export function BudgetPage({ language, t, refreshVersion, onDataChanged }) {
  const [budgets, setBudgets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [banner, setBanner] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState(null);
  const [category, setCategory] = useState('Groceries');
  const [amount, setAmount] = useState('');
  const [period, setPeriod] = useState('monthly');
  const defaultBounds = getMonthBoundsISO();
  const [startDate, setStartDate] = useState(defaultBounds.startDate);
  const [endDate, setEndDate] = useState(defaultBounds.endDate);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const langMeta = getLanguageMeta(language);

  const loadBudgets = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await api.getBudgets();
      setBudgets(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(err?.message || t.errors.generic);
    } finally {
      setLoading(false);
    }
  }, [t.errors.generic]);

  useEffect(() => {
    loadBudgets();
  }, [loadBudgets, refreshVersion]);

  const budgetTotals = useMemo(() => {
    let totalBudget = 0;
    let totalSpent = 0;
    for (const b of budgets) {
      totalBudget += toSafeNumber(b.amount, 0);
      totalSpent += toSafeNumber(b.actual_spent, 0);
    }
    return {
      totalBudget,
      totalSpent,
      remaining: totalBudget - totalSpent,
      count: budgets.length,
    };
  }, [budgets]);

  function openCreateForm() {
    const bounds = getMonthBoundsISO();
    setEditingBudget(null);
    setCategory('Groceries');
    setAmount('');
    setPeriod('monthly');
    setStartDate(bounds.startDate);
    setEndDate(bounds.endDate);
    setFormError('');
    setFormOpen(true);
  }

  function openEditForm(b) {
    setEditingBudget(b);
    setCategory(b.category);
    setAmount(String(b.amount));
    setPeriod(b.period);
    setStartDate(b.start_date);
    setEndDate(b.end_date);
    setFormError('');
    setFormOpen(true);
  }

  async function handleSaveBudget(e) {
    e.preventDefault();
    if (isSubmitting) return;

    const numLimit = parseSafeNumber(amount);
    if (numLimit === null || numLimit <= 0) {
      setFormError('Please enter a valid positive spending limit.');
      return;
    }

    if (endDate < startDate) {
      setFormError('End date must be on or after start date.');
      return;
    }

    setIsSubmitting(true);
    setFormError('');
    try {
      const payload = {
        category,
        amount: numLimit.toFixed(2),
        period,
        start_date: startDate,
        end_date: endDate,
      };
      if (editingBudget) {
        await api.updateBudget(editingBudget.id, payload);
      } else {
        await api.createBudget(payload);
      }
      setFormOpen(false);
      setBanner(editingBudget ? t.budget.updateBudget : t.budget.saveBudget);
      onDataChanged();
    } catch (err) {
      setFormError(err?.message || t.errors.generic);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function confirmDeleteBudget() {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    try {
      await api.deleteBudget(deleteTarget.id);
      setDeleteTarget(null);
      onDataChanged();
    } catch (err) {
      setError(err?.message || t.errors.generic);
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#172033]">
            {t.budget.title}
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">{t.budget.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex items-center gap-2 self-start rounded-xl bg-[#087F5B] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#064E3B] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{t.budget.newBudget}</span>
        </button>
      </div>

      {banner ? (
        <div
          role="status"
          className="flex items-center justify-between rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3 text-sm font-semibold text-[#064E3B]"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[#059669]" aria-hidden="true" />
            <span>{banner}</span>
          </div>
          <button type="button" onClick={() => setBanner('')} className="text-xs font-bold">
            OK
          </button>
        </div>
      ) : null}

      <ErrorBanner message={error} onRetry={loadBudgets} retryLabel={t.errors.retry} />

      {/* Top Budget Summary Strip */}
      <section aria-label="Budget Summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          title={t.budget.totalBudget}
          value={formatINR(budgetTotals.totalBudget)}
          icon={PiggyBank}
          tone="navy"
          loading={loading}
        />
        <SummaryCard
          title={t.budget.totalSpent}
          value={formatINR(budgetTotals.totalSpent)}
          icon={TrendingDown}
          tone="coral"
          loading={loading}
        />
        <SummaryCard
          title={t.budget.remainingBudget}
          value={formatINR(budgetTotals.remaining)}
          icon={Wallet}
          tone={budgetTotals.remaining >= 0 ? 'emerald' : 'coral'}
          loading={loading}
        />
        <SummaryCard
          title={t.budget.activeBudgets}
          value={String(budgetTotals.count)}
          icon={Layers}
          tone="neutral"
          loading={loading}
        />
      </section>

      {loading ? (
        <CardGridSkeleton count={2} />
      ) : budgets.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title={t.budget.emptyTitle}
          description={t.budget.emptyHint}
          actionLabel={t.budget.newBudget}
          onAction={openCreateForm}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {budgets.map((b) => (
            <BudgetCard
              key={b.id}
              budget={b}
              locale={langMeta.locale}
              t={t}
              onEdit={openEditForm}
              onDelete={setDeleteTarget}
            />
          ))}
        </div>
      )}

      {/* Create / Edit Budget Modal */}
      {formOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#172033]/50 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="budget-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E5ECE8] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#EEF3F0] pb-4">
              <h2 id="budget-modal-title" className="font-display text-lg font-bold text-[#172033]">
                {editingBudget ? t.budget.editBudget : t.budget.newBudget}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F7F9F7]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveBudget} className="mt-5 space-y-4">
              <div>
                <label htmlFor="budget-category" className="block text-sm font-semibold text-[#172033]">
                  {t.budget.category}
                </label>
                <select
                  id="budget-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#E5ECE8] bg-white px-3.5 py-2.5 text-sm text-[#172033] focus:border-[#087F5B] focus:outline-none"
                >
                  {BUDGET_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="budget-limit" className="block text-sm font-semibold text-[#172033]">
                    {t.budget.limitAmount}
                  </label>
                  <input
                    id="budget-limit"
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="5000.00"
                    className="mt-1.5 w-full rounded-xl border border-[#E5ECE8] px-3.5 py-2.5 font-mono text-sm tabular-nums focus:border-[#087F5B] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="budget-period" className="block text-sm font-semibold text-[#172033]">
                    {t.budget.period}
                  </label>
                  <select
                    id="budget-period"
                    value={period}
                    onChange={(e) => setPeriod(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-[#E5ECE8] bg-white px-3.5 py-2.5 text-sm text-[#172033] focus:border-[#087F5B] focus:outline-none"
                  >
                    {PERIODS.map((p) => (
                      <option key={p} value={p}>
                        {t.budget.periods[p] || p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="budget-start" className="block text-sm font-semibold text-[#172033]">
                    {t.budget.startDate}
                  </label>
                  <input
                    id="budget-start"
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-[#E5ECE8] px-3.5 py-2.5 font-mono text-sm focus:border-[#087F5B] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="budget-end" className="block text-sm font-semibold text-[#172033]">
                    {t.budget.endDate}
                  </label>
                  <input
                    id="budget-end"
                    type="date"
                    required
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-[#E5ECE8] px-3.5 py-2.5 font-mono text-sm focus:border-[#087F5B] focus:outline-none"
                  />
                </div>
              </div>

              {formError ? (
                <p role="alert" className="text-sm font-semibold text-[#E05252]">
                  {formError}
                </p>
              ) : null}

              <div className="flex justify-end gap-3 border-t border-[#EEF3F0] pt-4">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  disabled={isSubmitting}
                  className="rounded-xl border border-[#E5ECE8] px-4 py-2.5 text-sm font-semibold text-[#64748B] hover:bg-[#F7F9F7]"
                >
                  {t.transactions.cancel}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-xl bg-[#087F5B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#064E3B] disabled:opacity-50"
                >
                  {editingBudget ? t.budget.updateBudget : t.budget.saveBudget}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t.budget.deleteBudgetTitle}
        message={t.budget.deleteBudgetMessage}
        details={
          deleteTarget ? (
            <p className="font-semibold text-[#172033]">
              {deleteTarget.category} · {formatINR(deleteTarget.amount)}
            </p>
          ) : null
        }
        confirmLabel={isDeleting ? t.transactions.deleting : t.transactions.confirmDelete}
        cancelLabel={t.transactions.cancel}
        isBusy={isDeleting}
        onConfirm={confirmDeleteBudget}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

export default BudgetPage;
