import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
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
} from './client';
import type {
  AdminMember,
  HistoryEntry,
  JournalRequest,
  NewAdminInput,
  NewRequestInput,
  RequestStatus,
} from '../types/journal';
import { generateDisplayCode, generateDocId } from '../utils/journalLogic';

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
    type: (data.type as JournalRequest['type']) ?? 'new_journal',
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

export async function checkIsAdminUser(user: User): Promise<boolean> {
  const email = user.email?.trim().toLowerCase() ?? '';
  if (!email || !user.emailVerified) return false;
  if (email === DIRECTOR_EMAIL.toLowerCase()) return true;

  const key = emailToDocKey(email);
  const path = `admins/${key}`;
  try {
    const snap = await getDoc(doc(db, 'admins', key));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeAdmins(
  onData: (admins: AdminMember[]) => void,
  onError: (err: unknown) => void,
): Unsubscribe {
  const path = 'admins';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((d) => mapAdminDoc(d.id, d.data() as Record<string, unknown>)));
    },
    (error) => {
      onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export async function createAdminMember(input: NewAdminInput, currentUser: User): Promise<string> {
  const loginEmail = input.loginEmail.trim().toLowerCase();
  const key = emailToDocKey(loginEmail);
  const path = `admins/${key}`;
  try {
    await setDoc(doc(db, 'admins', key), {
      fullName: input.fullName.trim().slice(0, 140),
      birthDate: input.birthDate.trim(),
      portalEmail: input.portalEmail.trim().slice(0, 180),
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
  isAdmin: boolean,
  onData: (items: JournalRequest[]) => void,
  onError: (err: unknown) => void,
): Unsubscribe {
  const path = 'requests';
  const q = isAdmin
    ? query(collection(db, path), orderBy('createdAt', 'desc'), limit(200))
    : query(collection(db, path), where('ownerUid', '==', uid), limit(100));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) =>
        mapRequestDoc(d.id, d.data() as Record<string, unknown>),
      );
      items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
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

    batch.set(reqRef, {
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
    });

    batch.set(historyRef, {
      authorUid: currentUser.uid,
      authorName: input.fullName.trim().slice(0, 140),
      text: 'Создана заявка на журнал',
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return { id: reqId, displayCode };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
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

export async function deleteJournalRequest(requestId: string): Promise<void> {
  const path = `requests/${requestId}`;
  try {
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
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      onData(
        snapshot.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            authorUid: String(data.authorUid ?? ''),
            authorName: String(data.authorName ?? ''),
            text: String(data.text ?? ''),
            createdAt: toIsoString(data.createdAt),
          };
        }),
      );
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}
