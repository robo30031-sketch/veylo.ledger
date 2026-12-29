import React from 'react';

interface AetherOrliSymbolProps {
  accent: 'personal' | 'business';
  size?: number;
  active?: boolean;
  className?: string;
}

/**
 * Distinctive abstract geometric symbol for Orli — Aether Intelligence.
 * Uses subtle compositor-only breathing and counter-rotating precision rings.
 */
export const AetherOrliSymbol: React.FC<AetherOrliSymbolProps> = ({
  accent,
  size = 32,
  active = false,
  className = '',
}) => {
  const primary = accent === 'business' ? '#18D39E' : '#4D7CFF';
  const secondary = accent === 'business' ? '#0F766E' : '#8F75FF';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <g className="aether-orbit" style={{ transformOrigin: '20px 20px' }}>
        <circle
          cx="20"
          cy="20"
          r="17"
          stroke={primary}
          strokeOpacity={active ? '0.9' : '0.55'}
          strokeWidth="1.25"
          strokeDasharray="18 10 6 12"
        />
      </g>
      <g className="aether-orbit-rev" style={{ transformOrigin: '20px 20px' }}>
        <polygon
          points="20,7 31,20 20,33 9,20"
          stroke={secondary}
          strokeOpacity={active ? '0.9' : '0.55'}
          strokeWidth="1.1"
          fill="none"
        />
      </g>
      <g className="aether-breathe" style={{ transformOrigin: '20px 20px' }}>
        <polygon
          points="20,13.5 26.5,20 20,26.5 13.5,20"
          fill={primary}
          fillOpacity={active ? '0.95' : '0.82'}
        />
        <circle cx="20" cy="20" r="2.2" fill="#FFFFFF" />
      </g>
    </svg>
  );
};
