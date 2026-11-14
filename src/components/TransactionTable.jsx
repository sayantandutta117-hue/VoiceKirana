import React from 'react';
import { ArrowDownLeft, ArrowUpRight, Pencil, Trash2 } from 'lucide-react';
import { formatDisplayDate, formatINR } from '../utils/formatters';

export function TransactionTable({
  transactions,
  locale = 'en-IN',
  t,
  isDeleting = false,
  onEdit,
  onDelete,
}) {
  return (
    <div className="hidden overflow-x-auto md:block">
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-[#E5ECE8] bg-[#F7F9F7] text-xs font-semibold text-[#64748B]">
            <th className="px-5 py-3.5">{t.transactions.colDescription}</th>
            <th className="px-4 py-3.5">{t.transactions.colType}</th>
            <th className="px-4 py-3.5">{t.transactions.colCategory}</th>
            <th className="px-4 py-3.5">{t.transactions.colDate}</th>
            <th className="px-4 py-3.5">{t.transactions.colPayment}</th>
            <th className="px-4 py-3.5 text-right">{t.transactions.colAmount}</th>
            <th className="px-5 py-3.5 text-right">{t.transactions.colActions}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#EEF3F0]">
          {transactions.map((tx) => {
            const isSale = tx.transaction_type === 'sale';
            return (
              <tr
                key={tx.id}
                className="transition-colors hover:bg-[#F7F9F7]/80"
              >
                <td className="max-w-xs px-5 py-3.5">
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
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
                    <span className="truncate font-semibold text-[#172033]">
                      {tx.description}
                    </span>
                  </div>
                </td>
                <td className="px-4 py-3.5 whitespace-nowrap">
                  <span
                    className={`font-semibold ${
                      isSale ? 'text-[#059669]' : 'text-[#E05252]'
                    }`}
                  >
                    {isSale ? t.dashboard.salesLabel : t.dashboard.expensesLabel}
                  </span>
                </td>
                <td className="px-4 py-3.5 text-[#64748B] whitespace-nowrap">
                  {tx.category}
                </td>
                <td className="px-4 py-3.5 font-mono text-xs text-[#64748B] tabular-nums whitespace-nowrap">
                  {formatDisplayDate(tx.transaction_date, locale)}
                </td>
                <td className="px-4 py-3.5 text-[#64748B] whitespace-nowrap">
                  {tx.payment_method}
                </td>
                <td
                  className={`px-4 py-3.5 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                    isSale ? 'text-[#059669]' : 'text-[#E05252]'
                  }`}
                >
                  {isSale ? '+' : '-'}
                  {formatINR(tx.amount)}
                </td>
                <td className="px-5 py-3.5 text-right whitespace-nowrap">
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onEdit(tx)}
                      aria-label={`${t.transactions.edit} ${tx.description}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E5ECE8] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#172033] transition-colors hover:bg-[#F7F9F7]"
                    >
                      <Pencil className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
                      <span>{t.transactions.edit}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(tx)}
                      disabled={isDeleting}
                      aria-label={`${t.transactions.delete} ${tx.description}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#FECACA] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#E05252] transition-colors hover:bg-[#FEF2F2] disabled:opacity-40"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t.transactions.delete}</span>
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default TransactionTable;
