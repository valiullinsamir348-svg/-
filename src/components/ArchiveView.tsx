import { useMemo, useState } from 'react';
import { Download, ExternalLink, Search } from 'lucide-react';
import { REQUEST_TYPE_LABELS } from '../data/constants';
import type { JournalRequest } from '../types/journal';
import {
  computeAdminStats,
  exportRequestsToCsv,
  formatBirthDate,
  formatShortDate,
} from '../utils/journalLogic';
import { StatusText } from './StatusText';

interface ArchiveViewProps {
  schoolSlug: string;
  requests: JournalRequest[];
  onOpenRequest: (request: JournalRequest) => void;
}

export function ArchiveView({ schoolSlug, requests, onOpenRequest }: ArchiveViewProps) {
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<'all_closed' | 'issued' | 'rejected'>('all_closed');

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

  const handleExport = () => {
    const csv = exportRequestsToCsv(closedRequests);
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${schoolSlug}-journals-archive.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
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
                      <div className="text-[13px] text-[#3D4655]">Предмет: {req.subject}</div>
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
