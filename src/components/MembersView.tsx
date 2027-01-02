import { useMemo, useState } from 'react';
import { Check, Copy, Download, Search, Trash2 } from 'lucide-react';
import { DIRECTOR_EMAIL } from '../firebase/client';
import type { AdminMember, JournalRequest, RegisteredUser } from '../types/journal';
import {
  buildMemberRegistry,
  exportMembersToCsv,
  formatShortDate,
} from '../utils/journalLogic';
import type { SchoolId, SchoolProfile } from '../utils/schools';

interface MembersViewProps {
  schoolSlug: string;
  members: RegisteredUser[];
  allDirectorMembers?: RegisteredUser[];
  admins: AdminMember[];
  allDirectorAdmins?: AdminMember[];
  requests: JournalRequest[];
  allDirectorRequests?: JournalRequest[];
  schools: Record<SchoolId, SchoolProfile>;
  activeSchoolId: SchoolId;
  isDirector: boolean;
  loading: boolean;
  currentUserUid: string;
  onDeleteMember?: (userId: string) => Promise<void>;
}

type RoleFilter = 'all' | 'admin' | 'teacher';

export function MembersView({
  schoolSlug,
  members,
  allDirectorMembers = [],
  admins,
  allDirectorAdmins = [],
  requests,
  allDirectorRequests = [],
  schools,
  activeSchoolId,
  isDirector,
  loading,
  currentUserUid,
  onDeleteMember,
}: MembersViewProps) {
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [scope, setScope] = useState<'current' | 'all'>('current');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteUid, setConfirmDeleteUid] = useState<string | null>(null);
  const [deletingUid, setDeletingUid] = useState<string | null>(null);

  const registryRows = useMemo(() => {
    const showAll = isDirector && scope === 'all';
    return buildMemberRegistry({
      registeredUsers: showAll ? allDirectorMembers : members,
      admins: showAll ? allDirectorAdmins : admins,
      requests: showAll ? allDirectorRequests : requests,
      directorEmail: DIRECTOR_EMAIL,
      schoolFilter: showAll ? 'all' : activeSchoolId,
    });
  }, [
    isDirector,
    scope,
    allDirectorMembers,
    members,
    allDirectorAdmins,
    admins,
    allDirectorRequests,
    requests,
    activeSchoolId,
  ]);

  const summary = useMemo(() => {
    let adminCount = 0;
    let teacherCount = 0;
    let enteredAfterUpdate = 0;
    for (const row of registryRows) {
      if (row.roleKind === 'teacher') teacherCount += 1;
      else adminCount += 1;
      if (row.hasRegistryDoc) enteredAfterUpdate += 1;
    }
    return { total: registryRows.length, adminCount, teacherCount, enteredAfterUpdate };
  }, [registryRows]);

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('ru-RU');
    return registryRows.filter((row) => {
      if (roleFilter === 'admin' && row.roleKind === 'teacher') return false;
      if (roleFilter === 'teacher' && row.roleKind !== 'teacher') return false;
      if (!q) return true;
      const schoolsText = row.schoolIds.map((id) => schools[id]?.name ?? id).join(' ');
      return `${row.displayName} ${row.email} ${row.roleLabel} ${row.position} ${schoolsText} ${row.sourceLabel}`
        .toLocaleLowerCase('ru-RU')
        .includes(q);
    });
  }, [registryRows, query, roleFilter, schools]);

  const handleCopyEmail = async (key: string, email: string) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(email);
        setCopiedId(key);
        window.setTimeout(() => {
          setCopiedId((prev) => (prev === key ? null : prev));
        }, 2000);
      }
    } catch {
      // Clipboard unavailable — user can select text directly.
    }
  };

  const handleExport = () => {
    const csv = exportMembersToCsv(
      filtered.map((row) => ({
        member: {
          displayName: row.displayName,
          email: row.email,
          emailVerified: row.emailVerified,
          firstSeenAt: row.firstSeenAt,
          lastSeenAt: row.lastSeenAt,
        },
        roleLabel: row.position ? `${row.roleLabel} (${row.position})` : row.roleLabel,
        schoolLabel: row.schoolIds.map((id) => schools[id]?.name ?? id).join(', '),
        requestCount: row.requestCount,
      })),
    );
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download =
      isDirector && scope === 'all'
        ? 'both-schools-members.csv'
        : `${schoolSlug}-members.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleDelete = async (uid: string) => {
    if (!onDeleteMember) return;
    setDeletingUid(uid);
    try {
      await onDeleteMember(uid);
      setConfirmDeleteUid(null);
    } finally {
      setDeletingUid((prev) => (prev === uid ? null : prev));
    }
  };

  return (
    <div className="space-y-6">
      <section
        aria-label="Сводка по участникам"
        className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[var(--border-subtle)] rounded-xl overflow-hidden shadow-xs"
      >
        <div className="border-t-[3px] border-t-[var(--accent-primary)] border-r border-b lg:border-b-0 border-[var(--border-subtle)] px-5 py-4">
          <div className="text-[13px] font-medium text-[#5B6472]">Всего участников</div>
          <div className="mt-1 font-mono text-[28px] leading-tight font-bold tabular-nums text-[var(--accent-primary)]">
            {summary.total}
          </div>
          <div className="mt-1 text-[12px] text-[#6B7280]">Входы, админы и заявки</div>
        </div>
        <div className="border-t-[3px] border-t-[#059669] border-b lg:border-b-0 lg:border-r border-[var(--border-subtle)] px-5 py-4">
          <div className="text-[13px] font-medium text-[#5B6472]">Учителя</div>
          <div className="mt-1 font-mono text-[28px] leading-tight font-bold tabular-nums text-[#047857]">
            {summary.teacherCount}
          </div>
          <div className="mt-1 text-[12px] text-[#6B7280]">Без прав админа</div>
        </div>
        <div className="border-t-[3px] border-t-[#D97706] border-r border-[var(--border-subtle)] px-5 py-4">
          <div className="text-[13px] font-medium text-[#5B6472]">Администрация</div>
          <div className="mt-1 font-mono text-[28px] leading-tight font-bold tabular-nums text-[#B45309]">
            {summary.adminCount}
          </div>
          <div className="mt-1 text-[12px] text-[#6B7280]">Включая директора</div>
        </div>
        <div className="border-t-[3px] border-t-[#475569] px-5 py-4">
          <div className="text-[13px] font-medium text-[#5B6472]">Вошли в реестр</div>
          <div className="mt-1 font-mono text-[28px] leading-tight font-bold tabular-nums text-[#334155]">
            {summary.enteredAfterUpdate}
          </div>
          <div className="mt-1 text-[12px] text-[#6B7280]">После обновления</div>
        </div>
      </section>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6B7280]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Поиск по имени, должности или почте"
              aria-label="Поиск участников"
              className="w-full rounded-md border border-[#D8DCE5] bg-white pl-9 pr-3 py-2 text-[14px] text-[#141923] placeholder:text-[#8A93A2] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
            />
          </div>

          <div className="inline-flex self-start items-center gap-1 rounded-md bg-[#EAECEF] p-1">
            {(
              [
                ['all', 'Все'],
                ['teacher', 'Учителя'],
                ['admin', 'Администрация'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setRoleFilter(key)}
                className={`rounded px-3 py-1.5 text-[12px] font-medium whitespace-nowrap transition-colors ${
                  roleFilter === key
                    ? 'bg-white text-[#141923] shadow-xs'
                    : 'text-[#5B6472] hover:text-[#141923]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {isDirector && (
            <div className="inline-flex self-start items-center gap-1 rounded-md bg-[#EAECEF] p-1">
              <button
                type="button"
                onClick={() => setScope('current')}
                className={`rounded px-3 py-1.5 text-[12px] font-medium whitespace-nowrap transition-colors ${
                  scope === 'current'
                    ? 'bg-white text-[#141923] shadow-xs'
                    : 'text-[#5B6472] hover:text-[#141923]'
                }`}
              >
                {schools[activeSchoolId]?.name ?? 'Текущая'}
              </button>
              <button
                type="button"
                onClick={() => setScope('all')}
                className={`rounded px-3 py-1.5 text-[12px] font-medium whitespace-nowrap transition-colors ${
                  scope === 'all'
                    ? 'bg-white text-[#141923] shadow-xs'
                    : 'text-[#5B6472] hover:text-[#141923]'
                }`}
              >
                Обе школы
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={handleExport}
          disabled={filtered.length === 0}
          className="inline-flex self-start lg:self-auto items-center gap-1.5 rounded-md border border-[#D8DCE5] bg-white px-3.5 py-2 text-[13px] font-medium text-[#141923] hover:bg-[#F3F4F6] disabled:opacity-50 whitespace-nowrap"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          Экспорт CSV
        </button>
      </div>

      <section className="rounded-xl border border-[var(--border-subtle)] bg-white overflow-hidden shadow-xs">
        <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-5 py-3.5">
          <h2 className="text-[15px] font-semibold text-[#141923]">Список участников</h2>
          <p className="text-[13px] text-[#5B6472]">
            Собирается автоматически из всех входов после обновления, списка «Администрация» и
            ранее поданных заявок учителей.
          </p>
        </div>

        {loading && registryRows.length === 0 ? (
          <div className="px-6 py-12 text-center text-[14px] text-[#5B6472]">
            Загрузка реестра участников...
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-[15px] font-semibold text-[#141923]">Участников пока нет</p>
            <p className="mt-1 text-[13px] text-[#5B6472]">
              {query.trim() || roleFilter !== 'all'
                ? 'По заданному фильтру никого не найдено.'
                : 'Когда учителя и администраторы войдут в портал или подадут заявки, они автоматически появятся здесь.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-[#E2E5EC] bg-[#FAFBFD] text-[12px] font-medium text-[#5B6472]">
                  <th className="py-3 pl-5 pr-3">Имя</th>
                  <th className="py-3 px-3">Почта</th>
                  <th className="py-3 px-3">Роль</th>
                  <th className="py-3 px-3">Школа</th>
                  <th className="py-3 px-3">Источник</th>
                  <th className="py-3 px-3 text-right">Заявок</th>
                  <th className="py-3 px-3">Последняя активность</th>
                  {isDirector && onDeleteMember && (
                    <th className="py-3 pl-3 pr-5 text-right">Действие</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEEF3]">
                {filtered.map((row) => {
                  const canDelete =
                    isDirector &&
                    Boolean(onDeleteMember) &&
                    row.hasRegistryDoc &&
                    row.roleKind !== 'director' &&
                    row.uid !== currentUserUid;
                  return (
                    <tr key={row.key} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="py-3 pl-5 pr-3">
                        <div className="font-semibold text-[#141923]">
                          {row.displayName || 'Без имени'}
                        </div>
                        {row.position && (
                          <div className="text-[12px] text-[#6B7280]">{row.position}</div>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[#3D4655] break-all">{row.email}</span>
                          <button
                            type="button"
                            onClick={() => void handleCopyEmail(row.key, row.email)}
                            title="Скопировать почту"
                            aria-label={`Скопировать почту ${row.email}`}
                            className="rounded p-1 text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#141923] shrink-0"
                          >
                            {copiedId === row.key ? (
                              <Check className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                        {row.emailVerified === true && (
                          <div className="text-[11px] font-medium text-[#15803D]">
                            Почта подтверждена
                          </div>
                        )}
                        {row.emailVerified === false && (
                          <div className="text-[11px] text-[#8A93A2]">
                            Почта не подтверждена
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={
                            row.roleKind === 'director'
                              ? 'font-semibold text-[#B45309]'
                              : row.roleKind === 'admin'
                                ? 'font-semibold text-[var(--accent-primary)]'
                                : 'text-[#3D4655]'
                          }
                        >
                          {row.roleLabel}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex flex-wrap gap-1">
                          {row.schoolIds.map((id) => (
                            <span
                              key={id}
                              className={`inline-flex items-center rounded px-2 py-0.5 text-[12px] font-medium whitespace-nowrap ${
                                id === 'school2'
                                  ? 'bg-[#D1FAE5]/70 text-[#047857]'
                                  : 'bg-[#EEF2FF] text-[#3730A3]'
                              }`}
                            >
                              {schools[id]?.name ?? id}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-[12px] text-[#5B6472]">
                        {row.sourceLabel}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#141923]">
                        {row.requestCount}
                      </td>
                      <td className="py-3 px-3 font-mono text-[12px] text-[#5B6472] tabular-nums whitespace-nowrap">
                        {row.lastSeenAt ? formatShortDate(row.lastSeenAt) : '—'}
                      </td>
                      {isDirector && onDeleteMember && (
                        <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                          {canDelete ? (
                            confirmDeleteUid === row.uid ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={deletingUid === row.uid}
                                  onClick={() => void handleDelete(row.uid)}
                                  className="rounded bg-[#B91C1C] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#991B1B] disabled:opacity-60"
                                >
                                  Удалить
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteUid(null)}
                                  className="text-[11px] font-medium text-[#5B6472] hover:text-[#141923]"
                                >
                                  Отмена
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteUid(row.uid)}
                                aria-label={`Удалить ${row.email} из реестра`}
                                className="inline-flex items-center gap-1 rounded p-1.5 text-[#6B7280] hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            )
                          ) : (
                            <span className="text-[12px] text-[#9CA3AF]">—</span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
