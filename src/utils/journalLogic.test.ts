import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMemberRegistry,
  computeAdminStats,
  computeSchoolOverview,
  computeStats,
  computeTypeBreakdown,
  exportMembersToCsv,
  exportRequestsToCsv,
  filterAndSortRequests,
  findPotentialDuplicates,
  formatBirthDate,
  formatChatReply,
  formatJournalCreationData,
  formatRequestSubject,
  formatWaitingAge,
  isValidBirthDate,
  isValidEmail,
  isValidUrl,
  normalizeVkUrl,
  validateNewAdmin,
  validateNewRequest,
  validateOwnRequestEdit,
} from './journalLogic';
import type { JournalRequest } from '../types/journal';

const TEST_REQUESTS: JournalRequest[] = [
  {
    id: 'req-1',
    schoolId: 'sosh19',
    displayCode: 'Ж-0101-1001',
    ownerUid: 'u1',
    ownerEmail: 'user1@example.test',
    fullName: 'Тестовый Преподаватель Один',
    birthDate: '1990-05-14',
    portalEmail: 'teacher1@edu.example.test',
    contact: '@t1',
    gradeClass: '7Г',
    hasHomeroom: true,
    homeroomClass: '8Б',
    subject: 'История',
    type: 'new_journal',
    period: '3 четверть',
    urgent: true,
    comment: 'Проверка',
    pdConsent: true,
    pdConsentAt: '2026-12-27T18:00:00.000Z',
    status: 'new',
    assignee: '',
    journalUrl: '',
    adminNote: '',
    createdAt: '2026-12-27T18:00:00.000Z',
    updatedAt: '2026-12-27T18:00:00.000Z',
  },
  {
    id: 'req-2',
    schoolId: 'sosh19',
    displayCode: 'Ж-0101-1002',
    ownerUid: 'u2',
    ownerEmail: 'user2@example.test',
    fullName: 'Тестовый Преподаватель Два',
    birthDate: '1988-09-02',
    portalEmail: 'teacher2@edu.example.test',
    contact: '',
    gradeClass: '11-ФМ',
    hasHomeroom: false,
    homeroomClass: '',
    subject: 'Физика',
    type: 'replacement',
    period: '2 полугодие',
    urgent: false,
    comment: '',
    pdConsent: true,
    pdConsentAt: '2026-12-25T10:00:00.000Z',
    status: 'issued',
    assignee: 'Админ Тест',
    journalUrl: 'https://example.test/journal-11fm',
    adminNote: 'Выдано',
    createdAt: '2026-12-25T10:00:00.000Z',
    updatedAt: '2026-12-25T12:00:00.000Z',
  },
  {
    id: 'req-3',
    schoolId: 'school2',
    displayCode: 'Ж-0101-1003',
    ownerUid: 'u2',
    ownerEmail: 'user2@example.test',
    fullName: 'Тестовый Преподаватель Два',
    birthDate: '1988-09-02',
    portalEmail: 'teacher2@edu.example.test',
    contact: '',
    gradeClass: '5В',
    hasHomeroom: false,
    homeroomClass: '',
    subject: 'География',
    type: 'new_journal',
    period: '3 четверть',
    urgent: false,
    comment: '',
    pdConsent: true,
    pdConsentAt: '2026-12-24T10:00:00.000Z',
    status: 'rejected',
    assignee: 'Админ Тест',
    journalUrl: '',
    adminNote: 'Дубликат',
    createdAt: '2026-12-24T10:00:00.000Z',
    updatedAt: '2026-12-24T11:00:00.000Z',
  },
];

