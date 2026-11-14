import React from 'react';

const SIZE_MAP = {
  xs: { icon: 'h-7 w-7', title: 'text-base', tagline: 'text-[10px]', gap: 'gap-2' },
  sm: { icon: 'h-9 w-9', title: 'text-lg', tagline: 'text-[11px]', gap: 'gap-2.5' },
  md: { icon: 'h-11 w-11', title: 'text-xl', tagline: 'text-xs', gap: 'gap-3' },
  lg: { icon: 'h-16 w-16', title: 'text-3xl sm:text-4xl', tagline: 'text-sm', gap: 'gap-4' },
};

export function VoiceKiranaMark({ theme = 'light', className = 'h-10 w-10' }) {
  const isDark = theme === 'dark';
  const primary = isDark ? '#FFFFFF' : '#087F5B';
  const deep = isDark ? '#D1FAE5' : '#064E3B';
  const ledgerStroke = isDark ? '#064E3B' : '#FFFFFF';
  const waveAccent = isDark ? '#6EE7B7' : '#059669';

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="VoiceKirana brand symbol"
    >
      {/* Minimal Shop Awning Canopy */}
      <path
        d="M16 15.5C16 11.91 18.91 9 22.5 9H41.5C45.09 9 48 11.91 48 15.5V17.5H16V15.5Z"
        fill={deep}
      />
      <path
        d="M22.5 9L21 17.5M32 9V17.5M41.5 9L43 17.5"
        stroke={isDark ? '#064E3B' : '#FFFFFF'}
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Modern Microphone Capsule with Integrated Khata Ledger Lines */}
      <rect x="22" y="19.5" width="20" height="23.5" rx="10" fill={primary} />
      <path
        d="M27.5 26H36.5M27.5 31.25H36.5M27.5 36.5H33.5"
        stroke={ledgerStroke}
        strokeWidth="2.3"
        strokeLinecap="round"
      />

      {/* Geometric Microphone Stand & Cradle */}
      <path
        d="M17.5 33.5C17.5 41.508 23.992 48 32 48C40.008 48 46.5 41.508 46.5 33.5"
        stroke={deep}
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M32 48V55M23.5 55H40.5"
        stroke={deep}
        strokeWidth="3.2"
        strokeLinecap="round"
      />

      {/* Symmetrical Voice Sound Waves */}
      <path d="M6.5 28.5V36.5" stroke={primary} strokeWidth="3" strokeLinecap="round" />
      <path d="M11.75 23.5V41.5" stroke={waveAccent} strokeWidth="3" strokeLinecap="round" />
      <path d="M52.25 23.5V41.5" stroke={waveAccent} strokeWidth="3" strokeLinecap="round" />
      <path d="M57.5 28.5V36.5" stroke={primary} strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function VoiceKiranaLogo({
  variant = 'full',
  theme = 'light',
  size = 'md',
  showTagline = false,
  tagline = 'Your Shop. Your Voice. Your Digital Khata.',
  className = '',
}) {
  const scale = SIZE_MAP[size] || SIZE_MAP.md;
  const isDark = theme === 'dark';

  if (variant === 'symbol') {
    return <VoiceKiranaMark theme={theme} className={`${scale.icon} shrink-0 ${className}`} />;
  }

  return (
    <div className={`inline-flex items-center ${scale.gap} ${className}`}>
      <VoiceKiranaMark theme={theme} className={`${scale.icon} shrink-0`} />
      <div className="min-w-0">
        <span
          className={`block font-display font-extrabold tracking-tight leading-none whitespace-nowrap ${scale.title} ${
            isDark ? 'text-white' : 'text-[#172033]'
          }`}
        >
          Voice<span className={isDark ? 'text-[#D1FAE5]' : 'text-[#087F5B]'}>Kirana</span>
        </span>
        {showTagline ? (
          <span
            className={`mt-1 block font-medium leading-snug ${scale.tagline} ${
              isDark ? 'text-[#D1FAE5]/90' : 'text-[#64748B]'
            }`}
          >
            {tagline}
          </span>
        ) : null}
      </div>
    </div>
  );
}

export default VoiceKiranaLogo;
