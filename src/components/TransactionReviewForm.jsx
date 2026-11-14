import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';
import { DEFAULT_CATEGORIES, PAYMENT_METHODS } from '../i18n/languages';
import { api } from '../services/api';
import { getTodayISO, parseSafeNumber } from '../utils/formatters';

export function TransactionReviewForm({ extracted, t, onSaved, onCancel }) {
  const [transactionType, setTransactionType] = useState(extracted?.transaction_type || '');
  const [description, setDescription] = useState(extracted?.description || '');
  const [amount, setAmount] = useState(
    extracted?.amount !== null && extracted?.amount !== undefined ? String(extracted.amount) : ''
  );
  const [category, setCategory] = useState(extracted?.category || 'Groceries');
  const [paymentMethod, setPaymentMethod] = useState(extracted?.payment_method || 'Cash');
  const [transactionDate, setTransactionDate] = useState(
    extracted?.transaction_date || getTodayISO()
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    setTransactionType(extracted?.transaction_type || '');
    setDescription(extracted?.description || '');
    setAmount(
      extracted?.amount !== null && extracted?.amount !== undefined ? String(extracted.amount) : ''
    );
    setCategory(extracted?.category || 'Groceries');
    setPaymentMethod(extracted?.payment_method || 'Cash');
    setTransactionDate(extracted?.transaction_date || getTodayISO());
    setErrorMsg('');
  }, [extracted]);

  if (!extracted) return null;

  const uncertain = new Set(extracted.uncertain_fields || []);

  async function handleSubmit(e) {
    e.preventDefault();
    if (isSubmitting) return;

    if (transactionType !== 'sale' && transactionType !== 'expense') {
      setErrorMsg('Please select whether this entry is a Sale or an Expense.');
      return;
    }

    const numAmount = parseSafeNumber(amount);
    if (numAmount === null || numAmount <= 0) {
      setErrorMsg('Please enter a valid positive amount greater than 0.');
      return;
    }

    if (!description.trim()) {
      setErrorMsg('Description cannot be empty.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg('');
    try {
      const saved = await api.createTransaction({
        transaction_type: transactionType,
        description: description.trim(),
        amount: numAmount.toFixed(2),
        category: category.trim() || 'Groceries',
        payment_method: paymentMethod || 'Cash',
        transaction_date: transactionDate || getTodayISO(),
      });
      await onSaved(saved);
    } catch (err) {
      setErrorMsg(err?.message || t.errors.generic);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section
      aria-label={t.review.title}
      className="vk-card rounded-2xl border-[#A7F3D0] p-6"
    >
      <div className="flex items-start justify-between gap-4 border-b border-[#EEF3F0] pb-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#172033]">{t.review.title}</h2>
          <p className="mt-0.5 text-sm text-[#64748B]">{t.review.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          disabled={isSubmitting}
          aria-label={t.review.cancel}
          className="rounded-lg p-1.5 text-[#64748B] transition-colors hover:bg-[#F7F9F7] hover:text-[#172033]"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {extracted.transcript ? (
        <div className="mt-4 rounded-xl border border-[#E5ECE8] bg-[#F7F9F7] px-4 py-3 text-sm text-[#172033]">
          <span className="font-semibold text-[#64748B]">{t.voice.transcriptLabel}: </span>
          <span className="font-semibold text-[#172033]">{extracted.transcript}</span>
        </div>
      ) : null}

      {uncertain.size > 0 || extracted.ambiguity_reason ? (
        <div
          role="status"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-sm text-[#92400E]"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" aria-hidden="true" />
          <div>
            <p className="font-semibold">{t.review.needsAttention}</p>
            {extracted.ambiguity_reason ? (
              <p className="mt-0.5 text-xs text-[#92400E]">{extracted.ambiguity_reason}</p>
            ) : null}
          </div>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <span className="block text-xs font-semibold tracking-wide text-[#64748B] uppercase">
            {t.review.transactionType}
          </span>
          <div className="mt-2 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setTransactionType('sale')}
              className={`rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors ${
                transactionType === 'sale'
                  ? 'border-[#087F5B] bg-[#D1FAE5]/60 text-[#064E3B]'
                  : uncertain.has('transaction_type')
                  ? 'border-[#F59E0B] bg-white text-[#172033] hover:bg-[#F7F9F7]'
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
                  : uncertain.has('transaction_type')
                  ? 'border-[#F59E0B] bg-white text-[#172033] hover:bg-[#F7F9F7]'
                  : 'border-[#E5ECE8] bg-white text-[#64748B] hover:bg-[#F7F9F7]'
              }`}
            >
              {t.review.expense}
            </button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="review-description" className="block text-sm font-semibold text-[#172033]">
              {t.review.description}
            </label>
            <input
              id="review-description"
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#E5ECE8] bg-white px-3.5 py-2.5 text-sm text-[#172033] focus:border-[#087F5B] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="review-amount" className="block text-sm font-semibold text-[#172033]">
              {t.review.amount}
            </label>
            <input
              id="review-amount"
              type="number"
              step="0.01"
              min="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 font-mono text-sm text-[#172033] tabular-nums focus:border-[#087F5B] focus:outline-none ${
                uncertain.has('amount') ? 'border-[#F59E0B] bg-[#FFFBEB]' : 'border-[#E5ECE8] bg-white'
              }`}
            />
          </div>

          <div>
            <label htmlFor="review-date" className="block text-sm font-semibold text-[#172033]">
              {t.review.date}
            </label>
            <input
              id="review-date"
              type="date"
              required
              value={transactionDate}
              onChange={(e) => setTransactionDate(e.target.value)}
              className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 font-mono text-sm text-[#172033] focus:border-[#087F5B] focus:outline-none ${
                uncertain.has('transaction_date')
                  ? 'border-[#F59E0B] bg-[#FFFBEB]'
                  : 'border-[#E5ECE8] bg-white'
              }`}
            />
          </div>

          <div>
            <label htmlFor="review-category" className="block text-sm font-semibold text-[#172033]">
              {t.review.category}
            </label>
            <select
              id="review-category"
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
            <label htmlFor="review-payment" className="block text-sm font-semibold text-[#172033]">
              {t.review.paymentMethod}
            </label>
            <select
              id="review-payment"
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

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#EEF3F0] pt-4">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="rounded-xl border border-[#E5ECE8] bg-white px-4 py-2.5 text-sm font-semibold text-[#64748B] hover:bg-[#F7F9F7] hover:text-[#172033] disabled:opacity-50"
          >
            {t.review.cancel}
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 rounded-xl bg-[#087F5B] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#064E3B] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>{isSubmitting ? t.review.saving : t.review.confirmSave}</span>
          </button>
        </div>
      </form>
    </section>
  );
}

export default TransactionReviewForm;
