import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { DEFAULT_CATEGORIES, PAYMENT_METHODS } from '../i18n/languages';
import { api } from '../services/api';
import { getTodayISO, parseSafeNumber } from '../utils/formatters';

export function ManualTransactionModal({ open, editingTx, t, onClose, onSaved }) {
  const isEditing = Boolean(editingTx && editingTx.id);
  const [transactionType, setTransactionType] = useState('sale');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Groceries');
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [transactionDate, setTransactionDate] = useState(getTodayISO());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingTx) {
      setTransactionType(editingTx.transaction_type || 'sale');
      setDescription(editingTx.description || '');
      setAmount(editingTx.amount !== undefined ? String(editingTx.amount) : '');
      setCategory(editingTx.category || 'Groceries');
      setPaymentMethod(editingTx.payment_method || 'Cash');
      setTransactionDate(editingTx.transaction_date || getTodayISO());
    } else {
      setTransactionType('sale');
      setDescription('');
      setAmount('');
      setCategory('Groceries');
      setPaymentMethod('Cash');
      setTransactionDate(getTodayISO());
    }
    setErrorMsg('');
  }, [open, editingTx]);

  if (!open) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    if (isSubmitting) return;

    const numAmount = parseSafeNumber(amount);
    if (numAmount === null || numAmount <= 0) {
      setErrorMsg('Please enter a valid positive amount.');
      return;
    }

    if (!description.trim()) {
      setErrorMsg('Description is required.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg('');

    try {
      const payload = {
        transaction_type: transactionType,
        description: description.trim(),
        amount: numAmount.toFixed(2),
        category: category.trim() || 'Groceries',
        payment_method: paymentMethod || 'Cash',
        transaction_date: transactionDate || getTodayISO(),
      };

      const saved = isEditing
        ? await api.updateTransaction(editingTx.id, payload)
        : await api.createTransaction(payload);

      await onSaved(saved, isEditing);
    } catch (err) {
      setErrorMsg(err?.message || t.errors.generic);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#172033]/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="manual-tx-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-[#E5ECE8] bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-[#EEF3F0] pb-4">
          <h2 id="manual-tx-title" className="font-display text-lg font-bold text-[#172033]">
            {isEditing ? t.manual.editTitle : t.manual.createTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label={t.manual.cancel}
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F7F9F7] hover:text-[#172033]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setTransactionType('sale')}
              className={`rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors ${
                transactionType === 'sale'
                  ? 'border-[#087F5B] bg-[#D1FAE5]/60 text-[#064E3B]'
                  : 'border-[#E5ECE8] bg-white text-[#64748B] hover:bg-[#F7F9F7]'
              }`}
            >
              {t.review.sale}
            </button>
            <button
              type="button"
              onClick={() => setTransactionType('expense')}
              className={`rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors ${
                transactionType === 'expense'
                  ? 'border-[#E05252] bg-[#FEE2E2]/60 text-[#991B1B]'
                  : 'border-[#E5ECE8] bg-white text-[#64748B] hover:bg-[#F7F9F7]'
              }`}
            >
              {t.review.expense}
            </button>
          </div>

          <div>
            <label htmlFor="manual-desc" className="block text-sm font-semibold text-[#172033]">
              {t.review.description}
            </label>
            <input
              id="manual-desc"
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Sold 5L milk"
              className="mt-1.5 w-full rounded-xl border border-[#E5ECE8] px-3.5 py-2.5 text-sm text-[#172033] focus:border-[#087F5B] focus:outline-none"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="manual-amount" className="block text-sm font-semibold text-[#172033]">
                {t.review.amount}
              </label>
              <input
                id="manual-amount"
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="mt-1.5 w-full rounded-xl border border-[#E5ECE8] px-3.5 py-2.5 font-mono text-sm text-[#172033] tabular-nums focus:border-[#087F5B] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="manual-date" className="block text-sm font-semibold text-[#172033]">
                {t.review.date}
              </label>
              <input
                id="manual-date"
                type="date"
                required
                value={transactionDate}
                onChange={(e) => setTransactionDate(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#E5ECE8] px-3.5 py-2.5 font-mono text-sm text-[#172033] focus:border-[#087F5B] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="manual-category" className="block text-sm font-semibold text-[#172033]">
                {t.review.category}
              </label>
              <select
                id="manual-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#E5ECE8] bg-white px-3.5 py-2.5 text-sm text-[#172033] focus:border-[#087F5B] focus:outline-none"
              >
                {DEFAULT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="manual-payment" className="block text-sm font-semibold text-[#172033]">
                {t.review.paymentMethod}
              </label>
              <select
                id="manual-payment"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#E5ECE8] bg-white px-3.5 py-2.5 text-sm text-[#172033] focus:border-[#087F5B] focus:outline-none"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {errorMsg ? (
            <p role="alert" className="text-sm font-semibold text-[#E05252]">
              {errorMsg}
            </p>
          ) : null}

          <div className="flex items-center justify-end gap-3 border-t border-[#EEF3F0] pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-xl border border-[#E5ECE8] bg-white px-4 py-2.5 text-sm font-semibold text-[#64748B] hover:bg-[#F7F9F7] hover:text-[#172033]"
            >
              {t.manual.cancel}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-xl bg-[#087F5B] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#064E3B] disabled:opacity-50"
            >
              {isSubmitting
                ? t.manual.saving
                : isEditing
                ? t.manual.updateEntry
                : t.manual.saveEntry}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default ManualTransactionModal;
