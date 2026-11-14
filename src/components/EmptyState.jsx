import React from 'react';

export function EmptyState({ icon: Icon, title, description, actionLabel, onAction }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D6E2DC] bg-[#F7F9F7]/70 px-6 py-12 text-center">
      {Icon ? (
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#D1FAE5]/60 text-[#087F5B]">
          <Icon className="h-6 w-6" aria-hidden="true" />
        </div>
      ) : null}
      <p className="font-display text-base font-semibold text-[#172033]">{title}</p>
      {description ? (
        <p className="mt-1 max-w-md text-sm text-[#64748B]">{description}</p>
      ) : null}
      {actionLabel && typeof onAction === 'function' ? (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#087F5B] px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#064E3B]"
        >
          <span>{actionLabel}</span>
        </button>
      ) : null}
    </div>
  );
}

export default EmptyState;
