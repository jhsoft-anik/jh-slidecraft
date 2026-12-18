import { useState } from 'react';
import { DeckOutline, type DeckOutlineSlide } from '@/components/home/DeckOutline';
import { EngineCard } from '@/components/home/EngineCard';
import { FeatureGrid } from '@/components/home/FeatureGrid';
import { Hero } from '@/components/home/Hero';

export function HomeWorkspace({
  onOpenSettings,
  onOpenStudio,
}: {
  onOpenSettings: () => void;
  onOpenStudio: () => void;
}) {
  const defaultSlides: DeckOutlineSlide[] = [
    { id: 1, title: 'Title Slide', type: 'title' },
    { id: 2, title: 'Agenda', type: 'section', bulletCount: 3 },
    { id: 3, title: 'Key Priority 1', type: 'content', bulletCount: 3 },
    { id: 4, title: 'Key Priority 2', type: 'content', bulletCount: 3 },
    { id: 5, title: 'Key Priority 3', type: 'content', bulletCount: 3 },
    { id: 6, title: 'Conclusion', type: 'conclusion' },
  ];

  const [slides, setSlides] = useState<DeckOutlineSlide[]>(defaultSlides);

  function handleReorder(fromIndex: number, toIndex: number) {
    const next = [...slides];
    const [moved] = next.splice(fromIndex, 1);
    if (!moved) return;
    next.splice(toIndex, 0, moved);
    setSlides(next);
  }

  function handleDeleteSlide(slideId: number) {
    setSlides((current) => current.filter((slide) => slide.id !== slideId));
  }

  return (
    <main className="app-content">
      <Hero onOpenSettings={onOpenSettings} onOpenStudio={onOpenStudio} />
      <EngineCard onOpenSettings={onOpenSettings} onOpenStudio={onOpenStudio} />
      <FeatureGrid />
      <DeckOutline slides={slides} onReorder={handleReorder} onDelete={handleDeleteSlide} />
    </main>
  );
}
