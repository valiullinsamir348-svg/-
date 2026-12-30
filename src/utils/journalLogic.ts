import { REQUEST_TYPE_LABELS, STATUS_LABELS } from '../data/constants';
import type {
  AdminMember,
  JournalRequest,
  NewAdminInput,
  NewRequestInput,
  OwnRequestEditPatch,
  PortalStats,
  RequestFilters,
  RequestStatus,
  RequestType,
} from '../types/journal';
import { normalizeSchoolId, type SchoolId } from './schools';

export interface FormValidationErrors {
  fullName?: string;
  birthDate?: string;
  portalEmail?: string;
  gradeClass?: string;
  homeroomClass?: string;
  subject?: string;
  fromSubject?: string;
  application?: string;
  period?: string;
  pdConsent?: string;
}

export interface AdminFormErrors {
  fullName?: string;
  birthDate?: string;
  portalEmail?: string;
  loginEmail?: string;
  position?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function normalizeText(value: string): string {
  return value.trim().toLocaleLowerCase('ru-RU');
}

export function isValidEmail(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length >= 5 && trimmed.length <= 180 && EMAIL_REGEX.test(trimmed);
}

export function isValidBirthDate(value: string): boolean {
  const trimmed = value.trim();
  if (!DATE_REGEX.test(trimmed)) return false;
  const parsed = Date.parse(`${trimmed}T00:00:00.000Z`);
  return !Number.isNaN(parsed);
}

export function isValidUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 500) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function generateDisplayCode(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `Ж-${month}${day}-${rand}`;
}

