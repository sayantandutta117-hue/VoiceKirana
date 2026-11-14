import React, { useEffect, useRef, useState } from 'react';
import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  DoughnutController,
  Filler,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import ErrorBoundary from './ErrorBoundary';

Chart.register(
  BarController,
  BarElement,
  LineController,
  LineElement,
  PointElement,
  DoughnutController,
  ArcElement,
  CategoryScale,
  LinearScale,
  Filler,
  Tooltip,
  Legend
);

function InnerChart({ type, data, options, centerLabel, centerValue }) {
  const canvasRef = useRef(null);
  const chartInstanceRef = useRef(null);
  const [chartError, setChartError] = useState(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    if (chartInstanceRef.current) {
      chartInstanceRef.current.destroy();
      chartInstanceRef.current = null;
    }

    try {
      setChartError(null);
      chartInstanceRef.current = new Chart(canvas, {
        type,
        data,
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: {
            duration: 450,
          },
          plugins: {
            legend: {
              position: 'bottom',
              labels: {
                usePointStyle: true,
                boxWidth: 8,
                padding: 16,
                color: '#64748B',
                font: {
                  family: 'Manrope, system-ui, sans-serif',
                  size: 12,
                  weight: '600',
                },
              },
            },
            tooltip: {
              backgroundColor: '#172033',
              titleColor: '#FFFFFF',
              bodyColor: '#E2E8F0',
              padding: 10,
              cornerRadius: 10,
            },
            ...(options?.plugins || {}),
          },
          ...options,
        },
      });
    } catch (err) {
      setChartError(err?.message || 'Chart render error');
    }

    return () => {
      if (chartInstanceRef.current) {
        chartInstanceRef.current.destroy();
        chartInstanceRef.current = null;
      }
    };
  }, [type, data, options]);

  if (chartError) {
    return (
      <div className="flex h-64 items-center justify-center rounded-xl bg-[#F7F9F7] px-4 text-sm text-[#E05252]">
        {chartError}
      </div>
    );
  }

  return (
    <div className="relative h-64 w-full">
      <canvas ref={canvasRef} />
      {type === 'doughnut' && centerValue ? (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pb-8 text-center">
          {centerLabel ? (
            <span className="text-[11px] font-semibold text-[#64748B]">{centerLabel}</span>
          ) : null}
          <span className="mt-0.5 font-mono text-base font-bold text-[#172033] tabular-nums">
            {centerValue}
          </span>
        </div>
      ) : null}
    </div>
  );
}

export function ChartCard({
  title,
  subtitle,
  headerAction,
  type,
  data,
  options,
  hasData,
  emptyMessage,
  errorLabel,
  centerLabel,
  centerValue,
  footerContent,
}) {
  return (
    <section className="vk-card rounded-2xl p-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-base font-bold text-[#172033]">{title}</h3>
          {subtitle ? <p className="mt-0.5 text-xs text-[#64748B]">{subtitle}</p> : null}
        </div>
        {headerAction ? <div className="shrink-0">{headerAction}</div> : null}
      </div>

      {!hasData ? (
        <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-[#D6E2DC] bg-[#F7F9F7]/70 px-6 text-center text-sm text-[#64748B]">
          {emptyMessage}
        </div>
      ) : (
        <ErrorBoundary title={errorLabel || 'Unable to render chart'} hint={emptyMessage}>
          <InnerChart
            type={type}
            data={data}
            options={options}
            centerLabel={centerLabel}
            centerValue={centerValue}
          />
        </ErrorBoundary>
      )}

      {footerContent ? <div className="mt-4 border-t border-[#EEF3F0] pt-4">{footerContent}</div> : null}
    </section>
  );
}

export default ChartCard;
