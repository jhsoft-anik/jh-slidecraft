import { cn } from '@/lib/cn';

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-baseline whitespace-nowrap', className)}>
      <span className="font-sans font-extrabold tracking-[-0.055em]">JH</span>
      <span className="font-brand font-normal tracking-[-0.015em]">&nbsp;SlideCraft</span>
    </span>
  );
}
