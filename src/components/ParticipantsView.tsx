import { useMemo, useState, type FormEvent } from 'react';
import { Ban, CheckCircle2, Search, ShieldAlert, UserCheck, X } from 'lucide-react';
import { BLOCK_REASON_PRESETS } from '../data/constants';
import { DIRECTOR_EMAIL } from '../firebase/client';
import type {
  AdminMember,
  BlockedUser,
  JournalRequest,
  ParticipantRecord,
  RegisteredUser,
} from '../types/journal';
import { buildParticipantsRegistry, formatShortDate, isValidEmail } from '../utils/journalLogic';
import type { SchoolId, SchoolProfile } from '../utils/schools';

interface ParticipantsViewProps {
  requests: JournalRequest[];
  admins: AdminMember[];
  blockedUsers: BlockedUser[];
  registeredUsers?: RegisteredUser[];
  schools: Record<SchoolId, SchoolProfile>;
  onBlock: (email: string, fullName: string, reason: string) => Promise<void>;
  onUnblock: (email: string) => Promise<void>;
}

type RegistryFilter = 'all' | 'blocked' | 'active' | 'admins';

export function ParticipantsView({
  requests,
  admins,
  blockedUsers,
  registeredUsers = [],
  schools,
  onBlock,
  onUnblock,
}: ParticipantsViewProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<RegistryFilter>('all');

  const [manualEmail, setManualEmail] = useState('');
  const [manualName, setManualName] = useState('');
  const [manualReason, setManualReason] = useState(BLOCK_REASON_PRESETS[0]);
  const [manualError, setManualError] = useState('');
  const [manualBusy, setManualBusy] = useState(false);

  const [blockingEmail, setBlockingEmail] = useState<string | null>(null);
  const [blockReason, setBlockReason] = useState(BLOCK_REASON_PRESETS[0]);
  const [blockError, setBlockError] = useState('');
  const [busyEmail, setBusyEmail] = useState<string | null>(null);

  const participants = useMemo(
    () => buildParticipantsRegistry(requests, admins, blockedUsers, registeredUsers),
    [requests, admins, blockedUsers, registeredUsers],
  );

  const counts = useMemo(() => {
    const blockedCount = participants.filter((p) => p.blocked !== null).length;
    const adminCount = participants.filter((p) => p.isAdmin).length;
    return {
      total: participants.length,
      blocked: blockedCount,
      active: participants.length - blockedCount,
      admins: adminCount,
    };
  }, [participants]);

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('ru-RU');
    return participants.filter((p) => {
      if (filter === 'blocked' && !p.blocked) return false;
      if (filter === 'active' && p.blocked) return false;
      if (filter === 'admins' && !p.isAdmin) return false;
      if (!q) return true;
      const schoolNames = p.schoolIds.map((id) => schools[id].name).join(' ');
      return `${p.fullName} ${p.email} ${p.blocked?.reason ?? ''} ${schoolNames}`
        .toLocaleLowerCase('ru-RU')
        .includes(q);
    });
  }, [participants, query, filter, schools]);

  const handleManualSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const email = manualEmail.trim().toLowerCase();
    const reason = manualReason.trim();
    if (!isValidEmail(email)) {
      setManualError('Введите корректный адрес почты.');
      return;
    }
    if (email === DIRECTOR_EMAIL.toLowerCase()) {
      setManualError('Нельзя заблокировать аккаунт главного директора.');
      return;
    }
    if (reason.length < 2) {
      setManualError('Укажите причину блокировки (минимум 2 символа).');
      return;
    }
    setManualError('');
    setManualBusy(true);
    try {
      await onBlock(email, manualName.trim(), reason);
      setManualEmail('');
      setManualName('');
      setManualReason(BLOCK_REASON_PRESETS[0]);
    } catch {
      setManualError('Не удалось добавить аккаунт в чёрный список.');
    } finally {
      setManualBusy(false);
    }
  };

  const handleConfirmRowBlock = async (record: ParticipantRecord) => {
    const reason = blockReason.trim();
    if (reason.length < 2) {
      setBlockError('Укажите причину блокировки.');
      return;
    }
    setBlockError('');
    setBusyEmail(record.email);
    try {
      await onBlock(record.email, record.fullName, reason);
      setBlockingEmail(null);
      setBlockReason(BLOCK_REASON_PRESETS[0]);
    } catch {
      setBlockError('Не удалось заблокировать участника.');
    } finally {
      setBusyEmail(null);
    }
  };

  const handleUnblockRow = async (email: string) => {
    setBusyEmail(email);
    try {
      await onUnblock(email);
    } finally {
      setBusyEmail(null);
    }
  };

  return (
    <div className="space-y-6">
      <section
        aria-label="Сводка по участникам"
        className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[var(--border-subtle)] rounded-xl overflow-hidden shadow-xs"
      >
        <div className="px-5 py-4 border-b lg:border-b-0 border-r border-[var(--border-subtle)] border-t-[3px] border-t-[var(--accent-primary)]">
          <div className="text-[13px] font-medium text-[#5B6472]">Всего в реестре</div>
          <div className="mt-1 font-mono text-[28px] leading-tight font-bold tabular-nums text-[#141923]">
            {counts.total}
          </div>
          <div className="mt-1 text-[12px] text-[#6B7280]">Все аккаунты, заявки и ЧС</div>
        </div>
        <div className="px-5 py-4 border-b lg:border-b-0 lg:border-r border-[var(--border-subtle)] border-t-[3px] border-t-[#059669]">
          <div className="text-[13px] font-medium text-[#5B6472]">Активные</div>
          <div className="mt-1 font-mono text-[28px] leading-tight font-bold tabular-nums text-[#047857]">
            {counts.active}
          </div>
          <div className="mt-1 text-[12px] text-[#6B7280]">Могут отправлять заявки</div>
        </div>
        <div className="px-5 py-4 border-r border-[var(--border-subtle)] border-t-[3px] border-t-[#BE123C]">
          <div className="text-[13px] font-medium text-[#5B6472]">В чёрном списке</div>
          <div className="mt-1 font-mono text-[28px] leading-tight font-bold tabular-nums text-[#BE123C]">
            {counts.blocked}
          </div>
          <div className="mt-1 text-[12px] text-[#6B7280]">Отправка заблокирована</div>
        </div>
        <div className="px-5 py-4 border-t-[3px] border-t-[#D97706]">
          <div className="text-[13px] font-medium text-[#5B6472]">Администрация</div>
          <div className="mt-1 font-mono text-[28px] leading-tight font-bold tabular-nums text-[#B45309]">
            {counts.admins}
          </div>
          <div className="mt-1 text-[12px] text-[#6B7280]">Завучи и сотрудники</div>
        </div>
      </section>

      <section className="rounded-xl border border-[var(--border-subtle)] bg-white overflow-hidden shadow-xs">
        <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-[#BE123C]" aria-hidden="true" />
            <h2 className="text-[15px] font-semibold text-[#141923]">
              Добавить почту в чёрный список вручную
            </h2>
          </div>
          <p className="mt-0.5 text-[13px] text-[#5B6472]">
            Удобно для людей из ЧС, которые ещё не успели отправить заявку. Заблокированный аккаунт
            не сможет подавать заявки ни в одной школе.
          </p>
        </div>

        <form onSubmit={handleManualSubmit} className="p-5 space-y-3" noValidate>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="block-manual-email"
                className="block text-[12px] font-medium text-[#5B6472] mb-1"
              >
                Почта (логин) *
              </label>
              <input
                id="block-manual-email"
                type="email"
                value={manualEmail}
                onChange={(e) => {
                  setManualEmail(e.target.value);
                  setManualError('');
                }}
                placeholder="user@example.ru"
                className="w-full rounded-md border border-[#D8DCE5] bg-white px-3 py-2 text-[13px] text-[#141923] placeholder:text-[#8A93A2] focus:border-[#BE123C] focus:outline-none focus:ring-2 focus:ring-[#BE123C]/15"
              />
            </div>
            <div>
              <label
                htmlFor="block-manual-name"
                className="block text-[12px] font-medium text-[#5B6472] mb-1"
              >
                ФИО (необязательно)
              </label>
              <input
                id="block-manual-name"
                type="text"
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
                placeholder="Чтобы не забыть, кто это"
                className="w-full rounded-md border border-[#D8DCE5] bg-white px-3 py-2 text-[13px] text-[#141923] placeholder:text-[#8A93A2] focus:border-[#BE123C] focus:outline-none focus:ring-2 focus:ring-[#BE123C]/15"
              />
            </div>
            <div>
              <label
                htmlFor="block-manual-reason"
                className="block text-[12px] font-medium text-[#5B6472] mb-1"
              >
                Причина блокировки *
              </label>
              <input
                id="block-manual-reason"
                type="text"
                value={manualReason}
                onChange={(e) => {
                  setManualReason(e.target.value);
                  setManualError('');
                }}
                placeholder="Например: спам заявками"
                className="w-full rounded-md border border-[#D8DCE5] bg-white px-3 py-2 text-[13px] text-[#141923] placeholder:text-[#8A93A2] focus:border-[#BE123C] focus:outline-none focus:ring-2 focus:ring-[#BE123C]/15"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {BLOCK_REASON_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setManualReason(preset);
                    setManualError('');
                  }}
                  className="rounded-md border border-[#D8DCE5] bg-[#F8FAFC] px-2.5 py-1 text-[12px] text-[#3D4655] hover:border-[#BE123C]/50 hover:text-[#BE123C] transition-colors"
                >
                  {preset}
                </button>
              ))}
            </div>
            <button
              type="submit"
              disabled={manualBusy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#BE123C] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#9F1239] disabled:opacity-60 whitespace-nowrap"
            >
              <Ban className="h-4 w-4" aria-hidden="true" />
              {manualBusy ? 'Блокируем...' : 'Заблокировать'}
            </button>
          </div>

          {manualError && (
            <p role="alert" className="text-[13px] font-medium text-[#B91C1C]">
              {manualError}
            </p>
          )}
        </form>
      </section>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6B7280]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск по ФИО, почте или причине"
            aria-label="Поиск участников"
            className="w-full rounded-md border border-[#D8DCE5] bg-white pl-9 pr-3 py-2 text-[14px] text-[#141923] placeholder:text-[#8A93A2] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
          />
        </div>

        <div className="inline-flex self-start items-center gap-1 rounded-md bg-[#EAECEF] p-1">
          {(
            [
              ['all', 'Все'],
              ['blocked', 'В ЧС'],
              ['active', 'Активные'],
              ['admins', 'Администрация'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`rounded px-3 py-1.5 text-[12px] font-medium whitespace-nowrap transition-colors ${
                filter === key
                  ? 'bg-white text-[#141923] shadow-xs'
                  : 'text-[#5B6472] hover:text-[#141923]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <section className="rounded-xl border border-[var(--border-subtle)] bg-white overflow-hidden shadow-xs">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-[15px] font-semibold text-[#141923]">Участники не найдены</p>
            <p className="mt-1 text-[13px] text-[#5B6472]">
              Попробуйте сбросить фильтр или ввести другой поисковый запрос.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#ECEEF3]">
            {filtered.map((rec) => {
              const isDirectorSelf = rec.email === DIRECTOR_EMAIL.toLowerCase();
              const isBlocked = Boolean(rec.blocked);
              const isBusy = busyEmail === rec.email;
              const isEditingBlock = blockingEmail === rec.email;

              return (
                <article
                  key={rec.email}
                  className={`px-5 py-4 space-y-3 transition-colors ${
                    isBlocked ? 'bg-[#FFF5F5]' : 'hover:bg-[#FAFBFD]'
                  }`}
                >
                  <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-[15px] font-semibold text-[#141923]">
                          {rec.fullName || 'Без имени (добавлен вручную)'}
                        </h3>
                        {rec.isAdmin && (
                          <span className="rounded-md bg-[#EEF2FF] border border-[#C7D2FE] px-2 py-0.5 text-[11px] font-semibold text-[#3730A3]">
                            Администрация
                          </span>
                        )}
                        {isDirectorSelf && (
                          <span className="rounded-md bg-[#FEF3C7] border border-[#FDE68A] px-2 py-0.5 text-[11px] font-semibold text-[#92400E]">
                            Главный директор
                          </span>
                        )}
                        {isBlocked ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-[#FEE2E2] border border-[#FECACA] px-2 py-0.5 text-[11px] font-semibold text-[#B91C1C]">
                            <Ban className="h-3 w-3" aria-hidden="true" />
                            В ЧС
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-md bg-[#DCFCE7] border border-[#BBF7D0] px-2 py-0.5 text-[11px] font-semibold text-[#15803D]">
                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                            Активен
                          </span>
                        )}
                      </div>
                      <p className="text-[13px] text-[#3D4655] break-all">{rec.email}</p>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[#6B7280]">
                        <span>
                          Заявок: <strong className="font-mono text-[#141923]">{rec.requestCount}</strong>
                          {rec.openCount > 0 && ` (открыто: ${rec.openCount})`}
                          {rec.rejectedCount > 0 && ` (отклонено: ${rec.rejectedCount})`}
                        </span>
                        {rec.schoolIds.length > 0 && (
                          <span>
                            Школы:{' '}
                            {rec.schoolIds.map((id) => schools[id].name).join(', ')}
                          </span>
                        )}
                        {rec.lastActivityAt && (
                          <span className="font-mono tabular-nums">
                            Активность: {formatShortDate(rec.lastActivityAt)}
                          </span>
                        )}
                      </div>
                      {rec.blocked && (
                        <p className="text-[12px] text-[#991B1B] bg-[#FEE2E2]/70 rounded-md px-3 py-1.5 inline-block">
                          <strong>Причина блокировки:</strong> {rec.blocked.reason} ·{' '}
                          <span className="font-mono tabular-nums">
                            {formatShortDate(rec.blocked.blockedAt)}
                          </span>
                        </p>
                      )}
                    </div>

                    {!isDirectorSelf && (
                      <div className="shrink-0">
                        {isBlocked ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleUnblockRow(rec.email)}
                            className="inline-flex items-center gap-1.5 rounded-md border border-[#15803D]/40 bg-white px-3.5 py-2 text-[13px] font-medium text-[#15803D] hover:bg-[#F0FDF4] disabled:opacity-60 whitespace-nowrap"
                          >
                            <UserCheck className="h-4 w-4" aria-hidden="true" />
                            {isBusy ? 'Снимаем...' : 'Разблокировать'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setBlockingEmail(isEditingBlock ? null : rec.email);
                              setBlockReason(BLOCK_REASON_PRESETS[0]);
                              setBlockError('');
                            }}
                            className="inline-flex items-center gap-1.5 rounded-md border border-[#FECACA] bg-white px-3.5 py-2 text-[13px] font-medium text-[#BE123C] hover:bg-[#FEF2F2] whitespace-nowrap"
                          >
                            {isEditingBlock ? (
                              <>
                                <X className="h-4 w-4" aria-hidden="true" />
                                Отмена
                              </>
                            ) : (
                              <>
                                <Ban className="h-4 w-4" aria-hidden="true" />
                                Заблокировать
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {isEditingBlock && !isBlocked && (
                    <div className="rounded-lg border border-[#FECACA] bg-[#FFF5F5] p-3.5 space-y-2.5">
                      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                        <input
                          type="text"
                          value={blockReason}
                          onChange={(e) => {
                            setBlockReason(e.target.value);
                            setBlockError('');
                          }}
                          placeholder="Укажите причину блокировки"
                          className="flex-1 rounded-md border border-[#D8DCE5] bg-white px-3 py-1.5 text-[13px] text-[#141923] focus:border-[#BE123C] focus:outline-none focus:ring-2 focus:ring-[#BE123C]/15"
                        />
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleConfirmRowBlock(rec)}
                          className="rounded-md bg-[#BE123C] px-4 py-1.5 text-[13px] font-medium text-white hover:bg-[#9F1239] disabled:opacity-60 whitespace-nowrap"
                        >
                          {isBusy ? 'Блокируем...' : 'Подтвердить блок'}
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {BLOCK_REASON_PRESETS.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => {
                              setBlockReason(preset);
                              setBlockError('');
                            }}
                            className="rounded border border-[#FECACA] bg-white px-2 py-0.5 text-[11px] text-[#991B1B] hover:bg-[#FEE2E2]"
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                      {rec.isAdmin && (
                        <p className="text-[12px] text-[#92400E]">
                          Обратите внимание: этот пользователь входит в администрацию — при необходимости
                          также отзовите права в разделе «Администрация».
                        </p>
                      )}
                      {blockError && (
                        <p role="alert" className="text-[12px] font-medium text-[#B91C1C]">
                          {blockError}
                        </p>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
