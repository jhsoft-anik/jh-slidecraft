import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LockKeyhole,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { SelectField } from '@/components/ui/SelectField';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/ui/useToast';
import { PROVIDERS, type ProviderId } from '@/config/providers';
import { useByok } from '@/features/byok/useByok';
import { useI18n } from '@/i18n/useI18n';
import { openExternal } from '@/lib/external';
import { tapHaptic } from '@/lib/haptics';
import { testProviderKey, type TestErrorCode } from '@/lib/providerTest';
import { cn } from '@/lib/cn';
import { getVaultProtection, type VaultProtection } from '@/lib/vault';
import { ProviderPicker } from './ProviderPicker';

type TestState =
  | { status: 'idle' }
  | { status: 'testing' }
  | { status: 'ok'; latencyMs: number }
  | { status: 'error'; code: TestErrorCode; detail?: string };

type FormErrorCode = 'no_key' | 'decrypt' | 'empty_model' | 'save_failed';

const CUSTOM_VALUE = '__custom__';

function curated(provider: ProviderId, model: string): boolean {
  return PROVIDERS[provider].models.some((option) => option.id === model);
}

export function AiEnginePanel({ onKeySaved }: { onKeySaved?: () => void } = {}) {
  const { t } = useI18n();
  const toast = useToast();
  const {
    activeProvider,
    setActiveProvider,
    meta,
    models,
    setModel,
    saveKey,
    removeKey,
    getKey,
    markVerified,
  } = useByok();

  const [inspectedProvider, setInspectedProvider] = useState<ProviderId>(activeProvider);
  const [drafts, setDrafts] = useState<Record<ProviderId, string>>({
    gemini: '',
    openrouter: '',
    deepseek: '',
  });
  const [tests, setTests] = useState<Partial<Record<ProviderId, TestState>>>({});
  const [modelInputs, setModelInputs] = useState<Record<ProviderId, string>>({
    gemini: models.gemini,
    openrouter: models.openrouter,
    deepseek: models.deepseek,
  });
  const [customModes, setCustomModes] = useState<Record<ProviderId, boolean>>({
    gemini: !curated('gemini', models.gemini),
    openrouter: !curated('openrouter', models.openrouter),
    deepseek: !curated('deepseek', models.deepseek),
  });
  const [showKey, setShowKey] = useState(false);
  const [busy, setBusy] = useState<'test' | 'save' | 'remove' | null>(null);
  const [formError, setFormError] = useState<FormErrorCode | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [protection, setProtection] = useState<VaultProtection | null>(null);

  useEffect(() => {
    let alive = true;
    void getVaultProtection().then((value) => {
      if (alive) setProtection(value);
    });
    return () => {
      alive = false;
    };
  }, []);

  const provider = PROVIDERS[inspectedProvider];
  const saved = meta[inspectedProvider];
  const draft = drafts[inspectedProvider];
  const modelInput = modelInputs[inspectedProvider];
  const custom = customModes[inspectedProvider];
  const test: TestState = tests[inspectedProvider] ?? { status: 'idle' };

  function selectProvider(next: ProviderId) {
    setInspectedProvider(next);
    setShowKey(false);
    setConfirmRemove(false);
    setFormError(null);
  }

  function makeActive() {
    if (inspectedProvider === activeProvider || !meta[inspectedProvider]) return;
    tapHaptic();
    setActiveProvider(inspectedProvider);
    toast.show(t.settings.ai.activeSet(PROVIDERS[inspectedProvider].name), 'success');
  }

  function updateDraft(value: string) {
    setDrafts((current) => ({ ...current, [inspectedProvider]: value }));
    setTests((current) => ({ ...current, [inspectedProvider]: { status: 'idle' } }));
    setFormError(null);
  }

  function updateModel(value: string) {
    setModelInputs((current) => ({ ...current, [inspectedProvider]: value }));
    if (value.trim()) setModel(inspectedProvider, value);
    setFormError(null);
  }

  function handleModelSelect(value: string) {
    if (value === CUSTOM_VALUE) {
      setCustomModes((current) => ({ ...current, [inspectedProvider]: true }));
      return;
    }
    setCustomModes((current) => ({ ...current, [inspectedProvider]: false }));
    updateModel(value);
  }

  async function handleTest() {
    if (busy) return;
    setFormError(null);
    const typed = draft.trim();
    let key = typed;

    if (!key) {
      if (!saved) {
        setFormError('no_key');
        return;
      }
      try {
        key = await getKey(inspectedProvider);
      } catch {
        setFormError('decrypt');
        return;
      }
    }

    setBusy('test');
    setTests((current) => ({ ...current, [inspectedProvider]: { status: 'testing' } }));
    const result = await testProviderKey(inspectedProvider, key);
    setBusy(null);

    if (result.ok) {
      setTests((current) => ({
        ...current,
        [inspectedProvider]: { status: 'ok', latencyMs: result.latencyMs },
      }));
      if (!typed && saved) {
        await markVerified(inspectedProvider, new Date().toISOString()).catch(() => undefined);
      }
    } else {
      setTests((current) => ({
        ...current,
        [inspectedProvider]: { status: 'error', code: result.code, detail: result.detail },
      }));
    }
  }

  async function handleSave() {
    if (busy) return;
    const key = draft.trim();
    if (!key) {
      setFormError('no_key');
      return;
    }
    if (!modelInput.trim()) {
      setFormError('empty_model');
      return;
    }

    setBusy('save');
    setFormError(null);
    try {
      const verifiedAt = test.status === 'ok' ? new Date().toISOString() : null;
      await saveKey(inspectedProvider, key, verifiedAt);
      setActiveProvider(inspectedProvider);
      setDrafts((current) => ({ ...current, [inspectedProvider]: '' }));
      setTests((current) => ({ ...current, [inspectedProvider]: { status: 'idle' } }));
      setShowKey(false);
      tapHaptic();
      toast.show(t.settings.ai.saved, 'success');
      onKeySaved?.();
    } catch {
      setFormError('save_failed');
    } finally {
      setBusy(null);
    }
  }

  async function handleRemove() {
    if (busy) return;
    setBusy('remove');
    try {
      await removeKey(inspectedProvider);
      setTests((current) => ({ ...current, [inspectedProvider]: { status: 'idle' } }));
      setConfirmRemove(false);
      toast.show(t.settings.ai.removed, 'info');
    } catch {
      toast.show(t.settings.ai.errors.remove_failed, 'error');
    } finally {
      setBusy(null);
    }
  }

  const canTest = Boolean(draft.trim() || saved) && busy === null;
  const canSave = Boolean(draft.trim() && modelInput.trim()) && busy === null;
  const modelOptions = [
    ...provider.models.map((option) => ({ value: option.id, label: option.label })),
    { value: CUSTOM_VALUE, label: t.settings.ai.customOption },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-[15px] font-semibold tracking-[-0.02em] text-ink">{t.settings.ai.title}</h3>
        <p className="mt-1 text-[13px] leading-relaxed text-muted">{t.settings.ai.body}</p>
      </div>

      <div>
        <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.12em] text-muted">
          {t.settings.ai.activeLabel}
        </p>
        <ProviderPicker value={inspectedProvider} onChange={selectProvider} meta={meta} />
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 px-0.5">
          <p className="text-[12px] leading-relaxed text-muted">
            {t.settings.ai.activeNow(PROVIDERS[activeProvider].name)}
          </p>
          {inspectedProvider !== activeProvider && saved ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={makeActive}
              className="min-h-9 px-3 text-[12px]"
            >
              {t.settings.ai.setActive}
            </Button>
          ) : null}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 px-0.5">
          <p className="text-[12px] leading-relaxed text-muted">{t.providers[inspectedProvider].tagline}</p>
          <span className="inline-flex items-center gap-1 rounded-full border border-white/90 bg-white/65 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.08em] text-ink-soft">
            {t.providers[inspectedProvider].vision}
          </span>
        </div>
      </div>

      <div className="space-y-4">
        {custom ? (
          <TextField
            label={t.settings.ai.customModel}
            value={modelInput}
            onChange={(event) => updateModel(event.target.value)}
            placeholder={provider.defaultModel}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            dir="ltr"
            aria-invalid={formError === 'empty_model' ? true : undefined}
            className="font-mono text-[13px]"
            hint={t.settings.ai.modelHelper}
          />
        ) : (
          <SelectField
            label={t.settings.ai.modelLabel}
            value={custom ? CUSTOM_VALUE : modelInput}
            onChange={(event) => handleModelSelect(event.target.value)}
            options={modelOptions}
            aria-invalid={formError === 'empty_model' ? true : undefined}
            hint={t.settings.ai.modelHelper}
          />
        )}

        <TextField
          label={t.settings.ai.keyLabel}
          type={showKey ? 'text' : 'password'}
          value={draft}
          onChange={(event) => updateDraft(event.target.value)}
          placeholder={
            saved
              ? t.settings.ai.keyPlaceholderSaved.replace('{last4}', saved.last4)
              : t.settings.ai.keyPlaceholder
          }
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          inputMode="text"
          dir="ltr"
          aria-invalid={formError === 'no_key' || formError === 'decrypt' ? true : undefined}
          className="font-mono text-[13px] tracking-[0.01em]"
          leadingIcon={<KeyRound className="size-4" />}
          trailing={
            <IconButton
              label={showKey ? t.settings.ai.hideKey : t.settings.ai.showKey}
              variant="ghost"
              className="size-11"
              onClick={() => setShowKey((current) => !current)}
            >
              {showKey ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </IconButton>
          }
          labelAction={
            <button
              type="button"
              onClick={() => void openExternal(provider.keyUrl)}
              className="inline-flex min-h-8 items-center gap-0.5 text-[11.5px] font-semibold text-iris hover:underline"
            >
              {t.settings.ai.getKey}
              <ArrowUpRight className="size-3" aria-hidden="true" />
            </button>
          }
          hint={
            saved ? (
              <span className="flex flex-wrap items-center gap-1.5">
                <ShieldCheck className="size-3.5 text-emerald-600" aria-hidden="true" />
                {t.settings.ai.keyHelperSaved}
                <span
                  className={cn(
                    'rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.06em]',
                    saved.verifiedAt
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-amber-50 text-amber-700',
                  )}
                >
                  {saved.verifiedAt ? t.settings.ai.verified : t.settings.ai.unverified}
                </span>
              </span>
            ) : (
              <span className="space-y-0.5">
                <span className="block">{t.settings.ai.keyHelper}</span>
                <span className="block font-mono text-[11px] text-slate-500">{t.providers[inspectedProvider].keyHint}</span>
              </span>
            )
          }
        />

        {formError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-rose-200/80 bg-rose-50/80 px-3 py-2.5 text-[12.5px] leading-relaxed text-rose-800"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p>{t.settings.ai.errors[formError]}</p>
          </div>
        ) : null}

        {test.status === 'ok' ? (
          <div
            role="status"
            className="flex items-center gap-2 rounded-xl border border-emerald-200/80 bg-emerald-50/80 px-3 py-2.5 text-[12.5px] font-medium text-emerald-800"
          >
            <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
            <p>{t.settings.ai.testOk(test.latencyMs)}</p>
          </div>
        ) : null}

        {test.status === 'error' ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-200/80 bg-rose-50/80 px-3 py-2.5 text-[12.5px] leading-relaxed text-rose-800"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-semibold">{t.settings.ai.testFail}</p>
                <p className="mt-0.5">{t.settings.ai.errors[test.code]}</p>
                {test.detail ? (
                  <p className="mt-1.5 break-words font-mono text-[10.5px] leading-relaxed text-rose-700/80">
                    {t.settings.ai.providerDetail}: {test.detail}
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="secondary"
            onClick={() => void handleTest()}
            loading={busy === 'test'}
            loadingLabel={t.common.testing}
            disabled={!canTest}
            className="px-3 text-[13px]"
          >
            {t.common.test}
          </Button>
          <Button
            onClick={() => void handleSave()}
            loading={busy === 'save'}
            loadingLabel={t.common.saving}
            disabled={!canSave}
            className="px-3 text-[13px]"
          >
            {saved ? t.settings.ai.replaceKey : t.settings.ai.saveKey}
          </Button>
        </div>

        {saved ? (
          confirmRemove ? (
            <div className="rounded-2xl border border-rose-200/80 bg-rose-50/60 p-3.5">
              <p className="text-[13px] font-semibold text-rose-900">{t.settings.ai.removeConfirm}</p>
              <p className="mt-1 text-[12px] leading-relaxed text-rose-800/80">
                {t.settings.ai.removeConfirmBody}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => void handleRemove()}
                  loading={busy === 'remove'}
                  leadingIcon={<Trash2 className="size-3.5" />}
                >
                  {t.settings.ai.removeYes}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setConfirmRemove(false)}>
                  {t.common.cancel}
                </Button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmRemove(true)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-[12px] font-semibold text-muted transition-colors hover:text-danger"
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
              {t.settings.ai.removeYes}
            </button>
          )
        ) : null}
      </div>

      <div className="rounded-2xl border border-slate-900/8 bg-white/50 p-3.5">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden="true" />
          <div>
            <p className="text-[12.5px] font-semibold text-ink">{t.settings.ai.privacyTitle}</p>
            <p className="mt-1 text-[12px] leading-relaxed text-muted">{t.settings.ai.privacyBody}</p>
            <p className="mt-2 inline-flex items-center gap-1.5 text-[10.5px] font-semibold text-ink-soft">
              <LockKeyhole className="size-3" aria-hidden="true" />
              {t.settings.ai.encryption}:{' '}
              {protection === null
                ? '…'
                : protection === 'keystore'
                  ? t.settings.ai.keystore
                  : t.settings.ai.software}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
