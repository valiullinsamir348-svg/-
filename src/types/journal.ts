import type { SchoolId } from '../utils/schools';

export type RequestStatus = 'new' | 'in_progress' | 'issued' | 'rejected';

export type RequestType = 'new_journal' | 'replacement' | 'access_restore' | 'correction';

export type UserRole = 'admin' | 'teacher';

export type ViewSection = 'queue' | 'archive' | 'admins' | 'my_requests';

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
  type: RequestType;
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

export interface NewRequestInput {
  fullName: string;
  birthDate: string;
  portalEmail: string;
  contact: string;
  gradeClass: string;
  hasHomeroom: boolean;
  homeroomClass: string;
  subject: string;
  type: RequestType;
  period: string;
  urgent: boolean;
  comment: string;
  pdConsent: boolean;
}

export interface RequestFilters {
  query: string;
  status: RequestStatus | 'all';
  gradeClass: string;
  subject: string;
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