export function generateDocId(prefix: string): string {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${ts}-${rand}`;
}

export function validateNewRequest(input: NewRequestInput): FormValidationErrors {
  const errors: FormValidationErrors = {};
  if (input.fullName.trim().length < 2) {
    errors.fullName = 'Укажите ФИО полностью (минимум 2 символа)';
  }
  if (!isValidBirthDate(input.birthDate)) {
    errors.birthDate = 'Укажите корректную дату рождения';
  }
  if (!isValidEmail(input.portalEmail)) {
    errors.portalEmail = 'Укажите корректную почту с образовательного портала';
  }
  if (!input.gradeClass.trim()) {
    errors.gradeClass = 'Укажите класс (например, 5А, 7Г, 10-ФМ)';
  }
  if (input.hasHomeroom && !input.homeroomClass.trim()) {
    errors.homeroomClass = 'Укажите класс для классного руководства';
  }
  if (!input.subject.trim()) {
    errors.subject =
      input.type === 'subject_change'
        ? 'Укажите новый предмет (на какой заменяем)'
        : 'Укажите предмет';
  }
  if (input.type === 'subject_change') {
    const fromTrimmed = (input.fromSubject ?? '').trim();
    const toTrimmed = input.subject.trim();
    if (!fromTrimmed) {
      errors.fromSubject = 'Укажите, какой предмет заменяется в журнале';
    } else if (toTrimmed && normalizeText(fromTrimmed) === normalizeText(toTrimmed)) {
      errors.fromSubject = 'Старый и новый предметы не должны совпадать';
    }
    const appUrl = (input.applicationUrl ?? '').trim();
    const hasFile = Boolean(input.attachment);
    if (appUrl && !isValidUrl(appUrl)) {
      errors.application = 'Ссылка на заявление должна начинаться с https:// или http://';
    } else if (!hasFile && !appUrl) {
      errors.application =
        'Прикрепите заявление учителя на замену предмета (фото / PDF) или укажите ссылку на него';
    }
  }
  if (!input.period.trim()) {
    errors.period = 'Укажите учебный период';
  }
  if (!input.pdConsent) {
    errors.pdConsent = 'Необходимо дать согласие на обработку персональных данных';
  }
  return errors;
}

export function validateOwnRequestEdit(
  input: OwnRequestEditPatch,
  type: RequestType,
  hasExistingFile: boolean,
): FormValidationErrors {
  const errors: FormValidationErrors = {};
  if (input.fullName.trim().length < 2) {
    errors.fullName = 'Укажите ФИО полностью (минимум 2 символа)';
  }
  if (!isValidBirthDate(input.birthDate)) {
    errors.birthDate = 'Укажите корректную дату рождения';
  }
  if (!isValidEmail(input.portalEmail)) {
    errors.portalEmail = 'Укажите корректную почту с образовательного портала';
  }
  if (!input.gradeClass.trim()) {
    errors.gradeClass = 'Укажите класс (например, 5А, 7Г, 10-ФМ)';
  }
  if (input.hasHomeroom && !input.homeroomClass.trim()) {
    errors.homeroomClass = 'Укажите класс для классного руководства';
  }
  if (!input.subject.trim()) {
    errors.subject =
      type === 'subject_change'
        ? 'Укажите новый предмет (на какой заменяем)'
        : 'Укажите предмет';
  }
  if (type === 'subject_change') {
    const fromTrimmed = (input.fromSubject ?? '').trim();
    const toTrimmed = input.subject.trim();
    if (!fromTrimmed) {
      errors.fromSubject = 'Укажите, какой предмет заменяется в журнале';
    } else if (toTrimmed && normalizeText(fromTrimmed) === normalizeText(toTrimmed)) {
      errors.fromSubject = 'Старый и новый предметы не должны совпадать';
    }
    const appUrl = (input.applicationUrl ?? '').trim();
    if (appUrl && !isValidUrl(appUrl)) {
      errors.application = 'Ссылка на заявление должна начинаться с https:// или http://';
    } else if (!hasExistingFile && !appUrl) {
      errors.application = 'Сохраните ссылку на заявление учителя или прикреплённый файл';
    }
  }
  if (!input.period.trim()) {
    errors.period = 'Укажите учебный период';
  }
  return errors;
}

export function validateNewAdmin(input: NewAdminInput): AdminFormErrors {
  const errors: AdminFormErrors = {};
  if (input.fullName.trim().length < 2) {
    errors.fullName = 'Укажите ФИО администратора';
  }
  if (!isValidBirthDate(input.birthDate)) {
    errors.birthDate = 'Укажите корректную дату рождения';
  }
  if (!isValidEmail(input.loginEmail)) {
    errors.loginEmail = 'Укажите почту (логин) для входа';
  }
  if (input.position.trim().length < 2) {
    errors.position = 'Укажите должность (например, Завуч)';
  }
  return errors;
}

export function findPotentialDuplicates(
  requests: JournalRequest[],
  candidate: Pick<NewRequestInput, 'gradeClass' | 'subject' | 'period'>,
): JournalRequest[] {
  const gradeNorm = normalizeText(candidate.gradeClass);
  const subjectNorm = normalizeText(candidate.subject);
  const periodNorm = normalizeText(candidate.period);

  if (!gradeNorm || !subjectNorm) {
    return [];
  }

  return requests.filter((req) => {
    if (req.status === 'rejected') return false;
    const sameClass = normalizeText(req.gradeClass) === gradeNorm;
    const sameSubject = normalizeText(req.subject) === subjectNorm;
    const samePeriod = !periodNorm || normalizeText(req.period) === periodNorm;
    return sameClass && sameSubject && samePeriod;
  });
}

export function filterAndSortRequests(
  requests: JournalRequest[],
  filters: RequestFilters,
): JournalRequest[] {
  const q = normalizeText(filters.query);

  return requests
    .filter((req) => {
      if (filters.status !== 'all' && req.status !== filters.status) {
        return false;
      }
      if (filters.gradeClass !== 'all' && req.gradeClass !== filters.gradeClass) {
        return false;
      }
      if (filters.subject !== 'all' && req.subject !== filters.subject) {
        return false;
      }
      if (filters.type && filters.type !== 'all' && req.type !== filters.type) {
        return false;
      }
      if (filters.urgentOnly && !req.urgent) {
        return false;
      }
      if (!q) return true;

      const haystack = [
        req.displayCode,
        req.fullName,
        req.portalEmail,
        req.contact,
        req.gradeClass,
        req.homeroomClass,
        req.fromSubject ?? '',
        req.subject,
        req.period,
        req.assignee,
        req.comment,
        req.applicationFileName ?? '',
        REQUEST_TYPE_LABELS[req.type],
      ]
        .join(' ')
        .toLocaleLowerCase('ru-RU');

      return haystack.includes(q);
    })
    .sort((a, b) => {
      const rank: Record<RequestStatus, number> = {
        new: 0,
        in_progress: 1,
        issued: 2,
        rejected: 3,
      };
      if (rank[a.status] !== rank[b.status]) {
        return rank[a.status] - rank[b.status];
      }
      if (a.urgent !== b.urgent && (a.status === 'new' || a.status === 'in_progress')) {
        return a.urgent ? -1 : 1;
      }
      return b.createdAt.localeCompare(a.createdAt);
    });
}

export function computeStats(requests: JournalRequest[], referenceNowMs = Date.now()): PortalStats {
  const weekAgoMs = referenceNowMs - 7 * 24 * 60 * 60 * 1000;
  let newCount = 0;
  let inProgressCount = 0;
  let issuedCount = 0;
  let rejectedCount = 0;
  let issuedThisWeek = 0;
  let urgentOpenCount = 0;

  for (const req of requests) {
    if (req.status === 'new') newCount += 1;
    else if (req.status === 'in_progress') inProgressCount += 1;
    else if (req.status === 'issued') {
      issuedCount += 1;
      const updatedMs = Date.parse(req.updatedAt);
      if (!Number.isNaN(updatedMs) && updatedMs >= weekAgoMs) {
        issuedThisWeek += 1;
      }
    } else if (req.status === 'rejected') {
      rejectedCount += 1;
    }

    if (req.urgent && (req.status === 'new' || req.status === 'in_progress')) {
      urgentOpenCount += 1;
    }
  }

  return {
    total: requests.length,
    newCount,
    inProgressCount,
    issuedCount,
    rejectedCount,
    issuedThisWeek,
    urgentOpenCount,
  };
}

export function computeAdminStats(
  requests: JournalRequest[],
): Array<{ admin: string; issued: number; inProgress: number; rejected: number }> {
  const map = new Map<string, { issued: number; inProgress: number; rejected: number }>();

  for (const req of requests) {
    if (!req.assignee) continue;
    const entry = map.get(req.assignee) ?? { issued: 0, inProgress: 0, rejected: 0 };
    if (req.status === 'issued') entry.issued += 1;
    if (req.status === 'in_progress') entry.inProgress += 1;
    if (req.status === 'rejected') entry.rejected += 1;
    map.set(req.assignee, entry);
  }

  return Array.from(map.entries())
    .map(([admin, counts]) => ({ admin, ...counts }))
    .sort((a, b) => b.issued - a.issued || b.inProgress - a.inProgress);
}

export interface TypeBreakdownRow {
  type: RequestType;
  total: number;
  open: number;
  issued: number;
  rejected: number;
}

const REQUEST_TYPE_ORDER: RequestType[] = [
  'new_journal',
  'subject_change',
  'replacement',
  'access_restore',
  'correction',
];

export function computeTypeBreakdown(requests: JournalRequest[]): TypeBreakdownRow[] {
  const map = new Map<RequestType, TypeBreakdownRow>();
  for (const type of REQUEST_TYPE_ORDER) {
    map.set(type, { type, total: 0, open: 0, issued: 0, rejected: 0 });
  }
  for (const req of requests) {
    const row = map.get(req.type);
    if (!row) continue;
    row.total += 1;
    if (req.status === 'new' || req.status === 'in_progress') row.open += 1;
    else if (req.status === 'issued') row.issued += 1;
    else if (req.status === 'rejected') row.rejected += 1;
  }
  return REQUEST_TYPE_ORDER.map((type) => map.get(type)!).sort(
    (a, b) => b.total - a.total || b.open - a.open,
  );
}

export interface SchoolOverview extends PortalStats {
  schoolId: SchoolId;
  openCount: number;
  topPendingClasses: Array<{ label: string; count: number }>;
  topPendingSubjects: Array<{ label: string; count: number }>;
}

export function computeSchoolOverview(
  allRequests: JournalRequest[],
  schoolId: SchoolId,
  referenceNowMs = Date.now(),
): SchoolOverview {
  const schoolRequests = allRequests.filter((r) => normalizeSchoolId(r.schoolId) === schoolId);
  const stats = computeStats(schoolRequests, referenceNowMs);
  const classMap = new Map<string, number>();
  const subjectMap = new Map<string, number>();

  for (const req of schoolRequests) {
    if (req.status !== 'new' && req.status !== 'in_progress') continue;
    const cls = req.gradeClass.trim();
    const subj = req.subject.trim();
    if (cls) classMap.set(cls, (classMap.get(cls) ?? 0) + 1);
    if (subj) subjectMap.set(subj, (subjectMap.get(subj) ?? 0) + 1);
  }

  const sortTop = (map: Map<string, number>) =>
    Array.from(map.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'ru'))
      .slice(0, 3);

  return {
    ...stats,
    schoolId,
    openCount: stats.newCount + stats.inProgressCount,
    topPendingClasses: sortTop(classMap),
    topPendingSubjects: sortTop(subjectMap),
  };
}

export function normalizeVkUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const fromUrl = trimmed.match(
    /^(?:https?:\/\/)?(?:www\.|m\.)?vk\.(?:com|ru)\/([a-zA-Z0-9._]{2,64})\/?$/i,
  );
  if (fromUrl) {
    return `https://vk.com/${fromUrl[1]}`;
  }
  const handle = trimmed.replace(/^@/, '');
  if (/^(?:id\d+|\d{3,15}|[a-zA-Z][a-zA-Z0-9._]{1,63})$/.test(handle)) {
    const slug = /^\d+$/.test(handle) ? `id${handle}` : handle;
    return `https://vk.com/${slug}`;
  }
  return null;
}

