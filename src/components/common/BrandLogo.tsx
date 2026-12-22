import { BRAND_NAME } from '../../config/brand';

const SHIELD_OUTER =
  'M24 2.2C31.4 2.2 42.6 5.4 44.4 8.6C45.4 10.4 45.6 13.2 45.6 16.4V28.6C45.6 40.2 37.4 49.4 24 53.8C10.6 49.4 2.4 40.2 2.4 28.6V16.4C2.4 13.2 2.6 10.4 3.6 8.6C5.4 5.4 16.6 2.2 24 2.2Z';

const SHIELD_INNER =
  'M24 5.6C30.2 5.6 39.4 8.2 40.8 10.8C41.6 12.2 41.8 14.4 41.8 17V28.4C41.8 38.2 35.1 45.8 24 49.6C12.9 45.8 6.2 38.2 6.2 28.4V17C6.2 14.4 6.4 12.2 7.2 10.8C8.6 8.2 17.8 5.6 24 5.6Z';

function MilepostShield({
  className,
  rimColor,
}: {
  className?: string;
  rimColor: string;
}) {
  return (
    <svg
      viewBox="0 0 48 56"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Tarmac Charcoal milepost shield silhouette */}
      <path d={SHIELD_OUTER} fill="#222629" stroke={rimColor} strokeWidth="1.4" strokeLinejoin="round" />
      {/* Trailhead Pine inner field with a thin Road-Line Gold rim */}
      <path d={SHIELD_INNER} fill="#1F4E3D" stroke="#E09F3E" strokeWidth="1.15" strokeLinejoin="round" />
      {/* Bold Road-Line Gold S-curve — reads as a road even at 24px */}
      <path
        d="M24.2 23.6C19.4 25.8 15.8 28.2 16.8 32.2C17.9 36.2 31 35.8 30.2 40.6C29.6 44 25.6 46.4 23.6 48.1"
        stroke="#E09F3E"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Minimalist wheel-spoke emblem */}
      <g transform="translate(24 14.8)" stroke="#E09F3E" strokeWidth="1.65" strokeLinecap="round">
        <circle cx="0" cy="0" r="5.35" fill="none" strokeWidth="1.5" />
        <line x1="0" y1="-5.35" x2="0" y2="5.35" />
        <line x1="-5.35" y1="0" x2="5.35" y2="0" />
        <line x1="-3.78" y1="-3.78" x2="3.78" y2="3.78" />
        <line x1="3.78" y1="-3.78" x2="-3.78" y2="3.78" />
        <circle cx="0" cy="0" r="1.6" fill="#E09F3E" stroke="none" />
      </g>
    </svg>
  );
}

export function BrandLogo({
  variant = 'lockup',
  tone = 'dark',
  size = 'md',
  className = '',
  showTagline = false,
  tagline,
}: {
  variant?: 'icon' | 'lockup';
  /** 'dark' for light surfaces (dark wordmark); 'light' for dark tarmac surfaces (limestone wordmark) */
  tone?: 'dark' | 'light';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  showTagline?: boolean;
  tagline?: string;
}) {
  const iconSize = {
    sm: 'w-7 h-7',
    md: 'w-9 h-9',
    lg: 'w-11 h-11',
  }[size];

  const textSize = {
    sm: 'text-lg',
    md: 'text-[22px]',
    lg: 'text-2xl',
  }[size];

  const wordmarkColor = tone === 'light' ? 'text-[#F6F3EC]' : 'text-[#222629]';
  const taglineColor = tone === 'light' ? 'text-[#C8C2B6]' : 'text-[#625D55]';
  const rimColor = tone === 'light' ? '#F6F3EC' : '#1A1D1F';

  const shieldSvg = <MilepostShield className={`${iconSize} shrink-0`} rimColor={rimColor} />;

  if (variant === 'icon') {
    return (
      <span className={`inline-flex items-center justify-center ${className}`} role="img" aria-label={BRAND_NAME}>
        {shieldSvg}
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      {shieldSvg}
      <span className="min-w-0 flex flex-col">
        <span
          className={`font-display ${textSize} font-semibold tracking-tight leading-none whitespace-nowrap ${wordmarkColor}`}
        >
          {BRAND_NAME}
        </span>
        {showTagline && tagline && (
          <span className={`text-[11px] leading-snug mt-1 ${taglineColor}`}>
            {tagline}
          </span>
        )}
      </span>
    </span>
  );
}
