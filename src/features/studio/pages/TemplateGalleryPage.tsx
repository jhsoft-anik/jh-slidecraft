import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, CloudDownload, RefreshCw, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { TEMPLATE_CATEGORY_ORDER, listTemplates, type ThemeCategory } from '@/config/themes';
import { useI18n } from '@/i18n/useI18n';
import { createTemplateCoverDeck } from '@/lib/template-preview';
import {
  clearRemoteTemplates,
  hydrateRemoteTemplates,
  syncTemplatesFromGithub,
  TemplateSyncError,
} from '@/lib/template-sync';
import { SlideCanvas } from '../SlideCanvas';

type TemplateFilter = 'all' | ThemeCategory | 'synced';

export function TemplateGalleryPage({
  onSelectTemplate,
  onClose,
}: {
  onSelectTemplate: (templateId: string) => void;
  onClose: () => void;
}) {
  const { t, lang } = useI18n();
  const [filter, setFilter] = useState<TemplateFilter>('all');
  const [templates, setTemplates] = useState(() => listTemplates());
  const [syncing, setSyncing] = useState(false);
  const [syncNote, setSyncNote] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    void hydrateRemoteTemplates().then(() => {
      if (!cancelled) setTemplates(listTemplates());
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const remoteCount = useMemo(() => templates.filter((item) => item.remote).length, [templates]);

  const visibleTemplates = useMemo(() => {
    if (filter === 'all') return templates;
    if (filter === 'synced') return templates.filter((item) => item.remote);
    return templates.filter((item) => item.category === filter);
  }, [templates, filter]);

  const coverDecks = useMemo(() => {
    const decks: Record<string, ReturnType<typeof createTemplateCoverDeck>> = {};
    for (const template of templates) {
      decks[template.id] = createTemplateCoverDeck(template, lang);
    }
    return decks;
  }, [templates, lang]);

  async function handleSync() {
    if (syncing) return;
    setSyncing(true);
    setSyncNote(null);
    try {
      const result = await syncTemplatesFromGithub();
      setTemplates(listTemplates());
      setSyncNote({
        tone: 'ok',
        text: t.home.template.syncDone.replace('{count}', String(result.total)),
      });
    } catch (error) {
      const code = error instanceof TemplateSyncError ? error.code : 'network';
      setSyncNote({
        tone: 'error',
        text: code === 'invalid' ? t.home.template.syncInvalid : t.home.template.syncFailed,
      });
    } finally {
      setSyncing(false);
    }
  }

  async function handleClearRemote() {
    await clearRemoteTemplates();
    setTemplates(listTemplates());
    setSyncNote(null);
    setFilter((current) => (current === 'synced' ? 'all' : current));
  }

  return (
    <div className="flex min-h-dvh flex-col justify-start bg-white">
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
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[1.1rem] font-semibold tracking-[-0.03em] text-ink">
              {t.studio.controls.templateLibrary}
            </h1>
            <p className="truncate text-[11px] text-muted">
              {t.home.template.count.replace('{count}', String(templates.length))}
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            className="hidden sm:inline-flex"
            leadingIcon={syncing ? <RefreshCw className="size-3.5 animate-spin" /> : <CloudDownload className="size-3.5" />}
            loading={syncing}
            loadingLabel={t.home.template.syncing}
            onClick={() => void handleSync()}
          >
            {t.home.template.sync}
          </Button>
        </div>
      </header>

      <div className="mx-auto w-full max-w-6xl flex-1 px-4 pb-10 pt-4 sm:px-6">
        <div className="no-scrollbar -mx-1 flex items-center gap-1.5 overflow-x-auto px-1 pb-1">
          {(['all', ...TEMPLATE_CATEGORY_ORDER, 'synced'] as TemplateFilter[]).map((chip) => {
            const selected = filter === chip;
            const label =
              chip === 'all'
                ? t.studio.controls.templateCategories.all
                : t.studio.controls.templateCategories[chip];
            return (
              <button
                key={chip}
                type="button"
                aria-pressed={selected}
                onClick={() => setFilter(chip)}
                className={[
                  'min-h-10 shrink-0 rounded-full border px-3 text-[11.5px] font-semibold transition-colors',
                  selected
                    ? 'border-iris bg-iris text-white'
                    : 'border-slate-200 bg-white text-muted hover:border-slate-300 hover:text-ink',
                ].join(' ')}
              >
                {label}
                {chip === 'synced' && remoteCount > 0 ? ` · ${remoteCount}` : ''}
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11.5px] leading-relaxed text-muted">{t.home.template.gallerySubtitle}</p>
          <div className="flex items-center gap-1.5">
            <Button
              variant="secondary"
              size="sm"
              className="sm:hidden"
              leadingIcon={syncing ? <RefreshCw className="size-3.5 animate-spin" /> : <CloudDownload className="size-3.5" />}
              loading={syncing}
              loadingLabel={t.home.template.syncing}
              onClick={() => void handleSync()}
            >
              {t.home.template.sync}
            </Button>
            {remoteCount > 0 ? (
              <Button
                variant="ghost"
                size="sm"
                leadingIcon={<Trash2 className="size-3.5" />}
                onClick={() => void handleClearRemote()}
              >
                {t.home.template.removeSynced}
              </Button>
            ) : null}
          </div>
        </div>

        {syncNote ? (
          <p
            role="status"
            className={[
              'mt-2 rounded-xl px-3 py-2 text-[11.5px] font-medium',
              syncNote.tone === 'error' ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700',
            ].join(' ')}
          >
            {syncNote.text}
          </p>
        ) : null}

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {visibleTemplates.map((template) => {
            const deck = coverDecks[template.id];
            const cover = deck?.slides[0];
            return (
              <button
                key={template.id}
                type="button"
                onClick={() => onSelectTemplate(template.id)}
                className="group rounded-2xl border border-slate-200/80 bg-white p-2 text-left shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-transform duration-150 hover:-translate-y-0.5 hover:border-slate-300 active:scale-[0.985] [content-visibility:auto]"
              >
                <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                  {cover && deck ? <SlideCanvas slide={cover} deck={deck} /> : null}
                </div>
                <span className="mt-2 block truncate text-[12px] font-semibold text-ink">{template.name}</span>
                <span className="block truncate text-[10px] text-muted">
                  {template.remote
                    ? `${t.studio.controls.templateCategories.synced} · ${t.studio.controls.templateCategories[template.category]}`
                    : t.studio.controls.templateCategories[template.category]}
                </span>
              </button>
            );
          })}
        </div>

        {visibleTemplates.length === 0 ? (
          <p className="mt-10 text-center text-[12.5px] text-muted">{t.home.template.galleryEmpty}</p>
        ) : null}
      </div>
    </div>
  );
}
