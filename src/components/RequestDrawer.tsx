import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import {
  ADMIN_NOTE_TEMPLATES,
  REQUEST_TYPE_LABELS,
  STATUS_LABELS,
  STATUS_ORDER,
} from '../data/constants';
import { fetchRequestAttachment, subscribeRequestHistory } from '../firebase/repository';
import type {
  AdminMember,
  HistoryEntry,
  JournalRequest,
  OwnRequestEditPatch,
  RequestAttachment,
  RequestStatus,
  UserRole,
} from '../types/journal';
import { formatFileSize } from '../utils/fileAttachment';
import {
  formatBirthDate,
  formatChatReply,
  formatJournalCreationData,
  formatRequestSubject,
  formatShortDate,
  formatWaitingAge,
  isValidUrl,
  normalizeVkUrl,
  validateOwnRequestEdit,
  type FormValidationErrors,
} from '../utils/journalLogic';
import { StatusText } from './StatusText';

interface RequestDrawerProps {
  request: JournalRequest | null;
  role: UserRole;
  currentUserUid?: string;
  admins: AdminMember[];
  currentUserLabel: string;
  onClose: () => void;
  onUpdate: (
    id: string,
    patch: {
      status: RequestStatus;
      assignee: string;
      journalUrl: string;
      adminNote: string;
    },
    historyText: string,
  ) => Promise<void>;
  onEditOwnRequest?: (
    id: string,
    patch: OwnRequestEditPatch,
    isSubjectChange: boolean,
  ) => Promise<void>;
  onDelete: (id: string, hasAttachment?: boolean) => Promise<void>;
}

