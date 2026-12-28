import { Palette } from 'lucide-react';
import { THEME_OPTIONS, type ThemeId } from '../utils/theme';

interface ThemePickerProps {
  theme: ThemeId;
  onChange: (theme: ThemeId) => void;
  variant?: 'light' | 'dark';
}

export function ThemePicker({ theme, onChange, variant = 'light' }: ThemePickerProps) {
  if (variant === 'dark') {
    return (
      <div className="space-y-2">
        <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-white/65">
          <Palette className="h-3.5 w-3.5" aria-hidden="true" />
          Цвет оформления
        </p>
        <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Выбор цветовой темы">
          {THEME_OPTIONS.map((opt) => {
            const active = theme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChange(opt.id)}
                aria-pressed={active}
                className={`flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[12px] font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white text-[#141923]'
                    : 'bg-white/10 text-white/90 hover:bg-white/20'
                }`}
              >
                <span
                  className="h-3 w-3 rounded-full shrink-0 border border-black/15"
                  style={{ backgroundColor: opt.accentHex }}
                  aria-hidden="true"
                />
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <p className="flex items-center gap-1.5 text-[12px] font-semibold text-[#3D4655]">
        <Palette className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
        Выберите цветовое оформление
      </p>
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Варианты цветовой темы">
        {THEME_OPTIONS.map((opt) => {
          const active = theme === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange(opt.id)}
              aria-pressed={active}
              className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-left transition-all ${
                active
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]/55 text-[#141923] ring-1 ring-[var(--accent-primary)]'
                  : 'border-[var(--border-subtle)] bg-white text-[#3D4655] hover:border-[var(--accent-primary)]/50'
              }`}
            >
              <span className="flex -space-x-1 shrink-0" aria-hidden="true">
                <span
                  className="h-4 w-4 rounded-full ring-1 ring-white"
                  style={{ backgroundColor: opt.sidebarHex }}
                />
                <span
                  className="h-4 w-4 rounded-full ring-1 ring-white"
                  style={{ backgroundColor: opt.accentHex }}
                />
              </span>
              <span className="min-w-0">
                <span className="block text-[13px] font-semibold leading-tight text-[#141923]">
                  {opt.label}
                </span>
                <span className="hidden sm:block text-[11px] leading-tight text-[#5B6472] truncate">
                  {opt.description}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
