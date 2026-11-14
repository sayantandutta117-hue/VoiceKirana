import { describe, expect, it } from 'vitest';
import {
  buildDailyPerformanceSeries,
  computeRealMonthDelta,
  normalizeDashboardSummary,
} from '../utils/analyticsHelpers';
import {
  formatINR,
  formatSafePercentage,
  getDatePresetBounds,
  getTimeOfDayKey,
  parseSafeNumber,
  toSafeNumber,
} from '../utils/formatters';

describe('formatters and safe numeric normalization', () => {
  it('parses numbers and numeric strings safely without accepting objects', () => {
    expect(parseSafeNumber(500)).toBe(500);
    expect(parseSafeNumber('1,500.50')).toBe(1500.5);
    expect(parseSafeNumber(null)).toBeNull();
    expect(parseSafeNumber(undefined)).toBeNull();
    expect(parseSafeNumber(Number.NaN)).toBeNull();
    expect(parseSafeNumber(Number.POSITIVE_INFINITY)).toBeNull();
    expect(parseSafeNumber({ amount: 100 })).toBeNull();
    expect(parseSafeNumber([100])).toBeNull();
    expect(parseSafeNumber(true)).toBeNull();
    expect(toSafeNumber('bad', 0)).toBe(0);
  });

  it('formats INR currency and safe percentages for invalid/missing values', () => {
    expect(formatINR('125000.00')).toContain('1,25,000.00');
    expect(formatINR(null)).toContain('0.00');
    expect(formatSafePercentage('85.25', 1)).toBe('85.3%');
    expect(formatSafePercentage(undefined)).toBe('0.0%');
    expect(formatSafePercentage({})).toBe('0.0%');
  });

  it('normalizes malformed dashboard payloads cleanly', () => {
    const norm = normalizeDashboardSummary({
      total_sales: '2500.00',
      total_expenses: null,
      net_balance: undefined,
      monthly_overview: [{ month: '2026-11', sales: '100', expenses: 'bad', net_balance: {} }],
    });
    expect(norm.total_sales).toBe(2500);
    expect(norm.total_expenses).toBe(0);
    expect(norm.net_balance).toBe(0);
    expect(norm.monthly_overview[0].sales).toBe(100);
    expect(norm.monthly_overview[0].expenses).toBe(0);
    expect(norm.monthly_overview[0].net_balance).toBe(0);
  });

  it('computes historical month-over-month delta only when valid prior month exists', () => {
    expect(computeRealMonthDelta([], 'sales')).toBeNull();
    expect(computeRealMonthDelta([{ month: '2026-11', sales: 1000 }], 'sales')).toBeNull();
    expect(
      computeRealMonthDelta(
        [
          { month: '2026-10', sales: 0 },
          { month: '2026-11', sales: 500 },
        ],
        'sales'
      )
    ).toBeNull();
    expect(
      computeRealMonthDelta(
        [
          { month: '2026-10', sales: 400 },
          { month: '2026-11', sales: 500 },
        ],
        'sales'
      )
    ).toBeCloseTo(25, 2);
  });

  it('builds chronological daily sales vs expenses series from persisted transactions', () => {
    const series = buildDailyPerformanceSeries([
      { transaction_date: '2026-11-14', transaction_type: 'sale', amount: '300.00' },
      { transaction_date: '2026-11-12', transaction_type: 'expense', amount: '120.00' },
      { transaction_date: '2026-11-14', transaction_type: 'sale', amount: '200.00' },
      { transaction_date: '2026-11-12', transaction_type: 'sale', amount: '450.00' },
    ]);
    expect(series).toEqual([
      { date: '2026-11-12', sales: 450, expenses: 120 },
      { date: '2026-11-14', sales: 500, expenses: 0 },
    ]);
  });

  it('produces valid date preset bounds and time-of-day keys', () => {
    expect(['morning', 'afternoon', 'evening']).toContain(getTimeOfDayKey(9));
    expect(getTimeOfDayKey(9)).toBe('morning');
    expect(getTimeOfDayKey(14)).toBe('afternoon');
    expect(getTimeOfDayKey(20)).toBe('evening');

    const monthBounds = getDatePresetBounds('this_month');
    expect(monthBounds.startDate).toMatch(/^\d{4}-\d{2}-01$/);
    expect(monthBounds.endDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(getDatePresetBounds('all')).toEqual({ startDate: '', endDate: '' });
  });
});