test('validateNewRequest enforces ФИО, дата рождения, почта обр. портала, class, homeroom, and PD consent', () => {
  const errors = validateNewRequest({
    fullName: 'А',
    birthDate: 'invalid',
    portalEmail: 'not-an-email',
    contact: '',
    gradeClass: '',
    hasHomeroom: true,
    homeroomClass: '',
    subject: 'История',
    type: 'new_journal',
    period: '3 четверть',
    urgent: false,
    comment: '',
    pdConsent: false,
  });
  assert.ok(errors.fullName);
  assert.ok(errors.birthDate);
  assert.ok(errors.portalEmail);
  assert.ok(errors.gradeClass);
  assert.ok(errors.homeroomClass);
  assert.ok(errors.pdConsent);
  assert.equal(errors.subject, undefined);
});

test('validateNewAdmin enforces required admin access fields without requiring portalEmail', () => {
  const invalid = validateNewAdmin({
    fullName: '',
    birthDate: '',
    portalEmail: '',
    loginEmail: 'bad',
    position: '',
  });
  assert.ok(invalid.fullName);
  assert.ok(invalid.birthDate);
  assert.equal(invalid.portalEmail, undefined);
  assert.ok(invalid.loginEmail);
  assert.ok(invalid.position);

  const valid = validateNewAdmin({
    fullName: 'Админ Тест',
    birthDate: '1991-01-15',
    portalEmail: '',
    loginEmail: 'admin@example.test',
    position: 'Завуч',
  });
  assert.equal(Object.keys(valid).length, 0);
});

test('findPotentialDuplicates matches active/issued custom classes and ignores rejected', () => {
  const dup = findPotentialDuplicates(TEST_REQUESTS, {
    gradeClass: '7г',
    subject: 'история',
    period: '3 четверть',
  });
  assert.equal(dup.length, 1);
  assert.equal(dup[0].displayCode, 'Ж-0101-1001');

  const rej = findPotentialDuplicates(TEST_REQUESTS, {
    gradeClass: '5В',
    subject: 'География',
    period: '3 четверть',
  });
  assert.equal(rej.length, 0);
});

test('filterAndSortRequests searches portal email, homeroom class, and code', () => {
  const byEmail = filterAndSortRequests(TEST_REQUESTS, {
    query: 'teacher1@edu.example.test',
    status: 'all',
    gradeClass: 'all',
    subject: 'all',
  });
  assert.equal(byEmail.length, 1);

  const byHomeroom = filterAndSortRequests(TEST_REQUESTS, {
    query: '8Б',
    status: 'all',
    gradeClass: 'all',
    subject: 'all',
  });
  assert.equal(byHomeroom.length, 1);
});

test('computeStats and computeAdminStats aggregate accurately', () => {
  const refMs = Date.parse('2026-12-28T00:00:00.000Z');
  const stats = computeStats(TEST_REQUESTS, refMs);
  assert.equal(stats.total, 3);
  assert.equal(stats.newCount, 1);
  assert.equal(stats.inProgressCount, 0);
  assert.equal(stats.issuedCount, 1);
  assert.equal(stats.rejectedCount, 1);
  assert.equal(stats.urgentOpenCount, 1);

  const admins = computeAdminStats(TEST_REQUESTS);
  assert.equal(admins.length, 1);
  assert.equal(admins[0].issued, 1);
  assert.equal(admins[0].rejected, 1);
});

test('formatChatReply includes portal email, VK ID, and homeroom class', () => {
  const reply = formatChatReply(TEST_REQUESTS[0]);
  assert.match(reply, /teacher1@edu\.example\.test/);
  assert.match(reply, /VK ID: @t1/);
  assert.match(reply, /Классное руководство: 8Б/);
});

test('formatJournalCreationData outputs structured portal creation fields', () => {
  const withAll = formatJournalCreationData(TEST_REQUESTS[0]);
  assert.match(withAll, /ФИО: Тестовый Преподаватель Один/);
  assert.match(withAll, /Дата рождения: 14\.05\.1990/);
  assert.match(withAll, /Почта обр\. портала: teacher1@edu\.example\.test/);
  assert.match(withAll, /Класс: 7Г/);
  assert.match(withAll, /Классное руководство: 8Б/);
  assert.match(withAll, /Предмет: История/);
  assert.match(withAll, /Период: 3 четверть/);
  assert.match(withAll, /Тип запроса: Новый журнал/);
  assert.match(withAll, /VK ID: @t1/);

  const minimal = formatJournalCreationData(TEST_REQUESTS[1]);
  assert.doesNotMatch(minimal, /Классное руководство:/);
  assert.doesNotMatch(minimal, /VK ID:/);
});

