export type ChangelogAudience = 'admins' | 'director';

export interface ChangelogEntry {
  id: string;
  date: string;
  title: string;
  audience: ChangelogAudience;
  items: string[];
}

export const APP_CHANGELOG: ChangelogEntry[] = [
  {
    id: '2027-01-02-members-registry',
    date: '02.01.2027',
    title: 'Реестр участников портала',
    audience: 'director',
    items: [
      'Добавлена вкладка «Участники» (видна только директору) — собирает вошедших пользователей, список «Администрация» и учителей, подававших заявки.',
      'Отображаются имя, почта, роль (учитель / администратор / директор), школа, подтверждение почты, количество поданных заявок и источник записи.',
      'Доступны поиск, фильтр по ролям, выгрузка списка участников в CSV и просмотр сразу обеих школ.',
    ],
  },
  {
    id: '2026-12-30-portal-improvements',
    date: '30.12.2026',
    title: 'Ускорение очереди, правка заявок и аналитика по типам',
    audience: 'admins',
    items: [
      'В очереди появились фильтры по типу запроса (включая «Замена предмета в журнале») и переключатель «Срочные», а на открытых заявках видно время ожидания.',
      'Учителя теперь могут редактировать или отозвать свою заявку, пока она в статусе «Новая», а форма автоматически подставляет данные из прошлой заявки.',
      'В «Архиве выдач» добавлена разбивка заявок по типам, а для директора — выгрузка CSV сразу по обеим школам.',
    ],
  },
  {
    id: '2026-12-30-subject-change',
    date: '30.12.2026',
    title: 'Замена предмета в журнале и заявление учителя',
    audience: 'admins',
    items: [
      'В форме заявки появился тип «Замена предмета в журнале» с указанием старого и нового предмета.',
      'К такой заявке обязательно прикрепляется заявление учителя (фото, PDF или ссылка).',
      'В карточке заявки добавлен просмотр и скачивание прикреплённого заявления.',
    ],
  },
  {
    id: '2026-12-29-winter',
    date: '29.12.2026',
    title: 'Зимняя атмосфера портала',
    audience: 'admins',
    items: [
      'Добавлены лёгкий снегопад и гирлянда с переключателем «Зимняя атмосфера» в боковом меню и на экране входа.',
    ],
  },
  {
    id: '2026-12-29-workflow',
    date: '29.12.2026',
    title: 'Ускорение обработки заявок',
    audience: 'admins',
    items: [
      'Добавлена кнопка копирования данных заявки для быстрого создания журнала на образовательном портале.',
      'В карточке заявки появились быстрые шаблоны комментариев и причин отклонения.',
      'После отправки учительская форма автоматически прокручивается к новой заявке.',
    ],
  },
  {
    id: '2026-12-29-director-overview',
    date: '29.12.2026',
    title: 'Общая сводка по обеим школам',
    audience: 'director',
    items: [
      'В разделе «Архив выдач» отображается сводка сразу по обеим школам (ЧОУ СОШ № 19 и ЧОУ СОШ № 34).',
    ],
  },
];

export function getVisibleChangelog(isDirector: boolean): ChangelogEntry[] {
  return APP_CHANGELOG.filter((entry) => isDirector || entry.audience === 'admins');
}

function seenStorageKey(uid: string): string {
  return `sosh19_seen_update_${uid}`;
}

export function loadSeenUpdateId(uid: string): string | null {
  if (!uid || typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(seenStorageKey(uid));
  } catch {
    return null;
  }
}

export function saveSeenUpdateId(uid: string, updateId: string): void {
  if (!uid || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(seenStorageKey(uid), updateId);
  } catch {
    // Ignore storage quota or privacy mode errors.
  }
}
