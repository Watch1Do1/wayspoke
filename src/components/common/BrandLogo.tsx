import { BRAND_NAME } from '../../config/brand';
import wayspokeShield from '../../assets/wayspoke-shield.png';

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
    sm: 'w-9 h-9',
    md: 'w-11 h-11',
    lg: 'w-14 h-14',
  }[size];

  const textSize = {
    sm: 'text-lg',
    md: 'text-[22px]',
    lg: 'text-2xl',
  }[size];

  const wordmarkColor = tone === 'light' ? 'text-[#F6F3EC]' : 'text-[#222629]';
  const taglineColor = tone === 'light' ? 'text-[#C8C2B6]' : 'text-[#625D55]';

  const shield = (
    <img
      src={wayspokeShield}
      alt=""
      draggable={false}
      className={`${iconSize} object-contain object-center shrink-0 select-none`}
    />
  );

  if (variant === 'icon') {
    return (
      <span className={`inline-flex items-center justify-center ${className}`} role="img" aria-label={BRAND_NAME}>
        {shield}
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      {shield}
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
