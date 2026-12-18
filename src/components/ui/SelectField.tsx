import { ChevronDown } from 'lucide-react';
import { useId, type ReactNode, type SelectHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectFieldProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id'> {
  label: string;
  hint?: ReactNode;
  options: SelectOption[];
}

export function SelectField({
  label,
  hint,
  options,
  className,
  ...props
}: SelectFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;

  return (
    <div className="w-full">
      <label htmlFor={id} className="mb-2 block text-[13px] font-semibold text-ink">
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          aria-describedby={hint ? hintId : undefined}
          className={cn(
            'h-[52px] w-full appearance-none rounded-2xl border border-slate-300/80 bg-white/80 px-3.5 pr-10 text-[16px] text-ink shadow-[0_1px_0_rgba(255,255,255,0.9)_inset] outline-none transition-[border-color,box-shadow] duration-150 focus:border-iris/70 focus:ring-4 focus:ring-iris/10',
            className,
          )}
          {...props}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-500"
          aria-hidden="true"
        />
      </div>
      {hint ? (
        <div id={hintId} className="mt-2 text-[13px] leading-relaxed text-muted">
          {hint}
        </div>
      ) : null}
    </div>
  );
}
