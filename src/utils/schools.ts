export type SchoolId = 'sosh19' | 'school2';

export interface SchoolProfile {
  id: SchoolId;
  name: string;
  badge: string;
  updatedAt?: string;
}

export const SCHOOL_IDS: SchoolId[] = ['sosh19', 'school2'];

export const DEFAULT_SCHOOLS: Record<SchoolId, SchoolProfile> = {
  sosh19: {
    id: 'sosh19',
    name: 'ЧОУ СОШ № 19',
    badge: '19',
  },
  school2: {
    id: 'school2',
    name: 'ЧОУ СОШ № 34',
    badge: '34',
  },
};

const ACTIVE_SCHOOL_KEY = 'sosh19_active_school';
const SCHOOL_NAMES_CACHE_KEY = 'sosh19_school_profiles_cache';

export function isSchoolId(value: string | null | undefined): value is SchoolId {
  return value === 'sosh19' || value === 'school2';
}

export function normalizeSchoolId(value: unknown): SchoolId {
  return value === 'school2' ? 'school2' : 'sosh19';
}

export function parseSchoolFromSearch(search: string): SchoolId | null {
  try {
    const params = new URLSearchParams(search);
    const raw = (params.get('school') ?? '').trim().toLowerCase();
    if (raw === '19' || raw === 'sosh19') return 'sosh19';
    if (raw === '34' || raw === 'sosh34' || raw === 'school2') return 'school2';
  } catch {
    // Ignore malformed query string.
  }
  return null;
}

export function getSchoolShareUrl(schoolId: SchoolId): string {
  const code = schoolId === 'school2' ? '34' : '19';
  if (typeof window === 'undefined') return `/?school=${code}`;
  return `${window.location.origin}${window.location.pathname}?school=${code}`;
}

export function loadActiveSchoolId(): SchoolId {
  if (typeof window === 'undefined') return 'sosh19';
  const fromUrl = parseSchoolFromSearch(window.location.search);
  if (fromUrl) return fromUrl;
  try {
    const saved = window.localStorage.getItem(ACTIVE_SCHOOL_KEY);
    return isSchoolId(saved) ? saved : 'sosh19';
  } catch {
    return 'sosh19';
  }
}

export function saveActiveSchoolId(schoolId: SchoolId): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ACTIVE_SCHOOL_KEY, schoolId);
  } catch {
    // Ignore storage errors in restricted browsing contexts.
  }
}

export function loadCachedSchoolProfiles(): Record<SchoolId, SchoolProfile> {
  const base: Record<SchoolId, SchoolProfile> = {
    sosh19: { ...DEFAULT_SCHOOLS.sosh19 },
    school2: { ...DEFAULT_SCHOOLS.school2 },
  };
  if (typeof window === 'undefined') return base;
  try {
    const raw = window.localStorage.getItem(SCHOOL_NAMES_CACHE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<Record<SchoolId, Partial<SchoolProfile>>>;
    for (const id of SCHOOL_IDS) {
      const entry = parsed[id];
      if (
        entry &&
        typeof entry.name === 'string' &&
        entry.name.trim() &&
        !(id === 'school2' && entry.name.trim() === 'Вторая школа')
      ) {
        base[id].name = entry.name.trim().slice(0, 80);
      }
      if (
        entry &&
        typeof entry.badge === 'string' &&
        entry.badge.trim() &&
        !(id === 'school2' && entry.badge.trim() === '2')
      ) {
        base[id].badge = entry.badge.trim().slice(0, 3);
      }
    }
  } catch {
    // Ignore malformed cache.
  }
  return base;
}

export function saveCachedSchoolProfiles(profiles: Record<SchoolId, SchoolProfile>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SCHOOL_NAMES_CACHE_KEY, JSON.stringify(profiles));
  } catch {
    // Ignore storage errors.
  }
}

export function schoolSlug(schoolId: SchoolId): string {
  return schoolId === 'school2' ? 'chou-sosh-34' : 'chou-sosh-19';
}
