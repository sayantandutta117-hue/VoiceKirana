import React from 'react';
import { AlertTriangle, CheckCircle2, Pencil, Trash2 } from 'lucide-react';
import {
  formatDisplayDate,
  formatINR,
  formatSafePercentage,
  toSafeNumber,
} from '../utils/formatters';

export function BudgetCard({ budget, locale = 'en-IN', t, onEdit, onDelete }) {
  const pct = toSafeNumber(budget.usage_percentage, 0);
  const clampedPct = Math.min(Math.max(pct, 0), 100);
  const remaining = toSafeNumber(budget.remaining_amount, 0);
  const isOver = budget.status === 'over';
  const isNearing = budget.status === 'nearing';

  const statusLabel = isOver
    ? t.budget.statusOver
    : isNearing
    ? t.budget.statusNearing
    : t.budget.statusNormal;

  const statusStyle = isOver
    ? 'text-[#E05252]'
    : isNearing
    ? 'text-[#D97706]'
    : 'text-[#059669]';

  const barStyle = isOver
    ? 'bg-[#E05252]'
    : isNearing
    ? 'bg-[#D97706]'
    : 'bg-[#087F5B]';

  return (
    <section className="vk-card vk-card-interactive rounded-2xl p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate font-display text-base font-bold text-[#172033]">
            {budget.category}
          </h2>
          <p className="mt-0.5 text-xs text-[#64748B]">
            <span>{t.budget.periods[budget.period] || budget.period}</span>
            <span aria-hidden="true"> · </span>
            <span className="tabular-nums">
              {formatDisplayDate(budget.start_date, locale)} –{' '}
              {formatDisplayDate(budget.end_date, locale)}
            </span>
          </p>
        </div>

        {(onEdit || onDelete) ? (
          <div className="flex shrink-0 items-center gap-1.5">
            {onEdit ? (
              <button
                type="button"
                onClick={() => onEdit(budget)}
                aria-label={`${t.transactions.edit} ${budget.category}`}
                className="rounded-lg border border-[#E5ECE8] p-2 text-[#64748B] transition-colors hover:bg-[#F7F9F7] hover:text-[#172033]"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            ) : null}
            {onDelete ? (
              <button
                type="button"
                onClick={() => onDelete(budget)}
                aria-label={`${t.transactions.delete} ${budget.category}`}
                className="rounded-lg border border-[#FECACA] p-2 text-[#E05252] transition-colors hover:bg-[#FEF2F2]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between text-xs">
          <span className={`inline-flex items-center gap-1.5 font-semibold ${statusStyle}`}>
            {isOver || isNearing ? (
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{statusLabel}</span>
          </span>
          <span className="font-mono font-semibold text-[#172033] tabular-nums">
            {formatSafePercentage(pct)}
          </span>
        </div>

        <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#EEF3F0]">
          <div
            className={`h-full rounded-full transition-all duration-500 ease-out ${barStyle}`}
            style={{ width: `${clampedPct}%` }}
          />
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2 border-t border-[#EEF3F0] pt-3.5 text-xs">
        <div>
          <span className="text-[#64748B]">{t.budget.actualSpent}</span>
          <p className="mt-0.5 font-mono font-semibold text-[#172033] tabular-nums">
            {formatINR(budget.actual_spent)}
          </p>
        </div>
        <div>
          <span className="text-[#64748B]">{t.budget.limitAmount}</span>
          <p className="mt-0.5 font-mono font-semibold text-[#172033] tabular-nums">
            {formatINR(budget.amount)}
          </p>
        </div>
        <div>
          <span className="text-[#64748B]">{t.budget.remaining}</span>
          <p
            className={`mt-0.5 font-mono font-semibold tabular-nums ${
              remaining < 0 ? 'text-[#E05252]' : 'text-[#059669]'
            }`}
          >
            {formatINR(remaining)}
          </p>
        </div>
      </div>
    </section>
  );
}

export default BudgetCard;
