import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export function StatusPill({
  icon,
  children,
  tone = 'neutral',
  className,
}: {
  icon?: ReactNode;
  children: ReactNode;
  tone?: 'neutral' | 'mint' | 'iris' | 'amber' | 'rose';
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-[12px] font-semibold tracking-[-0.005em]',
        tone === 'neutral' && 'border-white/90 bg-white/65 text-ink-soft shadow-[0_1px_0_rgba(255,255,255,0.9)_inset]',
        tone === 'mint' && 'border-emerald-200/70 bg-emerald-50/75 text-emerald-800',
        tone === 'iris' && 'border-indigo-200/70 bg-indigo-50/75 text-indigo-800',
        tone === 'amber' && 'border-amber-200/70 bg-amber-50/80 text-amber-800',
        tone === 'rose' && 'border-rose-200/70 bg-rose-50/80 text-rose-800',
        className,
      )}
    >
      {icon ? (
        <span className="shrink-0" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      {children}
    </span>
  );
}
