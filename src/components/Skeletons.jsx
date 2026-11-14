import React from 'react';

export function CardGridSkeleton({ count = 4 }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-busy="true">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="vk-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <div className="h-4 w-24 animate-pulse rounded bg-slate-100" />
            <div className="h-9 w-9 animate-pulse rounded-xl bg-slate-100" />
          </div>
          <div className="mt-4 h-8 w-36 animate-pulse rounded-lg bg-slate-100" />
          <div className="mt-3 h-3.5 w-28 animate-pulse rounded bg-slate-100" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 5 }) {
  return (
    <div className="divide-y divide-[#EEF3F0] p-4" aria-busy="true">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="flex items-center justify-between gap-4 py-3.5">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 animate-pulse rounded-xl bg-slate-100" />
            <div className="space-y-1.5">
              <div className="h-4 w-44 animate-pulse rounded bg-slate-100" />
              <div className="h-3 w-28 animate-pulse rounded bg-slate-100" />
            </div>
          </div>
          <div className="h-4 w-24 animate-pulse rounded bg-slate-100" />
        </div>
      ))}
    </div>
  );
}