test('computeSchoolOverview separates metrics and top pending lists per school', () => {
  const refMs = Date.parse('2026-12-28T00:00:00.000Z');
  const s19 = computeSchoolOverview(TEST_REQUESTS, 'sosh19', refMs);
  assert.equal(s19.total, 2);
  assert.equal(s19.openCount, 1);
  assert.equal(s19.newCount, 1);
  assert.equal(s19.urgentOpenCount, 1);
  assert.equal(s19.issuedCount, 1);
  assert.equal(s19.issuedThisWeek, 1);
  assert.deepEqual(s19.topPendingClasses, [{ label: '7Г', count: 1 }]);
  assert.deepEqual(s19.topPendingSubjects, [{ label: 'История', count: 1 }]);

  const s34 = computeSchoolOverview(TEST_REQUESTS, 'school2', refMs);
  assert.equal(s34.total, 1);
  assert.equal(s34.openCount, 0);
  assert.equal(s34.rejectedCount, 1);
  assert.deepEqual(s34.topPendingClasses, []);
  assert.deepEqual(s34.topPendingSubjects, []);
});

test('validateNewRequest enforces fromSubject and teacher statement for subject_change', () => {
  const missing = validateNewRequest({
    fullName: 'Тестовый Учитель',
    birthDate: '1990-01-01',
    portalEmail: 't@edu.ru',
    contact: '',
    gradeClass: '7А',
    hasHomeroom: false,
    homeroomClass: '',
    fromSubject: '',
    subject: 'Математика',
    type: 'subject_change',
    applicationUrl: '',
    attachment: null,
    period: '3 четверть',
    urgent: false,
    comment: '',
    pdConsent: true,
  });
  assert.ok(missing.fromSubject);
  assert.ok(missing.application);

  const sameSubject = validateNewRequest({
    fullName: 'Тестовый Учитель',
    birthDate: '1990-01-01',
    portalEmail: 't@edu.ru',
    contact: '',
    gradeClass: '7А',
    hasHomeroom: false,
    homeroomClass: '',
    fromSubject: 'Русский язык',
    subject: 'русский язык',
    type: 'subject_change',
    applicationUrl: 'https://disk.yandex.ru/i/test',
    attachment: null,
    period: '3 четверть',
    urgent: false,
    comment: '',
    pdConsent: true,
  });
  assert.ok(sameSubject.fromSubject);
  assert.equal(sameSubject.application, undefined);

  const valid = validateNewRequest({
    fullName: 'Тестовый Учитель',
    birthDate: '1990-01-01',
    portalEmail: 't@edu.ru',
    contact: '',
    gradeClass: '7А',
    hasHomeroom: false,
    homeroomClass: '',
    fromSubject: 'Русский язык',
    subject: 'Математика',
    type: 'subject_change',
    applicationUrl: '',
    attachment: {
      fileName: 'zayavlenie.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: 12000,
      dataUrl: 'data:image/jpeg;base64,AAAA',
    },
    period: '3 четверть',
    urgent: false,
    comment: '',
    pdConsent: true,
  });
  assert.equal(Object.keys(valid).length, 0);
  assert.equal(
    formatRequestSubject({
      type: 'subject_change',
      fromSubject: 'Русский язык',
      subject: 'Математика',
    }),
    'Русский язык → Математика',
  );
});

