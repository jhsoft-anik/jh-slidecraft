import { useId } from 'react';
import { cn } from '@/lib/cn';

export function LogoMark({
  className,
  size = 32,
  withGlass = true,
}: {
  className?: string;
  size?: number;
  withGlass?: boolean;
}) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const gradient = `jh-grad-${uid}`;
  const glass = `jh-glass-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      className={cn('shrink-0', className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradient} x1="8" y1="6" x2="40" y2="42" gradientUnits="userSpaceOnUse">
          <stop stopColor="#A7F3D0" />
          <stop offset="0.52" stopColor="#C7D2FE" />
          <stop offset="1" stopColor="#FBCFE8" />
        </linearGradient>
        <linearGradient id={glass} x1="8" y1="4" x2="38" y2="44" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFFFFF" stopOpacity="0.96" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0.55" />
        </linearGradient>
      </defs>
      {withGlass ? (
        <rect
          x="1.25"
          y="1.25"
          width="45.5"
          height="45.5"
          rx="14.5"
          fill={`url(#${glass})`}
          stroke="white"
          strokeWidth="1.5"
        />
      ) : null}
      <g>
        <rect
          x="12"
          y="11"
          width="22"
          height="15"
          rx="3.2"
          transform="rotate(-7 23 18.5)"
          fill={`url(#${gradient})`}
          opacity="0.62"
        />
        <rect
          x="13"
          y="15.5"
          width="22"
          height="15"
          rx="3.2"
          transform="rotate(3.5 24 23)"
          fill="white"
          stroke={`url(#${gradient})`}
          strokeWidth="1.2"
        />
        <rect
          x="13"
          y="20"
          width="22"
          height="15.5"
          rx="3.2"
          fill="white"
          stroke="#0F172A"
          strokeOpacity="0.16"
          strokeWidth="1"
        />
        <path d="M17.5 26.2h7.2" stroke="#0F172A" strokeOpacity="0.42" strokeWidth="1.4" strokeLinecap="round" />
        <path d="M17.5 29.6h10.4" stroke="#0F172A" strokeOpacity="0.24" strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="32.2" cy="32.4" r="4.6" fill={`url(#${gradient})`} stroke="white" strokeWidth="1.1" />
        <path
          d="m30.5 32.4 1.2 1.2 2.1-2.3"
          stroke="#0F172A"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}
