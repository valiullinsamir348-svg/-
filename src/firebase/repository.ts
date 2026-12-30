import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import {
  db,
  DIRECTOR_EMAIL,
  emailToDocKey,
  handleFirestoreError,
  OperationType,
  schoolAdminDocKey,
} from './client';
import type {
  AdminMember,
  BlockedUser,
  HistoryEntry,
  JournalRequest,
  NewAdminInput,
  NewRequestInput,
  RegisteredUser,
  RequestAttachment,
  RequestStatus,
} from '../types/journal';
import { generateDisplayCode, generateDocId } from '../utils/journalLogic';
import {
  DEFAULT_SCHOOLS,
  normalizeSchoolId,
  type SchoolId,
  type SchoolProfile,
} from '../utils/schools';

function toIsoString(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') {
    return value;
  }
  return new Date().toISOString();
}

function mapAdminDoc(id: string, data: Record<string, unknown>): AdminMember {
  return {
    id,
    schoolId: normalizeSchoolId(data.schoolId),
    fullName: String(data.fullName ?? ''),
    birthDate: String(data.birthDate ?? ''),
    portalEmail: String(data.portalEmail ?? ''),
    loginEmail: String(data.loginEmail ?? ''),
    position: String(data.position ?? ''),
    addedByUid: String(data.addedByUid ?? ''),
    addedByEmail: String(data.addedByEmail ?? ''),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

function mapRequestDoc(id: string, data: Record<string, unknown>): JournalRequest {
  return {
    id,
    schoolId: normalizeSchoolId(data.schoolId),
    displayCode: String(data.displayCode ?? id),
    ownerUid: String(data.ownerUid ?? ''),
    ownerEmail: String(data.ownerEmail ?? ''),
    fullName: String(data.fullName ?? ''),
    birthDate: String(data.birthDate ?? ''),
    portalEmail: String(data.portalEmail ?? ''),
    contact: String(data.contact ?? ''),
    gradeClass: String(data.gradeClass ?? ''),
    hasHomeroom: Boolean(data.hasHomeroom),
    homeroomClass: String(data.homeroomClass ?? ''),
    subject: String(data.subject ?? ''),
    fromSubject: data.fromSubject ? String(data.fromSubject) : '',
    type: (data.type as JournalRequest['type']) ?? 'new_journal',
    applicationUrl: data.applicationUrl ? String(data.applicationUrl) : '',
    applicationFileName: data.applicationFileName ? String(data.applicationFileName) : '',
    applicationFileSize:
      typeof data.applicationFileSize === 'number' ? data.applicationFileSize : 0,
    period: String(data.period ?? ''),
    urgent: Boolean(data.urgent),
    comment: String(data.comment ?? ''),
    pdConsent: Boolean(data.pdConsent),
    pdConsentAt: data.pdConsentAt ? toIsoString(data.pdConsentAt) : '',
    status: (data.status as RequestStatus) ?? 'new',
    assignee: String(data.assignee ?? ''),
    journalUrl: String(data.journalUrl ?? ''),
    adminNote: String(data.adminNote ?? ''),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

function mapBlockedDoc(id: string, data: Record<string, unknown>): BlockedUser {
  return {
    id,
    email: String(data.email ?? '').toLowerCase(),
    fullName: String(data.fullName ?? ''),
    reason: String(data.reason ?? ''),
    blockedByUid: String(data.blockedByUid ?? ''),
    blockedAt: toIsoString(data.blockedAt),
  };
}

function mapRegisteredUserDoc(id: string, data: Record<string, unknown>): RegisteredUser {
  return {
    uid: String(data.uid ?? id),
    email: String(data.email ?? '').toLowerCase(),
    fullName: String(data.fullName ?? ''),
    schoolId: normalizeSchoolId(data.schoolId),
    registeredAt: toIsoString(data.registeredAt),
    lastSeenAt: toIsoString(data.lastSeenAt),
  };
}

export function isDirectorEmail(email: string | null | undefined): boolean {
  return (email ?? '').trim().toLowerCase() === DIRECTOR_EMAIL.toLowerCase();
}

export function subscribeSchoolProfiles(
  onData: (profiles: Record<SchoolId, SchoolProfile>) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const path = 'schools';
  const q = query(collection(db, path), limit(10));
  return onSnapshot(
    q,
    (snapshot) => {
      const next: Record<SchoolId, SchoolProfile> = {
        sosh19: { ...DEFAULT_SCHOOLS.sosh19 },
        school2: { ...DEFAULT_SCHOOLS.school2 },
      };
      for (const snap of snapshot.docs) {
        if (snap.id !== 'sosh19' && snap.id !== 'school2') continue;
        const data = snap.data() as Record<string, unknown>;
        const rawName = typeof data.name === 'string' ? data.name.trim() : '';
        const rawBadge = typeof data.badge === 'string' ? data.badge.trim() : '';
        const name =
          rawName && !(snap.id === 'school2' && rawName === 'Вторая школа')
            ? rawName
            : next[snap.id].name;
        const badge =
          rawBadge && !(snap.id === 'school2' && rawBadge === '2')
            ? rawBadge
            : next[snap.id].badge;
        next[snap.id] = {
          id: snap.id,
          name: name.slice(0, 80),
          badge: badge.slice(0, 3),
          updatedAt: data.updatedAt ? toIsoString(data.updatedAt) : undefined,
        };
      }
      onData(next);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export async function saveSchoolProfile(
  schoolId: SchoolId,
  name: string,
  badge: string,
  currentUser: User,
): Promise<void> {
  const path = `schools/${schoolId}`;
  try {
    await setDoc(doc(db, 'schools', schoolId), {
      name: name.trim().slice(0, 80),
      badge: badge.trim().slice(0, 3),
      updatedByUid: currentUser.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

async function readOwnAdminAccess(email: string, schoolId: SchoolId): Promise<boolean> {
  const scopedKey = schoolAdminDocKey(schoolId, email);
  const legacyKey = emailToDocKey(email);

  const scopedSnap = await getDoc(doc(db, 'admins', scopedKey));
  if (scopedSnap.exists()) {
    const assignedSchool = normalizeSchoolId(
      (scopedSnap.data() as Record<string, unknown>).schoolId,
    );
    return assignedSchool === schoolId;
  }

  const legacySnap = await getDoc(doc(db, 'admins', legacyKey));
  if (!legacySnap.exists()) return false;
  const assignedSchool = normalizeSchoolId(
    (legacySnap.data() as Record<string, unknown>).schoolId,
  );
  return assignedSchool === schoolId;
}

export async function checkIsAdminUser(user: User, schoolId: SchoolId): Promise<boolean> {
  const email = user.email?.trim().toLowerCase() ?? '';
  if (!email) return false;

  // Refresh the ID token when emailVerified is true locally but the cached JWT claim is stale.
  if (!user.emailVerified) {
    try {
      await user.reload();
    } catch {
      // Ignore reload failures (e.g. offline); proceed with current state.
    }
  }
  if (!user.emailVerified) return false;

  try {
    const tokenResult = await user.getIdTokenResult();
    if (tokenResult.claims.email_verified !== true) {
      await user.getIdToken(true);
    }
  } catch {
    // Proceed and let Firestore check the token directly.
  }

  if (isDirectorEmail(email)) return true;

  const scopedKey = schoolAdminDocKey(schoolId, email);
  try {
    return await readOwnAdminAccess(email, schoolId);
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code)
        : '';
    if (code === 'permission-denied') {
      try {
        await user.getIdToken(true);
        return await readOwnAdminAccess(email, schoolId);
      } catch (retryError) {
        handleFirestoreError(retryError, OperationType.GET, `admins/${scopedKey}`);
      }
    }
    handleFirestoreError(error, OperationType.GET, `admins/${scopedKey}`);
  }
}

export function subscribeAdmins(
  schoolId: SchoolId,
  isDirector: boolean,
  onData: (admins: AdminMember[]) => void,
  onError: (err: unknown) => void,
  onAllData?: (allAdmins: AdminMember[]) => void,
): Unsubscribe {
  const path = 'admins';
  const q = isDirector
    ? query(collection(db, path), limit(100))
    : query(collection(db, path), where('schoolId', '==', schoolId), limit(100));

  return onSnapshot(
    q,
    (snapshot) => {
      const allItems = snapshot.docs.map((d) =>
        mapAdminDoc(d.id, d.data() as Record<string, unknown>),
      );
      allItems.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      if (isDirector && onAllData) {
        onAllData(allItems);
      }
      const items = allItems.filter((a) => a.schoolId === schoolId);
      onData(items);
    },
    (error) => {
      onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export async function checkOwnBlockedStatus(email: string): Promise<BlockedUser | null> {
  const normalized = email.trim().toLowerCase();
  if (!normalized || isDirectorEmail(normalized)) return null;
  const key = emailToDocKey(normalized);
  if (key.length > 128) return null;
  try {
    const snap = await getDoc(doc(db, 'blocked_users', key));
    if (!snap.exists()) return null;
    return mapBlockedDoc(snap.id, snap.data() as Record<string, unknown>);
  } catch {
    return null;
  }
}

export function subscribeBlockedUsers(
  onData: (items: BlockedUser[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const path = 'blocked_users';
  const q = query(collection(db, path), limit(250));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) =>
        mapBlockedDoc(d.id, d.data() as Record<string, unknown>),
      );
      items.sort((a, b) => b.blockedAt.localeCompare(a.blockedAt));
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export async function syncRegisteredUser(
  currentUser: User,
  schoolId: SchoolId,
  fullNameOverride = '',
): Promise<boolean> {
  const email = (currentUser.email ?? '').trim().toLowerCase();
  if (!email || !currentUser.uid) return false;
  const nextFullName = (fullNameOverride || currentUser.displayName || '').trim().slice(0, 140);
  const ref = doc(db, 'registered_users', currentUser.uid);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: currentUser.uid,
        email: email.slice(0, 180),
        fullName: nextFullName,
        schoolId,
        registeredAt: serverTimestamp(),
        lastSeenAt: serverTimestamp(),
      });
      return true;
    }

    const data = snap.data() as Record<string, unknown>;
    const existingName = String(data.fullName ?? '').trim();
    const existingSchool = normalizeSchoolId(data.schoolId);
    const patch: Record<string, unknown> = {};

    if (nextFullName && nextFullName !== existingName) {
      patch.fullName = nextFullName;
    }
    if (schoolId !== existingSchool) {
      patch.schoolId = schoolId;
    }

    if (Object.keys(patch).length > 0) {
      patch.lastSeenAt = serverTimestamp();
      await updateDoc(ref, patch);
    }
    return true;
  } catch (error) {
    // Non-blocking: never prevent teacher login or signup if sync fails.
    console.warn('Could not sync registered_users record:', error);
    return false;
  }
}

export function subscribeRegisteredUsers(
  onData: (items: RegisteredUser[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const path = 'registered_users';
  const q = query(collection(db, path), limit(250));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) =>
        mapRegisteredUserDoc(d.id, d.data() as Record<string, unknown>),
      );
      items.sort((a, b) => b.registeredAt.localeCompare(a.registeredAt));
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export async function blockUserByEmail(
  emailRaw: string,
  fullName: string,
  reason: string,
  currentUser: User,
): Promise<string> {
  const email = emailRaw.trim().toLowerCase();
  if (isDirectorEmail(email)) {
    throw new Error('Нельзя заблокировать аккаунт главного директора');
  }
  const key = emailToDocKey(email);
  if (key.length > 128) {
    throw new Error('Слишком длинный адрес почты');
  }
  const path = `blocked_users/${key}`;
  try {
    await setDoc(doc(db, 'blocked_users', key), {
      email: email.slice(0, 180),
      fullName: fullName.trim().slice(0, 140),
      reason: reason.trim().slice(0, 300),
      blockedByUid: currentUser.uid,
      blockedAt: serverTimestamp(),
    });
    return key;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function unblockUserByEmail(emailRaw: string): Promise<void> {
  const key = emailToDocKey(emailRaw);
  const path = `blocked_users/${key}`;
  try {
    await deleteDoc(doc(db, 'blocked_users', key));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createAdminMember(
  input: NewAdminInput,
  schoolId: SchoolId,
  currentUser: User,
): Promise<string> {
  const loginEmail = input.loginEmail.trim().toLowerCase();
  const key = schoolAdminDocKey(schoolId, loginEmail);
  if (key.length > 128) {
    throw new Error('Слишком длинный адрес почты для ключа администратора');
  }
  const path = `admins/${key}`;
  try {
    await setDoc(doc(db, 'admins', key), {
      schoolId,
      fullName: input.fullName.trim().slice(0, 140),
      birthDate: input.birthDate.trim(),
      portalEmail: (input.portalEmail.trim() || loginEmail).slice(0, 180),
      loginEmail: loginEmail.slice(0, 180),
      position: input.position.trim().slice(0, 100),
      addedByUid: currentUser.uid,
      addedByEmail: (currentUser.email ?? '').toLowerCase(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return key;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeAdminMember(adminId: string): Promise<void> {
  const path = `admins/${adminId}`;
  try {
    await deleteDoc(doc(db, 'admins', adminId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeRequests(
  uid: string,
  schoolId: SchoolId,
  isAdmin: boolean,
  isDirector: boolean,
  onData: (items: JournalRequest[]) => void,
  onError: (err: unknown) => void,
  onAllData?: (allItems: JournalRequest[]) => void,
): Unsubscribe {
  const path = 'requests';
  const q = isDirector
    ? query(collection(db, path), limit(250))
    : isAdmin
      ? query(collection(db, path), where('schoolId', '==', schoolId), limit(200))
      : query(collection(db, path), where('ownerUid', '==', uid), limit(100));

  return onSnapshot(
    q,
    (snapshot) => {
      const allItems = snapshot.docs.map((d) =>
        mapRequestDoc(d.id, d.data() as Record<string, unknown>),
      );
      allItems.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      if (isDirector && onAllData) {
        onAllData(allItems);
      }
      const items = allItems.filter((r) => r.schoolId === schoolId);
      onData(items);
    },
    (error) => {
      onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export async function createJournalRequest(
  input: NewRequestInput,
  schoolId: SchoolId,
  currentUser: User,
): Promise<{ id: string; displayCode: string }> {
  const reqId = generateDocId('req');
  const historyId = generateDocId('h');
  const displayCode = generateDisplayCode();
  const path = `requests/${reqId}`;

  try {
    const batch = writeBatch(db);
    const reqRef = doc(db, 'requests', reqId);
    const historyRef = doc(db, 'requests', reqId, 'history', historyId);

    const payload: Record<string, unknown> = {
      schoolId,
      displayCode,
      ownerUid: currentUser.uid,
      ownerEmail: (currentUser.email ?? '').toLowerCase(),
      fullName: input.fullName.trim().slice(0, 140),
      birthDate: input.birthDate.trim(),
      portalEmail: input.portalEmail.trim().slice(0, 180),
      contact: input.contact.trim().slice(0, 120),
      gradeClass: input.gradeClass.trim().slice(0, 40),
      hasHomeroom: input.hasHomeroom,
      homeroomClass: input.hasHomeroom ? input.homeroomClass.trim().slice(0, 40) : '',
      subject: input.subject.trim().slice(0, 80),
      type: input.type,
      period: input.period.trim().slice(0, 60),
      urgent: input.urgent,
      comment: input.comment.trim().slice(0, 1000),
      pdConsent: input.pdConsent === true,
      pdConsentAt: serverTimestamp(),
      status: 'new',
      assignee: '',
      journalUrl: '',
      adminNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (input.type === 'subject_change') {
      payload.fromSubject = (input.fromSubject ?? '').trim().slice(0, 80);
      const appUrl = (input.applicationUrl ?? '').trim().slice(0, 500);
      if (appUrl) {
        payload.applicationUrl = appUrl;
      }
      if (input.attachment) {
        payload.applicationFileName = input.attachment.fileName.trim().slice(0, 160);
        payload.applicationFileSize = Math.min(Math.max(1, input.attachment.sizeBytes), 350000);
      }
    }

    batch.set(reqRef, payload);

    if (input.type === 'subject_change' && input.attachment) {
      const attRef = doc(db, 'requests', reqId, 'attachments', 'application');
      batch.set(attRef, {
        ownerUid: currentUser.uid,
        fileName: input.attachment.fileName.trim().slice(0, 160),
        mimeType: input.attachment.mimeType,
        sizeBytes: Math.min(Math.max(1, input.attachment.sizeBytes), 350000),
        dataUrl: input.attachment.dataUrl,
        createdAt: serverTimestamp(),
      });
    }

    batch.set(historyRef, {
      authorUid: currentUser.uid,
      authorName: input.fullName.trim().slice(0, 140),
      text:
        input.type === 'subject_change'
          ? `Создана заявка на замену предмета: ${(input.fromSubject ?? '').trim()} → ${input.subject.trim()}`
          : 'Создана заявка на журнал',
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return { id: reqId, displayCode };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchRequestAttachment(
  requestId: string,
): Promise<RequestAttachment | null> {
  const path = `requests/${requestId}/attachments/application`;
  try {
    const snap = await getDoc(doc(db, 'requests', requestId, 'attachments', 'application'));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    return {
      id: snap.id,
      ownerUid: String(data.ownerUid ?? ''),
      fileName: String(data.fileName ?? 'zayavlenie'),
      mimeType: (data.mimeType as RequestAttachment['mimeType']) ?? 'image/jpeg',
      sizeBytes: typeof data.sizeBytes === 'number' ? data.sizeBytes : 0,
      dataUrl: String(data.dataUrl ?? ''),
      createdAt: toIsoString(data.createdAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function updateJournalRequest(
  requestId: string,
  patch: {
    status: RequestStatus;
    assignee: string;
    journalUrl: string;
    adminNote: string;
  },
  historyText: string,
  currentUser: User,
  actorName: string,
): Promise<void> {
  const path = `requests/${requestId}`;
  const historyId = generateDocId('h');

  try {
    const batch = writeBatch(db);
    const reqRef = doc(db, 'requests', requestId);
    const historyRef = doc(db, 'requests', requestId, 'history', historyId);

    batch.update(reqRef, {
      status: patch.status,
      assignee: patch.assignee.trim().slice(0, 140),
      journalUrl: patch.journalUrl.trim().slice(0, 500),
      adminNote: patch.adminNote.trim().slice(0, 1000),
      updatedAt: serverTimestamp(),
    });

    batch.set(historyRef, {
      authorUid: currentUser.uid,
      authorName: actorName.trim().slice(0, 140) || currentUser.email || 'Администратор',
      text: historyText.slice(0, 500),
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteJournalRequest(
  requestId: string,
  hasAttachment = false,
): Promise<void> {
  const path = `requests/${requestId}`;
  try {
    if (hasAttachment) {
      await deleteDoc(doc(db, 'requests', requestId, 'attachments', 'application'));
    }
    await deleteDoc(doc(db, 'requests', requestId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeRequestHistory(
  requestId: string,
  onData: (entries: HistoryEntry[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const path = `requests/${requestId}/history`;
  const q = query(collection(db, path), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const entries = snapshot.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          authorUid: String(data.authorUid ?? ''),
          authorName: String(data.authorName ?? ''),
          text: String(data.text ?? ''),
          createdAt: toIsoString(data.createdAt),
        };
      });
      entries.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onData(entries);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}
