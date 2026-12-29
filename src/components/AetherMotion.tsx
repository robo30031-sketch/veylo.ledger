import React, { useRef, useState } from 'react';
import { TwinPathMark } from './TwinPathMark';

interface AetherBrandMarkProps {
  accent?: 'personal' | 'business' | 'neutral';
  compact?: boolean;
  subtitle?: string;
  monochrome?: boolean;
}

export const AetherBrandMark: React.FC<AetherBrandMarkProps> = ({
  accent = 'personal',
  compact = false,
  subtitle,
  monochrome = false,
}) => (
  <TwinPathMark
    variant={monochrome ? 'monochrome' : compact ? 'symbol' : 'horizontal'}
    accent={accent}
    size={compact ? 28 : 32}
    subtitle={subtitle}
  />
);

interface MagneticButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  strength?: number;
}

export const MagneticButton: React.FC<MagneticButtonProps> = ({
  strength = 4,
  className = '',
  onMouseMove,
  onMouseLeave,
  style,
  children,
  ...rest
}) => {
  const ref = useRef<HTMLButtonElement>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const handleMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (ref.current && !rest.disabled) {
      const rect = ref.current.getBoundingClientRect();
      const relX = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
      const relY = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
      setOffset({
        x: Math.max(-1, Math.min(1, relX)) * strength,
        y: Math.max(-1, Math.min(1, relY)) * strength,
      });
    }
    onMouseMove?.(e);
  };

  const handleLeave = (e: React.MouseEvent<HTMLButtonElement>) => {
    setOffset({ x: 0, y: 0 });
    onMouseLeave?.(e);
  };

  return (
    <button
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={{
        transform: offset.x || offset.y ? `translate3d(${offset.x}px, ${offset.y}px, 0)` : undefined,
        ...style,
      }}
      className={`aether-press ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
};

export const AetherAwaken: React.FC<{
  delay?: 0 | 1 | 2;
  className?: string;
  children: React.ReactNode;
}> = ({ delay = 0, className = '', children }) => {
  const cls =
    delay === 2 ? 'aether-awaken-delay-2' : delay === 1 ? 'aether-awaken-delay-1' : 'aether-awaken';
  return <div className={`${cls} ${className}`}>{children}</div>;
};
