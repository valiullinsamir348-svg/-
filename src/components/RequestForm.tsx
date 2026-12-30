import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  FileText,
  Paperclip,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  CLASS_SUGGESTIONS,
  PERIOD_SUGGESTIONS,
  REQUEST_TYPE_LABELS,
  STATUS_LABELS,
  SUBJECT_SUGGESTIONS,
} from '../data/constants';
import type {
  JournalRequest,
  NewRequestInput,
  PendingAttachment,
  RequestType,
} from '../types/journal';
import { formatFileSize, prepareApplicationAttachment } from '../utils/fileAttachment';
import {
  findPotentialDuplicates,
  validateNewRequest,
  type FormValidationErrors,
} from '../utils/journalLogic';

interface RequestFormProps {
  schoolName?: string;
  existingRequests: JournalRequest[];
  defaultName: string;
  defaultEmail: string;
  idPrefix: string;
  submitLabel?: string;
  showCancel?: boolean;
  onCancel?: () => void;
  onCreate: (input: NewRequestInput) => Promise<void>;
  onInspectDuplicate: (request: JournalRequest) => void;
  onSuccess?: () => void;
}

export function RequestForm({
  schoolName = 'ЧОУ СОШ № 19',
  existingRequests,
  defaultName,
  defaultEmail,
  idPrefix,
  submitLabel = 'Отправить заявку',
  showCancel = false,
  onCancel,
  onCreate,
  onInspectDuplicate,
  onSuccess,
}: RequestFormProps) {
  const [fullName, setFullName] = useState(defaultName);
  const [birthDate, setBirthDate] = useState('');
  const [portalEmail, setPortalEmail] = useState(defaultEmail);
  const [contact, setContact] = useState('');
  const [gradeClass, setGradeClass] = useState('');
  const [hasHomeroom, setHasHomeroom] = useState(false);
  const [homeroomClass, setHomeroomClass] = useState('');
  const [subject, setSubject] = useState('');
  const [fromSubject, setFromSubject] = useState('');
  const [type, setType] = useState<RequestType>('new_journal');
  const [applicationUrl, setApplicationUrl] = useState('');
  const [attachment, setAttachment] = useState<PendingAttachment | null>(null);
  const [fileBusy, setFileBusy] = useState(false);
  const [fileError, setFileError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [period, setPeriod] = useState('');
  const [urgent, setUrgent] = useState(false);
  const [comment, setComment] = useState('');
  const [pdConsent, setPdConsent] = useState(false);
  const [errors, setErrors] = useState<FormValidationErrors>({});
  const [submitError, setSubmitError] = useState('');
  const [submittedNotice, setSubmittedNotice] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [autofilledFromCode, setAutofilledFromCode] = useState<string | null>(null);
  const autofillAppliedForEmailRef = useRef<string>('');

  const lastOwnRequest = useMemo(() => {
    const emailNorm = defaultEmail.trim().toLowerCase();
    if (!emailNorm) return null;
    const matches = existingRequests.filter(
      (req) => req.ownerEmail.trim().toLowerCase() === emailNorm,
    );
    if (matches.length === 0) return null;
    return matches.reduce((latest, curr) =>
      curr.createdAt.localeCompare(latest.createdAt) > 0 ? curr : latest,
    );
  }, [existingRequests, defaultEmail]);

  useEffect(() => {
    setFullName((prev) => prev || defaultName);
    setPortalEmail((prev) => prev || defaultEmail);
  }, [defaultName, defaultEmail]);

  useEffect(() => {
    const emailNorm = defaultEmail.trim().toLowerCase();
    if (!emailNorm || !lastOwnRequest) return;
    if (autofillAppliedForEmailRef.current === emailNorm) return;
    autofillAppliedForEmailRef.current = emailNorm;

    let applied = false;
    if (lastOwnRequest.fullName) {
      setFullName((prev) => {
        if (!prev || prev === defaultName) {
          applied = true;
          return lastOwnRequest.fullName;
        }
        return prev;
      });
    }
    if (lastOwnRequest.birthDate) {
      setBirthDate((prev) => {
        if (!prev) {
          applied = true;
          return lastOwnRequest.birthDate;
        }
        return prev;
      });
    }
    if (lastOwnRequest.portalEmail) {
      setPortalEmail((prev) => {
        if (!prev || prev === defaultEmail) {
          applied = true;
          return lastOwnRequest.portalEmail;
        }
        return prev;
      });
    }
    if (lastOwnRequest.contact) {
      setContact((prev) => {
        if (!prev) {
          applied = true;
          return lastOwnRequest.contact;
        }
        return prev;
      });
    }
    if (lastOwnRequest.hasHomeroom && lastOwnRequest.homeroomClass) {
      setHasHomeroom((prev) => {
        if (!prev) {
          applied = true;
          return true;
        }
        return prev;
      });
      setHomeroomClass((prev) => prev || lastOwnRequest.homeroomClass);
    }
    if (applied) {
      setAutofilledFromCode(lastOwnRequest.displayCode);
    }
  }, [lastOwnRequest, defaultEmail, defaultName]);

  const duplicates = useMemo(
    () => findPotentialDuplicates(existingRequests, { gradeClass, subject, period }),
    [existingRequests, gradeClass, subject, period],
  );

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileError('');
    setErrors((p) => ({ ...p, application: undefined }));
    setFileBusy(true);
    try {
      const prepared = await prepareApplicationAttachment(file);
      setAttachment(prepared);
    } catch (err) {
      setAttachment(null);
      setFileError(
        err instanceof Error ? err.message : 'Не удалось прикрепить файл заявления.',
      );
    } finally {
      setFileBusy(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const input: NewRequestInput = {
      fullName: fullName.trim(),
      birthDate: birthDate.trim(),
      portalEmail: portalEmail.trim(),
      contact: contact.trim(),
      gradeClass: gradeClass.trim(),
      hasHomeroom,
      homeroomClass: hasHomeroom ? homeroomClass.trim() : '',
      subject: subject.trim(),
      fromSubject: type === 'subject_change' ? fromSubject.trim() : undefined,
      type,
      applicationUrl: type === 'subject_change' ? applicationUrl.trim() : undefined,
      attachment: type === 'subject_change' ? attachment : null,
      period: period.trim(),
      urgent,
      comment: comment.trim(),
      pdConsent,
    };
    const nextErrors = validateNewRequest(input);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setSubmittedNotice(false);
      return;
    }

    setErrors({});
    setFileError('');
    setSubmitError('');
    setSubmittedNotice(false);
    setSubmitting(true);
    try {
      await onCreate(input);
      setGradeClass('');
      setSubject('');
      setFromSubject('');
      setApplicationUrl('');
      setAttachment(null);
      setPeriod('');
      setComment('');
      setUrgent(false);
      setPdConsent(false);
      setSubmittedNotice(true);
      onSuccess?.();
    } catch {
      setSubmitError(
        'Не удалось отправить заявку. Проверьте заполненные поля, согласие на обработку данных или обратитесь к директору.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {submittedNotice && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-md border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-3 text-[13px] text-[#166534]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-[#15803D]" aria-hidden="true" />
          <span>
            Заявка отправлена и сразу видна администрации со всеми вашими данными. Её статус
            отображается ниже в списке заявок.
          </span>
        </div>
      )}

      {autofilledFromCode && !submittedNotice && (
        <div className="flex items-center justify-between gap-2 rounded-md border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 py-2 text-[12px] text-[#1E3A8A]">
          <span>
            Личные данные подставлены из вашей прошлой заявки{' '}
            <span className="font-mono font-semibold">{autofilledFromCode}</span> — при
            необходимости поправьте их перед отправкой.
          </span>
          <button
            type="button"
            onClick={() => setAutofilledFromCode(null)}
            aria-label="Скрыть уведомление"
            className="rounded p-0.5 text-[#1E3A8A] hover:bg-[#DBEAFE]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor={`${idPrefix}-fullname`}
            className="block text-[13px] font-medium text-[#141923] mb-1"
          >
            ФИО *
          </label>
          <input
            id={`${idPrefix}-fullname`}
            type="text"
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              setErrors((p) => ({ ...p, fullName: undefined }));
              setSubmittedNotice(false);
            }}
            placeholder="Фамилия Имя Отчество"
            className="w-full rounded-md border border-[#D8DCE5] bg-white px-3 py-2 text-[14px] text-[#141923] placeholder:text-[#8A93A2] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
          />
          {errors.fullName && <p className="mt-1 text-[12px] text-[#B91C1C]">{errors.fullName}</p>}
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-birth`}
            className="block text-[13px] font-medium text-[#141923] mb-1"
          >
            Дата рождения *
          </label>
          <input
            id={`${idPrefix}-birth`}
            type="date"
            value={birthDate}
            onChange={(e) => {
              setBirthDate(e.target.value);
              setErrors((p) => ({ ...p, birthDate: undefined }));
              setSubmittedNotice(false);
            }}
            className="w-full rounded-md border border-[#D8DCE5] bg-white px-3 py-2 text-[14px] text-[#141923] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
          />
          {errors.birthDate && (
            <p className="mt-1 text-[12px] text-[#B91C1C]">{errors.birthDate}</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor={`${idPrefix}-portal-email`}
            className="block text-[13px] font-medium text-[#141923] mb-1"
          >
            Почта с образовательного портала *
          </label>
          <input
            id={`${idPrefix}-portal-email`}
            type="email"
            value={portalEmail}
            onChange={(e) => {
              setPortalEmail(e.target.value);
              setErrors((p) => ({ ...p, portalEmail: undefined }));
              setSubmittedNotice(false);
            }}
            placeholder="name@edu.example.ru"
            className="w-full rounded-md border border-[#D8DCE5] bg-white px-3 py-2 text-[14px] text-[#141923] placeholder:text-[#8A93A2] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
          />
          {errors.portalEmail && (
            <p className="mt-1 text-[12px] text-[#B91C1C]">{errors.portalEmail}</p>
          )}
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-contact`}
            className="block text-[13px] font-medium text-[#141923] mb-1"
          >
            VK ID
          </label>
          <input
            id={`${idPrefix}-contact`}
            type="text"
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            placeholder="id123456789 или vk.com/id..."
            className="w-full rounded-md border border-[#D8DCE5] bg-white px-3 py-2 text-[14px] text-[#141923] placeholder:text-[#8A93A2] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
          />
          <p className="mt-1 text-[12px] text-[#6B7280]">
            Только ВКонтакте — например, <span className="font-mono">id123456789</span> или ссылка
            на профиль (необязательно).
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor={`${idPrefix}-grade`}
            className="block text-[13px] font-medium text-[#141923] mb-1"
          >
            Класс (любой) *
          </label>
          <input
            id={`${idPrefix}-grade`}
            list={`${idPrefix}-class-suggestions`}
            type="text"
            value={gradeClass}
            onChange={(e) => {
              setGradeClass(e.target.value);
              setErrors((p) => ({ ...p, gradeClass: undefined }));
              setSubmittedNotice(false);
            }}
            placeholder="Например: 5А, 7Г, 10-ФМ"
            className="w-full rounded-md border border-[#D8DCE5] bg-white px-3 py-2 text-[14px] text-[#141923] placeholder:text-[#8A93A2] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
          />
          <datalist id={`${idPrefix}-class-suggestions`}>
            {CLASS_SUGGESTIONS.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          {errors.gradeClass && (
            <p className="mt-1 text-[12px] text-[#B91C1C]">{errors.gradeClass}</p>
          )}
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-subject`}
            className="block text-[13px] font-medium text-[#141923] mb-1"
          >
            {type === 'subject_change' ? 'Новый предмет (на какой заменяем) *' : 'Предмет *'}
          </label>
          <input
            id={`${idPrefix}-subject`}
            list={`${idPrefix}-subject-suggestions`}
            type="text"
            value={subject}
            onChange={(e) => {
              setSubject(e.target.value);
              setErrors((p) => ({ ...p, subject: undefined, fromSubject: undefined }));
              setSubmittedNotice(false);
            }}
            placeholder={
              type === 'subject_change' ? 'Например: Математика' : 'Выберите или введите предмет'
            }
            className="w-full rounded-md border border-[#D8DCE5] bg-white px-3 py-2 text-[14px] text-[#141923] placeholder:text-[#8A93A2] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
          />
          <datalist id={`${idPrefix}-subject-suggestions`}>
            {SUBJECT_SUGGESTIONS.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
          {errors.subject && <p className="mt-1 text-[12px] text-[#B91C1C]">{errors.subject}</p>}
        </div>
      </div>

      <div className="rounded-md border border-[#E2E5EC] bg-[#FAFBFD] p-3.5 space-y-2.5">
        <label className="flex items-center gap-2.5 text-[13px] font-medium text-[#141923] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={hasHomeroom}
            onChange={(e) => {
              setHasHomeroom(e.target.checked);
              if (!e.target.checked) {
                setHomeroomClass('');
                setErrors((p) => ({ ...p, homeroomClass: undefined }));
              }
            }}
            className="h-4 w-4 rounded border-[#D8DCE5] text-[#1D4ED8] focus:ring-[#1D4ED8]"
          />
          Добавить классное руководство
        </label>

        {hasHomeroom && (
          <div>
            <label
              htmlFor={`${idPrefix}-homeroom`}
              className="block text-[12px] font-medium text-[#5B6472] mb-1"
            >
              Класс для классного руководства *
            </label>
            <input
              id={`${idPrefix}-homeroom`}
              list={`${idPrefix}-class-suggestions`}
              type="text"
              value={homeroomClass}
              onChange={(e) => {
                setHomeroomClass(e.target.value);
                setErrors((p) => ({ ...p, homeroomClass: undefined }));
              }}
              placeholder="Например: 6Б"
              className="w-full rounded-md border border-[#D8DCE5] bg-white px-3 py-2 text-[14px] text-[#141923] placeholder:text-[#8A93A2] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
            />
            {errors.homeroomClass && (
              <p className="mt-1 text-[12px] text-[#B91C1C]">{errors.homeroomClass}</p>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor={`${idPrefix}-type`}
            className="block text-[13px] font-medium text-[#141923] mb-1"
          >
            Тип запроса
          </label>
          <div className="relative">
            <select
              id={`${idPrefix}-type`}
              value={type}
              onChange={(e) => {
                const nextType = e.target.value as RequestType;
                setType(nextType);
                setErrors((p) => ({ ...p, fromSubject: undefined, application: undefined }));
                setFileError('');
              }}
              className="w-full appearance-none rounded-md border border-[#D8DCE5] bg-white pl-3 pr-9 py-2 text-[14px] text-[#141923] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
            >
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
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-period`}
            className="block text-[13px] font-medium text-[#141923] mb-1"
          >
            Учебный период *
          </label>
          <input
            id={`${idPrefix}-period`}
            list={`${idPrefix}-period-suggestions`}
            type="text"
            value={period}
            onChange={(e) => {
              setPeriod(e.target.value);
              setErrors((p) => ({ ...p, period: undefined }));
              setSubmittedNotice(false);
            }}
            placeholder="Например: 3 четверть"
            className="w-full rounded-md border border-[#D8DCE5] bg-white px-3 py-2 text-[14px] text-[#141923] placeholder:text-[#8A93A2] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
          />
          <datalist id={`${idPrefix}-period-suggestions`}>
            {PERIOD_SUGGESTIONS.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>
          {errors.period && <p className="mt-1 text-[12px] text-[#B91C1C]">{errors.period}</p>}
        </div>
      </div>

      {type === 'subject_change' && (
        <div className="rounded-lg border border-[#BFDBFE] bg-[#EFF6FF]/65 p-4 space-y-3.5">
          <div className="space-y-0.5">
            <p className="text-[13px] font-semibold text-[#1E3A8A]">
              Замена предмета в журнале
            </p>
            <p className="text-[12px] text-[#3B5288]">
              Укажите, какой предмет заменяется (например, Русский язык → Математика), и обязательно
              прикрепите заявление учителя на замену.
            </p>
          </div>

          <div>
            <label
              htmlFor={`${idPrefix}-from-subject`}
              className="block text-[13px] font-medium text-[#141923] mb-1"
            >
              Какой предмет заменяем *
            </label>
            <input
              id={`${idPrefix}-from-subject`}
              list={`${idPrefix}-subject-suggestions`}
              type="text"
              value={fromSubject}
              onChange={(e) => {
                setFromSubject(e.target.value);
                setErrors((p) => ({ ...p, fromSubject: undefined }));
                setSubmittedNotice(false);
              }}
              placeholder="Например: Русский язык"
              className="w-full rounded-md border border-[#D8DCE5] bg-white px-3 py-2 text-[14px] text-[#141923] placeholder:text-[#8A93A2] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
            />
            {errors.fromSubject && (
              <p className="mt-1 text-[12px] text-[#B91C1C]">{errors.fromSubject}</p>
            )}
          </div>

          <div className="space-y-2.5">
            <span className="block text-[13px] font-medium text-[#141923]">
              Заявление учителя на замену *
            </span>
            <input
              ref={fileInputRef}
              id={`${idPrefix}-application-file`}
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={(e) => void handleFileChange(e)}
              className="sr-only"
            />
            <div className="flex flex-wrap items-center gap-2.5">
              <label
                htmlFor={`${idPrefix}-application-file`}
                className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-[#93C5FD] bg-white px-3.5 py-2 text-[13px] font-medium text-[#1D4ED8] hover:bg-[#DBEAFE]/50 transition-colors"
              >
                <Paperclip className="h-4 w-4 shrink-0" aria-hidden="true" />
                {fileBusy ? 'Обработка файла...' : 'Прикрепить фото или PDF'}
              </label>
              {attachment && (
                <div className="inline-flex items-center gap-2 rounded-md border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-1.5 text-[12px] text-[#166534]">
                  <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="max-w-[200px] truncate font-medium">{attachment.fileName}</span>
                  <span className="font-mono text-[#15803D]">
                    {formatFileSize(attachment.sizeBytes)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setAttachment(null)}
                    aria-label="Убрать прикреплённый файл"
                    className="rounded p-0.5 text-[#166534] hover:bg-[#DCFCE7]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
            <p className="text-[11px] text-[#5B6472]">
              Фото с телефона (JPG, PNG, WebP) сожмутся автоматически; PDF — до 340 КБ.
            </p>
            {fileError && (
              <p role="alert" className="text-[12px] font-medium text-[#B91C1C]">
                {fileError}
              </p>
            )}

            <div>
              <label
                htmlFor={`${idPrefix}-application-url`}
                className="block text-[12px] font-medium text-[#5B6472] mb-1"
              >
                Или ссылка на заявление (Google Диск / Яндекс.Диск, если файл большой)
              </label>
              <input
                id={`${idPrefix}-application-url`}
                type="url"
                value={applicationUrl}
                onChange={(e) => {
                  setApplicationUrl(e.target.value);
                  setErrors((p) => ({ ...p, application: undefined }));
                }}
                placeholder="https://disk.yandex.ru/..."
                className="w-full rounded-md border border-[#D8DCE5] bg-white px-3 py-2 text-[13px] text-[#141923] placeholder:text-[#8A93A2] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
              />
            </div>

            {errors.application && (
              <p role="alert" className="text-[12px] font-medium text-[#B91C1C]">
                {errors.application}
              </p>
            )}
          </div>
        </div>
      )}

      {duplicates.length > 0 && (
        <div
          role="alert"
          className="rounded-md border border-[#F59E0B]/40 bg-[#FFFBEB] p-3.5 text-[13px] text-[#92400E]"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-[#B45309]" aria-hidden="true" />
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-[#78350F]">
                Возможный дубль: для {gradeClass} ({subject}
                {period ? `, ${period}` : ''}) уже есть заявка
              </p>
              <ul className="mt-1.5 space-y-1">
                {duplicates.map((dup) => (
                  <li key={dup.id} className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      <span className="font-mono font-medium">{dup.displayCode}</span> ·{' '}
                      {STATUS_LABELS[dup.status]} · {dup.fullName}
                    </span>
                    <button
                      type="button"
                      onClick={() => onInspectDuplicate(dup)}
                      className="font-medium text-[#1D4ED8] hover:underline whitespace-nowrap"
                    >
                      Открыть
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      <div>
        <label
          htmlFor={`${idPrefix}-comment`}
          className="block text-[13px] font-medium text-[#141923] mb-1"
        >
          Комментарий или причина
        </label>
        <textarea
          id={`${idPrefix}-comment`}
          rows={3}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Дополнительные уточнения для администрации"
          className="w-full rounded-md border border-[#D8DCE5] bg-white px-3 py-2 text-[14px] text-[#141923] placeholder:text-[#8A93A2] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
        />
      </div>

      <label className="flex items-center gap-2.5 text-[13px] text-[#141923] cursor-pointer select-none">
        <input
          type="checkbox"
          checked={urgent}
          onChange={(e) => setUrgent(e.target.checked)}
          className="h-4 w-4 rounded border-[#D8DCE5] text-[#1D4ED8] focus:ring-[#1D4ED8]"
        />
        Срочный запрос
      </label>

      <div
        className={`rounded-lg border p-4 space-y-2 ${
          errors.pdConsent
            ? 'border-[#B91C1C]/60 bg-[#FEF2F2]'
            : 'border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]'
        }`}
      >
        <label className="flex items-start gap-2.5 text-[13px] font-medium text-[#141923] cursor-pointer select-none">
          <input
            id={`${idPrefix}-pd-consent`}
            type="checkbox"
            checked={pdConsent}
            onChange={(e) => {
              setPdConsent(e.target.checked);
              setErrors((p) => ({ ...p, pdConsent: undefined }));
              setSubmittedNotice(false);
            }}
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#94A3B8] text-[var(--accent-primary)] focus:ring-[var(--accent-primary)]"
          />
          <span className="leading-snug">
            Я даю согласие на обработку моих персональных данных *
          </span>
        </label>
        <div className="flex items-start gap-2 pl-6.5 text-[12px] leading-relaxed text-[#5B6472]">
          <ShieldCheck
            className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[var(--accent-primary)]"
            aria-hidden="true"
          />
          <p>
            Указанные данные (ФИО, дата рождения, почта образовательного портала и VK ID)
            обрабатываются администрацией «{schoolName}» исключительно для выдачи и ведения
            школьных журналов. Вы можете отозвать согласие, обратившись к директору.
          </p>
        </div>
        {errors.pdConsent && (
          <p role="alert" className="pl-6.5 text-[12px] font-medium text-[#B91C1C]">
            {errors.pdConsent}
          </p>
        )}
      </div>

      {submitError && (
        <p role="alert" className="text-[13px] font-medium text-[#B91C1C]">
          {submitError}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-[#E2E5EC]">
        {showCancel && onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-md border border-[#D8DCE5] bg-white px-4 py-2 text-[13px] font-medium text-[#141923] hover:bg-[#F3F4F6] whitespace-nowrap"
          >
            Отмена
          </button>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="rounded-lg bg-[var(--accent-primary)] px-5 py-2.5 text-[14px] font-semibold text-white hover:bg-[var(--accent-primary-hover)] disabled:opacity-60 whitespace-nowrap shadow-xs transition-colors"
        >
          {submitting ? 'Отправка...' : submitLabel}
        </button>
      </div>
    </form>
  );
}
