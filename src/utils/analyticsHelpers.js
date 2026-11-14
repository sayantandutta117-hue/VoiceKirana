import { parseSafeNumber, toSafeNumber } from './formatters';

export function normalizeDashboardSummary(raw) {
  const data = raw && typeof raw === 'object' ? raw : {};
  return {
    total_sales: toSafeNumber(data.total_sales, 0),
    total_expenses: toSafeNumber(data.total_expenses, 0),
    net_balance: toSafeNumber(data.net_balance, 0),
    transaction_count: toSafeNumber(data.transaction_count, 0),
    sale_count: toSafeNumber(data.sale_count, 0),
    expense_count: toSafeNumber(data.expense_count, 0),
    recent_transactions: Array.isArray(data.recent_transactions) ? data.recent_transactions : [],
    monthly_overview: Array.isArray(data.monthly_overview)
      ? data.monthly_overview.map((m) => ({
          month: String(m?.month || ''),
          sales: toSafeNumber(m?.sales, 0),
          expenses: toSafeNumber(m?.expenses, 0),
          net_balance: toSafeNumber(m?.net_balance, 0),
          cumulative_net: toSafeNumber(m?.cumulative_net, 0),
        }))
      : [],
    category_expenses: Array.isArray(data.category_expenses)
      ? data.category_expenses.map((c) => ({
          category: String(c?.category || 'Uncategorized'),
          amount: toSafeNumber(c?.amount, 0),
        }))
      : [],
    payment_methods: Array.isArray(data.payment_methods)
      ? data.payment_methods.map((p) => ({
          payment_method: String(p?.payment_method || 'Cash'),
          sales: toSafeNumber(p?.sales, 0),
          expenses: toSafeNumber(p?.expenses, 0),
          total: toSafeNumber(p?.total, 0),
          count: toSafeNumber(p?.count, 0),
        }))
      : [],
    budgets: Array.isArray(data.budgets) ? data.budgets : [],
  };
}

/**
 * Compute real percentage change ONLY when two consecutive historical periods exist and prior > 0.
 * Returns null when historical comparison is not supported by persisted data.
 */
export function computeRealMonthDelta(monthlySeries, key) {
  if (!Array.isArray(monthlySeries) || monthlySeries.length < 2) return null;
  const prev = parseSafeNumber(monthlySeries[monthlySeries.length - 2]?.[key]);
  const curr = parseSafeNumber(monthlySeries[monthlySeries.length - 1]?.[key]);
  if (prev === null || curr === null || prev <= 0) return null;
  const deltaPct = ((curr - prev) / prev) * 100;
  return Number.isFinite(deltaPct) ? deltaPct : null;
}

/**
 * Group persisted transactions into chronological daily points for Business Performance chart.
 */
export function buildDailyPerformanceSeries(transactions = []) {
  if (!Array.isArray(transactions) || transactions.length === 0) return [];
  const buckets = new Map();

  for (const tx of transactions) {
    if (!tx || typeof tx !== 'object') continue;
    const dateKey = typeof tx.transaction_date === 'string' ? tx.transaction_date : '';
    if (!dateKey) continue;
    const amt = toSafeNumber(tx.amount, 0);
    if (amt <= 0) continue;

    if (!buckets.has(dateKey)) {
      buckets.set(dateKey, { date: dateKey, sales: 0, expenses: 0 });
    }
    const entry = buckets.get(dateKey);
    if (tx.transaction_type === 'sale') {
      entry.sales += amt;
    } else if (tx.transaction_type === 'expense') {
      entry.expenses += amt;
    }
  }

  return Array.from(buckets.values()).sort((a, b) => a.date.localeCompare(b.date));
}
