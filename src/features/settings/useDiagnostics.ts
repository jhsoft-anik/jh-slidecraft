import { Capacitor } from '@capacitor/core';
import { APP } from '@/config/app';
import { useByok } from '@/features/byok/useByok';
import { useSettings } from './useSettings';
import { getVaultProtection } from '@/lib/vault';

export function useDiagnostics() {
  const { language, deckLanguage } = useSettings();
  const { activeProvider, meta, models } = useByok();

  return async function collectDiagnostics(): Promise<string> {
    const protection = await getVaultProtection();
    const platform = Capacitor.getPlatform();
    const native = Capacitor.isNativePlatform() ? 'native' : 'web';
    const userAgent =
      typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 180) : 'unknown';

    return [
      `${APP.name} ${APP.version} (${APP.buildChannel})`,
      `Package: com.jhsoft.slidecraft`,
      `Platform: ${platform} · ${native}`,
      `Interface: ${language} · Deck: ${deckLanguage}`,
      `Engine: ${activeProvider} · ${models[activeProvider]}`,
      `Key: ${meta[activeProvider] ? 'saved' : 'none'}`,
      `Vault: ${protection}`,
      `UA: ${userAgent}`,
    ].join('\n');
  };
}
