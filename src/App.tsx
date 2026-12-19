import { useEffect, useState } from 'react';
import { AmbientBackdrop } from '@/components/layout/AmbientBackdrop';
import { AppHeader } from '@/components/layout/AppHeader';
import { SplashScreen } from '@/components/splash/SplashScreen';
import { HomeHub } from '@/features/studio/pages/HomeHub';
import { DeckStudio } from '@/features/studio/DeckStudio';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { DeveloperModal } from '@/features/developer/DeveloperModal';
import { TemplateGalleryPage } from '@/features/studio/pages/TemplateGalleryPage';
import { TemplatePreviewPage } from '@/features/studio/pages/TemplatePreviewPage';
import { Web3dStudioPage } from '@/features/studio/pages/Web3dStudioPage';
import { useSettings } from '@/features/settings/useSettings';
import { useByok } from '@/features/byok/useByok';
import { useBackHandler } from '@/lib/back-navigation';

const SKIP_SPLASH =
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('skipSplash');

type AppView = 'hub' | 'studio' | 'settings' | 'developer' | 'template-gallery' | 'template-preview' | 'web3d';

export default function App() {
  const { ready: settingsReady } = useSettings();
  const { ready: byokReady } = useByok();
  const [phase, setPhase] = useState(0); // 0=splash, 1=leaving, 2=ready
  const [minElapsed, setMinElapsed] = useState(false);
  const [view, setView] = useState<AppView>('hub');
  const [studioMode, setStudioMode] = useState<'ai' | 'manual'>('ai');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);

  useEffect(() => {
    if (SKIP_SPLASH) return;
    const timer = window.setTimeout(() => setMinElapsed(true), 1800);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (phase === 0 && minElapsed && settingsReady && byokReady) {
      setPhase(1);
    }
  }, [phase, minElapsed, settingsReady, byokReady]);

  useEffect(() => {
    if (phase === 1) {
      const timer = window.setTimeout(() => setPhase(2), 560);
      return () => window.clearTimeout(timer);
    }
  }, [phase]);

  useBackHandler(100, () => {
    if (phase < 2) return true;
    if (view === 'settings' || view === 'developer' || view === 'web3d') {
      setView('hub');
      return true;
    }
    if (view === 'template-preview') {
      setView('template-gallery');
      return true;
    }
    if (view === 'template-gallery') {
      setView('hub');
      return true;
    }
    if (view === 'hub') {
      return false; // Allow app exit
    }
    // view === 'studio': let DeckStudio's handler (priority 50) handle it
    return false;
  });

  function handleUseTemplateWithAI(templateId: string) {
    setSelectedTemplateId(templateId);
    setStudioMode('ai');
    setView('studio');
  }

  function handleEditTemplateManually(templateId: string) {
    setSelectedTemplateId(templateId);
    setStudioMode('manual');
    setView('studio');
  }

  const fullScreen =
    view === 'settings' ||
    view === 'developer' ||
    view === 'web3d' ||
    view === 'template-gallery' ||
    view === 'template-preview';

  return (
    <div data-entered={phase !== 0 ? 'true' : 'false'}>
      <AmbientBackdrop />

      {view === 'settings' ? (
        <SettingsPage
          onClose={() => setView('hub')}
          initialTab="ai"
          onOpenDeveloper={() => setView('developer')}
          onKeySaved={() => setView('hub')}
        />
      ) : null}

      {view === 'developer' ? (
        <DeveloperModal open onClose={() => setView('hub')} onBackToSettings={() => setView('settings')} />
      ) : null}

      {view === 'web3d' ? (
        <Web3dStudioPage onClose={() => setView('hub')} onOpenSettings={() => setView('settings')} />
      ) : null}

      {view === 'template-gallery' ? (
        <TemplateGalleryPage
          onSelectTemplate={(id) => {
            setSelectedTemplateId(id);
            setView('template-preview');
          }}
          onClose={() => setView('hub')}
        />
      ) : null}

      {view === 'template-preview' && selectedTemplateId ? (
        <TemplatePreviewPage
          templateId={selectedTemplateId}
          onClose={() => setView('template-gallery')}
          onUseWithAI={handleUseTemplateWithAI}
          onEditManually={handleEditTemplateManually}
        />
      ) : null}

      {!fullScreen ? (
        <div
          className="app-shell flex min-h-dvh flex-col"
          aria-hidden={phase < 2 ? undefined : false}
          inert={phase < 2}
        >
          <AppHeader
            view="studio"
            onNavigate={() => setView('studio')}
            onOpenSettings={() => setView('settings')}
          />
          {view === 'hub' ? (
            <HomeHub
              onCreateAI={() => { setSelectedTemplateId(null); setStudioMode('ai'); setView('studio'); }}
              onCreateManual={() => { setSelectedTemplateId(null); setStudioMode('manual'); setView('studio'); }}
              onUseTemplate={() => setView('template-gallery')}
              onCreateWeb3d={() => setView('web3d')}
            />
          ) : null}
          {view === 'studio' ? (
            <DeckStudio
              onBackToHub={() => setView('hub')}
              studioMode={studioMode}
              initialTemplateId={selectedTemplateId ?? undefined}
            />
          ) : null}
        </div>
      ) : null}

      {phase !== 2 ? <SplashScreen leaving={phase === 1} /> : null}
    </div>
  );
}
