import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUp, Bell, Check, ChevronDown, HelpCircle, Menu, Plus, Sparkles } from 'lucide-react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { AdminsView } from './components/AdminsView';
import { ArchiveView } from './components/ArchiveView';
import { AuthGate } from './components/AuthGate';
import { MembersView } from './components/MembersView';
import { QueueView } from './components/QueueView';
import { RequestDrawer } from './components/RequestDrawer';
import { RequestForm } from './components/RequestForm';
import { RequestModal } from './components/RequestModal';
import { SchoolSwitcher } from './components/SchoolSwitcher';
import { Sidebar } from './components/Sidebar';
import { UpdatesModal } from './components/UpdatesModal';
import { WinterGarland, WinterOverlay } from './components/WinterOverlay';
import { getVisibleChangelog, loadSeenUpdateId, saveSeenUpdateId } from './data/changelog';
import { auth, DIRECTOR_EMAIL } from './firebase/client';
import {
  checkIsAdminUser,
  createAdminMember,
  createJournalRequest,
  deleteJournalRequest,
  isDirectorEmail,
  removeAdminMember,
  removeRegisteredUser,
  saveSchoolProfile,
  subscribeAdmins,
  subscribeRegisteredUsers,
  subscribeRequests,
  subscribeSchoolProfiles,
  syncRegisteredUser,
  updateJournalRequest,
  updateOwnJournalRequest,
} from './firebase/repository';
import type {
  AdminMember,
  JournalRequest,
  NewAdminInput,
  NewRequestInput,
  OwnRequestEditPatch,
  QueueLayout,
  RegisteredUser,
  RequestStatus,
  RequestType,
  UserRole,
  ViewSection,
} from './types/journal';
import {
  buildMemberRegistry,
  computeStats,
  filterAndSortRequests,
} from './utils/journalLogic';
import {
  loadActiveSchoolId,
  loadCachedSchoolProfiles,
  saveActiveSchoolId,
  saveCachedSchoolProfiles,
  schoolSlug,
  type SchoolId,
  type SchoolProfile,
} from './utils/schools';
import {
  applyTheme,
  loadTheme,
  loadWinterMode,
  saveWinterMode,
  type ThemeId,
} from './utils/theme';

const ADMIN_ENTRY_KEY = 'sosh19_admin_entry';

function detectAdminEntry(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('admin') === '1') {
      window.sessionStorage.setItem(ADMIN_ENTRY_KEY, '1');
      return true;
    }
    return window.sessionStorage.getItem(ADMIN_ENTRY_KEY) === '1';
  } catch {
    return false;
  }
}

