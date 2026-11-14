import React from 'react';
import { TrendingDown, TrendingUp } from 'lucide-react';
import { formatSafePercentage, toSafeNumber } from '../utils/formatters';

function Sparkline({ points = [], stroke = '#087F5B' }) {
  if (!Array.isArray(points) || points.length < 2) return null;
  const clean = points.map((p) => toSafeNumber(p, 0));
  const min = Math.min(...clean);
  const max = Math.max(...clean);
  const span = max - min || 1;
  const width = 96;
  const height = 28;

  const coords = clean.map((val, idx) => {
    const x = (idx / (clean.length - 1)) * width;
    const y = height - ((val - min) / span) * (height - 4) - 2;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="shrink-0 overflow-visible"
      aria-hidden="true"
    >
      <polyline
        fill="none"
        stroke={stroke}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={coords.join(' ')}
      />
    </svg>
  );
}

export function SummaryCard({
  title,
  value,
  icon: Icon,
  tone = 'neutral', // emerald | coral | navy | neutral
  deltaPct = null,
  deltaLabel = '',
  subtitle = '',
  sparklinePoints = [],
  loading = false,
}) {
  const toneStyles = {
    emerald: {
      iconBg: 'bg-[#D1FAE5]/70 text-[#087F5B]',
      valueColor: 'text-[#059669]',
      sparkStroke: '#059669',
      accentBg: 'bg-gradient-to-br from-white via-white to-[#F0FAF5]',
    },
    coral: {
      iconBg: 'bg-[#FEE2E2]/70 text-[#E05252]',
      valueColor: 'text-[#E05252]',
      sparkStroke: '#E05252',
      accentBg: 'bg-white',
    },
    navy: {
      iconBg: 'bg-[#E2E8F0]/70 text-[#172033]',
      valueColor: 'text-[#172033]',
      sparkStroke: '#087F5B',
      accentBg: 'bg-white',
    },
    neutral: {
      iconBg: 'bg-[#F1F5F9] text-[#64748B]',
      valueColor: 'text-[#172033]',
      sparkStroke: '#64748B',
      accentBg: 'bg-white',
    },
  };

  const styles = toneStyles[tone] || toneStyles.neutral;
  const hasRealDelta = typeof deltaPct === 'number' && Number.isFinite(deltaPct);

  return (
    <div
      className={`vk-card vk-card-interactive rounded-2xl p-5 ${styles.accentBg}`}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-semibold tracking-wide text-[#64748B]">
          {title}
        </span>
        {Icon ? (
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${styles.iconBg}`}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
          </div>
        ) : null}
      </div>

      {loading ? (
        <div className="mt-4 space-y-2">
          <div className="h-8 w-32 animate-pulse rounded-lg bg-slate-100" />
          <div className="h-4 w-24 animate-pulse rounded bg-slate-100" />
        </div>
      ) : (
        <>
          <div className="mt-3 flex items-end justify-between gap-2">
            <p
              className={`font-mono text-2xl font-bold tracking-tight tabular-nums ${styles.valueColor}`}
            >
              {value}
            </p>
            <Sparkline points={sparklinePoints} stroke={styles.sparkStroke} />
          </div>

          <div className="mt-3 flex min-h-[20px] items-center gap-1.5 text-xs">
            {hasRealDelta ? (
              <span
                className={`inline-flex items-center gap-1 font-semibold tabular-nums ${
                  deltaPct >= 0 ? 'text-[#059669]' : 'text-[#E05252]'
                }`}
              >
                {deltaPct >= 0 ? (
                  <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  {deltaPct >= 0 ? '+' : ''}
                  {formatSafePercentage(deltaPct)}
                </span>
                {deltaLabel ? (
                  <span className="font-normal text-[#64748B]">{deltaLabel}</span>
                ) : null}
              </span>
            ) : subtitle ? (
              <span className="text-[#64748B]">{subtitle}</span>
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}

export default SummaryCard;