test('helpers validate email, birth date, URL, VK ID, and format CSV', () => {
  assert.equal(isValidEmail('user@edu.ru'), true);
  assert.equal(isValidEmail('user'), false);
  assert.equal(isValidBirthDate('1995-03-20'), true);
  assert.equal(isValidBirthDate('20-03-1995'), false);
  assert.equal(formatBirthDate('1995-03-20'), '20.03.1995');
  assert.equal(isValidUrl('https://example.com'), true);
  assert.equal(isValidUrl('javascript:void(0)'), false);
  assert.equal(normalizeVkUrl('id123456789'), 'https://vk.com/id123456789');
  assert.equal(normalizeVkUrl('123456789'), 'https://vk.com/id123456789');
  assert.equal(normalizeVkUrl('@teacher_19'), 'https://vk.com/teacher_19');
  assert.equal(normalizeVkUrl('https://vk.ru/id9988'), 'https://vk.com/id9988');
  assert.equal(normalizeVkUrl('javascript:alert(1)'), null);

  const csv = exportRequestsToCsv([TEST_REQUESTS[0]]);
  assert.match(csv, /"Дата рождения"/);
  assert.match(csv, /"Почта обр\. портала"/);
  assert.match(csv, /"VK ID"/);
  assert.match(csv, /"Классное руководство"/);
  assert.match(csv, /"Согласие на ОПД"/);
  assert.match(csv, /"14\.05\.1990"/);

  const multiCsv = exportRequestsToCsv(TEST_REQUESTS, {
    sosh19: 'ЧОУ СОШ № 19',
    school2: 'ЧОУ СОШ № 34',
  });
  assert.match(multiCsv, /"Школа"/);
  assert.match(multiCsv, /"ЧОУ СОШ № 19"/);
  assert.match(multiCsv, /"ЧОУ СОШ № 34"/);
});

test('filterAndSortRequests supports type and urgentOnly filters', () => {
  const onlyReplacement = filterAndSortRequests(TEST_REQUESTS, {
    query: '',
    status: 'all',
    gradeClass: 'all',
    subject: 'all',
    type: 'replacement',
  });
  assert.equal(onlyReplacement.length, 1);
  assert.equal(onlyReplacement[0].id, 'req-2');

  const onlyUrgent = filterAndSortRequests(TEST_REQUESTS, {
    query: '',
    status: 'all',
    gradeClass: 'all',
    subject: 'all',
    urgentOnly: true,
  });
  assert.equal(onlyUrgent.length, 1);
  assert.equal(onlyUrgent[0].id, 'req-1');
});

test('computeTypeBreakdown, formatWaitingAge, and validateOwnRequestEdit work accurately', () => {
  const breakdown = computeTypeBreakdown(TEST_REQUESTS);
  const newJournalRow = breakdown.find((r) => r.type === 'new_journal');
  const replacementRow = breakdown.find((r) => r.type === 'replacement');
  assert.deepEqual(newJournalRow, {
    type: 'new_journal',
    total: 2,
    open: 1,
    issued: 0,
    rejected: 1,
  });
  assert.deepEqual(replacementRow, {
    type: 'replacement',
    total: 1,
    open: 0,
    issued: 1,
    rejected: 0,
  });

  const baseMs = Date.parse('2026-12-30T12:00:00.000Z');
  assert.equal(formatWaitingAge('2026-12-30T11:59:30.000Z', baseMs), 'только что');
  assert.equal(formatWaitingAge('2026-12-30T11:45:00.000Z', baseMs), '15 мин');
  assert.equal(formatWaitingAge('2026-12-30T09:00:00.000Z', baseMs), '3 ч');
  assert.equal(formatWaitingAge('2026-12-28T10:00:00.000Z', baseMs), '2 дн.');

  const invalidEdit = validateOwnRequestEdit(
    {
      fullName: 'Тестовый Учитель',
      birthDate: '1990-01-01',
      portalEmail: 't@edu.ru',
      contact: '',
      gradeClass: '7А',
      hasHomeroom: false,
      homeroomClass: '',
      fromSubject: 'История',
      subject: 'история',
      period: '3 четверть',
      urgent: false,
      comment: '',
      applicationUrl: '',
    },
    'subject_change',
    false,
  );
  assert.ok(invalidEdit.fromSubject);
  assert.ok(invalidEdit.application);

  const validWithExistingFile = validateOwnRequestEdit(
    {
      fullName: 'Тестовый Учитель',
      birthDate: '1990-01-01',
      portalEmail: 't@edu.ru',
      contact: '@t',
      gradeClass: '7А',
      hasHomeroom: false,
      homeroomClass: '',
      fromSubject: 'История',
      subject: 'Обществознание',
      period: '3 четверть',
      urgent: true,
      comment: 'Уточнение',
      applicationUrl: '',
    },
    'subject_change',
    true,
  );
  assert.equal(Object.keys(validWithExistingFile).length, 0);
});

