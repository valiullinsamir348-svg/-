import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Columns3,
  Copy,
  ExternalLink,
  FileText,
  List,
  Plus,
  Search,
} from 'lucide-react';
import { REQUEST_TYPE_LABELS, STATUS_LABELS, STATUS_ORDER } from '../data/constants';
import type {
  JournalRequest,
  PortalStats,
  QueueLayout,
  RequestStatus,
  RequestType,
  UserRole,
} from '../types/journal';
import {
  formatBirthDate,
  formatJournalCreationData,
  formatRequestSubject,
  formatShortDate,
  formatWaitingAge,
  normalizeVkUrl,
} from '../utils/journalLogic';
import { StatusText } from './StatusText';

interface QueueViewProps {
  requests: JournalRequest[];
  allRequests: JournalRequest[];
  stats: PortalStats;
  role: UserRole;
  loading: boolean;
  layout: QueueLayout;
  onChangeLayout: (layout: QueueLayout) => void;
  query: string;
  onChangeQuery: (query: string) => void;
  statusFilter: RequestStatus | 'all';
  onChangeStatusFilter: (status: RequestStatus | 'all') => void;
  gradeFilter: string;
  onChangeGradeFilter: (grade: string) => void;
  subjectFilter: string;
  onChangeSubjectFilter: (subject: string) => void;
  typeFilter: RequestType | 'all';
  onChangeTypeFilter: (type: RequestType | 'all') => void;
  urgentOnly: boolean;
  onChangeUrgentOnly: (urgentOnly: boolean) => void;
  onResetFilters: () => void;
  onOpenRequest: (request: JournalRequest) => void;
  onQuickTake: (request: JournalRequest) => Promise<void>;
  onQuickComplete: (request: JournalRequest) => Promise<void>;
  onOpenNewModal: () => void;
  hideNewButton?: boolean;
}

