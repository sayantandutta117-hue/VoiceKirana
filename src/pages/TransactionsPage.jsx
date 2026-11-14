import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Plus, Receipt, Search, Trash2 } from 'lucide-react';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import ErrorBanner from '../components/ErrorBanner';
import { TableSkeleton } from '../components/Skeletons';
import TransactionCardList from '../components/TransactionCardList';
import TransactionTable from '../components/TransactionTable';
import { DEFAULT_CATEGORIES, getLanguageMeta } from '../i18n/languages';
import { api } from '../services/api';
import { formatINR, toSafeNumber } from '../utils/formatters';

export function TransactionsPage({
  language,
  t,
  refreshVersion,
  onDataChanged,
  onOpenManual,
  onEditTransaction,
}) {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [banner, setBanner] = useState('');

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortBy, setSortBy] = useState('date_desc');

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteAllOpen, setDeleteAllOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const langMeta = getLanguageMeta(language);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await api.getTransactions({
        search: search.trim() || undefined,
        transaction_type: typeFilter || undefined,
        category: categoryFilter || undefined,
        start_date: startDate || undefined,
        end_date: endDate || undefined,
      });
      setTransactions(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(err?.message || t.errors.generic);
    } finally {
      setLoading(false);
    }
  }, [search, typeFilter, categoryFilter, startDate, endDate, t.errors.generic]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions, refreshVersion]);

  const sortedTransactions = useMemo(() => {
    const copy = [...transactions];
    copy.sort((a, b) => {
      if (sortBy === 'date_asc') {
        return String(a.transaction_date).localeCompare(String(b.transaction_date)) || a.id - b.id;
      }
      if (sortBy === 'amount_desc') {
        return toSafeNumber(b.amount, 0) - toSafeNumber(a.amount, 0);
      }
      if (sortBy === 'amount_asc') {
        return toSafeNumber(a.amount, 0) - toSafeNumber(b.amount, 0);
      }
      // date_desc default
      return String(b.transaction_date).localeCompare(String(a.transaction_date)) || b.id - a.id;
    });
    return copy;
  }, [transactions, sortBy]);

  function resetFilters() {
    setSearch('');
    setTypeFilter('');
    setCategoryFilter('');
    setStartDate('');
    setEndDate('');
    setSortBy('date_desc');
  }

  async function confirmSingleDelete() {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    setError('');
    try {
      await api.deleteTransaction(deleteTarget.id);
      setDeleteTarget(null);
      setBanner(t.transactions.deletedSuccess);
      onDataChanged();
    } catch (err) {
      setError(err?.message || t.errors.generic);
    } finally {
      setIsDeleting(false);
    }
  }

  async function confirmDeleteAll() {
    if (isDeleting) return;
    setIsDeleting(true);
    setError('');
    try {
      await api.deleteAllTransactions();
      setDeleteAllOpen(false);
      setBanner(t.transactions.deletedAllSuccess);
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
            {t.transactions.title}
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">{t.transactions.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenManual}
            className="inline-flex items-center gap-2 rounded-xl bg-[#087F5B] px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#064E3B] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{t.transactions.addManual}</span>
          </button>

          <button
            type="button"
            onClick={() => setDeleteAllOpen(true)}
            disabled={transactions.length === 0 || isDeleting}
            className="inline-flex items-center gap-2 rounded-xl border border-[#FECACA] bg-white px-4 py-2 text-sm font-semibold text-[#E05252] transition-colors hover:bg-[#FEF2F2] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>{t.transactions.deleteAll}</span>
          </button>
        </div>
      </div>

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

      <ErrorBanner message={error} onRetry={loadTransactions} retryLabel={t.errors.retry} />

      {/* Search, Filters & Sort Controls */}
      <section aria-label="Filters" className="vk-card rounded-2xl p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#64748B]"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label={t.transactions.searchPlaceholder}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.transactions.searchPlaceholder}
              className="h-10 w-full rounded-xl border border-[#E5ECE8] bg-white pr-3 pl-9 text-sm text-[#172033] focus:border-[#087F5B] focus:outline-none"
            />
          </div>

          <select
            aria-label={t.transactions.colType}
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="h-10 rounded-xl border border-[#E5ECE8] bg-white px-3 text-sm text-[#172033] focus:border-[#087F5B] focus:outline-none"
          >
            <option value="">{t.transactions.allTypes}</option>
            <option value="sale">{t.review.sale}</option>
            <option value="expense">{t.review.expense}</option>
          </select>

          <select
            aria-label={t.transactions.colCategory}
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-10 rounded-xl border border-[#E5ECE8] bg-white px-3 text-sm text-[#172033] focus:border-[#087F5B] focus:outline-none"
          >
            <option value="">{t.transactions.allCategories}</option>
            {DEFAULT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            aria-label={t.transactions.sortBy}
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="h-10 rounded-xl border border-[#E5ECE8] bg-white px-3 text-sm text-[#172033] focus:border-[#087F5B] focus:outline-none"
          >
            <option value="date_desc">{t.transactions.sortDateDesc}</option>
            <option value="date_asc">{t.transactions.sortDateAsc}</option>
            <option value="amount_desc">{t.transactions.sortAmountDesc}</option>
            <option value="amount_asc">{t.transactions.sortAmountAsc}</option>
          </select>

          <div className="flex items-center gap-2">
            <input
              type="date"
              aria-label={t.transactions.fromDate}
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#E5ECE8] bg-white px-2.5 font-mono text-xs text-[#172033] focus:border-[#087F5B] focus:outline-none"
            />
            <input
              type="date"
              aria-label={t.transactions.toDate}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#E5ECE8] bg-white px-2.5 font-mono text-xs text-[#172033] focus:border-[#087F5B] focus:outline-none"
            />
          </div>
        </div>

        {(search || typeFilter || categoryFilter || startDate || endDate || sortBy !== 'date_desc') ? (
          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-semibold text-[#087F5B] hover:underline"
            >
              {t.transactions.clearFilters}
            </button>
          </div>
        ) : null}
      </section>

      {/* Ledger Data Table (Desktop) & Card List (Mobile) */}
      <section className="vk-card overflow-hidden rounded-2xl">
        {loading ? (
          <TableSkeleton rows={5} />
        ) : sortedTransactions.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Receipt}
              title={t.transactions.emptyTitle}
              description={t.transactions.emptyHint}
              actionLabel={t.transactions.addManual}
              onAction={onOpenManual}
            />
          </div>
        ) : (
          <>
            <TransactionTable
              transactions={sortedTransactions}
              locale={langMeta.locale}
              t={t}
              isDeleting={isDeleting}
              onEdit={onEditTransaction}
              onDelete={setDeleteTarget}
            />
            <TransactionCardList
              transactions={sortedTransactions}
              locale={langMeta.locale}
              t={t}
              isDeleting={isDeleting}
              onEdit={onEditTransaction}
              onDelete={setDeleteTarget}
            />
          </>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t.transactions.deleteSingleTitle}
        message={t.transactions.deleteSingleMessage}
        details={
          deleteTarget ? (
            <div className="space-y-1">
              <p className="font-semibold text-[#172033]">{deleteTarget.description}</p>
              <p className="font-mono text-xs text-[#64748B]">
                {deleteTarget.transaction_type.toUpperCase()} · {formatINR(deleteTarget.amount)} ·{' '}
                {deleteTarget.transaction_date}
              </p>
            </div>
          ) : null
        }
        confirmLabel={isDeleting ? t.transactions.deleting : t.transactions.confirmDelete}
        cancelLabel={t.transactions.cancel}
        isBusy={isDeleting}
        onConfirm={confirmSingleDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={deleteAllOpen}
        title={t.transactions.deleteAllTitle}
        message={t.transactions.deleteAllMessage}
        requireCheckbox
        checkboxLabel={t.transactions.deleteAllTypeConfirm}
        confirmLabel={isDeleting ? t.transactions.deleting : t.transactions.deleteAll}
        cancelLabel={t.transactions.cancel}
        isBusy={isDeleting}
        onConfirm={confirmDeleteAll}
        onCancel={() => setDeleteAllOpen(false)}
      />
    </div>
  );
}

export default TransactionsPage;
