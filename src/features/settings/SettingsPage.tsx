import { Info, KeyRound, Languages, Settings2, ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { useI18n } from '@/i18n/useI18n';
import { cn } from '@/lib/cn';
import type { SettingsTab } from './settings-context';
import { AboutPanel } from './AboutPanel';
import { AiEnginePanel } from './AiEnginePanel';
import { LanguagePanel } from './LanguagePanel';

const tabIcons = {
  ai: KeyRound,
  language: Languages,
  about: Info,
} as const;

export function SettingsPage({
  onClose,
  initialTab = 'ai',
  onOpenDeveloper,
  onKeySaved,
}: {
  onClose: () => void;
  initialTab?: SettingsTab;
  onOpenDeveloper: () => void;
  onKeySaved?: () => void;
}) {
  const { t } = useI18n();
  const [tab, setTab] = useState<SettingsTab>(initialTab);

  const tabs: { id: SettingsTab; label: string }[] = [
    { id: 'ai', label: t.settings.tabs.ai },
    { id: 'language', label: t.settings.tabs.language },
    { id: 'about', label: t.settings.tabs.about },
  ];

  return (
    <div className="relative z-10 flex min-h-dvh flex-col justify-start bg-white pt-4">
      <header className="glass-header sticky top-0 z-40" style={{ paddingTop: 'var(--safe-top)' }}>
        <div className="mx-auto flex h-[58px] w-full max-w-6xl items-center gap-2 px-3 sm:h-[64px] sm:px-6">
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.back}
            className="flex size-11 items-center justify-center rounded-2xl text-ink-soft transition-colors hover:bg-white/70 hover:text-ink"
          >
            <ArrowLeft className="size-5" aria-hidden="true" />
          </button>
          <div className="flex-1">
            <h1 className="text-[1.1rem] font-semibold tracking-[-0.02em] text-ink">{t.settings.title}</h1>
            <p className="text-[11.5px] text-muted">{t.settings.subtitle}</p>
          </div>
          <span className="flex size-11 items-center justify-center rounded-2xl border border-white/90 bg-white/70 text-ink-soft">
            <Settings2 className="size-5" aria-hidden="true" />
          </span>
        </div>
      </header>

      <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-4 sm:px-6">
        <div className="sticky top-[58px] z-20 mb-5 border-b border-slate-200 bg-white px-0 py-3 sm:top-[64px]">
          <div
            className="grid grid-cols-3 gap-1 rounded-2xl border border-white/90 bg-white/55 p-1"
            role="tablist"
            aria-label={t.settings.title}
          >
            {tabs.map((item) => {
              const Icon = tabIcons[item.id];
              const selected = tab === item.id;
              return (
                <button
                  key={item.id}
                  id={`settings-tab-${item.id}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`settings-panel-${item.id}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setTab(item.id)}
                  onKeyDown={(event) => {
                    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
                    event.preventDefault();
                    const index = tabs.findIndex((entry) => entry.id === tab);
                    const next =
                      event.key === 'ArrowRight'
                        ? tabs[(index + 1) % tabs.length]
                        : tabs[(index - 1 + tabs.length) % tabs.length];
                    setTab(next.id);
                    document.getElementById(`settings-tab-${next.id}`)?.focus();
                  }}
                  className={cn(
                    'inline-flex h-11 items-center justify-center gap-1.5 rounded-xl px-1.5 text-[11.5px] font-semibold transition-[background-color,color,box-shadow] duration-150',
                    selected
                      ? 'bg-white text-ink shadow-[0_4px_12px_-8px_rgba(15,23,42,0.5)]'
                      : 'text-muted hover:text-ink',
                  )}
                >
                  <Icon className="size-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {tab === 'ai' ? (
          <div id="settings-panel-ai" role="tabpanel" aria-labelledby="settings-tab-ai">
            <AiEnginePanel onKeySaved={onKeySaved} />
          </div>
        ) : null}
        {tab === 'language' ? (
          <div id="settings-panel-language" role="tabpanel" aria-labelledby="settings-tab-language">
            <LanguagePanel />
          </div>
        ) : null}
        {tab === 'about' ? (
          <div id="settings-panel-about" role="tabpanel" aria-labelledby="settings-tab-about">
            <AboutPanel onOpenDeveloper={onOpenDeveloper} />
          </div>
        ) : null}
      </div>
    </div>
  );
}
