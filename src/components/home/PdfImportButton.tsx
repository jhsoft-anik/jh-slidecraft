import { Button } from '@/components/ui/Button';

export function PdfImportButton({ onImport }: { onImport: (pdfUrl: string) => void }) {
  return (
    <Button
      variant="secondary"
      onClick={() => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.pdf';
        input.className = 'hidden';
        input.onchange = async (e: any) => {
          const file = e.target.files?.[0];
          if (!file) return;
          const url = URL.createObjectURL(file);
          await onImport(url);
          URL.revokeObjectURL(url);
        };
        document.body.appendChild(input);
        input.click();
        document.body.removeChild(input);
      }}
      className="flex items-center gap-2 px-4 py-2 rounded-2xl border border-slate-900/8 bg-white/50 text-[12px] font-medium text-ink-soft hover:bg-white hover:text-ink"
    >
      <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="3" y="4" width="23" height="22" rx="2" ry="2"/>
        <line x1="7" y1="20" x2="17" y2="20"/>
        <line x1="12" y1="10" x2="12" y2="15"/>
      </svg>
      <span>Import PDF</span>
    </Button>
  );
}
