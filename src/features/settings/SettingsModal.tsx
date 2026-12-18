import { Info, KeyRound, Languages, Settings2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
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

export function SettingsModal({
  open,
  onClose,
  initialTab = 'ai',
  onOpenDeveloper,
  onKeySaved,
}: {
  open: boolean;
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
    <Modal
      open={open}
      onClose={onClose}
      title={t.settings.title}
      description={t.settings.subtitle}
      icon={<Settings2 className="size-5" />}
      size="lg"
      footer={
        <Button fullWidth onClick={onClose}>
          {t.common.done}
        </Button>
      }
    >
      <div className="sticky top-0 z-20 -mx-5 -mt-5 mb-5 border-b border-slate-200 bg-white px-5 py-3 sm:-mx-6 sm:px-6">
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

      <div
        id="settings-panel-ai"
        role="tabpanel"
        aria-labelledby="settings-tab-ai"
        hidden={tab !== 'ai'}
      >
        <AiEnginePanel onKeySaved={onKeySaved} />
      </div>
      <div
        id="settings-panel-language"
        role="tabpanel"
        aria-labelledby="settings-tab-language"
        hidden={tab !== 'language'}
      >
        <LanguagePanel />
      </div>
      <div
        id="settings-panel-about"
        role="tabpanel"
        aria-labelledby="settings-tab-about"
        hidden={tab !== 'about'}
      >
        <AboutPanel onOpenDeveloper={onOpenDeveloper} />
      </div>
    </Modal>
  );
}
