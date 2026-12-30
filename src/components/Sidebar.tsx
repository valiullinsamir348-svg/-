import { Archive, BookOpen, Inbox, LogOut, Shield, Snowflake, Users, X } from 'lucide-react';
import type { UserRole, ViewSection } from '../types/journal';
import type { SchoolId, SchoolProfile } from '../utils/schools';
import type { ThemeId } from '../utils/theme';
import { SchoolSwitcher } from './SchoolSwitcher';
import { ThemePicker } from './ThemePicker';

interface SidebarProps {
  activeSchoolId: SchoolId;
  schools: Record<SchoolId, SchoolProfile>;
  onChangeSchool: (schoolId: SchoolId) => void;
  activeSection: ViewSection;
  onSelectSection: (section: ViewSection) => void;
  role: UserRole;
  isDirector?: boolean;
  blockedCount?: number;
  userEmail: string;
  userName: string;
  openCount: number;
  adminCount: number;
  mobileOpen: boolean;
  theme: ThemeId;
  onChangeTheme: (theme: ThemeId) => void;
  winterMode: boolean;
  onToggleWinter: () => void;
  onCloseMobile: () => void;
  onSignOut: () => void;
}

export function Sidebar({
  activeSchoolId,
  schools,
  onChangeSchool,
  activeSection,
  onSelectSection,
  role,
  isDirector = false,
  blockedCount = 0,
  userEmail,
  userName,
  openCount,
  adminCount,
  mobileOpen,
  theme,
  onChangeTheme,
  winterMode,
  onToggleWinter,
  onCloseMobile,
  onSignOut,
}: SidebarProps) {
  const activeSchool = schools[activeSchoolId];
  const navItems: Array<{
    id: ViewSection;
    label: string;
    icon: typeof Inbox;
    count?: number;
  }> =
    role === 'admin'
      ? [
          { id: 'queue', label: 'Заявки', icon: Inbox, count: openCount },
          { id: 'archive', label: 'Архив выдач', icon: Archive },
          { id: 'admins', label: 'Администрация', icon: Shield, count: adminCount },
          ...(isDirector
            ? [
                {
                  id: 'participants' as ViewSection,
                  label: 'Реестр участников',
                  icon: Users,
                  count: blockedCount > 0 ? blockedCount : undefined,
                },
              ]
            : []),
        ]
      : [{ id: 'my_requests', label: 'Подать заявку', icon: BookOpen, count: openCount }];

  const content = (
    <div className="flex h-full flex-col bg-[var(--sidebar-bg)] text-white transition-colors">
      <div className="flex items-center justify-between px-5 h-16 border-b border-[var(--sidebar-border)]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-[#141923] text-xs font-bold tracking-tight shadow-sm">
            {activeSchool.badge}
          </div>
          <span className="text-[15px] font-bold tracking-tight text-white whitespace-nowrap truncate">
            {activeSchool.name}
          </span>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden rounded-md p-1.5 text-white/75 hover:bg-white/15 hover:text-white"
          aria-label="Закрыть меню"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-3 pt-3 pb-2 border-b border-[var(--sidebar-border)]">
        <SchoolSwitcher
          activeSchoolId={activeSchoolId}
          schools={schools}
          onChangeSchool={onChangeSchool}
          variant="dark"
        />
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Разделы портала">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectSection(item.id);
                onCloseMobile();
              }}
              aria-current={active ? 'page' : undefined}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-[14px] font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[var(--sidebar-active-bg)] text-white'
                  : 'text-white/75 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {item.label}
              </span>
              {typeof item.count === 'number' && (
                <span
                  className={`font-mono text-[12px] tabular-nums ${
                    active ? 'text-white font-semibold' : 'text-white/65'
                  }`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-[var(--sidebar-border)] px-4 py-4 space-y-4">
        <ThemePicker theme={theme} onChange={onChangeTheme} variant="dark" />
        <button
          type="button"
          onClick={onToggleWinter}
          aria-pressed={winterMode}
          className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-[12px] font-medium transition-colors whitespace-nowrap ${
            winterMode
              ? 'bg-sky-200/20 text-sky-100 ring-1 ring-sky-200/35 hover:bg-sky-200/30'
              : 'bg-white/10 text-white/75 hover:bg-white/20 hover:text-white'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            <Snowflake className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Зимняя атмосфера
          </span>
          <span className="text-[11px] font-semibold opacity-90">
            {winterMode ? 'Вкл' : 'Выкл'}
          </span>
        </button>

        <div className="border-t border-[var(--sidebar-border)] pt-3 min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wider text-white/65">
            {role === 'admin' ? 'Администрация' : 'Учитель'}
          </p>
          <p className="mt-0.5 text-[13px] font-semibold text-white truncate">
            {userName || userEmail}
          </p>
          <p className="text-[12px] text-white/70 truncate">{userEmail}</p>
        </div>

        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-[13px] font-medium text-white hover:bg-white/20 transition-colors whitespace-nowrap"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Выйти
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-64 shrink-0 h-screen sticky top-0">{content}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#141923]/45 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full">{content}</aside>
        </div>
      )}
    </>
  );
}
