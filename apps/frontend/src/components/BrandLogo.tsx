import React from 'react';

interface BrandLogoProps {
  size?: number;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 28, className = '' }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-label="CreatorFlow Logo"
    >
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="16"
        className="fill-zinc-900 dark:fill-white stroke-zinc-800 dark:stroke-zinc-200"
        strokeWidth="2"
      />
      <path
        d="M22 20.5C22 18.84 23.82 17.83 25.22 18.72L45.22 31.22C46.54 32.04 46.54 33.96 45.22 34.78L25.22 47.28C23.82 48.17 22 47.16 22 45.5V20.5Z"
        className="fill-white dark:fill-zinc-950"
      />
      <path
        d="M15 26.5C17.5 24 21 24 23.5 26.5C26 29 29.5 29 32 26.5"
        className="stroke-zinc-900 dark:stroke-white"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <circle cx="44.5" cy="19.5" r="3.5" className="fill-zinc-300 dark:fill-zinc-700" />
    </svg>
  );
};
