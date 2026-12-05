import React from 'react';
import { cn } from '@/lib/utils';

interface BrandLogoProps {
  className?: string;
  invert?: boolean;
  showText?: boolean;
}

export function BrandLogo({
  className,
  invert = false,
  showText = true,
}: BrandLogoProps) {
  return (
    <span className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <svg
        width="28"
        height="28"
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="28"
          height="28"
          rx="7"
          fill={invert ? '#14B8A6' : '#0B1733'}
        />
        <path
          d="M8 7.5C8 6.67157 8.67157 6 9.5 6H15.5L20 10.5V20.5C20 21.3284 19.3284 22 18.5 22H9.5C8.67157 22 8 21.3284 8 20.5V7.5Z"
          stroke="#FFFFFF"
          strokeWidth="1.6"
        />
        <path
          d="M15 6V11H20"
          stroke="#14B8A6"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M11 16L13 18L17.2 13.8"
          stroke={invert ? '#0B1733' : '#14B8A6'}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {showText && (
        <span
          className={cn(
            'font-bold tracking-tight text-lg leading-none',
            invert ? 'text-white' : 'text-[#0B1733]'
          )}
        >
          Brief<span className="text-[#0D9488]">Ready</span>
        </span>
      )}
    </span>
  );
}
