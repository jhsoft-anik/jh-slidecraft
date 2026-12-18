import { useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  label: string;
  hint?: ReactNode;
  error?: string | null;
  labelAction?: ReactNode;
  leadingIcon?: ReactNode;
  trailing?: ReactNode;
  containerClassName?: string;
}

export function TextField({
  label,
  hint,
  error,
  labelAction,
  leadingIcon,
  trailing,
  className,
  containerClassName,
  ...props
}: TextFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = error ? errorId : hint ? hintId : undefined;

  return (
    <div className={cn('w-full', containerClassName)}>
      <div className="mb-2 flex min-h-5 items-center justify-between gap-3">
        <label htmlFor={id} className="text-[13px] font-semibold text-ink">
          {label}
        </label>
        {labelAction}
      </div>
      <div
        className={cn(
          'flex h-[52px] items-center gap-2 rounded-2xl border bg-white/80 px-3.5 shadow-[0_1px_0_rgba(255,255,255,0.9)_inset] transition-[border-color,box-shadow] duration-150 focus-within:border-iris/70 focus-within:ring-4 focus-within:ring-iris/10',
          error ? 'border-rose-300' : 'border-slate-300/80',
        )}
      >
        {leadingIcon ? (
          <span className="shrink-0 text-slate-500" aria-hidden="true">
            {leadingIcon}
          </span>
        ) : null}
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            'min-w-0 flex-1 bg-transparent text-[16px] text-ink outline-none placeholder:text-slate-500/80',
            className,
          )}
          {...props}
        />
        {trailing ? <span className="shrink-0">{trailing}</span> : null}
      </div>
      {error ? (
        <p id={errorId} className="mt-2 text-[13px] leading-relaxed text-danger">
          {error}
        </p>
      ) : hint ? (
        <div id={hintId} className="mt-2 text-[13px] leading-relaxed text-muted">
          {hint}
        </div>
      ) : null}
    </div>
  );
}
