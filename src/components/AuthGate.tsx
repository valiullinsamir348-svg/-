import { useState, type FormEvent } from 'react';
import { BookOpen, CheckCircle2, Eye, EyeOff, ShieldCheck, Snowflake, Users } from 'lucide-react';
import type { SchoolId, SchoolProfile } from '../utils/schools';
import type { ThemeId } from '../utils/theme';
import { SchoolSwitcher } from './SchoolSwitcher';
import { ThemePicker } from './ThemePicker';
import { WinterGarland, WinterOverlay } from './WinterOverlay';

export type AuthMode = 'login' | 'register' | 'reset';

interface AuthGateProps {
  activeSchoolId: SchoolId;
  schools: Record<SchoolId, SchoolProfile>;
  onChangeSchool: (schoolId: SchoolId) => void;
  loading: boolean;
  error: string;
  notice: string;
  theme: ThemeId;
  onChangeTheme: (theme: ThemeId) => void;
  winterMode: boolean;
  onToggleWinter: () => void;
  onClearMessages: () => void;
  onLogin: (email: string, password: string) => Promise<void>;
  onRegister: (fullName: string, email: string, password: string) => Promise<void>;
  onResetPassword: (email: string) => Promise<void>;
}

export function AuthGate({
  activeSchoolId,
  schools,
  onChangeSchool,
  loading,
  error,
  notice,
  theme,
  onChangeTheme,
  winterMode,
  onToggleWinter,
  onClearMessages,
  onLogin,
  onRegister,
  onResetPassword,
}: AuthGateProps) {
  const activeSchool = schools[activeSchoolId];
  const [mode, setMode] = useState<AuthMode>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState('');

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setLocalError('');
    onClearMessages();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError('');
    onClearMessages();

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setLocalError('Введите корректную почту (логин).');
      return;
    }

    if (mode === 'reset') {
      await onResetPassword(trimmedEmail);
      return;
    }

    if (password.length < 6) {
      setLocalError('Пароль должен содержать минимум 6 символов.');
      return;
    }

    if (mode === 'register') {
      if (fullName.trim().length < 2) {
        setLocalError('Укажите ФИО полностью.');
        return;
      }
      if (password !== confirmPassword) {
        setLocalError('Пароли не совпадают.');
        return;
      }
      await onRegister(fullName.trim(), trimmedEmail, password);
      return;
    }

    await onLogin(trimmedEmail, password);
  };

  const activeError = localError || error;

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[var(--bg-canvas)] text-[#141923]">
      {winterMode && <WinterOverlay />}
      <section className="theme-hero-bg relative overflow-hidden text-white px-6 py-10 sm:px-12 lg:px-14 lg:w-[46%] xl:w-[44%] flex flex-col justify-between">
        {winterMode && (
          <div className="absolute inset-x-0 top-0 z-20">
            <WinterGarland tone="dark" />
          </div>
        )}
        <div
          className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full opacity-25 blur-3xl bg-[var(--hero-glow)]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-28 -left-20 h-64 w-64 rounded-full opacity-20 blur-3xl bg-[var(--accent-secondary)]"
          aria-hidden="true"
        />

        <div className="relative z-10 space-y-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#141923] text-[15px] font-bold tracking-tight shadow-sm">
              {activeSchool.badge}
            </div>
            <div className="min-w-0">
              <span className="block text-[17px] font-bold tracking-tight leading-tight truncate">
                {activeSchool.name}
              </span>
              <span className="block text-[12px] text-white/75">
                Портал выдачи школьных журналов
              </span>
            </div>
          </div>

          <div className="max-w-xs">
            <SchoolSwitcher
              activeSchoolId={activeSchoolId}
              schools={schools}
              onChangeSchool={onChangeSchool}
              variant="light"
            />
          </div>
        </div>

        <div className="relative z-10 mt-10 lg:mt-0 space-y-6">
          <div className="space-y-3">
            <h1 className="text-[28px] sm:text-[34px] font-bold tracking-tight leading-[1.15] text-balance">
              Заявки на журналы —<br />в одном месте
            </h1>
            <p className="text-[15px] leading-relaxed text-white/80 max-w-md">
              Учителя сразу заполняют заявку с нужными данными, а директор и администрация видят
              их в реальном времени и отмечают выполнение в один клик.
            </p>
          </div>

          <ul className="space-y-3.5 text-[14px] text-white/90">
            <li className="flex items-start gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/15">
                <BookOpen className="h-4 w-4" aria-hidden="true" />
              </span>
              <span>Все данные сразу на виду: класс, предмет, классное руководство и почта портала.</span>
            </li>
            <li className="flex items-start gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/15">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              </span>
              <span>Быстрая кнопка «Выполнено» и готовый текст ответа для школьного чата.</span>
            </li>
            <li className="flex items-start gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/15">
                <Users className="h-4 w-4" aria-hidden="true" />
              </span>
              <span>Управление доступом администрации и защита персональных данных с согласием.</span>
            </li>
          </ul>
        </div>

        <p className="relative z-10 mt-10 lg:mt-0 text-[12px] text-white/60">
          Вход по почте (логину) и паролю
        </p>
      </section>

      <main className="flex-1 flex flex-col justify-center items-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-5">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-7 sm:p-8 shadow-sm">
            <div className="theme-top-stripe -mx-7 -mt-7 sm:-mx-8 sm:-mt-8 mb-6 h-1.5 rounded-t-xl" />

            <h2 className="text-[22px] font-bold tracking-tight text-[#141923]">
              {mode === 'login'
                ? 'Вход в портал'
                : mode === 'register'
                  ? 'Регистрация'
                  : 'Сброс пароля'}
            </h2>
            <p className="mt-1 text-[13px] leading-relaxed text-[#5B6472]">
              {mode === 'login'
                ? 'Введите почту (логин) и пароль, чтобы войти в систему.'
                : mode === 'register'
                  ? 'Создайте аккаунт учителя для подачи заявок на журналы.'
                  : 'Укажите почту от аккаунта — мы отправим ссылку для смены пароля.'}
            </p>

            {mode !== 'reset' && (
              <div
                className="mt-5 grid grid-cols-2 gap-1 rounded-lg bg-[var(--bg-surface-muted)] p-1 border border-[var(--border-subtle)]"
                role="tablist"
                aria-label="Способ входа"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'login'}
                  onClick={() => switchMode('login')}
                  className={`rounded-md py-1.5 text-[13px] font-semibold transition-colors ${
                    mode === 'login'
                      ? 'bg-white text-[#141923] shadow-xs'
                      : 'text-[#5B6472] hover:text-[#141923]'
                  }`}
                >
                  Вход
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'register'}
                  onClick={() => switchMode('register')}
                  className={`rounded-md py-1.5 text-[13px] font-semibold transition-colors ${
                    mode === 'register'
                      ? 'bg-white text-[#141923] shadow-xs'
                      : 'text-[#5B6472] hover:text-[#141923]'
                  }`}
                >
                  Регистрация
                </button>
              </div>
            )}

            <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4" noValidate>
              {mode === 'register' && (
                <div>
                  <label
                    htmlFor="auth-fullname"
                    className="block text-[13px] font-medium text-[#141923] mb-1"
                  >
                    ФИО
                  </label>
                  <input
                    id="auth-fullname"
                    type="text"
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Фамилия Имя Отчество"
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2.5 text-[14px] text-[#141923] placeholder:text-[#8A93A2] focus:border-[var(--accent-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/15"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-[13px] font-medium text-[#141923] mb-1"
                >
                  Почта (логин)
                </label>
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.ru"
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2.5 text-[14px] text-[#141923] placeholder:text-[#8A93A2] focus:border-[var(--accent-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/15"
                />
              </div>

              {mode !== 'reset' && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor="auth-password"
                      className="block text-[13px] font-medium text-[#141923]"
                    >
                      Пароль
                    </label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => switchMode('reset')}
                        className="text-[12px] font-medium text-[var(--accent-primary)] hover:underline"
                      >
                        Забыли пароль?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Минимум 6 символов"
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-white pl-3 pr-10 py-2.5 text-[14px] text-[#141923] placeholder:text-[#8A93A2] focus:border-[var(--accent-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/15"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#6B7280] hover:text-[#141923]"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              {mode === 'register' && (
                <div>
                  <label
                    htmlFor="auth-confirm-password"
                    className="block text-[13px] font-medium text-[#141923] mb-1"
                  >
                    Повторите пароль
                  </label>
                  <input
                    id="auth-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Введите пароль ещё раз"
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2.5 text-[14px] text-[#141923] placeholder:text-[#8A93A2] focus:border-[var(--accent-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/15"
                  />
                </div>
              )}

              {activeError && (
                <p role="alert" className="text-[13px] font-medium text-[#B91C1C]">
                  {activeError}
                </p>
              )}

              {notice && (
                <p
                  role="status"
                  className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2 text-[13px] font-medium text-[#166534]"
                >
                  {notice}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-[var(--accent-primary)] px-5 py-3 text-[14px] font-semibold text-white hover:bg-[var(--accent-primary-hover)] disabled:opacity-60 transition-colors shadow-sm"
              >
                {loading
                  ? 'Подождите...'
                  : mode === 'login'
                    ? 'Войти'
                    : mode === 'register'
                      ? 'Создать аккаунт'
                      : 'Отправить ссылку'}
              </button>

              {mode === 'reset' && (
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="w-full text-center text-[13px] font-medium text-[#5B6472] hover:text-[#141923]"
                >
                  Назад ко входу
                </button>
              )}
            </form>

            <div className="mt-5 flex items-start gap-2.5 rounded-lg bg-[var(--bg-surface-muted)] p-3.5 text-[12px] leading-relaxed text-[#5B6472]">
              <ShieldCheck
                className="h-4 w-4 shrink-0 mt-0.5 text-[var(--accent-primary)]"
                aria-hidden="true"
              />
              <span>
                Персональные данные (ФИО, дата рождения и почта образовательного портала) видны
                только автору заявки и администрации «{activeSchool.name}».
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-white/90 p-5 shadow-xs space-y-3">
            <ThemePicker theme={theme} onChange={onChangeTheme} variant="light" />
            <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#3D4655]">
                <Snowflake className="h-3.5 w-3.5 text-[#3B82F6]" aria-hidden="true" />
                Зимняя атмосфера (снег и гирлянда)
              </span>
              <button
                type="button"
                onClick={onToggleWinter}
                aria-pressed={winterMode}
                className={`rounded-md border px-2.5 py-1 text-[12px] font-medium transition-colors whitespace-nowrap ${
                  winterMode
                    ? 'border-[#93C5FD] bg-[#EFF6FF] text-[#1D4ED8] hover:bg-[#DBEAFE]'
                    : 'border-[#D8DCE5] bg-white text-[#5B6472] hover:bg-[#F3F4F6]'
                }`}
              >
                {winterMode ? 'Вкл' : 'Выкл'}
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
