import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Search } from 'lucide-react';

export interface EditorCommand {
  id: string;
  label: string;
  /** Extra searchable words (usually English synonyms, whatever the UI language). */
  keywords?: string;
  /** Keyboard hint shown on the right, e.g. "Ctrl+Z". */
  hint?: string;
  icon?: ReactNode;
  disabled?: boolean;
  run: () => void;
}

export interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  commands: EditorCommand[];
  placeholder: string;
  emptyLabel: string;
}

/**
 * "Tell Me" style command search for the slide editor: type to filter every
 * editor action, then run one with Enter or a tap. Opened with the search
 * button or Ctrl/Cmd+K. Disabled commands are hidden so the list only ever
 * offers actions that will actually run.
 */
export function CommandPalette({ open, onClose, commands, placeholder, emptyLabel }: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const available = commands.filter((command) => !command.disabled);
    const needle = query.trim().toLowerCase();
    if (!needle) return available;
    return available.filter((command) =>
      `${command.label} ${command.keywords ?? ''}`.toLowerCase().includes(needle),
    );
  }, [commands, query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      inputRef.current?.focus();
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  const clampedIndex = Math.min(activeIndex, Math.max(0, filtered.length - 1));

  function runCommand(command: EditorCommand | undefined) {
    if (!command) return;
    onClose();
    command.run();
  }

  function handleKey(event: React.KeyboardEvent) {
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((current) => (filtered.length ? (current + 1) % filtered.length : 0));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((current) =>
        filtered.length ? (current - 1 + filtered.length) % filtered.length : 0,
      );
    } else if (event.key === 'Enter') {
      event.preventDefault();
      runCommand(filtered[clampedIndex]);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[80] flex items-start justify-center bg-black/40 px-3 pt-[10vh]"
      role="presentation"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-label={placeholder}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-slate-200 px-4">
          <Search className="size-4 shrink-0 text-muted" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={handleKey}
            placeholder={placeholder}
            aria-label={placeholder}
            className="min-h-12 min-w-0 flex-1 bg-transparent text-[14px] text-ink outline-none placeholder:text-muted"
          />
          <kbd className="shrink-0 rounded-md border border-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-muted">
            Esc
          </kbd>
        </div>
        <div className="max-h-[52vh] overflow-y-auto p-1.5" role="listbox" aria-label={placeholder}>
          {filtered.length ? (
            filtered.map((command, index) => (
              <button
                key={command.id}
                type="button"
                role="option"
                aria-selected={index === clampedIndex}
                className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium transition-colors ${
                  index === clampedIndex ? 'bg-iris/10 text-ink' : 'text-ink-soft hover:bg-slate-50'
                }`}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => runCommand(command)}
              >
                {command.icon ? <span className="shrink-0 text-iris">{command.icon}</span> : null}
                <span className="min-w-0 flex-1 truncate">{command.label}</span>
                {command.hint ? (
                  <span className="shrink-0 text-[11px] font-semibold text-muted">{command.hint}</span>
                ) : null}
              </button>
            ))
          ) : (
            <p className="px-3 py-6 text-center text-[13px] text-muted">{emptyLabel}</p>
          )}
        </div>
      </div>
    </div>
  );
}
