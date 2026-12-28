import { ArrowLeftRight } from 'lucide-react';
import { SCHOOL_IDS, type SchoolId, type SchoolProfile } from '../utils/schools';

interface SchoolSwitcherProps {
  activeSchoolId: SchoolId;
  schools: Record<SchoolId, SchoolProfile>;
  onChangeSchool: (schoolId: SchoolId) => void;
  variant?: 'dark' | 'light' | 'compact';
}

export function SchoolSwitcher({
  activeSchoolId,
  schools,
  onChangeSchool,
  variant = 'dark',
}: SchoolSwitcherProps) {
  const nextSchoolId: SchoolId = activeSchoolId === 'sosh19' ? 'school2' : 'sosh19';
  const nextSchool = schools[nextSchoolId];

  if (variant === 'compact') {
    return (
      <button
        type="button"
        onClick={() => onChangeSchool(nextSchoolId)}
        title={`Переключить на: ${nextSchool.name}`}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#141923] hover:bg-[var(--accent-soft)]/60 transition-colors whitespace-nowrap"
      >
        <ArrowLeftRight className="h-3.5 w-3.5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
        <span className="truncate max-w-[110px]">{nextSchool.name}</span>
      </button>
    );
  }

  const isDark = variant === 'dark';

  return (
    <div className="space-y-1.5">
      <p
        className={`text-[11px] font-medium uppercase tracking-wider ${
          isDark ? 'text-white/60' : 'text-white/75'
        }`}
      >
        Школа
      </p>
      <div
        role="group"
        aria-label="Переключение школы"
        className={`grid grid-cols-2 gap-1 rounded-lg p-1 border ${
          isDark
            ? 'bg-black/20 border-white/15'
            : 'bg-black/15 border-white/25 backdrop-blur-xs'
        }`}
      >
        {SCHOOL_IDS.map((id) => {
          const school = schools[id];
          const active = activeSchoolId === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={active}
              onClick={() => onChangeSchool(id)}
              title={school.name}
              className={`flex items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-[12px] font-semibold transition-colors min-w-0 ${
                active
                  ? 'bg-white text-[#141923] shadow-xs'
                  : 'text-white/80 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded text-[10px] font-bold ${
                  id === 'school2'
                    ? active
                      ? 'bg-[#047857] text-white'
                      : 'bg-[#059669]/40 text-white'
                    : active
                      ? 'bg-[var(--accent-primary)] text-white'
                      : 'bg-white/20 text-white'
                }`}
              >
                {school.badge}
              </span>
              <span className="truncate">{school.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
