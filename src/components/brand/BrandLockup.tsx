import { cn } from '@/lib/cn';
import { LogoMark } from './LogoMark';
import { Wordmark } from './Wordmark';

export function BrandLockup({
  className,
  markSize = 32,
  wordmarkClassName,
  showSub = false,
  subClassName,
}: {
  className?: string;
  markSize?: number;
  wordmarkClassName?: string;
  showSub?: boolean;
  subClassName?: string;
}) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <LogoMark size={markSize} />
      <span className="flex flex-col leading-none">
        <Wordmark className={wordmarkClassName} />
        {showSub ? (
          <span className={cn('mt-1 text-[9px] font-semibold uppercase tracking-[0.2em] text-muted', subClassName)}>
            JH Soft Corporation
          </span>
        ) : null}
      </span>
    </span>
  );
}