test('exportMembersToCsv exports member registry rows accurately', () => {
  const csv = exportMembersToCsv([
    {
      member: {
        email: 'teacher1@edu.example.test',
        displayName: 'Иванова Анна',
        emailVerified: true,
        firstSeenAt: '2026-12-30T10:00:00.000Z',
        lastSeenAt: '2027-01-02T08:00:00.000Z',
      },
      roleLabel: 'Учитель',
      schoolLabel: 'ЧОУ СОШ № 19',
      requestCount: 3,
    },
  ]);
  assert.match(csv, /"Имя";"Почта";"Роль";"Школа"/);
  assert.match(csv, /"Иванова Анна"/);
  assert.match(csv, /"teacher1@edu\.example\.test"/);
  assert.match(csv, /"Учитель"/);
  assert.match(csv, /"ЧОУ СОШ № 19"/);
  assert.match(csv, /"Да";"3"/);
});

test('buildMemberRegistry merges registered users, admins, and request authors without duplicates', () => {
  const rows = buildMemberRegistry({
    directorEmail: 'director@example.test',
    registeredUsers: [
      {
        uid: 'dir-uid',
        email: 'director@example.test',
        displayName: 'Директор',
        schoolId: 'sosh19',
        emailVerified: true,
        firstSeenAt: '2026-12-28T10:00:00.000Z',
        lastSeenAt: '2027-01-02T09:00:00.000Z',
        updatedAt: '2027-01-02T09:00:00.000Z',
      },
    ],
    admins: [
      {
        id: 'sosh19__adm',
        schoolId: 'sosh19',
        fullName: 'Завуч Школы',
        birthDate: '1985-04-12',
        portalEmail: 'adm@edu.example.test',
        loginEmail: 'adm@example.test',
        position: 'Завуч',
        addedByUid: 'dir-uid',
        addedByEmail: 'director@example.test',
        createdAt: '2026-12-29T10:00:00.000Z',
        updatedAt: '2026-12-29T10:00:00.000Z',
      },
    ],
    requests: TEST_REQUESTS,
    schoolFilter: 'all',
  });

  // director + adm + user1 (sosh19) + user2 (sosh19 + school2)
  assert.equal(rows.length, 4);
  assert.equal(rows[0].roleKind, 'director');
  assert.equal(rows[0].hasRegistryDoc, true);
  assert.equal(rows[1].roleKind, 'admin');
  assert.equal(rows[1].hasRegistryDoc, false);
  assert.equal(rows[1].position, 'Завуч');
  const user2 = rows.find((r) => r.email === 'user2@example.test');
  assert.ok(user2);
  assert.equal(user2.requestCount, 2);
  assert.deepEqual(user2.schoolIds.sort(), ['school2', 'sosh19']);

  const school2Only = buildMemberRegistry({
    directorEmail: 'director@example.test',
    registeredUsers: [],
    admins: [],
    requests: TEST_REQUESTS,
    schoolFilter: 'school2',
  });
  assert.equal(school2Only.length, 1);
  assert.equal(school2Only[0].email, 'user2@example.test');
  assert.equal(school2Only[0].requestCount, 1);
});
