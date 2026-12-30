import { useMemo, useState } from 'react';
import { ArrowRight, Download, ExternalLink, Search } from 'lucide-react';
import { REQUEST_TYPE_LABELS } from '../data/constants';
import type { JournalRequest } from '../types/journal';
import {
  computeAdminStats,
  computeSchoolOverview,
  computeTypeBreakdown,
  exportRequestsToCsv,
  formatBirthDate,
  formatRequestSubject,
  formatShortDate,
} from '../utils/journalLogic';
import { SCHOOL_IDS, type SchoolId, type SchoolProfile } from '../utils/schools';
import { StatusText } from './StatusText';

interface ArchiveViewProps {
  schoolSlug: string;
  requests: JournalRequest[];
  onOpenRequest: (request: JournalRequest) => void;
  isDirector?: boolean;
  allDirectorRequests?: JournalRequest[];
  schools?: Record<SchoolId, SchoolProfile>;
  activeSchoolId?: SchoolId;
  onChangeSchool?: (id: SchoolId) => void;
}

export function ArchiveView({
  schoolSlug,
  requests,
  onOpenRequest,
  isDirector = false,
  allDirectorRequests = [],
  schools,
  activeSchoolId,
  onChangeSchool,
}: ArchiveViewProps) {
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<'all_closed' | 'issued' | 'rejected'>('all_closed');
  const [breakdownScope, setBreakdownScope] = useState<'current' | 'all'>('current');

  const schoolOverviews = useMemo(() => {
    if (!isDirector || !schools) return [];
    const nowMs = Date.now();
    return SCHOOL_IDS.map((id) => ({
      school: schools[id],
      overview: computeSchoolOverview(allDirectorRequests, id, nowMs),
    }));
  }, [isDirector, schools, allDirectorRequests]);

  const closedRequests = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('ru-RU');
    return requests
      .filter((r) => {
        if (mode === 'all_closed') return r.status === 'issued' || r.status === 'rejected';
        return r.status === mode;
      })
      .filter((r) => {
        if (!q) return true;
        return `${r.displayCode} ${r.fullName} ${r.portalEmail} ${r.gradeClass} ${r.homeroomClass} ${r.subject} ${r.assignee} ${r.adminNote}`
          .toLocaleLowerCase('ru-RU')
          .includes(q);
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [requests, query, mode]);

  const adminStats = useMemo(() => computeAdminStats(requests), [requests]);
  const typeBreakdown = useMemo(() => {
    const source = isDirector && breakdownScope === 'all' ? allDirectorRequests : requests;
    return computeTypeBreakdown(source);
  }, [isDirector, breakdownScope, allDirectorRequests, requests]);

  const downloadCsv = (csv: string, fileName: string) => {
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleExport = () => {
    const csv = exportRequestsToCsv(closedRequests);
    downloadCsv(csv, `${schoolSlug}-journals-archive.csv`);
  };

  const handleExportAllSchools = () => {
    if (!schools || allDirectorRequests.length === 0) return;
    const csv = exportRequestsToCsv(allDirectorRequests, {
      sosh19: schools.sosh19.name,
      school2: schools.school2.name,
    });
    downloadCsv(csv, 'both-schools-journals-all.csv');
  };

  return (
    <div className="space-y-6">
      {isDirector && schoolOverviews.length > 0 && (
        <section
          aria-label="Сводка по обеим школам"
          className="rounded-xl border border-[var(--border-subtle)] bg-white overflow-hidden shadow-xs"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-5 py-3.5">
            <div>
              <h2 className="text-[15px] font-semibold text-[#141923]">Сводка по обеим школам</h2>
              <p className="text-[13px] text-[#5B6472]">
                Оперативная картина по заявкам сразу для двух школ — данные обновляются в реальном времени
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportAllSchools}
              disabled={allDirectorRequests.length === 0}
              className="inline-flex self-start sm:self-auto items-center gap-1.5 rounded-md border border-[#D8DCE5] bg-white px-3.5 py-2 text-[12px] font-medium text-[#141923] hover:bg-[#F3F4F6] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Экспорт обеих школ (CSV)
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[var(--border-subtle)]">
            {schoolOverviews.map(({ school, overview }) => {
              const isCurrent = activeSchoolId === school.id;
              const isSchool34 = school.id === 'school2';
              return (
                <div key={school.id} className="p-5 flex flex-col gap-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md font-mono text-[13px] font-bold text-white ${
                          isSchool34 ? 'bg-[#047857]' : 'bg-[#3730A3]'
                        }`}
                      >
                        {school.badge}
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-[15px] font-semibold text-[#141923] truncate">
                          {school.name}
                        </h3>
                        <p className="text-[12px] text-[#6B7280]">
                          Всего заявок: <span className="font-mono font-medium text-[#141923] tabular-nums">{overview.total}</span>
                        </p>
                      </div>
                    </div>
                    {isCurrent ? (
                      <span className="shrink-0 rounded-md bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] px-2.5 py-1 text-[12px] font-medium text-[#5B6472]">
                        Открыта
                      </span>
                    ) : (
                      onChangeSchool && (
                        <button
                          type="button"
                          onClick={() => onChangeSchool(school.id)}
                          className="shrink-0 inline-flex items-center gap-1 rounded-md border border-[#D8DCE5] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#1D4ED8] hover:bg-[#EEF2FF] transition-colors whitespace-nowrap"
                        >
                          Перейти
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )
                    )}
                  </div>

                  <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[12px]">
                    <div className="rounded-lg bg-[#F8FAFC] border border-[#ECEEF3] px-3 py-2">
                      <dt className="text-[#6B7280]">Открыто</dt>
                      <dd className="mt-0.5 font-mono text-[20px] font-bold tabular-nums text-[#141923]">
                        {overview.openCount}
                      </dd>
                      {overview.urgentOpenCount > 0 && (
                        <dd className="text-[11px] font-semibold text-[#B91C1C]">
                          Срочных: {overview.urgentOpenCount}
                        </dd>
                      )}
                    </div>
                    <div className="rounded-lg bg-[#F8FAFC] border border-[#ECEEF3] px-3 py-2">
                      <dt className="text-[#6B7280]">Новые</dt>
                      <dd className="mt-0.5 font-mono text-[20px] font-bold tabular-nums text-[var(--accent-primary)]">
                        {overview.newCount}
                      </dd>
                    </div>
                    <div className="rounded-lg bg-[#F8FAFC] border border-[#ECEEF3] px-3 py-2">
                      <dt className="text-[#6B7280]">В работе</dt>
                      <dd className="mt-0.5 font-mono text-[20px] font-bold tabular-nums text-[#B45309]">
                        {overview.inProgressCount}
                      </dd>
                    </div>
                    <div className="rounded-lg bg-[#F8FAFC] border border-[#ECEEF3] px-3 py-2">
                      <dt className="text-[#6B7280]">Выдано</dt>
                      <dd className="mt-0.5 font-mono text-[20px] font-bold tabular-nums text-[#047857]">
                        {overview.issuedCount}
                      </dd>
                      <dd className="text-[11px] text-[#6B7280]">
                        За 7 дн.: {overview.issuedThisWeek}
                      </dd>
                    </div>
                  </dl>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12px] pt-1 border-t border-[#ECEEF3]">
                    <div>
                      <p className="font-medium text-[#5B6472] mb-1">Топ классов в очереди</p>
                      {overview.topPendingClasses.length === 0 ? (
                        <p className="text-[#8A93A2]">Открытых заявок нет</p>
                      ) : (
                        <ul className="space-y-0.5 text-[#141923]">
                          {overview.topPendingClasses.map((item) => (
                            <li key={item.label} className="flex items-center justify-between gap-2">
                              <span className="truncate">{item.label}</span>
                              <span className="font-mono font-semibold text-[#5B6472] tabular-nums">
                                {item.count}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                    <div>
                      <p className="font-medium text-[#5B6472] mb-1">Топ предметов в очереди</p>
                      {overview.topPendingSubjects.length === 0 ? (
                        <p className="text-[#8A93A2]">Открытых заявок нет</p>
                      ) : (
                        <ul className="space-y-0.5 text-[#141923]">
                          {overview.topPendingSubjects.map((item) => (
                            <li key={item.label} className="flex items-center justify-between gap-2">
                              <span className="truncate">{item.label}</span>
                              <span className="font-mono font-semibold text-[#5B6472] tabular-nums">
                                {item.count}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section className="rounded-xl border border-[var(--border-subtle)] bg-white overflow-hidden shadow-xs">
        <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-5 py-3.5">
          <h2 className="text-[15px] font-semibold text-[#141923]">Нагрузка администрации</h2>
          <p className="text-[13px] text-[#5B6472]">Сколько заявок обработал каждый сотрудник</p>
        </div>
        {adminStats.length === 0 ? (
          <p className="px-5 py-8 text-[13px] text-[#6B7280]">Пока нет назначенных заявок.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-[#ECEEF3] bg-[#FAFBFD] text-[12px] font-medium text-[#5B6472]">
                  <th className="py-2.5 pl-5 pr-3">Администратор</th>
                  <th className="py-2.5 px-3 text-right">Выполнено</th>
                  <th className="py-2.5 px-3 text-right">В работе</th>
                  <th className="py-2.5 pl-3 pr-5 text-right">Отклонено</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEEF3]">
                {adminStats.map((row) => (
                  <tr key={row.admin}>
                    <td className="py-2.5 pl-5 pr-3 font-medium text-[#141923]">{row.admin}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#15803D]">
                      {row.issued}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#B45309]">
                      {row.inProgress}
                    </td>
                    <td className="py-2.5 pl-3 pr-5 text-right font-mono tabular-nums text-[#B91C1C]">
                      {row.rejected}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-xl border border-[var(--border-subtle)] bg-white overflow-hidden shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-5 py-3.5">
          <div>
            <h2 className="text-[15px] font-semibold text-[#141923]">Заявки по типам</h2>
            <p className="text-[13px] text-[#5B6472]">
              Распределение запросов, включая замену предмета в журнале
            </p>
          </div>
          {isDirector && allDirectorRequests.length > 0 && (
            <div className="inline-flex self-start items-center gap-1 rounded-md bg-[#EAECEF] p-1">
              <button
                type="button"
                onClick={() => setBreakdownScope('current')}
                className={`rounded px-2.5 py-1 text-[12px] font-medium whitespace-nowrap transition-colors ${
                  breakdownScope === 'current'
                    ? 'bg-white text-[#141923] shadow-xs'
                    : 'text-[#5B6472] hover:text-[#141923]'
                }`}
              >
                Текущая школа
              </button>
              <button
                type="button"
                onClick={() => setBreakdownScope('all')}
                className={`rounded px-2.5 py-1 text-[12px] font-medium whitespace-nowrap transition-colors ${
                  breakdownScope === 'all'
                    ? 'bg-white text-[#141923] shadow-xs'
                    : 'text-[#5B6472] hover:text-[#141923]'
                }`}
              >
                Обе школы
              </button>
            </div>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[500px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#ECEEF3] bg-[#FAFBFD] text-[12px] font-medium text-[#5B6472]">
                <th className="py-2.5 pl-5 pr-3">Тип запроса</th>
                <th className="py-2.5 px-3 text-right">Всего</th>
                <th className="py-2.5 px-3 text-right">В очереди</th>
                <th className="py-2.5 px-3 text-right">Выполнено</th>
                <th className="py-2.5 pl-3 pr-5 text-right">Отклонено</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECEEF3]">
              {typeBreakdown.map((row) => (
                <tr
                  key={row.type}
                  className={row.type === 'subject_change' ? 'bg-[#EFF6FF]/45' : undefined}
                >
                  <td
                    className={`py-2.5 pl-5 pr-3 font-medium ${
                      row.type === 'subject_change' ? 'text-[#1E3A8A]' : 'text-[#141923]'
                    }`}
                  >
                    {REQUEST_TYPE_LABELS[row.type]}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-[#141923]">
                    {row.total}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#B45309]">
                    {row.open}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#15803D]">
                    {row.issued}
                  </td>
                  <td className="py-2.5 pl-3 pr-5 text-right font-mono tabular-nums text-[#B91C1C]">
                    {row.rejected}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6B7280]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Поиск по архиву выдач"
              aria-label="Поиск по архиву"
              className="w-full rounded-md border border-[#D8DCE5] bg-white pl-9 pr-3 py-2 text-[14px] text-[#141923] placeholder:text-[#8A93A2] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
            />
          </div>
          <div className="inline-flex self-start items-center gap-1 rounded-md bg-[#EAECEF] p-1">
            {(
              [
                ['all_closed', 'Все закрытые'],
                ['issued', 'Выполненные'],
                ['rejected', 'Отклоненные'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setMode(key)}
                className={`rounded px-3 py-1.5 text-[12px] font-medium whitespace-nowrap transition-colors ${
                  mode === key
                    ? 'bg-white text-[#141923] shadow-xs'
                    : 'text-[#5B6472] hover:text-[#141923]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={handleExport}
          disabled={closedRequests.length === 0}
          className="inline-flex self-start sm:self-auto items-center gap-1.5 rounded-md border border-[#D8DCE5] bg-white px-3.5 py-2 text-[13px] font-medium text-[#141923] hover:bg-[#F3F4F6] disabled:opacity-50 whitespace-nowrap"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          Экспорт CSV
        </button>
      </div>

      <section className="rounded-xl border border-[var(--border-subtle)] bg-white overflow-hidden shadow-xs">
        {closedRequests.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-[15px] font-semibold text-[#141923]">В архиве пока пусто</p>
            <p className="mt-1 text-[13px] text-[#5B6472]">
              Когда заявки получат статус «Выполнено» или «Отклонено», они появятся здесь.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-[#E2E5EC] bg-[#FAFBFD] text-[12px] font-medium text-[#5B6472]">
                  <th className="py-3 pl-5 pr-3">Номер</th>
                  <th className="py-3 px-3">ФИО</th>
                  <th className="py-3 px-3">Класс и предмет</th>
                  <th className="py-3 px-3">Статус</th>
                  <th className="py-3 px-3">Выдал(а)</th>
                  <th className="py-3 px-3">Дата</th>
                  <th className="py-3 pl-3 pr-5 text-right">Журнал</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEEF3]">
                {closedRequests.map((req) => (
                  <tr key={req.id} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="py-3 pl-5 pr-3 font-mono text-[12px] text-[#3D4655] tabular-nums whitespace-nowrap">
                      {req.displayCode}
                    </td>
                    <td className="py-3 px-3">
                      <button
                        type="button"
                        onClick={() => onOpenRequest(req)}
                        className="font-semibold text-[#141923] hover:text-[#1D4ED8] text-left"
                      >
                        {req.fullName}
                      </button>
                      <div className="text-[12px] text-[#6B7280] break-all">
                        Портал: {req.portalEmail} · ДР: {formatBirthDate(req.birthDate)}
                      </div>
                      <div className="text-[12px] text-[#6B7280] break-all">
                        Логин: {req.ownerEmail}
                        {req.contact ? ` · VK ID: ${req.contact}` : ''}
                      </div>
                      <div className="text-[12px] text-[#6B7280]">
                        {REQUEST_TYPE_LABELS[req.type]}
                        {req.urgent ? ' · Срочно' : ''}
                        {' · '}
                        <span className={req.pdConsent ? 'text-[#15803D]' : 'text-[#8A93A2]'}>
                          {req.pdConsent ? 'Согласие на ОПД: да' : 'Согласие на ОПД: нет'}
                        </span>
                      </div>
                      {req.comment && (
                        <div className="mt-1 text-[12px] text-[#3D4655] max-w-md">
                          Комментарий: {req.comment}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <div className="text-[13px] font-semibold text-[#141923]">
                        Класс: {req.gradeClass}
                      </div>
                      <div className="text-[13px] text-[#3D4655]">
                        Предмет: {formatRequestSubject(req)}
                      </div>
                      <div className="text-[12px] text-[#6B7280]">Период: {req.period}</div>
                      <div className="text-[12px] text-[#6B7280]">
                        Кл. рук.: {req.hasHomeroom && req.homeroomClass ? req.homeroomClass : 'Нет'}
                      </div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <StatusText status={req.status} />
                    </td>
                    <td className="py-3 px-3 text-[#3D4655] whitespace-nowrap">
                      {req.assignee || '—'}
                    </td>
                    <td className="py-3 px-3 font-mono text-[12px] text-[#5B6472] tabular-nums whitespace-nowrap">
                      {formatShortDate(req.updatedAt)}
                    </td>
                    <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                      {req.journalUrl ? (
                        <a
                          href={req.journalUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[12px] font-medium text-[#1D4ED8] hover:underline"
                        >
                          Открыть
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onOpenRequest(req)}
                          className="text-[12px] font-medium text-[#5B6472] hover:text-[#141923]"
                        >
                          {req.status === 'rejected' ? 'Причина' : 'Без ссылки'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
