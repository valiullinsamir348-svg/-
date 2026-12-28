import type { RequestStatus, RequestType } from '../types/journal';

export const STATUS_LABELS: Record<RequestStatus, string> = {
  new: 'Новая',
  in_progress: 'В работе',
  issued: 'Выполнено',
  rejected: 'Отклонено',
};

export const STATUS_ORDER: RequestStatus[] = ['new', 'in_progress', 'issued', 'rejected'];

export const REQUEST_TYPE_LABELS: Record<RequestType, string> = {
  new_journal: 'Новый журнал',
  replacement: 'Замена журнала',
  access_restore: 'Восстановление доступа',
  correction: 'Исправление данных',
};

// Reference autocomplete suggestions only — no fabricated users, admins, or requests.
export const CLASS_SUGGESTIONS: string[] = [
  '1А', '1Б', '2А', '2Б', '3А', '3Б', '4А', '4Б',
  '5А', '5Б', '5В', '6А', '6Б', '6В',
  '7А', '7Б', '7В', '8А', '8Б', '8В',
  '9А', '9Б', '9В', '10А', '10Б', '11А', '11Б',
];

export const SUBJECT_SUGGESTIONS: string[] = [
  'Математика',
  'Алгебра',
  'Геометрия',
  'Русский язык',
  'Литература',
  'История',
  'Обществознание',
  'Информатика',
  'Физика',
  'Химия',
  'Биология',
  'География',
  'Английский язык',
  'ОБЗР',
  'Физкультура',
  'Технология',
  'Музыка',
  'ИЗО',
];

export const PERIOD_SUGGESTIONS: string[] = [
  '1 четверть',
  '2 четверть',
  '3 четверть',
  '4 четверть',
  '1 полугодие',
  '2 полугодие',
  'Учебный год',
];

export const POSITION_SUGGESTIONS: string[] = [
  'Директор',
  'Завуч',
  'Заместитель директора',
  'Администратор по журналам',
  'Куратор',
];
