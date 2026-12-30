import { useEffect } from 'react';
import { Bell, Lock, Sparkles, X } from 'lucide-react';
import type { ChangelogEntry } from '../data/changelog';

interface UpdatesModalProps {
  open: boolean;
  entries: ChangelogEntry[];
  unreadIds: string[];
  onClose: () => void;
}

export function UpdatesModal({ open, entries, unreadIds, onClose }: UpdatesModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const unreadSet = new Set(unreadIds);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="updates-modal-title"
    >
      <div
        className="fixed inset-0 bg-[#141923]/50 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-xl max-h-[85vh] flex flex-col rounded-xl border border-[var(--border-subtle)] bg-white shadow-xl overflow-hidden">
        <div className="h-1 theme-top-stripe w-full shrink-0" aria-hidden="true" />
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-6 py-4 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent-primary)]">
              <Bell className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="updates-modal-title"
                className="text-[16px] font-semibold text-[#141923] leading-snug"
              >
                Обновления системы
              </h2>
              <p className="text-[12px] text-[#5B6472]">
                Видно только администрации — учителя эти уведомления не получают
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно обновлений"
            className="rounded-md p-1.5 text-[#5B6472] hover:bg-[#EAECEF] hover:text-[#141923] transition-colors shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {entries.map((entry) => {
            const isNew = unreadSet.has(entry.id);
            return (
              <article
                key={entry.id}
                className={`rounded-lg border p-4 space-y-2 ${
                  isNew
                    ? 'border-[var(--accent-primary)]/35 bg-[var(--accent-soft)]/35'
                    : 'border-[var(--border-subtle)] bg-[#FAFBFD]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-[14px] font-semibold text-[#141923]">{entry.title}</h3>
                    {isNew && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-[var(--accent-primary)] px-2 py-0.5 text-[11px] font-semibold text-white">
                        <Sparkles className="h-3 w-3" aria-hidden="true" />
                        Новое
                      </span>
                    )}
                    {entry.audience === 'director' && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-[#FEF3C7] border border-[#FDE68A] px-2 py-0.5 text-[11px] font-semibold text-[#92400E]">
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        Только для директора
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-[12px] text-[#6B7280] tabular-nums">
                    {entry.date}
                  </span>
                </div>
                <ul className="space-y-1 text-[13px] text-[#3D4655] leading-relaxed list-disc pl-5">
                  {entry.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>

        <div className="border-t border-[var(--border-subtle)] bg-white px-6 py-3.5 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[var(--accent-primary)] px-5 py-2 text-[13px] font-medium text-white hover:bg-[var(--accent-primary-hover)] transition-colors"
          >
            Понятно
          </button>
        </div>
      </div>
    </div>
  );
}
