import {
  FileText,
  ImagePlus,
  Mic,
  Sparkles,
  Upload,
  WandSparkles,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { SelectField } from '@/components/ui/SelectField';
import { StatusPill } from '@/components/ui/StatusPill';
import type { Dictionary } from '@/i18n/en';
import type { DeckLanguageId } from '@/config/languages';
import type { TemplateDefinition, ThemeId } from '@/config/themes';
import type { ReferenceImage, StudioImage, StudioInputMode } from '../types';
import { TemplateGallery, TemplateTrigger, type TemplateSyncNote } from '../TemplateGallery';

interface SelectOption {
  value: string;
  label: string;
}

export interface InputPageProps {
  t: Dictionary;
  mode: StudioInputMode;
  topic: string;
  content: string;
  pdfLabel: string | null;
  pdfBusy: boolean;
  images: StudioImage[];
  referenceImage: ReferenceImage | null;
  language: DeckLanguageId;
  slideCount: number;
  theme: ThemeId;
  connected: boolean;
  providerLabel: string;
  canGenerate: boolean;
  generating: boolean;
  languageOptions: SelectOption[];
  templates: TemplateDefinition[];
  syncingTemplates: boolean;
  templateSync: TemplateSyncNote | null;
  customLanguage: string;
  onModeChange: (mode: StudioInputMode) => void;
  onTopicChange: (value: string) => void;
  onContentChange: (value: string) => void;
  onLanguageChange: (value: DeckLanguageId) => void;
  onSlideCountChange: (value: number) => void;
  onThemeChange: (value: ThemeId) => void;
  onSyncTemplates: () => void;
  onClearRemoteTemplates: () => void;
  onImages: (files: FileList | null) => void;
  onReference: (file: File | undefined) => void;
  onPdf: (file: File | undefined) => void;
  onPhotoNote: (file: File | undefined) => void;
  onVoice: () => void;
  onRemoveImage: (id: string) => void;
  onUpdateTags: (id: string, value: string) => void;
  onRemoveReference: () => void;
  onGenerate: () => void;
}

export function InputPage(props: InputPageProps) {
  const {
    t, mode, topic, content, pdfLabel, pdfBusy, images, referenceImage,
    language, slideCount, theme, connected, providerLabel, canGenerate, generating,
    languageOptions, templates, syncingTemplates, templateSync,
    customLanguage, onModeChange,
    onTopicChange, onContentChange, onLanguageChange, onSlideCountChange, onThemeChange,
    onSyncTemplates, onClearRemoteTemplates,
    onImages, onReference, onPdf, onPhotoNote, onVoice, onRemoveImage, onUpdateTags,
    onRemoveReference, onGenerate,
  } = props;

  const [templatesOpen, setTemplatesOpen] = useState(false);
  const imageInput = useRef<HTMLInputElement>(null);
  const referenceInput = useRef<HTMLInputElement>(null);
  const pdfInput = useRef<HTMLInputElement>(null);
  const photoInput = useRef<HTMLInputElement>(null);

  return (
    <main className="app-content mx-auto w-full max-w-6xl px-4 pb-24 pt-6 sm:px-6 sm:pt-9">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow">
            <Sparkles className="size-3.5 text-iris" aria-hidden="true" />
            {t.studio.kicker}
          </p>
          <h1 className="mt-2 text-[2rem] font-semibold leading-[1.08] tracking-[-0.045em] text-ink sm:text-[2.65rem]">
            {t.studio.title}
          </h1>
          <p className="mt-2 max-w-2xl text-[13.5px] leading-relaxed text-muted">
            {t.studio.subtitle}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <StatusPill tone={connected ? 'mint' : 'neutral'}>
            <span className={`size-1.5 rounded-full ${connected ? 'bg-emerald-500' : 'bg-slate-400'}`} aria-hidden="true" />
            {connected ? providerLabel : t.studio.engine.notConnected}
          </StatusPill>
        </div>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
        <section className="glass rounded-[26px] p-4 sm:p-5">
          <div className="grid grid-cols-2 gap-1 rounded-2xl bg-slate-100 p-1" role="tablist">
            {([
              { id: 'topic' as const, label: t.studio.input.topicTab, icon: WandSparkles },
              { id: 'content' as const, label: t.studio.input.contentTab, icon: FileText },
            ]).map((tab) => {
              const Icon = tab.icon;
              const selected = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => onModeChange(tab.id)}
                  className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 text-[12.5px] font-semibold transition-colors ${
                    selected ? 'bg-white text-ink shadow-sm' : 'text-muted hover:text-ink'
                  }`}
                >
                  <Icon className="size-4" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {mode === 'topic' ? (
            <div className="mt-4">
              <label htmlFor="deck-topic" className="mb-2 block text-[13px] font-semibold text-ink">
                {t.studio.input.topicLabel}
              </label>
              <textarea
                id="deck-topic"
                value={topic}
                onChange={(event) => onTopicChange(event.target.value)}
                placeholder={t.studio.input.topicPlaceholder}
                rows={6}
                className="w-full resize-y rounded-2xl border border-slate-200 bg-white px-3.5 py-3 text-[14px] leading-relaxed text-ink outline-none placeholder:text-slate-400 focus:border-iris/50"
              />
              <div className="mt-2 flex items-center justify-between gap-2">
                <p className="text-[11px] text-muted">{topic.trim().length} / 4,000</p>
                <Button variant="ghost" size="sm" leadingIcon={<Mic className="size-3.5" />} onClick={onVoice}>
                  {t.studio.preview.voiceInput}
                </Button>
              </div>
            </div>
          ) : (
            <div className="mt-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <label htmlFor="deck-content" className="text-[13px] font-semibold text-ink">
                  {t.studio.input.contentLabel}
                </label>
                <Button
                  variant="secondary"
                  size="sm"
                  leadingIcon={<Upload className="size-3.5" />}
                  loading={pdfBusy}
                  loadingLabel={t.studio.input.pdfBusy}
                  onClick={() => pdfInput.current?.click()}
                >
                  {t.studio.input.pdfButton}
                </Button>
              </div>
              <textarea
                id="deck-content"
                value={content}
                onChange={(event) => onContentChange(event.target.value)}
                placeholder={t.studio.input.contentPlaceholder}
                rows={9}
                dir="auto"
                className="w-full resize-y rounded-2xl border border-slate-200 bg-white px-3.5 py-3 text-[13.5px] leading-relaxed text-ink outline-none placeholder:text-slate-400 focus:border-iris/50"
              />
              <div className="mt-2 flex items-center justify-between gap-2">
                <p className="truncate text-[11px] text-muted">{pdfLabel ?? `${content.trim().length} / 20,000`}</p>
                <Button variant="ghost" size="sm" leadingIcon={<Mic className="size-3.5" />} onClick={onVoice}>
                  {t.studio.preview.voiceInput}
                </Button>
              </div>
            </div>
          )}
        </section>

        <section className="glass rounded-[26px] p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[14px] font-semibold text-ink">{t.studio.images.title}</h2>
              <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted">{t.studio.images.hint}</p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              leadingIcon={<ImagePlus className="size-3.5" />}
              disabled={images.length >= 3}
              onClick={() => imageInput.current?.click()}
            >
              {t.studio.images.add}
            </Button>
          </div>

          <div className="mt-3 space-y-2">
            {images.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-4 text-center text-[12px] text-muted">
                {t.studio.images.hint}
              </div>
            ) : null}
            {images.map((image) => (
              <div key={image.id} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-2.5">
                <img src={image.dataUrl} alt="" className="size-12 shrink-0 rounded-xl object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11.5px] font-semibold text-ink">{image.name}</p>
                  <input
                    value={image.tags.join(', ')}
                    onChange={(event) => onUpdateTags(image.id, event.target.value)}
                    placeholder={t.studio.images.tagsPlaceholder}
                    aria-label={`${t.studio.images.tagsLabel} ${image.name}`}
                    className="mt-0.5 w-full border-none bg-transparent p-0 text-[11px] text-muted outline-none placeholder:text-slate-400"
                  />
                </div>
                <button type="button" aria-label={`${t.studio.images.remove} ${image.name}`} onClick={() => onRemoveImage(image.id)} className="rounded-full p-1.5 text-muted hover:bg-rose-50 hover:text-danger">
                  <X className="size-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[12.5px] font-semibold text-ink">{t.studio.images.referenceTitle}</p>
                <p className="text-[11px] text-muted">{t.studio.images.referenceHint}</p>
              </div>
              <Button variant="secondary" size="sm" onClick={() => referenceInput.current?.click()}>
                {t.studio.images.addReference}
              </Button>
            </div>
            {referenceImage ? (
              <div className="mt-2 flex items-center gap-2">
                <img src={referenceImage.dataUrl} alt="" className="size-10 rounded-lg object-cover" />
                <p className="min-w-0 flex-1 truncate text-[11px] text-ink-soft">{referenceImage.name}</p>
                <button type="button" aria-label={t.studio.images.remove} onClick={onRemoveReference} className="rounded-full p-1.5 text-muted hover:bg-rose-50 hover:text-danger">
                  <X className="size-4" />
                </button>
              </div>
            ) : null}
          </div>

          <Button
            variant="ghost"
            size="sm"
            className="mt-3"
            leadingIcon={<FileText className="size-3.5" />}
            onClick={() => photoInput.current?.click()}
          >
            {t.studio.preview.photoNote}
          </Button>
        </section>
      </div>

      <section className="glass mt-4 rounded-[26px] p-4 sm:p-5">
        <div className="grid gap-4 md:grid-cols-3">
          <SelectField label={t.studio.controls.language} value={language} onChange={(event) => onLanguageChange(event.target.value as DeckLanguageId)} options={languageOptions} />
          {language === 'custom' ? (
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
              <p className="text-[13px] font-semibold text-ink">{customLanguage || t.studio.controls.customLanguage}</p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted">{t.studio.controls.customHint}</p>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
              <p className="text-[13px] font-semibold text-ink">{t.studio.controls.slides}</p>
              <div className="mt-2 flex items-center gap-3">
                <input type="range" min={5} max={30} value={slideCount} onChange={(event) => onSlideCountChange(Number(event.target.value))} aria-label={t.studio.controls.slides} className="h-2 w-full accent-iris" />
                <span className="w-8 shrink-0 text-right text-[14px] font-bold text-ink">{slideCount}</span>
              </div>
            </div>
          )}
          <TemplateTrigger
            t={t}
            templates={templates}
            value={theme}
            open={templatesOpen}
            onToggle={() => setTemplatesOpen((open) => !open)}
          />
        </div>
        {language === 'custom' ? (
          <div className="mt-4 flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
            <p className="text-[13px] font-semibold text-ink">{t.studio.controls.slides}</p>
            <input type="range" min={5} max={30} value={slideCount} onChange={(event) => onSlideCountChange(Number(event.target.value))} aria-label={t.studio.controls.slides} className="h-2 w-full accent-iris" />
            <span className="w-8 shrink-0 text-right text-[14px] font-bold text-ink">{slideCount}</span>
          </div>
        ) : null}
        {templatesOpen ? (
          <TemplateGallery
            t={t}
            templates={templates}
            value={theme}
            syncing={syncingTemplates}
            sync={templateSync}
            onSelect={onThemeChange}
            onSync={onSyncTemplates}
            onClearRemote={onClearRemoteTemplates}
            onClose={() => setTemplatesOpen(false)}
          />
        ) : null}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
          <p className="text-[11.5px] text-muted">{t.studio.controls.themeHint}</p>
          <div className="flex flex-wrap gap-2">
            <Button size="lg" leadingIcon={<WandSparkles className="size-4" />} disabled={!canGenerate} loading={generating} loadingLabel={t.studio.generate.busy} onClick={onGenerate}>
              {connected ? t.studio.generate.button : t.studio.generate.noKey}
            </Button>
          </div>
        </div>
      </section>

      <input ref={imageInput} type="file" accept="image/*" multiple className="hidden" onChange={(event) => { onImages(event.target.files); event.target.value = ''; }} />
      <input ref={referenceInput} type="file" accept="image/*" className="hidden" onChange={(event) => { onReference(event.target.files?.[0]); event.target.value = ''; }} />
      <input ref={pdfInput} type="file" accept="application/pdf,.pdf" className="hidden" onChange={(event) => { onPdf(event.target.files?.[0]); event.target.value = ''; }} />
      <input ref={photoInput} type="file" accept="image/*" className="hidden" onChange={(event) => { onPhotoNote(event.target.files?.[0]); event.target.value = ''; }} />
    </main>
  );
}
