import React from 'react';
import { STAMP_META_MAP, type StampGrade } from '../utils/stampLedger';

export interface HankoStampProps {
  readonly stamp: StampGrade;
  readonly tiltDeg?: number;
  readonly size?: 'sm' | 'md';
  readonly animateDrop?: boolean;
  readonly className?: string;
}

const STAMP_STYLE_MAP: Readonly<Record<StampGrade, string>> = {
  perfect:
    'border-warning text-warning dark:border-dark-warning dark:text-dark-warning bg-warning-container/70 dark:bg-dark-warning-container/75',
  excellent:
    'border-success text-success dark:border-dark-success dark:text-dark-success bg-success-container/70 dark:bg-dark-success-container/75',
  diligent:
    'border-primary text-primary dark:border-dark-success/80 dark:text-dark-success bg-primary-container/70 dark:bg-dark-primary-container/80',
  practiced:
    'border-on-surface-variant/50 text-on-surface-variant dark:border-dark-on-surface-variant/60 dark:text-dark-on-surface-variant bg-surface-muted/45 dark:bg-dark-surface-muted/65',
  empty:
    'border-dashed border-surface-border dark:border-dark-surface-border text-on-surface-variant/35 dark:text-dark-on-surface-variant/35 bg-transparent',
};

export const HankoStamp: React.FC<HankoStampProps> = ({
  stamp,
  tiltDeg = 0,
  size = 'md',
  animateDrop = false,
  className = '',
}) => {
  const meta = STAMP_META_MAP[stamp];
  const dimensions =
    size === 'sm'
      ? 'h-7 w-7 text-[13px]'
      : 'h-8 w-8 text-base sm:h-10 sm:w-10 sm:text-lg md:h-11 md:w-11 md:text-xl';

  if (stamp === 'empty') {
    return (
      <span
        aria-hidden="true"
        className={`relative inline-flex shrink-0 items-center justify-center rounded-sm border ${dimensions} ${STAMP_STYLE_MAP.empty} ${className}`}
      >
        <svg
          viewBox="0 0 32 32"
          className="h-3/4 w-3/4 opacity-40"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M11 16h10"
            stroke="currentColor"
            strokeWidth="1.25"
            strokeLinecap="square"
          />
        </svg>
      </span>
    );
  }

  const stampStyle = {
    '--stamp-rot': `${tiltDeg}deg`,
    transform: `rotate(${tiltDeg}deg)`,
  } as React.CSSProperties;

  return (
    <span
      aria-hidden="true"
      style={stampStyle}
      className={`hanko-stamp-print relative inline-flex shrink-0 items-center justify-center rounded-[3px] border-[1.5px] ${dimensions} ${STAMP_STYLE_MAP[stamp]} ${
        animateDrop ? 'animate-stamp-drop' : ''
      } ${className}`}
    >
      {/* Pure-line inner hanko frame SVG */}
      <svg
        viewBox="0 0 40 40"
        className="pointer-events-none absolute inset-0 h-full w-full"
        fill="none"
        aria-hidden="true"
      >
        <rect
          x="3"
          y="3"
          width="34"
          height="34"
          rx="1.5"
          stroke="currentColor"
          strokeWidth="0.9"
          strokeOpacity="0.45"
        />
      </svg>
      <span className="relative z-10 font-serif font-black leading-none select-none">
        {meta.glyph}
      </span>
    </span>
  );
};

export default HankoStamp;