export function QueueView({
  requests,
  allRequests,
  stats,
  role,
  loading,
  layout,
  onChangeLayout,
  query,
  onChangeQuery,
  statusFilter,
  onChangeStatusFilter,
  gradeFilter,
  onChangeGradeFilter,
  subjectFilter,
  onChangeSubjectFilter,
  typeFilter,
  onChangeTypeFilter,
  urgentOnly,
  onChangeUrgentOnly,
  onResetFilters,
  onOpenRequest,
  onQuickTake,
  onQuickComplete,
  onOpenNewModal,
  hideNewButton = false,
}: QueueViewProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedEmailId, setCopiedEmailId] = useState<string | null>(null);
  const [copiedDataId, setCopiedDataId] = useState<string | null>(null);

  const gradeOptions = useMemo(
    () => Array.from(new Set(allRequests.map((r) => r.gradeClass))).sort((a, b) => a.localeCompare(b, 'ru')),
    [allRequests],
  );
  const subjectOptions = useMemo(
    () => Array.from(new Set(allRequests.map((r) => r.subject))).sort((a, b) => a.localeCompare(b, 'ru')),
    [allRequests],
  );

  const hasActiveFilters =
    query.trim() !== '' ||
    statusFilter !== 'all' ||
    gradeFilter !== 'all' ||
    subjectFilter !== 'all' ||
    typeFilter !== 'all' ||
    urgentOnly;

  const handleAction = async (id: string, fn: () => Promise<void>) => {
    setBusyId(id);
    try {
      await fn();
    } finally {
      setBusyId((prev) => (prev === id ? null : prev));
    }
  };

  const handleCopyEmail = async (reqId: string, email: string) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(email);
        setCopiedEmailId(reqId);
        window.setTimeout(() => {
          setCopiedEmailId((prev) => (prev === reqId ? null : prev));
        }, 2000);
      }
    } catch {
      // Clipboard unavailable — user can still select text directly.
    }
  };

  const handleCopyData = async (req: JournalRequest) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(formatJournalCreationData(req));
        setCopiedDataId(req.id);
        window.setTimeout(() => {
          setCopiedDataId((prev) => (prev === req.id ? null : prev));
        }, 2000);
      }
    } catch {
      // Clipboard unavailable — user can still open details drawer.
    }
  };

  const summaryItems: Array<{
    key: RequestStatus | 'all';
    label: string;
    value: number;
    hint: string;
    topBar: string;
    numColor: string;
    activeBg: string;
  }> = [
    {
      key: 'new',
      label: 'Новые',
      value: stats.newCount,
      hint: stats.urgentOpenCount > 0 ? `Срочных открыто: ${stats.urgentOpenCount}` : 'Ожидают разбора',
      topBar: 'border-t-[3px] border-t-[var(--accent-primary)]',
      numColor: 'text-[var(--accent-primary)]',
      activeBg: 'bg-[var(--accent-soft)]/50',
    },
    {
      key: 'in_progress',
      label: 'В работе',
      value: stats.inProgressCount,
      hint: 'Назначены ответственные',
      topBar: 'border-t-[3px] border-t-[#D97706]',
      numColor: 'text-[#B45309]',
      activeBg: 'bg-[#FEF3C7]/60',
    },
    {
      key: 'issued',
      label: 'Выполнено',
      value: stats.issuedCount,
      hint: `За 7 дней: ${stats.issuedThisWeek}`,
      topBar: 'border-t-[3px] border-t-[#059669]',
      numColor: 'text-[#047857]',
      activeBg: 'bg-[#D1FAE5]/55',
    },
    {
      key: 'rejected',
      label: 'Отклонено',
      value: stats.rejectedCount,
      hint: 'С указанием причины',
      topBar: 'border-t-[3px] border-t-[#BE123C]',
      numColor: 'text-[#BE123C]',
      activeBg: 'bg-[#FFE4E6]/55',
    },
  ];

  const cardLeftAccent: Record<RequestStatus, string> = {
    new: 'border-l-4 border-l-[var(--accent-primary)]',
    in_progress: 'border-l-4 border-l-[#D97706]',
    issued: 'border-l-4 border-l-[#059669]',
    rejected: 'border-l-4 border-l-[#BE123C]',
  };

  return (
    <div className="space-y-6">
      <section
        aria-label="Сводка по заявкам"
        className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[var(--border-subtle)] rounded-xl overflow-hidden shadow-xs"
      >
        {summaryItems.map((item, idx) => {
          const isActive = statusFilter === item.key;
          const borderClass = [
            item.topBar,
            idx < 2 ? 'border-b lg:border-b-0 border-[var(--border-subtle)]' : '',
            idx === 0 || idx === 2 ? 'border-r border-[var(--border-subtle)]' : '',
            idx === 1 ? 'lg:border-r lg:border-[var(--border-subtle)]' : '',
          ]
            .filter(Boolean)
            .join(' ');

          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onChangeStatusFilter(isActive ? 'all' : item.key)}
              aria-pressed={isActive}
              className={`flex flex-col justify-start text-left px-5 py-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent-primary)] ${borderClass} ${
                isActive ? item.activeBg : 'hover:bg-[var(--bg-surface-muted)]'
              }`}
            >
              <div className="text-[13px] font-medium text-[#5B6472]">{item.label}</div>
              <div
                className={`mt-1 font-mono text-[28px] leading-tight font-bold tabular-nums ${item.numColor}`}
              >
                {item.value}
              </div>
              <div className="mt-1 text-[12px] leading-snug text-[#6B7280]">{item.hint}</div>
            </button>
          );
        })}
      </section>

      <section aria-label="Фильтры и вид" className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6B7280]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => onChangeQuery(e.target.value)}
              placeholder="Поиск по ФИО, почте портала, классу или предмету"
              aria-label="Поиск заявок"
              className="w-full rounded-md border border-[#D8DCE5] bg-white pl-9 pr-3 py-2 text-[14px] text-[#141923] placeholder:text-[#8A93A2] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
            />
          </div>

          <div className="relative">
            <select
              value={statusFilter}
              onChange={(e) => onChangeStatusFilter(e.target.value as RequestStatus | 'all')}
              aria-label="Фильтр по статусу"
              className="w-full appearance-none rounded-md border border-[#D8DCE5] bg-white pl-3 pr-9 py-2 text-[13px] text-[#141923] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
            >
              <option value="all">Все статусы</option>
              {STATUS_ORDER.map((status) => (
                <option key={status} value={status}>
                  {STATUS_LABELS[status]}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6B7280]"
              aria-hidden="true"
            />
          </div>

          {gradeOptions.length > 0 && (
            <div className="relative">
              <select
                value={gradeFilter}
                onChange={(e) => onChangeGradeFilter(e.target.value)}
                aria-label="Фильтр по классу"
                className="w-full appearance-none rounded-md border border-[#D8DCE5] bg-white pl-3 pr-9 py-2 text-[13px] text-[#141923] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
              >
                <option value="all">Все классы</option>
                {gradeOptions.map((grade) => (
                  <option key={grade} value={grade}>
                    {grade}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6B7280]"
                aria-hidden="true"
              />
            </div>
          )}

          {subjectOptions.length > 0 && (
            <div className="relative">
              <select
                value={subjectFilter}
                onChange={(e) => onChangeSubjectFilter(e.target.value)}
                aria-label="Фильтр по предмету"
                className="w-full appearance-none rounded-md border border-[#D8DCE5] bg-white pl-3 pr-9 py-2 text-[13px] text-[#141923] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
              >
                <option value="all">Все предметы</option>
                {subjectOptions.map((subject) => (
                  <option key={subject} value={subject}>
                    {subject}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6B7280]"
                aria-hidden="true"
              />
            </div>
          )}

          <div className="relative">
            <select
              value={typeFilter}
              onChange={(e) => onChangeTypeFilter(e.target.value as RequestType | 'all')}
              aria-label="Фильтр по типу запроса"
              className="w-full appearance-none rounded-md border border-[#D8DCE5] bg-white pl-3 pr-9 py-2 text-[13px] text-[#141923] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
            >
              <option value="all">Все типы</option>
              {(Object.keys(REQUEST_TYPE_LABELS) as RequestType[]).map((key) => (
                <option key={key} value={key}>
                  {REQUEST_TYPE_LABELS[key]}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6B7280]"
              aria-hidden="true"
            />
          </div>

          <button
            type="button"
            onClick={() => onChangeUrgentOnly(!urgentOnly)}
            aria-pressed={urgentOnly}
            className={`inline-flex items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-[13px] font-medium transition-colors whitespace-nowrap ${
              urgentOnly
                ? 'border-[#BE123C]/50 bg-[#FFE4E6]/70 text-[#BE123C]'
                : 'border-[#D8DCE5] bg-white text-[#3D4655] hover:bg-[#F3F4F6]'
            }`}
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Срочные
          </button>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="text-[13px] font-medium text-[#1D4ED8] hover:text-[#1E40AF] px-2 py-1.5 whitespace-nowrap"
            >
              Сбросить
            </button>
          )}
        </div>

        <div
          className="inline-flex self-start lg:self-auto items-center gap-1 rounded-md bg-[#EAECEF] p-1 shrink-0"
          role="tablist"
          aria-label="Вид списка заявок"
        >
          <button
            type="button"
            role="tab"
            aria-selected={layout === 'table'}
            onClick={() => onChangeLayout('table')}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-[13px] font-medium whitespace-nowrap transition-colors ${
              layout === 'table'
                ? 'bg-white text-[#141923] shadow-xs'
                : 'text-[#5B6472] hover:text-[#141923]'
            }`}
          >
            <List className="h-3.5 w-3.5" aria-hidden="true" />
            Список
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={layout === 'board'}
            onClick={() => onChangeLayout('board')}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-[13px] font-medium whitespace-nowrap transition-colors ${
              layout === 'board'
                ? 'bg-white text-[#141923] shadow-xs'
                : 'text-[#5B6472] hover:text-[#141923]'
            }`}
          >
            <Columns3 className="h-3.5 w-3.5" aria-hidden="true" />
            Доска
          </button>
        </div>
      </section>

      {loading ? (
        <div className="rounded-lg border border-[#E2E5EC] bg-white px-6 py-12 text-center text-[14px] text-[#5B6472]">
          Загрузка заявок...
        </div>
      ) : requests.length === 0 ? (
        <div className="rounded-lg border border-[#E2E5EC] bg-white px-6 py-16 text-center">
          <p className="text-[16px] font-semibold text-[#141923]">Заявок пока нет</p>
          <p className="mt-1.5 text-[14px] text-[#5B6472] max-w-md mx-auto">
            {hasActiveFilters
              ? 'По выбранным фильтрам ничего не найдено. Сбросьте фильтры или измените поиск.'
              : 'Когда учителя отправят первые запросы на журналы, они появятся здесь в реальном времени со всеми данными.'}
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                className="rounded-md border border-[#D8DCE5] bg-white px-4 py-2 text-[13px] font-medium text-[#141923] hover:bg-[#F3F4F6] whitespace-nowrap"
              >
                Сбросить фильтры
              </button>
            )}
            {!hideNewButton && (
              <button
                type="button"
                onClick={onOpenNewModal}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#1D4ED8] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#1E40AF] whitespace-nowrap"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Новая заявка
              </button>
            )}
          </div>
        </div>
      ) : layout === 'table' ? (
        <div className="space-y-4">
          {requests.map((req) => {
            const isBusy = busyId === req.id;
            const isOpen = req.status === 'new' || req.status === 'in_progress';
            return (
              <article
                key={req.id}
                className={`rounded-xl border border-[var(--border-subtle)] ${cardLeftAccent[req.status]} bg-white overflow-hidden shadow-xs transition-all hover:shadow-sm`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-5 py-3 bg-[var(--bg-surface-muted)] border-b border-[var(--border-subtle)]/70">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-mono text-[12px] font-semibold text-[#3D4655] tabular-nums">
                      {req.displayCode}
                    </span>
                    <StatusText status={req.status} />
                    {req.urgent && (
                      <span className="text-[12px] font-semibold text-[#B91C1C]">Срочно</span>
                    )}
                    <span
                      className={`text-[12px] ${
                        req.type === 'subject_change'
                          ? 'font-medium text-[#1D4ED8]'
                          : 'text-[#6B7280]'
                      }`}
                    >
                      {REQUEST_TYPE_LABELS[req.type]}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[12px] text-[#6B7280] shrink-0">
                    {isOpen && (
                      <span className="inline-flex items-center gap-1 text-[#5B6472]">
                        <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                        {formatWaitingAge(req.createdAt)}
                      </span>
                    )}
                    <span className="font-mono tabular-nums">
                      Создана: {formatShortDate(req.createdAt)}
                    </span>
                  </div>
                </div>

                <div className="px-5 py-4 space-y-4">
                  <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="text-[17px] font-semibold text-[#141923]">
                        {req.gradeClass} · {formatRequestSubject(req)}
                      </h2>
                      <p className="mt-0.5 text-[13px] text-[#5B6472]">
                        {req.fullName} · {req.period}
                      </p>
                    </div>

                    {role === 'admin' && (
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {req.status === 'new' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleAction(req.id, () => onQuickTake(req))}
                            className="inline-flex items-center justify-center rounded-md border border-[#D8DCE5] bg-white px-3.5 py-2 text-[13px] font-medium text-[#141923] hover:border-[#1D4ED8] hover:text-[#1D4ED8] disabled:opacity-60 transition-colors whitespace-nowrap"
                          >
                            В работу
                          </button>
                        )}
                        {isOpen && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleAction(req.id, () => onQuickComplete(req))}
                            className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#15803D] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#166534] disabled:opacity-60 transition-colors whitespace-nowrap"
                          >
                            <Check className="h-4 w-4" aria-hidden="true" />
                            {isBusy ? 'Сохраняем...' : 'Выполнено'}
                          </button>
                        )}
                        {req.status === 'issued' && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[13px] font-medium text-[#15803D] whitespace-nowrap">
                            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                            Выполнено
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleCopyData(req);
                          }}
                          title="Скопировать все данные для создания журнала"
                          className="inline-flex items-center gap-1.5 rounded-md border border-[#D8DCE5] bg-white px-3 py-2 text-[13px] font-medium text-[#141923] hover:bg-[#F3F4F6] transition-colors whitespace-nowrap"
                          aria-label={`Скопировать данные заявки ${req.displayCode}`}
                        >
                          {copiedDataId === req.id ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
                              Скопировано
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                              Данные
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenRequest(req)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#E2E5EC] bg-[#FAFBFD] px-3 py-2 text-[13px] font-medium text-[#1D4ED8] hover:bg-[#EEF2FF] transition-colors whitespace-nowrap"
                          aria-label={`Открыть заявку ${req.displayCode}`}
                        >
                          Подробнее
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    )}

                    {role !== 'admin' && (
                      <div className="shrink-0">
                        <button
                          type="button"
                          onClick={() => onOpenRequest(req)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#E2E5EC] bg-[#FAFBFD] px-3 py-2 text-[13px] font-medium text-[#1D4ED8] hover:bg-[#EEF2FF] transition-colors whitespace-nowrap"
                        >
                          Подробнее
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>

                  <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-3 pt-3 border-t border-[#ECEEF3] text-[13px]">
                    <div>
                      <dt className="text-[12px] text-[#6B7280]">ФИО</dt>
                      <dd className="mt-0.5 font-semibold text-[#141923]">{req.fullName}</dd>
                    </div>
                    <div>
                      <dt className="text-[12px] text-[#6B7280]">Дата рождения</dt>
                      <dd className="mt-0.5 font-mono text-[#141923] tabular-nums">
                        {formatBirthDate(req.birthDate)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[12px] text-[#6B7280]">Почта обр. портала</dt>
                      <dd className="mt-0.5 flex items-center gap-1.5 min-w-0">
                        <span className="font-medium text-[#141923] break-all">{req.portalEmail}</span>
                        <button
                          type="button"
                          onClick={() => void handleCopyEmail(req.id, req.portalEmail)}
                          title="Скопировать почту"
                          aria-label={`Скопировать почту ${req.portalEmail}`}
                          className="rounded p-1 text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#141923] shrink-0"
                        >
                          {copiedEmailId === req.id ? (
                            <Check className="h-3.5 w-3.5 text-[#15803D]" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[12px] text-[#6B7280]">Аккаунт отправителя</dt>
                      <dd className="mt-0.5 text-[#3D4655] break-all">{req.ownerEmail}</dd>
                    </div>

                    <div>
                      <dt className="text-[12px] text-[#6B7280]">Класс</dt>
                      <dd className="mt-0.5 font-semibold text-[#141923]">{req.gradeClass}</dd>
                    </div>
                    <div>
                      <dt className="text-[12px] text-[#6B7280]">
                        {req.type === 'subject_change' ? 'Замена предмета' : 'Предмет'}
                      </dt>
                      <dd className="mt-0.5 font-semibold text-[#141923]">
                        {formatRequestSubject(req)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[12px] text-[#6B7280]">Классное руководство</dt>
                      <dd className="mt-0.5 text-[#141923]">
                        {req.hasHomeroom && req.homeroomClass ? (
                          <span className="font-semibold">{req.homeroomClass}</span>
                        ) : (
                          <span className="text-[#8A93A2]">Нет</span>
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[12px] text-[#6B7280]">Учебный период</dt>
                      <dd className="mt-0.5 text-[#141923]">{req.period}</dd>
                    </div>

                    <div>
                      <dt className="text-[12px] text-[#6B7280]">Тип запроса</dt>
                      <dd className="mt-0.5 text-[#141923]">{REQUEST_TYPE_LABELS[req.type]}</dd>
                    </div>
                    <div>
                      <dt className="text-[12px] text-[#6B7280]">VK ID</dt>
                      <dd className="mt-0.5 text-[#141923] break-all">
                        {req.contact ? (
                          (() => {
                            const vkUrl = normalizeVkUrl(req.contact);
                            return vkUrl ? (
                              <a
                                href={vkUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 font-medium text-[var(--accent-primary)] hover:underline"
                              >
                                {req.contact}
                                <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                              </a>
                            ) : (
                              req.contact
                            );
                          })()
                        ) : (
                          <span className="text-[#8A93A2]">Не указан</span>
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[12px] text-[#6B7280]">Срочность</dt>
                      <dd className="mt-0.5">
                        {req.urgent ? (
                          <span className="font-semibold text-[#B91C1C]">Срочная заявка</span>
                        ) : (
                          <span className="text-[#3D4655]">Обычная</span>
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[12px] text-[#6B7280]">Ответственный</dt>
                      <dd className="mt-0.5 text-[#141923]">
                        {req.assignee || <span className="text-[#8A93A2]">Не назначен</span>}
                      </dd>
                    </div>
                    <div className="sm:col-span-2 lg:col-span-4">
                      <dt className="text-[12px] text-[#6B7280]">
                        Согласие на обработку персональных данных
                      </dt>
                      <dd className="mt-0.5">
                        {req.pdConsent ? (
                          <span className="font-medium text-[#15803D]">
                            Подтверждено
                            {req.pdConsentAt ? ` · ${formatShortDate(req.pdConsentAt)}` : ''}
                          </span>
                        ) : (
                          <span className="text-[#8A93A2]">Не зафиксировано</span>
                        )}
                      </dd>
                    </div>
                  </dl>

                  {(req.applicationFileName || req.applicationUrl) && (
                    <div className="flex flex-wrap items-center gap-2 rounded-md bg-[#EFF6FF] border border-[#BFDBFE] px-3.5 py-2.5 text-[13px] text-[#1E3A8A]">
                      <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span className="font-medium">Заявление на замену:</span>
                      {req.applicationFileName && (
                        <button
                          type="button"
                          onClick={() => onOpenRequest(req)}
                          className="font-semibold text-[#1D4ED8] hover:underline break-all text-left"
                        >
                          {req.applicationFileName} (открыть)
                        </button>
                      )}
                      {req.applicationUrl && (
                        <a
                          href={req.applicationUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-[#1D4ED8] hover:underline break-all"
                        >
                          Ссылка на заявление
                          <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  )}

                  <div className="rounded-md bg-[#F6F7F9] px-3.5 py-2.5 text-[13px] text-[#3D4655]">
                    <span className="font-medium text-[#141923]">Комментарий учителя: </span>
                    {req.comment || <span className="text-[#8A93A2]">Не указан</span>}
                  </div>

                  {req.journalUrl && (
                    <div className="flex flex-wrap items-center gap-2 rounded-md bg-[#F0FDF4] border border-[#BBF7D0] px-3.5 py-2.5 text-[13px]">
                      <span className="font-medium text-[#166534]">Ссылка на журнал:</span>
                      <a
                        href={req.journalUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-[#15803D] hover:underline break-all"
                      >
                        {req.journalUrl}
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      </a>
                    </div>
                  )}

                  {req.adminNote && (
                    <div
                      className={`rounded-md px-3.5 py-2.5 text-[13px] ${
                        req.status === 'rejected'
                          ? 'bg-[#FEF2F2] text-[#991B1B]'
                          : 'bg-[#F0F4FF] text-[#1E3A8A]'
                      }`}
                    >
                      <span className="font-medium">
                        {req.status === 'rejected' ? 'Причина отказа: ' : 'Ответ администрации: '}
                      </span>
                      {req.adminNote}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
          {STATUS_ORDER.map((status) => {
            const colRequests = requests.filter((r) => r.status === status);
            return (
              <section
                key={status}
                aria-label={`Колонка ${STATUS_LABELS[status]}`}
                className="rounded-lg border border-[#E2E5EC] bg-[#F1F3F6]/65 p-3"
              >
                <div className="flex items-center justify-between px-1 pb-3">
                  <StatusText status={status} />
                  <span className="font-mono text-[12px] font-medium text-[#5B6472] tabular-nums">
                    {colRequests.length}
                  </span>
                </div>

                {colRequests.length === 0 ? (
                  <p className="px-2 py-8 text-center text-[12px] text-[#6B7280]">Нет заявок</p>
                ) : (
                  <div className="space-y-3">
                    {colRequests.map((req) => {
                      const isBusy = busyId === req.id;
                      const isOpen = req.status === 'new' || req.status === 'in_progress';
                      return (
                        <article
                          key={req.id}
                          className="rounded-md border border-[#E2E5EC] bg-white p-3.5 transition-colors hover:border-[#C5CBD6] space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2 text-[12px] text-[#6B7280]">
                            <span className="font-mono tabular-nums">{req.displayCode}</span>
                            {req.urgent ? (
                              <span className="font-semibold text-[#B91C1C]">Срочно</span>
                            ) : (
                              <span className="font-mono tabular-nums">
                                {formatShortDate(req.createdAt).split(',')[0]}
                              </span>
                            )}
                          </div>

                          <div>
                            <h3 className="text-[14px] font-semibold text-[#141923]">
                              {req.gradeClass} · {formatRequestSubject(req)}
                            </h3>
                            <p
                              className={`text-[12px] flex flex-wrap items-center gap-x-2 ${
                                req.type === 'subject_change'
                                  ? 'font-medium text-[#1D4ED8]'
                                  : 'text-[#6B7280]'
                              }`}
                            >
                              <span>{REQUEST_TYPE_LABELS[req.type]}</span>
                              {isOpen && (
                                <span className="inline-flex items-center gap-0.5 text-[#5B6472] font-normal">
                                  · <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                                  {formatWaitingAge(req.createdAt)}
                                </span>
                              )}
                            </p>
                          </div>

                          <dl className="space-y-1.5 text-[12px] border-t border-[#ECEEF3] pt-2.5">
                            <div>
                              <dt className="text-[#6B7280]">ФИО</dt>
                              <dd className="font-semibold text-[#141923]">{req.fullName}</dd>
                            </div>
                            <div>
                              <dt className="text-[#6B7280]">Дата рождения</dt>
                              <dd className="font-mono text-[#141923] tabular-nums">
                                {formatBirthDate(req.birthDate)}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-[#6B7280]">Почта обр. портала</dt>
                              <dd className="text-[#141923] break-all">{req.portalEmail}</dd>
                            </div>
                            <div>
                              <dt className="text-[#6B7280]">Аккаунт отправителя</dt>
                              <dd className="text-[#3D4655] break-all">{req.ownerEmail}</dd>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <dt className="text-[#6B7280]">Класс</dt>
                                <dd className="font-semibold text-[#141923]">{req.gradeClass}</dd>
                              </div>
                              <div>
                                <dt className="text-[#6B7280]">
                                  {req.type === 'subject_change' ? 'Замена' : 'Предмет'}
                                </dt>
                                <dd className="font-semibold text-[#141923]">
                                  {formatRequestSubject(req)}
                                </dd>
                              </div>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <dt className="text-[#6B7280]">Период</dt>
                                <dd className="text-[#141923]">{req.period}</dd>
                              </div>
                              <div>
                                <dt className="text-[#6B7280]">Кл. руководство</dt>
                                <dd className="text-[#141923]">
                                  {req.hasHomeroom && req.homeroomClass
                                    ? req.homeroomClass
                                    : 'Нет'}
                                </dd>
                              </div>
                            </div>
                            <div>
                              <dt className="text-[#6B7280]">VK ID</dt>
                              <dd className="text-[#141923] break-all">
                                {req.contact ? (
                                  (() => {
                                    const vkUrl = normalizeVkUrl(req.contact);
                                    return vkUrl ? (
                                      <a
                                        href={vkUrl}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="font-medium text-[var(--accent-primary)] hover:underline"
                                      >
                                        {req.contact}
                                      </a>
                                    ) : (
                                      req.contact
                                    );
                                  })()
                                ) : (
                                  'Не указан'
                                )}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-[#6B7280]">Срочность</dt>
                              <dd className={req.urgent ? 'font-semibold text-[#B91C1C]' : 'text-[#3D4655]'}>
                                {req.urgent ? 'Срочная заявка' : 'Обычная'}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-[#6B7280]">Комментарий учителя</dt>
                              <dd className="text-[#3D4655] whitespace-pre-wrap">
                                {req.comment || 'Не указан'}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-[#6B7280]">Согласие на ОПД</dt>
                              <dd
                                className={
                                  req.pdConsent ? 'font-medium text-[#15803D]' : 'text-[#8A93A2]'
                                }
                              >
                                {req.pdConsent
                                  ? `Да${req.pdConsentAt ? ` (${formatShortDate(req.pdConsentAt)})` : ''}`
                                  : 'Не зафиксировано'}
                              </dd>
                            </div>
                          </dl>

                          {req.journalUrl && (
                            <a
                              href={req.journalUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[12px] font-medium text-[#15803D] hover:underline"
                            >
                              Ссылка на журнал
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </a>
                          )}

                          <div className="pt-2.5 border-t border-[#ECEEF3] flex flex-wrap items-center justify-between gap-2">
                            {role === 'admin' && isOpen ? (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    void handleAction(req.id, () => onQuickComplete(req))
                                  }
                                  className="inline-flex items-center gap-1 rounded bg-[#15803D] px-2.5 py-1.5 text-[12px] font-medium text-white hover:bg-[#166534] disabled:opacity-60 whitespace-nowrap"
                                >
                                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                  Выполнено
                                </button>
                                {req.status === 'new' && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      void handleAction(req.id, () => onQuickTake(req))
                                    }
                                    className="rounded border border-[#D8DCE5] bg-white px-2 py-1.5 text-[12px] font-medium text-[#3D4655] hover:border-[#1D4ED8] hover:text-[#1D4ED8] disabled:opacity-60 whitespace-nowrap"
                                  >
                                    В работу
                                  </button>
                                )}
                              </div>
                            ) : (
                              <span className="text-[12px] text-[#5B6472] truncate">
                                {req.assignee || 'Не назначен'}
                              </span>
                            )}
                            <div className="flex items-center gap-1.5 ml-auto">
                              {role === 'admin' && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void handleCopyData(req);
                                  }}
                                  title="Скопировать данные для создания журнала"
                                  aria-label={`Скопировать данные заявки ${req.displayCode}`}
                                  className="inline-flex items-center gap-1 rounded border border-[#D8DCE5] bg-white px-2 py-1 text-[12px] font-medium text-[#3D4655] hover:bg-[#F3F4F6] whitespace-nowrap"
                                >
                                  {copiedDataId === req.id ? (
                                    <>
                                      <Check className="h-3 w-3 text-[#15803D]" aria-hidden="true" />
                                      Готово
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="h-3 w-3" aria-hidden="true" />
                                      Данные
                                    </>
                                  )}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onOpenRequest(req)}
                                className="text-[12px] font-medium text-[#1D4ED8] hover:underline px-1 py-0.5 whitespace-nowrap"
                                aria-label={`Открыть заявку ${req.displayCode}`}
                              >
                                Подробнее
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
