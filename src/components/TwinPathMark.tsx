import React, { useId } from 'react';

export type TwinPathVariant = 'symbol' | 'horizontal' | 'monochrome';

interface TwinPathMarkProps {
  variant?: TwinPathVariant;
  accent?: 'personal' | 'business' | 'neutral';
  size?: number;
  subtitle?: string;
  className?: string;
  animate?: boolean;
}

/**
 * THE TWIN-PATH MARK — Proprietary brand symbol for VELYO.LEDGER.
 * Two independent flowing geometric paths represent Personal and Business
 * financial lives. They never intersect or merge; their negative space
 * forms an abstract V anchored above a split ledger precision rule.
 */
export const TwinPathMark: React.FC<TwinPathMarkProps> = ({
  variant = 'horizontal',
  accent = 'neutral',
  size = 32,
  subtitle,
  className = '',
  animate = false,
}) => {
  const uid = useId().replace(/:/g, '');
  const leftGradId = `tp-left-${uid}`;
  const rightGradId = `tp-right-${uid}`;

  const isMono = variant === 'monochrome';

  // Electric cobalt + restrained violet (left/personal) and emerald (right/business)
  const leftStart = '#3B6EFF';
  const leftEnd = '#7C5CFF';
  const rightStart = accent === 'personal' ? '#4D7CFF' : '#18D39E';
  const rightEnd = '#3B6EFF';
  const dotAccent = accent === 'business' ? '#18D39E' : '#4D7CFF';

  const symbolSvg = (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      {!isMono && (
        <defs>
          <linearGradient id={leftGradId} x1="4" y1="6" x2="18" y2="28" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={leftStart} />
            <stop offset="100%" stopColor={leftEnd} />
          </linearGradient>
          <linearGradient id={rightGradId} x1="36" y1="6" x2="22" y2="28" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={rightStart} />
            <stop offset="100%" stopColor={rightEnd} />
          </linearGradient>
        </defs>
      )}

      {/* Left independent path (Personal) — inner edge forms left side of negative-space V */}
      <path
        d="M5 7H12.4C13.5 7 14.4 7.7 14.8 8.7L18.4 20.6C18.9 22.3 18.6 24.4 17.6 26.2L16.3 28.4H11.6L6.6 15.2C5.5 12.4 5 9.7 5 7Z"
        fill={isMono ? 'currentColor' : `url(#${leftGradId})`}
        className={animate ? 'aether-mark-fade' : undefined}
      />

      {/* Right independent path (Business) — inner edge forms right side of negative-space V */}
      <path
        d="M35 7H27.6C26.5 7 25.6 7.7 25.2 8.7L21.6 20.6C21.1 22.3 21.4 24.4 22.4 26.2L23.7 28.4H28.4L33.4 15.2C34.5 12.4 35 9.7 35 7Z"
        fill={isMono ? 'currentColor' : `url(#${rightGradId})`}
        fillOpacity={isMono ? 0.78 : 1}
        className={animate ? 'aether-mark-fade' : undefined}
      />

      {/* Subtle architectural ledger base rule — split cleanly at center */}
      <path
        d="M7 33H17.6"
        stroke={isMono ? 'currentColor' : leftStart}
        strokeOpacity={isMono ? 0.9 : 0.85}
        strokeWidth="2"
        strokeLinecap="square"
      />
      <path
        d="M22.4 33H33"
        stroke={isMono ? 'currentColor' : rightStart}
        strokeOpacity={isMono ? 0.65 : 0.9}
        strokeWidth="2"
        strokeLinecap="square"
      />

      {/* Fine upper datum tick framing the negative-space V */}
      <path
        d="M17.2 7H22.8"
        stroke={isMono ? 'currentColor' : 'currentColor'}
        strokeOpacity={isMono ? 0.3 : 0.25}
        strokeWidth="1.2"
        strokeLinecap="square"
      />
    </svg>
  );

  if (variant === 'symbol') {
    return (
      <span className={`inline-flex items-center justify-center select-none ${className}`}>
        {symbolSvg}
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      {symbolSvg}
      <span className="flex flex-col leading-none text-start">
        <span className="font-sans text-[15px] font-bold tracking-[-0.025em] whitespace-nowrap">
          VELYO
          <span style={isMono ? undefined : { color: dotAccent }}>.</span>
          LEDGER
        </span>
        {subtitle && (
          <span className="mt-0.5 text-[11px] font-normal text-[var(--aether-muted)] whitespace-nowrap">
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
};
