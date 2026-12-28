import { useEffect, useState, type FormEvent } from 'react';
import { Check, Copy, Plus, Save, Trash2 } from 'lucide-react';
import { POSITION_SUGGESTIONS } from '../data/constants';
import { DIRECTOR_EMAIL } from '../firebase/client';
import type { AdminMember, NewAdminInput } from '../types/journal';
import {
  getSchoolShareUrl,
  SCHOOL_IDS,
  type SchoolId,
  type SchoolProfile,
} from '../utils/schools';
import {
  formatBirthDate,
  formatShortDate,
  getInitials,
  validateNewAdmin,
  type AdminFormErrors,
} from '../utils/journalLogic';

interface AdminsViewProps {
  schoolProfile: SchoolProfile;
  schools: Record<SchoolId, SchoolProfile>;
  onSaveSchoolProfile: (name: string, badge: string) => Promise<void>;
  admins: AdminMember[];
  loading: boolean;
  onAddAdmin: (input: NewAdminInput) => Promise<void>;
  onRemoveAdmin: (adminId: string) => Promise<void>;
}

export function AdminsView({
  schoolProfile,
  schools,
  onSaveSchoolProfile,
  admins,
  loading,
  onAddAdmin,
  onRemoveAdmin,
}: AdminsViewProps) {
  const [schoolName, setSchoolName] = useState(schoolProfile.name);
  const [schoolBadge, setSchoolBadge] = useState(schoolProfile.badge);
  const [savingSchool, setSavingSchool] = useState(false);
  const [schoolError, setSchoolError] = useState('');
  const [copiedSchoolId, setCopiedSchoolId] = useState<SchoolId | null>(null);

  const handleCopySchoolLink = async (id: SchoolId) => {
    const url = getSchoolShareUrl(id);
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(url);
        setCopiedSchoolId(id);
        window.setTimeout(() => {
          setCopiedSchoolId((prev) => (prev === id ? null : prev));
        }, 2000);
      }
    } catch {
      // Clipboard unavailable — link text remains visible to copy manually.
    }
  };

  useEffect(() => {
    setSchoolName(schoolProfile.name);
    setSchoolBadge(schoolProfile.badge);
    setSchoolError('');
  }, [schoolProfile.id, schoolProfile.name, schoolProfile.badge]);
  const [fullName, setFullName] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [portalEmail, setPortalEmail] = useState('');
  const [loginEmail, setLoginEmail] = useState('');
  const [sameEmail, setSameEmail] = useState(true);
  const [position, setPosition] = useState('');
  const [errors, setErrors] = useState<AdminFormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const resolvedLoginEmail = sameEmail ? portalEmail : loginEmail;
    const input: NewAdminInput = {
      fullName: fullName.trim(),
      birthDate: birthDate.trim(),
      portalEmail: portalEmail.trim(),
      loginEmail: resolvedLoginEmail.trim(),
      position: position.trim(),
    };
    const nextErrors = validateNewAdmin(input);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setSubmitError('');
    setSubmitting(true);
    try {
      await onAddAdmin(input);
      setFullName('');
      setBirthDate('');
      setPortalEmail('');
      setLoginEmail('');
      setPosition('');
      setSameEmail(true);
    } catch {
      setSubmitError('Не удалось сохранить администратора. Проверьте данные и права доступа.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveSchool = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = schoolName.trim();
    const trimmedBadge = schoolBadge.trim();
    if (trimmedName.length < 2) {
      setSchoolError('Укажите название школы (минимум 2 символа).');
      return;
    }
    if (trimmedBadge.length < 1 || trimmedBadge.length > 3) {
      setSchoolError('Значок должен содержать от 1 до 3 символов.');
      return;
    }
    setSchoolError('');
    setSavingSchool(true);
    try {
      await onSaveSchoolProfile(trimmedName, trimmedBadge);
    } catch {
      setSchoolError('Не удалось сохранить название школы.');
    } finally {
      setSavingSchool(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-[var(--border-subtle)] bg-white p-5 sm:p-6 shadow-xs space-y-3">
        <div>
          <h2 className="text-[16px] font-semibold text-[#141923]">
            Отдельные ссылки для каждой школы
          </h2>
          <p className="mt-1 text-[13px] text-[#5B6472]">
            Отправляйте учителям ссылку именно своей школы — портал сразу откроется на нужной
            школе, и никто не перепутает.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {SCHOOL_IDS.map((id) => {
            const school = schools[id];
            const url = getSchoolShareUrl(id);
            const copied = copiedSchoolId === id;
            return (
              <div
                key={id}
                className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[12px] font-bold text-white ${
                      id === 'school2' ? 'bg-[#047857]' : 'bg-[var(--accent-primary)]'
                    }`}
                  >
                    {school.badge}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-[#141923] truncate">
                      {school.name}
                    </p>
                    <p className="font-mono text-[12px] text-[#5B6472] truncate">{url}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopySchoolLink(id)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#D8DCE5] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#141923] hover:bg-[#F3F4F6] shrink-0 whitespace-nowrap"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#059669]" aria-hidden="true" />
                      Скопировано
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Копировать
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      <section className="rounded-xl border border-[var(--border-subtle)] bg-white p-5 sm:p-6 shadow-xs">
        <h2 className="text-[16px] font-semibold text-[#141923]">Название и значок школы</h2>
        <p className="mt-1 text-[13px] text-[#5B6472]">
          Данные этой школы изолированы от другой школы: у неё свои заявки, архив и администраторы.
        </p>
        <form onSubmit={(e) => void handleSaveSchool(e)} className="mt-4 flex flex-col sm:flex-row sm:items-end gap-3" noValidate>
          <div className="flex-1">
            <label htmlFor="school-name-input" className="block text-[13px] font-medium text-[#141923] mb-1">
              Название школы
            </label>
            <input
              id="school-name-input"
              type="text"
              maxLength={80}
              value={schoolName}
              onChange={(e) => {
                setSchoolName(e.target.value);
                setSchoolError('');
              }}
              placeholder="Официальное название школы"
              className="w-full rounded-md border border-[#D8DCE5] bg-white px-3 py-2 text-[14px] text-[#141923] placeholder:text-[#8A93A2] focus:border-[var(--accent-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/15"
            />
          </div>
          <div className="sm:w-32">
            <label htmlFor="school-badge-input" className="block text-[13px] font-medium text-[#141923] mb-1">
              Значок (1–3 симв.)
            </label>
            <input
              id="school-badge-input"
              type="text"
              maxLength={3}
              value={schoolBadge}
              onChange={(e) => {
                setSchoolBadge(e.target.value);
                setSchoolError('');
              }}
              placeholder="19"
              className="w-full rounded-md border border-[#D8DCE5] bg-white px-3 py-2 text-[14px] font-mono text-[#141923] placeholder:text-[#8A93A2] focus:border-[var(--accent-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/15"
            />
          </div>
          <button
            type="submit"
            disabled={savingSchool}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-[13px] font-medium text-white hover:bg-[var(--accent-primary-hover)] disabled:opacity-60 whitespace-nowrap transition-colors"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            {savingSchool ? 'Сохраняем...' : 'Сохранить'}
          </button>
        </form>
        {schoolError && (
          <p role="alert" className="mt-2 text-[12px] font-medium text-[#B91C1C]">
            {schoolError}
          </p>
        )}
      </section>

      <section className="rounded-xl border border-[var(--border-subtle)] bg-white p-5 sm:p-6 shadow-xs">
        <h2 className="text-[16px] font-semibold text-[#141923]">
          Выдать доступ администратору ({schoolProfile.name})
        </h2>
        <p className="mt-1 text-[13px] text-[#5B6472]">
          Добавьте реальных сотрудников, которые будут выдавать журналы именно в «{schoolProfile.name}». Как только они войдут через указанную почту (логин), им откроется панель администрации этой школы.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2">
              <label htmlFor="admin-fullname" className="block text-[13px] font-medium text-[#141923] mb-1">
                ФИО *
              </label>
              <input
                id="admin-fullname"
                type="text"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  setErrors((p) => ({ ...p, fullName: undefined }));
                }}
                placeholder="Фамилия Имя Отчество"
                className="w-full rounded-md border border-[#D8DCE5] bg-white px-3 py-2 text-[14px] text-[#141923] placeholder:text-[#8A93A2] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
              />
              {errors.fullName && <p className="mt-1 text-[12px] text-[#B91C1C]">{errors.fullName}</p>}
            </div>

            <div>
              <label htmlFor="admin-birth" className="block text-[13px] font-medium text-[#141923] mb-1">
                Дата рождения *
              </label>
              <input
                id="admin-birth"
                type="date"
                value={birthDate}
                onChange={(e) => {
                  setBirthDate(e.target.value);
                  setErrors((p) => ({ ...p, birthDate: undefined }));
                }}
                className="w-full rounded-md border border-[#D8DCE5] bg-white px-3 py-2 text-[14px] text-[#141923] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
              />
              {errors.birthDate && <p className="mt-1 text-[12px] text-[#B91C1C]">{errors.birthDate}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label htmlFor="admin-portal-email" className="block text-[13px] font-medium text-[#141923] mb-1">
                Почта с обр. портала *
              </label>
              <input
                id="admin-portal-email"
                type="email"
                value={portalEmail}
                onChange={(e) => {
                  setPortalEmail(e.target.value);
                  setErrors((p) => ({ ...p, portalEmail: undefined }));
                }}
                placeholder="name@edu.example.ru"
                className="w-full rounded-md border border-[#D8DCE5] bg-white px-3 py-2 text-[14px] text-[#141923] placeholder:text-[#8A93A2] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
              />
              {errors.portalEmail && <p className="mt-1 text-[12px] text-[#B91C1C]">{errors.portalEmail}</p>}
            </div>

            {!sameEmail && (
              <div>
                <label htmlFor="admin-login-email" className="block text-[13px] font-medium text-[#141923] mb-1">
                  Почта (логин) для входа *
                </label>
                <input
                  id="admin-login-email"
                  type="email"
                  value={loginEmail}
                  onChange={(e) => {
                    setLoginEmail(e.target.value);
                    setErrors((p) => ({ ...p, loginEmail: undefined }));
                  }}
                  placeholder="name@example.ru"
                  className="w-full rounded-md border border-[#D8DCE5] bg-white px-3 py-2 text-[14px] text-[#141923] placeholder:text-[#8A93A2] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
                />
                {errors.loginEmail && <p className="mt-1 text-[12px] text-[#B91C1C]">{errors.loginEmail}</p>}
              </div>
            )}

            <div>
              <label htmlFor="admin-position" className="block text-[13px] font-medium text-[#141923] mb-1">
                Должность *
              </label>
              <input
                id="admin-position"
                list="position-suggestions"
                type="text"
                value={position}
                onChange={(e) => {
                  setPosition(e.target.value);
                  setErrors((p) => ({ ...p, position: undefined }));
                }}
                placeholder="Завуч / Администратор"
                className="w-full rounded-md border border-[#D8DCE5] bg-white px-3 py-2 text-[14px] text-[#141923] placeholder:text-[#8A93A2] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
              />
              <datalist id="position-suggestions">
                {POSITION_SUGGESTIONS.map((pos) => (
                  <option key={pos} value={pos} />
                ))}
              </datalist>
              {errors.position && <p className="mt-1 text-[12px] text-[#B91C1C]">{errors.position}</p>}
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-[13px] text-[#3D4655] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={sameEmail}
              onChange={(e) => setSameEmail(e.target.checked)}
              className="h-4 w-4 rounded border-[#D8DCE5] text-[#1D4ED8] focus:ring-[#1D4ED8]"
            />
            Почта для входа совпадает с почтой образовательного портала
          </label>

          {submitError && (
            <p role="alert" className="text-[13px] font-medium text-[#B91C1C]">
              {submitError}
            </p>
          )}

          <div>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-[13px] font-medium text-white hover:bg-[var(--accent-primary-hover)] disabled:opacity-60 whitespace-nowrap transition-colors"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              {submitting ? 'Сохраняем...' : 'Добавить администратора'}
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-xl border border-[var(--border-subtle)] bg-white overflow-hidden shadow-xs">
        <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-5 py-4">
          <h2 className="text-[16px] font-semibold text-[#141923]">
            Администрация «{schoolProfile.name}»
          </h2>
          <p className="mt-0.5 text-[13px] text-[#5B6472]">
            Директор ({DIRECTOR_EMAIL}) всегда имеет доступ к обеим школам, остальные сотрудники — только к своей.
          </p>
        </div>

        {loading ? (
          <p className="px-5 py-10 text-[13px] text-[#6B7280]">Загрузка списка...</p>
        ) : admins.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <p className="text-[15px] font-semibold text-[#141923]">
              Дополнительные администраторы пока не добавлены
            </p>
            <p className="mt-1 text-[13px] text-[#5B6472] max-w-md mx-auto">
              Заполните форму выше, чтобы выдать доступ завучам и сотрудникам, которые выдают журналы.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-[#E2E5EC] bg-[#FAFBFD] text-[12px] font-medium text-[#5B6472]">
                  <th className="py-3 pl-5 pr-3">ФИО</th>
                  <th className="py-3 px-3">Должность</th>
                  <th className="py-3 px-3">Дата рождения</th>
                  <th className="py-3 px-3">Почта обр. портала</th>
                  <th className="py-3 px-3">Почта для входа</th>
                  <th className="py-3 px-3">Добавлен(а)</th>
                  <th className="py-3 pl-3 pr-5 text-right">Доступ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEEF3]">
                {admins.map((admin) => {
                  const isDirector =
                    admin.loginEmail.toLowerCase() === DIRECTOR_EMAIL.toLowerCase();
                  return (
                    <tr key={admin.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-3 pl-5 pr-3 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[12px] font-semibold text-[var(--accent-soft-text)]">
                            {getInitials(admin.fullName)}
                          </span>
                          <span className="font-medium text-[#141923]">{admin.fullName}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-[#3D4655] whitespace-nowrap">{admin.position}</td>
                      <td className="py-3 px-3 font-mono text-[12px] text-[#5B6472] tabular-nums whitespace-nowrap">
                        {formatBirthDate(admin.birthDate)}
                      </td>
                      <td className="py-3 px-3 text-[#3D4655] whitespace-nowrap">
                        {admin.portalEmail}
                      </td>
                      <td className="py-3 px-3 font-mono text-[12px] text-[#5B6472] whitespace-nowrap">
                        {admin.loginEmail}
                      </td>
                      <td className="py-3 px-3 font-mono text-[12px] text-[#5B6472] tabular-nums whitespace-nowrap">
                        {formatShortDate(admin.createdAt)}
                      </td>
                      <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                        {isDirector ? (
                          <span className="text-[12px] text-[#6B7280]">Владелец</span>
                        ) : confirmDeleteId === admin.id ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                void onRemoveAdmin(admin.id);
                                setConfirmDeleteId(null);
                              }}
                              className="rounded bg-[#B91C1C] px-2.5 py-1 text-[12px] font-medium text-white hover:bg-[#991B1B]"
                            >
                              Отозвать
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="text-[12px] text-[#5B6472] hover:text-[#141923]"
                            >
                              Отмена
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(admin.id)}
                            className="inline-flex items-center gap-1 text-[12px] font-medium text-[#5B6472] hover:text-[#B91C1C]"
                            aria-label={`Отозвать доступ у ${admin.fullName}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Убрать
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
