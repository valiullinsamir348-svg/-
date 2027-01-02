import type { SchoolId } from '../utils/schools';

export type RequestStatus = 'new' | 'in_progress' | 'issued' | 'rejected';

export type RequestType =
  | 'new_journal'
  | 'replacement'
  | 'subject_change'
  | 'access_restore'
  | 'correction';

export type UserRole = 'admin' | 'teacher';

export type ViewSection = 'queue' | 'archive' | 'members' | 'admins' | 'my_requests';

export type QueueLayout = 'table' | 'board';

export interface HistoryEntry {
  id: string;
  authorUid: string;
  authorName: string;
  text: string;
  createdAt: string;
}

export interface AdminMember {
  id: string;
  schoolId: SchoolId;
  fullName: string;
  birthDate: string;
  portalEmail: string;
  loginEmail: string;
  position: string;
  addedByUid: string;
  addedByEmail: string;
  createdAt: string;
  updatedAt: string;
}

export interface NewAdminInput {
  fullName: string;
  birthDate: string;
  portalEmail: string;
  loginEmail: string;
  position: string;
}

export interface RegisteredUser {
  uid: string;
  email: string;
  displayName: string;
  schoolId: SchoolId;
  emailVerified: boolean;
  firstSeenAt: string;
  lastSeenAt: string;
  updatedAt: string;
}

export interface JournalRequest {
  id: string;
  schoolId: SchoolId;
  displayCode: string;
  ownerUid: string;
  ownerEmail: string;
  fullName: string;
  birthDate: string;
  portalEmail: string;
  contact: string;
  gradeClass: string;
  hasHomeroom: boolean;
  homeroomClass: string;
  subject: string;
  fromSubject?: string;
  type: RequestType;
  applicationUrl?: string;
  applicationFileName?: string;
  applicationFileSize?: number;
  period: string;
  urgent: boolean;
  comment: string;
  pdConsent: boolean;
  pdConsentAt: string;
  status: RequestStatus;
  assignee: string;
  journalUrl: string;
  adminNote: string;
  createdAt: string;
  updatedAt: string;
}

export interface PendingAttachment {
  fileName: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf';
  sizeBytes: number;
  dataUrl: string;
}

export interface RequestAttachment extends PendingAttachment {
  id: string;
  ownerUid: string;
  createdAt: string;
}

export interface NewRequestInput {
  fullName: string;
  birthDate: string;
  portalEmail: string;
  contact: string;
  gradeClass: string;
  hasHomeroom: boolean;
  homeroomClass: string;
  subject: string;
  fromSubject?: string;
  type: RequestType;
  applicationUrl?: string;
  attachment?: PendingAttachment | null;
  period: string;
  urgent: boolean;
  comment: string;
  pdConsent: boolean;
}

export interface OwnRequestEditPatch {
  fullName: string;
  birthDate: string;
  portalEmail: string;
  contact: string;
  gradeClass: string;
  hasHomeroom: boolean;
  homeroomClass: string;
  subject: string;
  fromSubject?: string;
  period: string;
  urgent: boolean;
  comment: string;
  applicationUrl?: string;
}

export interface RequestFilters {
  query: string;
  status: RequestStatus | 'all';
  gradeClass: string;
  subject: string;
  type?: RequestType | 'all';
  urgentOnly?: boolean;
}

export interface PortalStats {
  total: number;
  newCount: number;
  inProgressCount: number;
  issuedCount: number;
  rejectedCount: number;
  issuedThisWeek: number;
  urgentOpenCount: number;
}
