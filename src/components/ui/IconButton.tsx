import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  variant?: 'glass' | 'ghost' | 'primary' | 'secondary';
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { className, label, variant = 'glass', type = 'button', children, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex size-11 shrink-0 items-center justify-center rounded-full text-ink-soft transition-[background-color,color,box-shadow,transform] duration-150 ease-out active:scale-95',
        variant === 'glass' &&
          'border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.05)] hover:bg-slate-50 hover:text-ink',
        variant === 'ghost' && 'hover:bg-white/70 hover:text-ink',
        variant === 'primary' && 'border border-ink bg-ink text-white hover:bg-[#1d2a40] disabled:bg-slate-300',
        variant === 'secondary' && 'border border-slate-200 bg-white text-ink-soft hover:bg-slate-50 hover:text-ink disabled:bg-slate-100 disabled:text-slate-400',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
});