export default function App() {
  const [theme, setTheme] = useState<ThemeId>(() => loadTheme());
  const [winterMode, setWinterMode] = useState<boolean>(() => loadWinterMode());
  const [isAdminEntry] = useState<boolean>(() => detectAdminEntry());
  const [activeSchoolId, setActiveSchoolId] = useState<SchoolId>(() => loadActiveSchoolId());
  const [schools, setSchools] = useState<Record<SchoolId, SchoolProfile>>(() =>
    loadCachedSchoolProfiles(),
  );
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [roleState, setRoleState] = useState<{ schoolId: SchoolId | null; role: UserRole }>({
    schoolId: null,
    role: 'teacher',
  });
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authNotice, setAuthNotice] = useState('');
  const [verifying, setVerifying] = useState(false);

  const [requests, setRequests] = useState<JournalRequest[]>([]);
  const [allDirectorRequests, setAllDirectorRequests] = useState<JournalRequest[]>([]);
  const [requestsLoading, setRequestsLoading] = useState(true);
  const requestFormRef = useRef<HTMLElement | null>(null);
  const myRequestsRef = useRef<HTMLDivElement | null>(null);
  const [admins, setAdmins] = useState<AdminMember[]>([]);
  const [allDirectorAdmins, setAllDirectorAdmins] = useState<AdminMember[]>([]);
  const [adminsLoading, setAdminsLoading] = useState(true);
  const [members, setMembers] = useState<RegisteredUser[]>([]);
  const [allDirectorMembers, setAllDirectorMembers] = useState<RegisteredUser[]>([]);
  const [membersLoading, setMembersLoading] = useState(true);
  const [dataError, setDataError] = useState('');
  const [roleError, setRoleError] = useState('');
  const [roleCheckTick, setRoleCheckTick] = useState(0);

  const [activeSection, setActiveSection] = useState<ViewSection>('my_requests');
  const [layout, setLayout] = useState<QueueLayout>('table');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<RequestStatus | 'all'>('all');
  const [gradeFilter, setGradeFilter] = useState<string>('all');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<RequestType | 'all'>('all');
  const [urgentOnly, setUrgentOnly] = useState<boolean>(false);

  const [newModalOpen, setNewModalOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [updatesOpen, setUpdatesOpen] = useState(false);
  const [seenUpdateId, setSeenUpdateId] = useState<string | null>(null);
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const activeSchool = schools[activeSchoolId];
  const isDirector = Boolean(user?.emailVerified && isDirectorEmail(user.email));

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    saveWinterMode(winterMode);
  }, [winterMode]);

  const handleToggleWinter = () => setWinterMode((prev) => !prev);

  useEffect(() => {
    saveActiveSchoolId(activeSchoolId);
    document.title = `${activeSchool.name} — Портал выдачи журналов`;
    try {
      const url = new URL(window.location.href);
      const code = activeSchoolId === 'school2' ? '34' : '19';
      if (url.searchParams.get('school') !== code) {
        url.searchParams.set('school', code);
        window.history.replaceState({}, '', url.toString());
      }
    } catch {
      // Ignore history errors in restricted contexts.
    }
  }, [activeSchoolId, activeSchool.name]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      if (!currentUser) {
        setRoleState({ schoolId: null, role: 'teacher' });
        setRequests([]);
        setAllDirectorRequests([]);
        setAdmins([]);
        setAllDirectorAdmins([]);
        setMembers([]);
        setAllDirectorMembers([]);
        setUpdatesOpen(false);
        setSeenUpdateId(null);
        setRequestsLoading(false);
        setAdminsLoading(false);
        setMembersLoading(false);
        setActiveSection('my_requests');
        setAuthReady(true);
        return;
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const uid = user?.uid ?? '';

  useEffect(() => {
    if (!authReady || !uid) return;
    const unsub = subscribeSchoolProfiles((nextProfiles) => {
      setSchools(nextProfiles);
      saveCachedSchoolProfiles(nextProfiles);
    });
    return unsub;
  }, [authReady, uid]);

  useEffect(() => {
    if (!authReady || !user) return;
    let cancelled = false;
    setRoleError('');
    void checkIsAdminUser(user, activeSchoolId)
      .then((isAdminUser) => {
        if (cancelled) return;
        setRoleState({ schoolId: activeSchoolId, role: isAdminUser ? 'admin' : 'teacher' });
        setActiveSection((prev) => {
          if (isAdminUser && prev === 'my_requests') return 'queue';
          if (!isAdminUser && prev !== 'my_requests') return 'my_requests';
          return prev;
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const raw = err instanceof Error ? err.message : String(err);
        const hint = raw.includes('permission-denied')
          ? 'permission-denied'
          : raw.includes('unavailable') || raw.includes('offline')
            ? 'нет связи с базой'
            : 'ошибка проверки';
        setRoleError(`Не удалось проверить права администратора (${hint}).`);
        setRoleState({ schoolId: activeSchoolId, role: 'teacher' });
        setActiveSection('my_requests');
      });
    return () => {
      cancelled = true;
    };
  }, [authReady, user, activeSchoolId, roleCheckTick]);

  const roleReady = isDirector || roleState.schoolId === activeSchoolId;
  const role: UserRole = isDirector
    ? 'admin'
    : roleState.schoolId === activeSchoolId
      ? roleState.role
      : 'teacher';
  const isAdmin = role === 'admin';

  useEffect(() => {
    if (roleReady && activeSection === 'members' && !isDirector) {
      setActiveSection(isAdmin ? 'queue' : 'my_requests');
    }
  }, [roleReady, activeSection, isDirector, isAdmin]);

  useEffect(() => {
    if (!uid) {
      setSeenUpdateId(null);
      return;
    }
    setSeenUpdateId(loadSeenUpdateId(uid));
  }, [uid]);

  const visibleChangelog = useMemo(
    () => (isAdmin ? getVisibleChangelog(isDirector) : []),
    [isAdmin, isDirector],
  );
  const latestUpdate = visibleChangelog[0] ?? null;
  const unreadUpdateIds = useMemo(() => {
    if (!roleReady || !isAdmin || !latestUpdate) return [];
    if (!seenUpdateId) return [latestUpdate.id];
    const idx = visibleChangelog.findIndex((entry) => entry.id === seenUpdateId);
    if (idx === -1) return [latestUpdate.id];
    return visibleChangelog.slice(0, idx).map((entry) => entry.id);
  }, [roleReady, isAdmin, latestUpdate, seenUpdateId, visibleChangelog]);
  const hasUnreadUpdate = roleReady && isAdmin && unreadUpdateIds.length > 0;

  const handleDismissUpdates = () => {
    if (!uid || !latestUpdate) return;
    saveSeenUpdateId(uid, latestUpdate.id);
    setSeenUpdateId(latestUpdate.id);
  };

  const handleCloseUpdates = () => {
    setUpdatesOpen(false);
    handleDismissUpdates();
  };

  useEffect(() => {
    if (!authReady || !uid || !roleReady) return;
    setRequestsLoading(true);
    setDataError('');
    if (!isDirector) {
      setAllDirectorRequests([]);
    }
    const unsub = subscribeRequests(
      uid,
      activeSchoolId,
      isAdmin,
      isDirector,
      (items) => {
        setRequests(items);
        setRequestsLoading(false);
      },
      () => {
        setRequestsLoading(false);
        setDataError('Не удалось загрузить заявки. Проверьте доступ или обновите страницу.');
      },
      isDirector ? (allItems) => setAllDirectorRequests(allItems) : undefined,
    );
    return unsub;
  }, [authReady, uid, activeSchoolId, roleReady, isAdmin, isDirector]);

  useEffect(() => {
    if (!authReady || !uid || !roleReady || !isAdmin) {
      setAdmins([]);
      setAllDirectorAdmins([]);
      setAdminsLoading(false);
      return;
    }
    setAdminsLoading(true);
    if (!isDirector) {
      setAllDirectorAdmins([]);
    }
    const unsub = subscribeAdmins(
      activeSchoolId,
      isDirector,
      (list) => {
        setAdmins(list);
        setAdminsLoading(false);
      },
      () => {
        setAdminsLoading(false);
      },
      isDirector ? (allList) => setAllDirectorAdmins(allList) : undefined,
    );
    return unsub;
  }, [authReady, uid, activeSchoolId, roleReady, isAdmin, isDirector]);

  useEffect(() => {
    if (!authReady || !user) return;
    void syncRegisteredUser(user, activeSchoolId);
  }, [authReady, user, activeSchoolId, user?.emailVerified, user?.displayName]);

  useEffect(() => {
    if (!authReady || !uid || !roleReady || !isDirector) {
      setMembers([]);
      setAllDirectorMembers([]);
      setMembersLoading(false);
      return;
    }
    setMembersLoading(true);
    const unsub = subscribeRegisteredUsers(
      activeSchoolId,
      true,
      (list) => {
        setMembers(list);
        setMembersLoading(false);
      },
      () => {
        setMembersLoading(false);
      },
      (allList) => setAllDirectorMembers(allList),
    );
    return unsub;
  }, [authReady, uid, activeSchoolId, roleReady, isDirector]);

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3000);
  };

  const mapAuthError = (error: unknown): string => {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code)
        : '';
    switch (code) {
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
        return 'Неверная почта или пароль.';
      case 'auth/email-already-in-use':
        return 'Аккаунт с такой почтой уже существует. Перейдите на вкладку «Вход».';
      case 'auth/weak-password':
        return 'Слишком слабый пароль. Используйте минимум 6 символов.';
      case 'auth/invalid-email':
        return 'Некорректный формат почты.';
      case 'auth/too-many-requests':
        return 'Слишком много попыток. Подождите немного и попробуйте снова.';
      case 'auth/operation-not-allowed':
        return 'Вход по почте и паролю ещё не включён в панели Firebase. Включите способ входа Email/Password в разделе Authentication → Sign-in method.';
      default:
        return 'Не удалось выполнить операцию. Проверьте данные и попробуйте снова.';
    }
  };

  const handleLogin = async (email: string, password: string) => {
    setSigningIn(true);
    setAuthError('');
    setAuthNotice('');
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (error) {
      setAuthError(mapAuthError(error));
    } finally {
      setSigningIn(false);
    }
  };

  const handleRegister = async (fullName: string, email: string, password: string) => {
    setSigningIn(true);
    setAuthError('');
    setAuthNotice('');
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(cred.user, { displayName: fullName });
      try {
        await sendEmailVerification(cred.user);
      } catch {
        // Non-blocking if email sending is rate-limited.
      }
      setUser({ ...cred.user, displayName: fullName } as User);
      void syncRegisteredUser(cred.user, activeSchoolId, fullName);
      showToast('Аккаунт создан. Проверьте почту для подтверждения адреса.');
    } catch (error) {
      setAuthError(mapAuthError(error));
    } finally {
      setSigningIn(false);
    }
  };

  const handleResetPassword = async (email: string) => {
    setSigningIn(true);
    setAuthError('');
    setAuthNotice('');
    try {
      await sendPasswordResetEmail(auth, email);
      setAuthNotice('Если такой аккаунт существует, мы отправили письмо со ссылкой для сброса пароля.');
    } catch (error) {
      setAuthError(mapAuthError(error));
    } finally {
      setSigningIn(false);
    }
  };

  const handleResendVerification = async () => {
    if (!auth.currentUser) return;
    setVerifying(true);
    try {
      await sendEmailVerification(auth.currentUser);
      showToast('Письмо для подтверждения отправлено повторно');
    } catch {
      showToast('Не удалось отправить письмо. Попробуйте позже.');
    } finally {
      setVerifying(false);
    }
  };

  const handleRefreshVerification = async () => {
    if (!auth.currentUser) return;
    setVerifying(true);
    try {
      await auth.currentUser.reload();
      await auth.currentUser.getIdToken(true);
      const refreshed = auth.currentUser;
      void syncRegisteredUser(refreshed, activeSchoolId);
      const isAdminUser = await checkIsAdminUser(refreshed, activeSchoolId);
      setRoleState({ schoolId: activeSchoolId, role: isAdminUser ? 'admin' : 'teacher' });
      if (isAdminUser) setActiveSection('queue');
      showToast(
        refreshed.emailVerified
          ? 'Почта подтверждена'
          : 'Почта пока не подтверждена. Перейдите по ссылке из письма.',
      );
    } catch {
      showToast('Не удалось проверить статус подтверждения');
    } finally {
      setVerifying(false);
    }
  };

  const handleSignOut = async () => {
    setAuthError('');
    setAuthNotice('');
    await signOut(auth);
  };

  const stats = useMemo(() => computeStats(requests), [requests]);
  const openCount = useMemo(
    () => requests.filter((r) => r.status === 'new' || r.status === 'in_progress').length,
    [requests],
  );
  const memberRegistryCount = useMemo(
    () =>
      isDirector
        ? buildMemberRegistry({
            registeredUsers: members,
            admins,
            requests,
            directorEmail: DIRECTOR_EMAIL,
            schoolFilter: activeSchoolId,
          }).length
        : 0,
    [isDirector, members, admins, requests, activeSchoolId],
  );

  const filteredRequests = useMemo(
    () =>
      filterAndSortRequests(requests, {
        query,
        status: statusFilter,
        gradeClass: gradeFilter,
        subject: subjectFilter,
        type: typeFilter,
        urgentOnly,
      }),
    [requests, query, statusFilter, gradeFilter, subjectFilter, typeFilter, urgentOnly],
  );

  const selectedRequest = useMemo(
    () => requests.find((r) => r.id === selectedRequestId) ?? null,
    [requests, selectedRequestId],
  );

  const currentUserLabel = user?.displayName || user?.email || 'Администратор';

  const handleChangeSchool = (nextId: SchoolId) => {
    if (nextId === activeSchoolId) return;
    setActiveSchoolId(nextId);
    setSelectedRequestId(null);
    setStatusFilter('all');
    setGradeFilter('all');
    setSubjectFilter('all');
    setTypeFilter('all');
    setUrgentOnly(false);
    setQuery('');
    showToast(`Открыта школа: ${schools[nextId].name}`);
  };

  const handleSaveSchoolProfile = async (name: string, badge: string) => {
    if (!user) return;
    await saveSchoolProfile(activeSchoolId, name, badge, user);
    showToast('Название школы сохранено');
  };

  const handleCreateRequest = async (input: NewRequestInput) => {
    if (!user) return;
    const created = await createJournalRequest(input, activeSchoolId, user);
    setStatusFilter('all');
    setGradeFilter('all');
    setSubjectFilter('all');
    setTypeFilter('all');
    setUrgentOnly(false);
    setQuery('');
    showToast(`Заявка ${created.displayCode} отправлена`);
    if (activeSection === 'my_requests') {
      window.setTimeout(() => {
        myRequestsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 150);
    }
  };

  const handleQuickTake = async (req: JournalRequest) => {
    if (!user) return;
    try {
      await updateJournalRequest(
        req.id,
        {
          status: 'in_progress',
          assignee: req.assignee || currentUserLabel,
          journalUrl: req.journalUrl,
          adminNote: req.adminNote,
        },
        'Заявка взята в работу',
        user,
        currentUserLabel,
      );
      showToast(`Заявка ${req.displayCode} взята в работу`);
    } catch {
      showToast('Не удалось обновить статус заявки');
    }
  };

  const handleQuickComplete = async (req: JournalRequest) => {
    if (!user) return;
    try {
      await updateJournalRequest(
        req.id,
        {
          status: 'issued',
          assignee: req.assignee || currentUserLabel,
          journalUrl: req.journalUrl,
          adminNote: req.adminNote,
        },
        'Заявка отмечена выполненной',
        user,
        currentUserLabel,
      );
      showToast(`Заявка ${req.displayCode} отмечена выполненной`);
    } catch {
      showToast('Не удалось отметить заявку выполненной');
    }
  };

  const handleUpdateRequest = async (
    id: string,
    patch: {
      status: RequestStatus;
      assignee: string;
      journalUrl: string;
      adminNote: string;
    },
    historyText: string,
  ) => {
    if (!user) return;
    await updateJournalRequest(id, patch, historyText, user, currentUserLabel);
    showToast('Изменения сохранены');
  };

  const handleEditOwnRequest = async (
    id: string,
    patch: OwnRequestEditPatch,
    isSubjectChange: boolean,
  ) => {
    if (!user) return;
    await updateOwnJournalRequest(id, patch, isSubjectChange, user, currentUserLabel);
    showToast('Правки сохранены');
  };

  const handleDeleteRequest = async (id: string, hasAttachment = false) => {
    await deleteJournalRequest(id, hasAttachment);
    showToast(isAdmin ? 'Заявка удалена' : 'Заявка отозвана');
  };

  const handleAddAdmin = async (input: NewAdminInput) => {
    if (!user) return;
    await createAdminMember(input, activeSchoolId, user);
    showToast(`Доступ выдан: ${input.fullName}`);
  };

  const handleRemoveAdmin = async (adminId: string) => {
    await removeAdminMember(adminId);
    showToast('Доступ администратора отозван');
  };

  const handleRemoveMember = async (userId: string) => {
    await removeRegisteredUser(userId);
    showToast('Запись участника удалена');
  };

  const handleResetFilters = () => {
    setQuery('');
    setStatusFilter('all');
    setGradeFilter('all');
    setSubjectFilter('all');
    setTypeFilter('all');
    setUrgentOnly(false);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] text-[14px] text-[#5B6472]">
        Загрузка портала...
      </div>
    );
  }

  if (!user) {
    return (
      <AuthGate
        activeSchoolId={activeSchoolId}
        schools={schools}
        onChangeSchool={handleChangeSchool}
        loading={signingIn}
        error={authError}
        notice={authNotice}
        theme={theme}
        onChangeTheme={setTheme}
        winterMode={winterMode}
        onToggleWinter={handleToggleWinter}
        onClearMessages={() => {
          setAuthError('');
          setAuthNotice('');
        }}
        onLogin={handleLogin}
        onRegister={handleRegister}
        onResetPassword={handleResetPassword}
      />
    );
  }

  const sectionHeader: Record<ViewSection, { title: string; subtitle: string }> = {
    queue: {
      title: 'Заявки на журналы',
      subtitle: 'Общая очередь запросов от учителей в реальном времени',
    },
    archive: {
      title: 'Архив выдач',
      subtitle: 'Закрытые заявки, выданные ссылки и нагрузка администрации',
    },
    members: {
      title: 'Реестр участников',
      subtitle: 'Все пользователи, которые зарегистрировались или вошли в портал',
    },
    admins: {
      title: 'Администрация и доступ',
      subtitle: 'Выдача и отзыв прав на обработку заявок и выдачу журналов',
    },
    my_requests: {
      title: 'Подать заявку и мои заявки',
      subtitle: 'Заполните форму ниже — заявка сразу попадёт администрации, а статус отобразится в списке',
    },
  };

  const currentHeading = sectionHeader[activeSection];

  return (
    <div className="min-h-screen flex bg-[var(--bg-canvas)] text-[#141923]">
      {winterMode && <WinterOverlay />}
      <Sidebar
        activeSchoolId={activeSchoolId}
        schools={schools}
        onChangeSchool={handleChangeSchool}
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        role={role}
        isDirector={isDirector}
        userEmail={user.email ?? ''}
        userName={user.displayName ?? ''}
        openCount={openCount}
        memberCount={memberRegistryCount}
        adminCount={admins.length}
        mobileOpen={mobileMenuOpen}
        theme={theme}
        onChangeTheme={setTheme}
        winterMode={winterMode}
        onToggleWinter={handleToggleWinter}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onSignOut={() => void handleSignOut()}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <div className="h-1 theme-top-stripe w-full shrink-0" aria-hidden="true" />
        {winterMode && (
          <div className="bg-white shrink-0">
            <WinterGarland tone="light" />
          </div>
        )}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 bg-white border-b border-[var(--border-subtle)] px-4 sm:px-8 h-16">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Открыть меню"
              className="lg:hidden rounded-md p-2 text-[#3D4655] hover:bg-[#F3F4F6]"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-[17px] sm:text-[18px] font-semibold tracking-tight text-[#141923] truncate whitespace-nowrap">
              {currentHeading.title}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:block">
              <SchoolSwitcher
                activeSchoolId={activeSchoolId}
                schools={schools}
                onChangeSchool={handleChangeSchool}
                variant="compact"
              />
            </div>
            {roleReady && isAdmin && (
              <button
                type="button"
                onClick={() => setUpdatesOpen(true)}
                aria-label={
                  hasUnreadUpdate
                    ? 'Обновления системы (есть новые)'
                    : 'Обновления системы'
                }
                className="relative inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-[13px] font-medium text-[#3D4655] hover:bg-[#F3F4F6] transition-colors whitespace-nowrap shrink-0"
              >
                <Bell className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="hidden md:inline">Обновления</span>
                {hasUnreadUpdate && (
                  <span
                    className="absolute -top-1 -right-1 flex h-2.5 w-2.5 rounded-full bg-[#BE123C] ring-2 ring-white"
                    aria-hidden="true"
                  />
                )}
              </button>
            )}
            {activeSection !== 'my_requests' && (
              <button
                type="button"
                onClick={() => setNewModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-[13px] font-medium text-white hover:bg-[var(--accent-primary-hover)] transition-colors whitespace-nowrap shrink-0 shadow-xs"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Новая заявка
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-6 max-w-[1320px] w-full mx-auto">
          {!user.emailVerified && (isDirectorEmail(user.email) || isAdminEntry) && (
            <div
              role="status"
              className="mb-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-[#F59E0B]/40 bg-[#FFFBEB] px-4 py-3 text-[13px] text-[#92400E]"
            >
              <p className="leading-snug">
                Подтвердите почту <strong>{user.email}</strong> по ссылке из письма (проверьте
                папку «Спам»), чтобы открыть панель{' '}
                {isDirectorEmail(user.email) ? 'директора' : 'администрации'}.
              </p>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={verifying}
                  onClick={() => void handleResendVerification()}
                  className="rounded-md border border-[#D97706]/40 bg-white px-3 py-1.5 text-[12px] font-medium text-[#92400E] hover:bg-[#FEF3C7] disabled:opacity-60 whitespace-nowrap"
                >
                  Отправить снова
                </button>
                <button
                  type="button"
                  disabled={verifying}
                  onClick={() => void handleRefreshVerification()}
                  className="rounded-md bg-[#B45309] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#92400E] disabled:opacity-60 whitespace-nowrap"
                >
                  Я подтвердил(а)
                </button>
              </div>
            </div>
          )}

          {hasUnreadUpdate && latestUpdate && (
            <div
              role="status"
              className="mb-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-[var(--accent-primary)]/25 bg-[var(--accent-soft)]/55 px-4 py-3 text-[13px] text-[#141923]"
            >
              <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                <Sparkles
                  className="h-4 w-4 shrink-0 mt-0.5 sm:mt-0 text-[var(--accent-primary)]"
                  aria-hidden="true"
                />
                <p className="leading-snug">
                  <strong>Обновление системы:</strong> {latestUpdate.title}
                  {unreadUpdateIds.length > 1 && (
                    <span className="text-[#5B6472]"> (и ещё {unreadUpdateIds.length - 1})</span>
                  )}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setUpdatesOpen(true)}
                  className="rounded-md bg-[var(--accent-primary)] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[var(--accent-primary-hover)] transition-colors whitespace-nowrap"
                >
                  Что нового
                </button>
                <button
                  type="button"
                  onClick={handleDismissUpdates}
                  className="rounded-md border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-[12px] font-medium text-[#3D4655] hover:bg-[#F3F4F6] transition-colors whitespace-nowrap"
                >
                  Понятно
                </button>
              </div>
            </div>
          )}

          <p className="mb-5 text-[14px] text-[#5B6472]">{currentHeading.subtitle}</p>

          {roleError && (
            <div
              role="alert"
              className="mb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 rounded-md border border-[#B91C1C]/30 bg-[#FEF2F2] px-4 py-3 text-[13px] text-[#991B1B]"
            >
              <span>{roleError}</span>
              <button
                type="button"
                onClick={() => setRoleCheckTick((n) => n + 1)}
                className="rounded-md border border-[#B91C1C]/30 bg-white px-3 py-1.5 text-[12px] font-medium text-[#991B1B] hover:bg-[#FEE2E2] whitespace-nowrap shrink-0"
              >
                Проверить доступ снова
              </button>
            </div>
          )}

          {dataError && (
            <p
              role="alert"
              className="mb-4 rounded-md border border-[#B91C1C]/30 bg-[#FEF2F2] px-4 py-3 text-[13px] text-[#991B1B]"
            >
              {dataError}
            </p>
          )}

          {activeSection === 'my_requests' && (
            <section
              ref={requestFormRef}
              aria-label="Форма подачи заявки на журнал"
              className="mb-8 scroll-mt-20 rounded-xl border border-[var(--border-subtle)] bg-white overflow-hidden shadow-xs"
            >
              <div className="h-1 theme-top-stripe w-full" aria-hidden="true" />
              <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-6 py-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[12px] font-semibold text-white ${
                          activeSchoolId === 'school2'
                            ? 'bg-[#047857]'
                            : 'bg-[var(--accent-primary)]'
                        }`}
                      >
                        <span className="font-mono">{activeSchool.badge}</span>
                        {activeSchool.name}
                      </span>
                    </div>
                    <h2 className="text-[16px] font-semibold text-[#141923]">
                      Новая заявка на журнал
                    </h2>
                    <p className="mt-0.5 text-[13px] text-[#5B6472]">
                      Заполните поля со звёздочкой и подтвердите согласие на обработку персональных
                      данных для «{activeSchool.name}»
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setGuideOpen((prev) => !prev)}
                    aria-expanded={guideOpen}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-[13px] font-medium text-[var(--accent-primary)] hover:bg-[var(--accent-soft)]/60 transition-colors whitespace-nowrap"
                  >
                    <HelpCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    Как заполнить заявку
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform ${guideOpen ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                </div>

                {guideOpen && (
                  <div className="mt-3.5 rounded-lg border border-[var(--border-subtle)] bg-white p-4 text-[13px] text-[#3D4655]">
                    <p className="font-semibold text-[#141923] mb-2">
                      Короткая памятка для учителей «{activeSchool.name}»
                    </p>
                    <ul className="space-y-1.5">
                      <li className="flex items-start gap-2">
                        <Check
                          className="h-4 w-4 shrink-0 mt-0.5 text-[#059669]"
                          aria-hidden="true"
                        />
                        <span>
                          Укажите <strong>ФИО</strong>, <strong>дату рождения</strong> и{' '}
                          <strong>почту с образовательного портала</strong> (обязательно).
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <Check
                          className="h-4 w-4 shrink-0 mt-0.5 text-[#059669]"
                          aria-hidden="true"
                        />
                        <span>
                          В поле <strong>VK ID</strong> укажите только ВКонтакте (например,{' '}
                          <span className="font-mono text-[12px]">id123456789</span> или ссылку на
                          страницу).
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <Check
                          className="h-4 w-4 shrink-0 mt-0.5 text-[#059669]"
                          aria-hidden="true"
                        />
                        <span>
                          Выберите или введите <strong>класс</strong> (например, 5А, 7Г, 10-ФМ),{' '}
                          <strong>предмет</strong> и <strong>учебный период</strong>; при
                          необходимости отметьте галочкой классное руководство.
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <Check
                          className="h-4 w-4 shrink-0 mt-0.5 text-[#059669]"
                          aria-hidden="true"
                        />
                        <span>
                          Для типа запроса <strong>«Замена предмета в журнале»</strong> укажите
                          старый и новый предметы и прикрепите заявление учителя (фото, PDF или
                          ссылку).
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <Check
                          className="h-4 w-4 shrink-0 mt-0.5 text-[#059669]"
                          aria-hidden="true"
                        />
                        <span>
                          Поставьте галочку <strong>согласия на обработку данных</strong> и нажмите
                          «Отправить заявку» — статус сразу появится ниже.
                        </span>
                      </li>
                    </ul>
                  </div>
                )}
              </div>
              <div className="p-6">
                <RequestForm
                  schoolName={activeSchool.name}
                  idPrefix="inline-req"
                  existingRequests={requests}
                  defaultName={user.displayName ?? ''}
                  defaultEmail={user.email ?? ''}
                  onCreate={handleCreateRequest}
                  onInspectDuplicate={(dup) => setSelectedRequestId(dup.id)}
                />
              </div>
            </section>
          )}

          {(activeSection === 'queue' || activeSection === 'my_requests') && (
            <div
              ref={activeSection === 'my_requests' ? myRequestsRef : undefined}
              className={activeSection === 'my_requests' ? 'scroll-mt-20 space-y-4' : undefined}
            >
              {activeSection === 'my_requests' && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-[16px] font-semibold text-[#141923]">
                    Мои отправленные заявки
                  </h2>
                  <button
                    type="button"
                    onClick={() =>
                      requestFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                    }
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#D8DCE5] bg-white px-3 py-1.5 text-[13px] font-medium text-[var(--accent-primary)] hover:bg-[var(--accent-soft)]/50 transition-colors whitespace-nowrap"
                  >
                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                    Подать ещё одну заявку
                  </button>
                </div>
              )}
              <QueueView
                requests={filteredRequests}
                allRequests={requests}
                stats={stats}
                role={role}
                loading={requestsLoading}
                layout={layout}
                onChangeLayout={setLayout}
                query={query}
                onChangeQuery={setQuery}
                statusFilter={statusFilter}
                onChangeStatusFilter={setStatusFilter}
                gradeFilter={gradeFilter}
                onChangeGradeFilter={setGradeFilter}
                subjectFilter={subjectFilter}
                onChangeSubjectFilter={setSubjectFilter}
                typeFilter={typeFilter}
                onChangeTypeFilter={setTypeFilter}
                urgentOnly={urgentOnly}
                onChangeUrgentOnly={setUrgentOnly}
                onResetFilters={handleResetFilters}
                onOpenRequest={(req) => setSelectedRequestId(req.id)}
                onQuickTake={handleQuickTake}
                onQuickComplete={handleQuickComplete}
                onOpenNewModal={() => setNewModalOpen(true)}
                hideNewButton={activeSection === 'my_requests'}
              />
            </div>
          )}

          {activeSection === 'archive' && isAdmin && (
            <ArchiveView
              schoolSlug={schoolSlug(activeSchoolId)}
              requests={requests}
              onOpenRequest={(req) => setSelectedRequestId(req.id)}
              isDirector={isDirector}
              allDirectorRequests={allDirectorRequests}
              schools={schools}
              activeSchoolId={activeSchoolId}
              onChangeSchool={handleChangeSchool}
            />
          )}

          {activeSection === 'members' && isDirector && (
            <MembersView
              schoolSlug={schoolSlug(activeSchoolId)}
              members={members}
              allDirectorMembers={allDirectorMembers}
              admins={admins}
              allDirectorAdmins={allDirectorAdmins}
              requests={requests}
              allDirectorRequests={allDirectorRequests}
              schools={schools}
              activeSchoolId={activeSchoolId}
              isDirector={isDirector}
              loading={membersLoading}
              currentUserUid={user.uid}
              onDeleteMember={isDirector ? handleRemoveMember : undefined}
            />
          )}

          {activeSection === 'admins' && isAdmin && (
            <AdminsView
              schoolProfile={activeSchool}
              schools={schools}
              onSaveSchoolProfile={handleSaveSchoolProfile}
              admins={admins}
              loading={adminsLoading}
              onAddAdmin={handleAddAdmin}
              onRemoveAdmin={handleRemoveAdmin}
            />
          )}
        </main>

        <footer className="px-4 sm:px-8 py-5 border-t border-[var(--border-subtle)] bg-white/70 text-[12px] text-[#5B6472] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <span>{activeSchool.name} — Портал выдачи школьных журналов</span>
          <span>Данные школ хранятся раздельно в защищённой базе</span>
        </footer>
      </div>

      <RequestModal
        schoolName={activeSchool.name}
        open={newModalOpen}
        onClose={() => setNewModalOpen(false)}
        existingRequests={requests}
        defaultName={user.displayName ?? ''}
        defaultEmail={user.email ?? ''}
        onCreate={handleCreateRequest}
        onInspectDuplicate={(dup) => setSelectedRequestId(dup.id)}
      />

      <RequestDrawer
        request={selectedRequest}
        role={role}
        currentUserUid={user.uid}
        admins={admins}
        currentUserLabel={currentUserLabel}
        onClose={() => setSelectedRequestId(null)}
        onUpdate={handleUpdateRequest}
        onEditOwnRequest={handleEditOwnRequest}
        onDelete={handleDeleteRequest}
      />

      {roleReady && isAdmin && (
        <UpdatesModal
          open={updatesOpen}
          entries={visibleChangelog}
          unreadIds={unreadUpdateIds}
          onClose={handleCloseUpdates}
        />
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 rounded-md bg-[#141923] px-4 py-2.5 text-[13px] font-medium text-white shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