export function formatRequestSubject(req: Pick<JournalRequest, 'type' | 'fromSubject' | 'subject'>): string {
  if (req.type === 'subject_change' && req.fromSubject?.trim()) {
    return `${req.fromSubject.trim()} → ${req.subject}`;
  }
  return req.subject;
}

export function formatChatReply(req: JournalRequest): string {
  const header =
    req.status === 'issued'
      ? `Журнал выдан · ${req.displayCode}`
      : req.status === 'rejected'
        ? `Заявка отклонена · ${req.displayCode}`
        : `Статус заявки ${req.displayCode}: ${STATUS_LABELS[req.status]}`;

  const lines = [
    header,
    `ФИО: ${req.fullName}`,
    `Почта обр. портала: ${req.portalEmail}`,
    `Класс и предмет: ${req.gradeClass} — ${formatRequestSubject(req)} (${req.period})`,
  ];

  if (req.contact.trim()) {
    lines.push(`VK ID: ${req.contact.trim()}`);
  }
  if (req.hasHomeroom && req.homeroomClass) {
    lines.push(`Классное руководство: ${req.homeroomClass}`);
  }
  if (req.status === 'issued' && req.journalUrl) {
    lines.push(`Ссылка на журнал: ${req.journalUrl}`);
  }
  if (req.adminNote.trim()) {
    const label = req.status === 'rejected' ? 'Причина' : 'Комментарий';
    lines.push(`${label}: ${req.adminNote.trim()}`);
  }
  if (req.assignee) {
    lines.push(`Ответственный: ${req.assignee}`);
  }

  return lines.join('\n');
}

