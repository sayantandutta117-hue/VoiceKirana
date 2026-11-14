import React from 'react';
import { ArrowDownLeft, ArrowUpRight, Pencil, Trash2 } from 'lucide-react';
import { formatDisplayDate, formatINR } from '../utils/formatters';

export function TransactionCardList({
  transactions,
  locale = 'en-IN',
  t,
  isDeleting = false,
  onEdit,
  onDelete,
}) {
  return (
    <div className="divide-y divide-[#EEF3F0] md:hidden">
      {transactions.map((tx) => {
        const isSale = tx.transaction_type === 'sale';
        return (
          <article key={tx.id} className="p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-3">
                <div
                  className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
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
                  <p className="truncate font-semibold text-[#172033]">{tx.description}</p>
                  <p className="mt-0.5 text-xs text-[#64748B]">
                    <span className={isSale ? 'font-semibold text-[#059669]' : 'font-semibold text-[#E05252]'}>
                      {isSale ? t.dashboard.salesLabel : t.dashboard.expensesLabel}
                    </span>
                    <span aria-hidden="true"> · </span>
                    <span>{tx.category}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{tx.payment_method}</span>
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-[#64748B] tabular-nums">
                    {formatDisplayDate(tx.transaction_date, locale)}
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
            </div>

            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => onEdit(tx)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E5ECE8] px-3 py-1.5 text-xs font-semibold text-[#172033]"
              >
                <Pencil className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
                <span>{t.transactions.edit}</span>
              </button>
              <button
                type="button"
                onClick={() => onDelete(tx)}
                disabled={isDeleting}
                className="inline-flex items-center gap-1 rounded-lg border border-[#FECACA] px-3 py-1.5 text-xs font-semibold text-[#E05252] disabled:opacity-40"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.transactions.delete}</span>
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}

export default TransactionCardList;
