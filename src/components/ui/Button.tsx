import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Spinner } from './Spinner';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'link';
type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  loadingLabel?: string;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
  fullWidth?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-ink text-white shadow-[0_14px_34px_-18px_rgba(15,23,42,0.85)] hover:bg-[#1d2a40] disabled:bg-slate-300 disabled:text-slate-500 disabled:shadow-none',
  secondary:
    'border border-slate-300/70 bg-white/75 text-ink shadow-[0_1px_0_rgba(255,255,255,0.9)_inset,0_8px_24px_-20px_rgba(15,23,42,0.5)] hover:bg-white active:bg-white/90 disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400',
  ghost:
    'text-ink-soft hover:bg-white/70 hover:text-ink active:bg-white disabled:text-slate-400',
  danger:
    'border border-rose-200/80 bg-rose-50/80 text-danger hover:bg-rose-50 active:bg-rose-100/80 disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400',
  link:
    'text-ink-soft hover:bg-white/70 hover:text-ink active:bg-white/90 disabled:text-slate-400',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-11 gap-1.5 px-4 text-[13px]',
  md: 'h-12 gap-2 px-5 text-sm',
  lg: 'h-[52px] gap-2.5 px-6 text-[15px]',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    className,
    variant = 'primary',
    size = 'md',
    loading = false,
    loadingLabel,
    leadingIcon,
    trailingIcon,
    fullWidth = false,
    disabled,
    type = 'button',
    children,
    ...props
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex select-none items-center justify-center rounded-full font-semibold tracking-[-0.01em] transition-[background-color,color,box-shadow,transform] duration-150 ease-out active:scale-[0.985] disabled:pointer-events-none',
        variantClasses[variant],
        sizeClasses[size],
        fullWidth && 'w-full',
        className,
      )}
      {...props}
    >
      {loading ? (
        <Spinner />
      ) : leadingIcon ? (
        <span className="shrink-0" aria-hidden="true">
          {leadingIcon}
        </span>
      ) : null}
      <span className="truncate">{loading ? (loadingLabel ?? children) : children}</span>
      {!loading && trailingIcon ? (
        <span className="shrink-0" aria-hidden="true">
          {trailingIcon}
        </span>
      ) : null}
    </button>
  );
});
