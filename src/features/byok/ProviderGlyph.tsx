import { Sparkles, Route, BrainCircuit } from 'lucide-react';
import type { ProviderId } from '@/config/providers';
import { cn } from '@/lib/cn';

const glyphs = {
  gemini: Sparkles,
  openrouter: Route,
  deepseek: BrainCircuit,
} satisfies Record<ProviderId, typeof Sparkles>;

const tints: Record<ProviderId, string> = {
  gemini: 'from-emerald-100 via-teal-50 to-indigo-100 text-emerald-900',
  openrouter: 'from-amber-100 via-orange-50 to-rose-100 text-amber-900',
  deepseek: 'from-sky-100 via-blue-50 to-indigo-100 text-sky-900',
};

export function ProviderGlyph({
  provider,
  size = 44,
  className,
}: {
  provider: ProviderId;
  size?: number;
  className?: string;
}) {
  const Icon = glyphs[provider];
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-2xl border border-white/90 bg-gradient-to-br shadow-[0_1px_0_rgba(255,255,255,0.95)_inset,0_8px_18px_-14px_rgba(15,23,42,0.5)]',
        tints[provider],
        className,
      )}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <Icon style={{ width: size * 0.42, height: size * 0.42 }} strokeWidth={1.8} />
    </span>
  );
}