export function formatJournalCreationData(req: JournalRequest): string {
  const lines = [
    `ФИО: ${req.fullName}`,
    `Дата рождения: ${formatBirthDate(req.birthDate)}`,
    `Почта обр. портала: ${req.portalEmail}`,
    `Класс: ${req.gradeClass}`,
  ];
  if (req.hasHomeroom && req.homeroomClass.trim()) {
    lines.push(`Классное руководство: ${req.homeroomClass.trim()}`);
  }
  if (req.type === 'subject_change' && req.fromSubject?.trim()) {
    lines.push(`Замена предмета: ${req.fromSubject.trim()} → ${req.subject}`);
  } else {
    lines.push(`Предмет: ${req.subject}`);
  }
  lines.push(`Период: ${req.period}`);
  lines.push(`Тип запроса: ${REQUEST_TYPE_LABELS[req.type]}`);
  if (req.applicationFileName?.trim()) {
    lines.push(`Заявление учителя: ${req.applicationFileName.trim()}`);
  } else if (req.applicationUrl?.trim()) {
    lines.push(`Ссылка на заявление: ${req.applicationUrl.trim()}`);
  }
  if (req.contact.trim()) {
    lines.push(`VK ID: ${req.contact.trim()}`);
  }
  return lines.join('\n');
}

export function formatShortDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatWaitingAge(isoDate: string, referenceNowMs = Date.now()): string {
  const createdMs = Date.parse(isoDate);
  if (Number.isNaN(createdMs)) return '';
  const diffMin = Math.max(0, Math.floor((referenceNowMs - createdMs) / 60000));
  if (diffMin < 1) return 'только что';
  if (diffMin < 60) return `${diffMin} мин`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} ч`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays} дн.`;
}

export function formatBirthDate(isoDate: string): string {
  if (!DATE_REGEX.test(isoDate)) return '—';
  const [y, m, d] = isoDate.split('-');
  return `${d}.${m}.${y}`;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'П';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function escapeCsvCell(value: string): string {
  const safe = value.replace(/"/g, '""');
  return `"${safe}"`;
}

export function exportRequestsToCsv(
  requests: JournalRequest[],
  schoolLabels?: Record<SchoolId, string>,
): string {
  const headers = [
    ...(schoolLabels ? ['Школа'] : []),
    'Номер',
    'Статус',
    'ФИО',
    'Дата рождения',
    'Почта обр. портала',
    'VK ID',
    'Класс',
    'Классное руководство',
    'Предмет',
    'Тип запроса',
    'Период',
    'Согласие на ОПД',
    'Ответственный',
    'Ссылка на журнал',
    'Комментарий администрации',
    'Обновлено',
  ];

  const rows = requests.map((req) => [
    ...(schoolLabels ? [schoolLabels[normalizeSchoolId(req.schoolId)] ?? req.schoolId] : []),
    req.displayCode,
    STATUS_LABELS[req.status],
    req.fullName,
    formatBirthDate(req.birthDate),
    req.portalEmail,
    req.contact,
    req.gradeClass,
    req.hasHomeroom ? req.homeroomClass : '',
    formatRequestSubject(req),
    REQUEST_TYPE_LABELS[req.type],
    req.period,
    req.pdConsent
      ? `Да (${req.pdConsentAt ? formatShortDate(req.pdConsentAt) : 'подтверждено'})`
      : 'Нет',
    req.assignee,
    req.journalUrl,
    req.adminNote,
    formatShortDate(req.updatedAt),
  ]);

  return [headers, ...rows]
    .map((row) => row.map((cell) => escapeCsvCell(cell)).join(';'))
    .join('\n');
}