export function RequestDrawer({
  request,
  role,
  currentUserUid,
  admins,
  currentUserLabel,
  onClose,
  onUpdate,
  onEditOwnRequest,
  onDelete,
}: RequestDrawerProps) {
  const [status, setStatus] = useState<RequestStatus>('new');
  const [assignee, setAssignee] = useState('');
  const [journalUrl, setJournalUrl] = useState('');
  const [adminNote, setAdminNote] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedData, setCopiedData] = useState(false);
  const [showCopyPreview, setShowCopyPreview] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [attachmentData, setAttachmentData] = useState<RequestAttachment | null>(null);
  const [attachmentLoading, setAttachmentLoading] = useState(false);
  const [attachmentError, setAttachmentError] = useState('');
  const [editingOwn, setEditingOwn] = useState(false);
  const [ownDraft, setOwnDraft] = useState<OwnRequestEditPatch | null>(null);
  const [ownErrors, setOwnErrors] = useState<FormValidationErrors>({});
  const [ownSaving, setOwnSaving] = useState(false);
  const [ownErrorMsg, setOwnErrorMsg] = useState('');

  useEffect(() => {
    if (request) {
      setStatus(request.status);
      setAssignee(request.assignee);
      setJournalUrl(request.journalUrl);
      setAdminNote(request.adminNote);
      setFormError('');
      setSavedNotice(false);
      setCopied(false);
      setCopiedData(false);
      setShowCopyPreview(false);
      setConfirmDelete(false);
      setAttachmentData(null);
      setAttachmentLoading(false);
      setAttachmentError('');
      setEditingOwn(false);
      setOwnDraft(null);
      setOwnErrors({});
      setOwnErrorMsg('');
    }
  }, [request]);

  const requestId = request?.id;
  useEffect(() => {
    if (!requestId) {
      setHistory([]);
      return;
    }
    const unsub = subscribeRequestHistory(
      requestId,
      (entries) => setHistory(entries),
      () => setHistory([]),
    );
    return unsub;
  }, [requestId]);

  useEffect(() => {
    if (!request) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [request, onClose]);

  if (!request) return null;

  const assigneeOptions = Array.from(
    new Set([currentUserLabel, ...admins.map((a) => a.fullName), assignee].filter(Boolean)),
  );

  const previewRequest: JournalRequest = {
    ...request,
    status,
    assignee,
    journalUrl: journalUrl.trim(),
    adminNote: adminNote.trim(),
  };

  const replyText = formatChatReply(previewRequest);

  const handleSave = async () => {
    const trimmedUrl = journalUrl.trim();
    const trimmedNote = adminNote.trim();

    if (trimmedUrl && !isValidUrl(trimmedUrl)) {
      setFormError('Введите корректную ссылку, начинающуюся с https:// или http://');
      return;
    }
    if (status === 'rejected' && trimmedNote.length < 2) {
      setFormError('Укажите причину отказа в комментарии.');
      return;
    }

    const parts: string[] = [];
    if (status !== request.status) {
      parts.push(`Статус изменен на «${STATUS_LABELS[status]}»`);
    }
    if (assignee !== request.assignee) {
      parts.push(assignee ? `Назначен(а): ${assignee}` : 'Ответственный снят');
    }
    if (trimmedUrl !== request.journalUrl && trimmedUrl) {
      parts.push('Прикреплена ссылка на журнал');
    }
    if (trimmedNote !== request.adminNote && trimmedNote) {
      parts.push('Обновлен комментарий администрации');
    }

    const historyText = parts.length > 0 ? parts.join(' · ') : 'Карточка заявки обновлена';

    setFormError('');
    setSaving(true);
    try {
      await onUpdate(
        request.id,
        {
          status,
          assignee,
          journalUrl: trimmedUrl,
          adminNote: trimmedNote,
        },
        historyText,
      );
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 2500);
    } catch {
      setFormError('Не удалось сохранить изменения.');
    } finally {
      setSaving(false);
    }
  };

  const handleCopyReply = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(replyText);
      } else {
        throw new Error('Clipboard unavailable');
      }
      setCopied(true);
      setShowCopyPreview(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setShowCopyPreview(true);
      setCopied(false);
    }
  };

  const handleCopyData = async () => {
    const dataText = formatJournalCreationData(request);
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(dataText);
        setCopiedData(true);
        window.setTimeout(() => setCopiedData(false), 2500);
      } else {
        setFormError('Буфер обмена недоступен в этом браузере — выделите данные вручную.');
      }
    } catch {
      setFormError('Не удалось скопировать данные — выделите текст вручную.');
    }
  };

  const handleLoadAttachment = async () => {
    setAttachmentError('');
    setAttachmentLoading(true);
    try {
      const loaded = await fetchRequestAttachment(request.id);
      if (!loaded) {
        setAttachmentError('Файл заявления не найден.');
      } else {
        setAttachmentData(loaded);
      }
    } catch {
      setAttachmentError('Не удалось загрузить файл заявления.');
    } finally {
      setAttachmentLoading(false);
    }
  };

  const handleQuickStatus = async (nextStatus: RequestStatus, historyText: string) => {
    const trimmedUrl = journalUrl.trim();
    const trimmedNote = adminNote.trim();
    if (trimmedUrl && !isValidUrl(trimmedUrl)) {
      setFormError('Введите корректную ссылку, начинающуюся с https:// или http://');
      return;
    }
    const nextAssignee = assignee || currentUserLabel;
    setFormError('');
    setSaving(true);
    try {
      await onUpdate(
        request.id,
        {
          status: nextStatus,
          assignee: nextAssignee,
          journalUrl: trimmedUrl,
          adminNote: trimmedNote,
        },
        historyText,
      );
      setStatus(nextStatus);
      setAssignee(nextAssignee);
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 2500);
    } catch {
      setFormError('Не удалось обновить статус заявки.');
    } finally {
      setSaving(false);
    }
  };

  const statusSteps: Array<{ key: RequestStatus; label: string }> = [
    { key: 'new', label: 'Получена' },
    { key: 'in_progress', label: 'В работе' },
    {
      key: request.status === 'rejected' ? 'rejected' : 'issued',
      label: request.status === 'rejected' ? 'Отклонена' : 'Выполнено',
    },
  ];

  const activeStepIndex = request.status === 'new' ? 0 : request.status === 'in_progress' ? 1 : 2;

  const isOpenRequest = request.status === 'new' || request.status === 'in_progress';
  const waitingAge = isOpenRequest ? formatWaitingAge(request.createdAt) : '';
  const isOwnEditable =
    role !== 'admin' &&
    Boolean(onEditOwnRequest) &&
    request.status === 'new' &&
    (!currentUserUid || request.ownerUid === currentUserUid);

  const startOwnEdit = () => {
    setOwnDraft({
      fullName: request.fullName,
      birthDate: request.birthDate,
      portalEmail: request.portalEmail,
      contact: request.contact,
      gradeClass: request.gradeClass,
      hasHomeroom: request.hasHomeroom,
      homeroomClass: request.homeroomClass,
      subject: request.subject,
      fromSubject: request.fromSubject ?? '',
      period: request.period,
      urgent: request.urgent,
      comment: request.comment,
      applicationUrl: request.applicationUrl ?? '',
    });
    setOwnErrors({});
    setOwnErrorMsg('');
    setEditingOwn(true);
  };

  const handleSaveOwnEdit = async () => {
    if (!ownDraft || !onEditOwnRequest) return;
    const isSubjectChange = request.type === 'subject_change';
    const nextErrors = validateOwnRequestEdit(
      ownDraft,
      request.type,
      Boolean(request.applicationFileName),
    );
    if (Object.keys(nextErrors).length > 0) {
      setOwnErrors(nextErrors);
      return;
    }
    setOwnErrors({});
    setOwnErrorMsg('');
    setOwnSaving(true);
    try {
      await onEditOwnRequest(request.id, ownDraft, isSubjectChange);
      setEditingOwn(false);
      setOwnDraft(null);
    } catch {
      setOwnErrorMsg('Не удалось сохранить изменения. Возможно, администрация уже взяла заявку в работу.');
    } finally {
      setOwnSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-request-title"
    >
      <div
        className="fixed inset-0 bg-[#141923]/35 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative z-10 flex h-full w-full max-w-lg flex-col bg-white border-l border-[var(--border-subtle)] shadow-xl">
        <div className="h-1 theme-top-stripe w-full shrink-0" aria-hidden="true" />
        <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-6 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-[#5B6472]">
              <span className="font-mono font-medium text-[#141923] tabular-nums">
                {request.displayCode}
              </span>
              <span aria-hidden="true">·</span>
              <span>{REQUEST_TYPE_LABELS[request.type]}</span>
              {request.urgent && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-[#B91C1C]">Срочно</span>
                </>
              )}
              {waitingAge && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-[#5B6472]">
                    <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                    в очереди {waitingAge}
                  </span>
                </>
              )}
            </div>
            <h2
              id="drawer-request-title"
              className="mt-1 text-[19px] font-semibold text-[#141923] truncate"
            >
              {request.gradeClass} · {formatRequestSubject(request)}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть карточку заявки"
            className="rounded-md p-1.5 text-[#5B6472] hover:bg-[#F3F4F6] hover:text-[#141923] shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          <section className="space-y-2.5 pb-5 border-b border-[#ECEEF3]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[12px] text-[#6B7280]">ФИО</p>
                <p className="text-[15px] font-semibold text-[#141923]">{request.fullName}</p>
              </div>
              <StatusText status={request.status} />
            </div>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5 text-[13px] pt-1">
              <div>
                <dt className="text-[12px] text-[#6B7280]">Дата рождения</dt>
                <dd className="font-mono text-[#141923] tabular-nums">
                  {formatBirthDate(request.birthDate)}
                </dd>
              </div>
              <div>
                <dt className="text-[12px] text-[#6B7280]">Почта обр. портала</dt>
                <dd className="text-[#141923] break-all">{request.portalEmail}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-[#6B7280]">Аккаунт отправителя</dt>
                <dd className="text-[#3D4655] break-all">{request.ownerEmail}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-[#6B7280]">VK ID</dt>
                <dd className="text-[#141923] break-all">
                  {request.contact ? (
                    (() => {
                      const vkUrl = normalizeVkUrl(request.contact);
                      return vkUrl ? (
                        <a
                          href={vkUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-[var(--accent-primary)] hover:underline"
                        >
                          {request.contact}
                          <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                        </a>
                      ) : (
                        request.contact
                      );
                    })()
                  ) : (
                    'Не указан'
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-[12px] text-[#6B7280]">Класс</dt>
                <dd className="font-semibold text-[#141923]">{request.gradeClass}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-[#6B7280]">
                  {request.type === 'subject_change' ? 'Замена предмета' : 'Предмет'}
                </dt>
                <dd className="font-semibold text-[#141923]">{formatRequestSubject(request)}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-[#6B7280]">Классное руководство</dt>
                <dd className="font-medium text-[#141923]">
                  {request.hasHomeroom && request.homeroomClass ? request.homeroomClass : 'Нет'}
                </dd>
              </div>
              <div>
                <dt className="text-[12px] text-[#6B7280]">Учебный период</dt>
                <dd className="text-[#141923]">{request.period}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-[#6B7280]">Тип запроса</dt>
                <dd className="text-[#141923]">{REQUEST_TYPE_LABELS[request.type]}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-[#6B7280]">Срочность</dt>
                <dd className={request.urgent ? 'font-semibold text-[#B91C1C]' : 'text-[#3D4655]'}>
                  {request.urgent ? 'Срочная заявка' : 'Обычная'}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-[12px] text-[#6B7280]">
                  Согласие на обработку персональных данных
                </dt>
                <dd className={request.pdConsent ? 'font-medium text-[#15803D]' : 'text-[#8A93A2]'}>
                  {request.pdConsent
                    ? `Подтверждено${request.pdConsentAt ? ` · ${formatShortDate(request.pdConsentAt)}` : ''}`
                    : 'Не зафиксировано'}
                </dd>
              </div>
            </dl>
          </section>

          <section aria-label="Этапы заявки">
            <ol className="grid grid-cols-3 gap-2">
              {statusSteps.map((step, index) => {
                const done = index <= activeStepIndex;
                const isRejected = step.key === 'rejected' && done;
                return (
                  <li key={step.key} className="space-y-1.5">
                    <div
                      className={`h-1 rounded-full ${
                        isRejected ? 'bg-[#B91C1C]' : done ? 'bg-[#1D4ED8]' : 'bg-[#E2E5EC]'
                      }`}
                    />
                    <span
                      className={`block text-[12px] font-medium ${
                        isRejected ? 'text-[#B91C1C]' : done ? 'text-[#141923]' : 'text-[#8A93A2]'
                      }`}
                    >
                      {step.label}
                    </span>
                  </li>
                );
              })}
            </ol>
          </section>

          {(request.type === 'subject_change' ||
            request.applicationFileName ||
            request.applicationUrl) && (
            <section className="rounded-lg border border-[#BFDBFE] bg-[#EFF6FF]/65 p-4 space-y-3">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-[#1E3A8A]">
                <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
                {request.type === 'subject_change'
                  ? 'Замена предмета и заявление учителя'
                  : 'Заявление учителя на замену предмета'}
              </div>

              {request.type === 'subject_change' && request.fromSubject?.trim() && (
                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-md border border-[#BFDBFE] bg-white px-3 py-2 text-[13px]">
                  <div className="min-w-0">
                    <span className="block text-[11px] text-[#6B7280]">Был предмет</span>
                    <span className="font-medium text-[#3D4655] break-words">
                      {request.fromSubject.trim()}
                    </span>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#1D4ED8]" aria-hidden="true" />
                  <div className="min-w-0 text-right">
                    <span className="block text-[11px] text-[#1D4ED8]">Новый предмет</span>
                    <span className="font-semibold text-[#1E3A8A] break-words">
                      {request.subject}
                    </span>
                  </div>
                </div>
              )}

              {request.applicationUrl && (
                <a
                  href={request.applicationUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#93C5FD] bg-white px-3 py-1.5 text-[13px] font-medium text-[#1D4ED8] hover:bg-[#DBEAFE]/60"
                >
                  Открыть ссылку на заявление
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </a>
              )}

              {request.applicationFileName && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#1E3A8A]">
                    <span className="font-medium break-all">
                      {request.applicationFileName}
                      {request.applicationFileSize
                        ? ` (${formatFileSize(request.applicationFileSize)})`
                        : ''}
                    </span>
                    {!attachmentData && (
                      <button
                        type="button"
                        disabled={attachmentLoading}
                        onClick={() => void handleLoadAttachment()}
                        className="rounded-md bg-[#1D4ED8] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#1E40AF] disabled:opacity-60 whitespace-nowrap"
                      >
                        {attachmentLoading ? 'Загрузка...' : 'Открыть заявление'}
                      </button>
                    )}
                  </div>

                  {attachmentError && (
                    <p role="alert" className="text-[12px] font-medium text-[#B91C1C]">
                      {attachmentError}
                    </p>
                  )}

                  {attachmentData && (
                    <div className="space-y-2">
                      {attachmentData.mimeType.startsWith('image/') && (
                        <div className="overflow-hidden rounded-md border border-[#CBD5E1] bg-white">
                          <img
                            src={attachmentData.dataUrl}
                            alt={`Заявление: ${attachmentData.fileName}`}
                            className="max-h-72 w-full object-contain"
                          />
                        </div>
                      )}
                      <a
                        href={attachmentData.dataUrl}
                        download={attachmentData.fileName}
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#93C5FD] bg-white px-3 py-1.5 text-[12px] font-medium text-[#1D4ED8] hover:bg-[#DBEAFE]/60"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        Скачать файл ({attachmentData.fileName})
                      </a>
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          <section>
            <h3 className="text-[13px] font-semibold text-[#141923]">Комментарий учителя</h3>
            <p className="mt-1.5 text-[14px] leading-relaxed text-[#3D4655] bg-[#F6F7F9] rounded-md px-3.5 py-3">
              {request.comment || 'Комментарий не указан.'}
            </p>
          </section>

          {role === 'admin' ? (
            <section className="space-y-4 pt-2 border-t border-[#ECEEF3]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[14px] font-semibold text-[#141923]">Обработка заявки</h3>
                <div className="flex flex-wrap items-center gap-2">
                  {request.status === 'new' && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleQuickStatus('in_progress', 'Заявка взята в работу')}
                      className="rounded-md border border-[#D8DCE5] bg-white px-3 py-1.5 text-[12px] font-medium text-[#141923] hover:border-[#1D4ED8] hover:text-[#1D4ED8] disabled:opacity-60 whitespace-nowrap"
                    >
                      В работу
                    </button>
                  )}
                  {request.status !== 'issued' && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        void handleQuickStatus('issued', 'Заявка отмечена выполненной')
                      }
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#15803D] px-3.5 py-1.5 text-[12px] font-medium text-white hover:bg-[#166534] disabled:opacity-60 whitespace-nowrap"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      Выполнено
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="drawer-status"
                    className="block text-[12px] font-medium text-[#5B6472] mb-1"
                  >
                    Статус
                  </label>
                  <div className="relative">
                    <select
                      id="drawer-status"
                      value={status}
                      onChange={(e) => {
                        setStatus(e.target.value as RequestStatus);
                        setFormError('');
                      }}
                      className="w-full appearance-none rounded-md border border-[#D8DCE5] bg-white pl-3 pr-9 py-2 text-[13px] text-[#141923] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
                    >
                      {STATUS_ORDER.map((s) => (
                        <option key={s} value={s}>
                          {STATUS_LABELS[s]}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6B7280]"
                      aria-hidden="true"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="drawer-assignee"
                    className="block text-[12px] font-medium text-[#5B6472] mb-1"
                  >
                    Ответственный
                  </label>
                  <div className="relative">
                    <select
                      id="drawer-assignee"
                      value={assignee}
                      onChange={(e) => setAssignee(e.target.value)}
                      className="w-full appearance-none rounded-md border border-[#D8DCE5] bg-white pl-3 pr-9 py-2 text-[13px] text-[#141923] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
                    >
                      <option value="">Не назначен</option>
                      {assigneeOptions.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6B7280]"
                      aria-hidden="true"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor="drawer-url"
                  className="block text-[12px] font-medium text-[#5B6472] mb-1"
                >
                  Ссылка на готовый журнал (необязательно)
                </label>
                <input
                  id="drawer-url"
                  type="url"
                  value={journalUrl}
                  onChange={(e) => {
                    setJournalUrl(e.target.value);
                    setFormError('');
                  }}
                  placeholder="https://..."
                  className="w-full rounded-md border border-[#D8DCE5] bg-white px-3 py-2 text-[13px] text-[#141923] placeholder:text-[#8A93A2] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
                />
              </div>

              <div>
                <label
                  htmlFor="drawer-note"
                  className="block text-[12px] font-medium text-[#5B6472] mb-1"
                >
                  {status === 'rejected' ? 'Причина отказа *' : 'Комментарий для учителя'}
                </label>
                <textarea
                  id="drawer-note"
                  rows={2}
                  value={adminNote}
                  onChange={(e) => {
                    setAdminNote(e.target.value);
                    setFormError('');
                  }}
                  placeholder={
                    status === 'rejected' ? 'Укажите причину отказа' : 'Комментарий к выдаче'
                  }
                  className="w-full rounded-md border border-[#D8DCE5] bg-white px-3 py-2 text-[13px] text-[#141923] placeholder:text-[#8A93A2] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
                />
                <div className="mt-2">
                  <p className="text-[11px] font-medium text-[#6B7280] mb-1.5">Быстрые шаблоны:</p>
                  <div className="flex flex-wrap gap-1.5">
                    {ADMIN_NOTE_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.label}
                        type="button"
                        onClick={() => {
                          setAdminNote(tpl.text);
                          if (tpl.suggestStatus) {
                            setStatus(tpl.suggestStatus);
                          }
                          setFormError('');
                        }}
                        className="rounded-md border border-[#D8DCE5] bg-[#F8FAFC] px-2.5 py-1 text-[12px] text-[#3D4655] hover:border-[var(--accent-primary)] hover:bg-[var(--accent-soft)]/50 hover:text-[var(--accent-primary)] transition-colors"
                      >
                        {tpl.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {formError && (
                <p role="alert" className="text-[13px] font-medium text-[#B91C1C]">
                  {formError}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave()}
                  className="rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-[13px] font-medium text-white hover:bg-[var(--accent-primary-hover)] disabled:opacity-60 whitespace-nowrap transition-colors"
                >
                  {saving ? 'Сохраняем...' : 'Сохранить изменения'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyData()}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#D8DCE5] bg-white px-3.5 py-2 text-[13px] font-medium text-[#141923] hover:bg-[#F3F4F6] whitespace-nowrap"
                >
                  {copiedData ? (
                    <>
                      <Check className="h-4 w-4 text-[#15803D]" aria-hidden="true" />
                      Данные скопированы
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" aria-hidden="true" />
                      Копировать данные
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyReply()}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#D8DCE5] bg-white px-3.5 py-2 text-[13px] font-medium text-[#141923] hover:bg-[#F3F4F6] whitespace-nowrap"
                >
                  {copied ? (
                    <>
                      <Check className="h-4 w-4 text-[#15803D]" aria-hidden="true" />
                      Скопировано
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" aria-hidden="true" />
                      Ответ для беседы
                    </>
                  )}
                </button>
                {savedNotice && (
                  <span className="text-[13px] font-medium text-[#15803D]">Сохранено</span>
                )}
              </div>

              {showCopyPreview && (
                <div className="rounded-md border border-[#E2E5EC] bg-[#F6F7F9] p-3">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[12px] font-medium text-[#5B6472]">
                      Готовый текст уведомления
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowCopyPreview(false)}
                      className="text-[12px] text-[#5B6472] hover:text-[#141923]"
                    >
                      Скрыть
                    </button>
                  </div>
                  <pre className="whitespace-pre-wrap font-mono text-[12px] leading-relaxed text-[#141923]">
                    {replyText}
                  </pre>
                </div>
              )}
            </section>
          ) : (
            <section className="space-y-4 pt-2 border-t border-[#ECEEF3]">
              {isOwnEditable && !editingOwn && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E5EC] bg-[#FAFBFD] px-3.5 py-2.5">
                  <p className="text-[12px] text-[#5B6472]">
                    Заявка ещё не взята в работу — можно исправить данные или отозвать её.
                  </p>
                  <button
                    type="button"
                    onClick={startOwnEdit}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#D8DCE5] bg-white px-3 py-1.5 text-[12px] font-medium text-[#1D4ED8] hover:bg-[#EEF2FF] whitespace-nowrap"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    Редактировать
                  </button>
                </div>
              )}

              {isOwnEditable && editingOwn && ownDraft && (
                <div className="rounded-lg border border-[#BFDBFE] bg-[#F8FAFC] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[14px] font-semibold text-[#141923]">
                      Редактирование заявки
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingOwn(false);
                        setOwnDraft(null);
                        setOwnErrors({});
                        setOwnErrorMsg('');
                      }}
                      className="text-[12px] font-medium text-[#5B6472] hover:text-[#141923]"
                    >
                      Отмена
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[12px] font-medium text-[#5B6472] mb-1">
                        ФИО *
                      </label>
                      <input
                        type="text"
                        value={ownDraft.fullName}
                        onChange={(e) => {
                          setOwnDraft({ ...ownDraft, fullName: e.target.value });
                          setOwnErrors((p) => ({ ...p, fullName: undefined }));
                        }}
                        className="w-full rounded-md border border-[#D8DCE5] bg-white px-3 py-1.5 text-[13px] text-[#141923]"
                      />
                      {ownErrors.fullName && (
                        <p className="mt-0.5 text-[11px] text-[#B91C1C]">{ownErrors.fullName}</p>
                      )}
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-[#5B6472] mb-1">
                        Дата рождения *
                      </label>
                      <input
                        type="date"
                        value={ownDraft.birthDate}
                        onChange={(e) => {
                          setOwnDraft({ ...ownDraft, birthDate: e.target.value });
                          setOwnErrors((p) => ({ ...p, birthDate: undefined }));
                        }}
                        className="w-full rounded-md border border-[#D8DCE5] bg-white px-3 py-1.5 text-[13px] text-[#141923]"
                      />
                      {ownErrors.birthDate && (
                        <p className="mt-0.5 text-[11px] text-[#B91C1C]">{ownErrors.birthDate}</p>
                      )}
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-[#5B6472] mb-1">
                        Почта обр. портала *
                      </label>
                      <input
                        type="email"
                        value={ownDraft.portalEmail}
                        onChange={(e) => {
                          setOwnDraft({ ...ownDraft, portalEmail: e.target.value });
                          setOwnErrors((p) => ({ ...p, portalEmail: undefined }));
                        }}
                        className="w-full rounded-md border border-[#D8DCE5] bg-white px-3 py-1.5 text-[13px] text-[#141923]"
                      />
                      {ownErrors.portalEmail && (
                        <p className="mt-0.5 text-[11px] text-[#B91C1C]">{ownErrors.portalEmail}</p>
                      )}
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-[#5B6472] mb-1">
                        VK ID
                      </label>
                      <input
                        type="text"
                        value={ownDraft.contact}
                        onChange={(e) => setOwnDraft({ ...ownDraft, contact: e.target.value })}
                        className="w-full rounded-md border border-[#D8DCE5] bg-white px-3 py-1.5 text-[13px] text-[#141923]"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-[#5B6472] mb-1">
                        Класс *
                      </label>
                      <input
                        type="text"
                        value={ownDraft.gradeClass}
                        onChange={(e) => {
                          setOwnDraft({ ...ownDraft, gradeClass: e.target.value });
                          setOwnErrors((p) => ({ ...p, gradeClass: undefined }));
                        }}
                        className="w-full rounded-md border border-[#D8DCE5] bg-white px-3 py-1.5 text-[13px] text-[#141923]"
                      />
                      {ownErrors.gradeClass && (
                        <p className="mt-0.5 text-[11px] text-[#B91C1C]">{ownErrors.gradeClass}</p>
                      )}
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-[#5B6472] mb-1">
                        Учебный период *
                      </label>
                      <input
                        type="text"
                        value={ownDraft.period}
                        onChange={(e) => {
                          setOwnDraft({ ...ownDraft, period: e.target.value });
                          setOwnErrors((p) => ({ ...p, period: undefined }));
                        }}
                        className="w-full rounded-md border border-[#D8DCE5] bg-white px-3 py-1.5 text-[13px] text-[#141923]"
                      />
                      {ownErrors.period && (
                        <p className="mt-0.5 text-[11px] text-[#B91C1C]">{ownErrors.period}</p>
                      )}
                    </div>
                    {request.type === 'subject_change' && (
                      <div>
                        <label className="block text-[12px] font-medium text-[#5B6472] mb-1">
                          Какой предмет заменяем *
                        </label>
                        <input
                          type="text"
                          value={ownDraft.fromSubject ?? ''}
                          onChange={(e) => {
                            setOwnDraft({ ...ownDraft, fromSubject: e.target.value });
                            setOwnErrors((p) => ({ ...p, fromSubject: undefined }));
                          }}
                          className="w-full rounded-md border border-[#D8DCE5] bg-white px-3 py-1.5 text-[13px] text-[#141923]"
                        />
                        {ownErrors.fromSubject && (
                          <p className="mt-0.5 text-[11px] text-[#B91C1C]">
                            {ownErrors.fromSubject}
                          </p>
                        )}
                      </div>
                    )}
                    <div>
                      <label className="block text-[12px] font-medium text-[#5B6472] mb-1">
                        {request.type === 'subject_change' ? 'Новый предмет *' : 'Предмет *'}
                      </label>
                      <input
                        type="text"
                        value={ownDraft.subject}
                        onChange={(e) => {
                          setOwnDraft({ ...ownDraft, subject: e.target.value });
                          setOwnErrors((p) => ({ ...p, subject: undefined, fromSubject: undefined }));
                        }}
                        className="w-full rounded-md border border-[#D8DCE5] bg-white px-3 py-1.5 text-[13px] text-[#141923]"
                      />
                      {ownErrors.subject && (
                        <p className="mt-0.5 text-[11px] text-[#B91C1C]">{ownErrors.subject}</p>
                      )}
                    </div>
                  </div>

                  {request.type === 'subject_change' && (
                    <div>
                      <label className="block text-[12px] font-medium text-[#5B6472] mb-1">
                        Ссылка на заявление
                        {request.applicationFileName ? ' (необязательно, файл уже прикреплён)' : ' *'}
                      </label>
                      <input
                        type="url"
                        value={ownDraft.applicationUrl ?? ''}
                        onChange={(e) => {
                          setOwnDraft({ ...ownDraft, applicationUrl: e.target.value });
                          setOwnErrors((p) => ({ ...p, application: undefined }));
                        }}
                        placeholder="https://disk.yandex.ru/..."
                        className="w-full rounded-md border border-[#D8DCE5] bg-white px-3 py-1.5 text-[13px] text-[#141923]"
                      />
                      {ownErrors.application && (
                        <p className="mt-0.5 text-[11px] text-[#B91C1C]">{ownErrors.application}</p>
                      )}
                    </div>
                  )}

                  <div className="space-y-2">
                    <label className="flex items-center gap-2 text-[12px] font-medium text-[#141923] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={ownDraft.hasHomeroom}
                        onChange={(e) =>
                          setOwnDraft({
                            ...ownDraft,
                            hasHomeroom: e.target.checked,
                            homeroomClass: e.target.checked ? ownDraft.homeroomClass : '',
                          })
                        }
                        className="h-4 w-4 rounded border-[#D8DCE5]"
                      />
                      Классное руководство
                    </label>
                    {ownDraft.hasHomeroom && (
                      <div>
                        <input
                          type="text"
                          value={ownDraft.homeroomClass}
                          onChange={(e) => {
                            setOwnDraft({ ...ownDraft, homeroomClass: e.target.value });
                            setOwnErrors((p) => ({ ...p, homeroomClass: undefined }));
                          }}
                          placeholder="Например: 6Б"
                          className="w-full rounded-md border border-[#D8DCE5] bg-white px-3 py-1.5 text-[13px] text-[#141923]"
                        />
                        {ownErrors.homeroomClass && (
                          <p className="mt-0.5 text-[11px] text-[#B91C1C]">
                            {ownErrors.homeroomClass}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-[12px] font-medium text-[#5B6472] mb-1">
                      Комментарий
                    </label>
                    <textarea
                      rows={2}
                      value={ownDraft.comment}
                      onChange={(e) => setOwnDraft({ ...ownDraft, comment: e.target.value })}
                      className="w-full rounded-md border border-[#D8DCE5] bg-white px-3 py-1.5 text-[13px] text-[#141923]"
                    />
                  </div>

                  <label className="flex items-center gap-2 text-[12px] text-[#141923] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ownDraft.urgent}
                      onChange={(e) => setOwnDraft({ ...ownDraft, urgent: e.target.checked })}
                      className="h-4 w-4 rounded border-[#D8DCE5]"
                    />
                    Срочный запрос
                  </label>

                  {ownErrorMsg && (
                    <p role="alert" className="text-[12px] font-medium text-[#B91C1C]">
                      {ownErrorMsg}
                    </p>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E2E5EC]">
                    <button
                      type="button"
                      disabled={ownSaving}
                      onClick={() => void handleSaveOwnEdit()}
                      className="rounded-md bg-[var(--accent-primary)] px-4 py-1.5 text-[13px] font-medium text-white hover:bg-[var(--accent-primary-hover)] disabled:opacity-60"
                    >
                      {ownSaving ? 'Сохраняем...' : 'Сохранить правки'}
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-3">
                <h3 className="text-[14px] font-semibold text-[#141923]">Ответ администрации</h3>
                {request.journalUrl && (
                  <a
                    href={request.journalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-md bg-[#1D4ED8] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#1E40AF]"
                  >
                    Открыть выданный журнал
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </a>
                )}
                <p className="text-[14px] text-[#3D4655] bg-[#F6F7F9] rounded-md px-3.5 py-3">
                  {request.adminNote || 'Заявка пока не прокомментирована администрацией.'}
                </p>
                <p className="text-[12px] text-[#6B7280]">
                  Ответственный: {request.assignee || 'Ещё не назначен'}
                </p>
              </div>
            </section>
          )}

          <section className="pt-4 border-t border-[#ECEEF3]">
            <h3 className="text-[13px] font-semibold text-[#141923] mb-3">История изменений</h3>
            {history.length === 0 ? (
              <p className="text-[13px] text-[#6B7280]">Записей пока нет.</p>
            ) : (
              <ol className="space-y-3">
                {history.map((entry) => (
                  <li key={entry.id} className="flex items-start justify-between gap-3 text-[13px]">
                    <div className="min-w-0">
                      <p className="text-[#141923]">{entry.text}</p>
                      <p className="text-[12px] text-[#6B7280]">{entry.authorName}</p>
                    </div>
                    <span className="font-mono text-[11px] text-[#6B7280] tabular-nums whitespace-nowrap shrink-0 mt-0.5">
                      {formatShortDate(entry.createdAt)}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        {(role === 'admin' || isOwnEditable) && (
          <div className="border-t border-[#E2E5EC] px-6 py-3.5 bg-[#FAFBFD] flex items-center justify-between gap-3">
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#5B6472] hover:text-[#B91C1C]"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                {role === 'admin' ? 'Удалить заявку' : 'Отозвать заявку'}
              </button>
            ) : (
              <div className="flex items-center gap-2.5">
                <span className="text-[13px] text-[#B91C1C] font-medium">
                  {role === 'admin' ? 'Удалить навсегда?' : 'Отозвать заявку?'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    void onDelete(request.id, Boolean(request.applicationFileName));
                    onClose();
                  }}
                  className="rounded bg-[#B91C1C] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#991B1B]"
                >
                  {role === 'admin' ? 'Да, удалить' : 'Да, отозвать'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="text-[12px] font-medium text-[#5B6472] hover:text-[#141923]"
                >
                  Отмена
                </button>
              </div>
            )}
            <span className="text-[12px] text-[#6B7280] font-mono tabular-nums">
              Обновлено {formatShortDate(request.updatedAt)}
            </span>
          </div>
        )}
      </aside>
    </div>
  );
}
