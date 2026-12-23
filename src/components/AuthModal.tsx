import React, { useEffect, useState } from 'react';
import { Check, LogOut, X } from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import type { ModelVersionId, UserProfile } from '../types/chat';
import { DEFAULT_MODEL_VERSION, MODEL_VERSIONS } from '../lib/models';
import { BrandMark } from './BrandMark';

interface AuthModalProps {
  isOpen: boolean;
  firebaseUser: FirebaseUser | null;
  profile: UserProfile | null;
  isSigningIn: boolean;
  authError: string | null;
  mustCompleteRegistration: boolean;
  onClose: () => void;
  onSignInGoogle: () => void;
  onSignOut: () => void;
  onSaveProfile: (data: {
    nickname: string;
    bio: string;
    defaultModelVersion: ModelVersionId;
  }) => Promise<void>;
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function AuthModal({
  isOpen,
  firebaseUser,
  profile,
  isSigningIn,
  authError,
  mustCompleteRegistration,
  onClose,
  onSignInGoogle,
  onSignOut,
  onSaveProfile,
}: AuthModalProps) {
  const [nickname, setNickname] = useState('');
  const [bio, setBio] = useState('');
  const [defaultModelVersion, setDefaultModelVersion] = useState<ModelVersionId>(
    DEFAULT_MODEL_VERSION
  );
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (profile) {
      setNickname(profile.nickname);
      setBio(profile.bio || '');
      setDefaultModelVersion(profile.defaultModelVersion);
    } else if (firebaseUser) {
      const suggested = (
        firebaseUser.displayName ||
        firebaseUser.email?.split('@')[0] ||
        'Пользователь'
      )
        .trim()
        .slice(0, 40);
      setNickname(suggested.length >= 2 ? suggested : 'Пользователь');
      setBio('');
      setDefaultModelVersion(DEFAULT_MODEL_VERSION);
    }
    setFormError(null);
  }, [isOpen, profile, firebaseUser]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const trimmed = nickname.trim();
    if (trimmed.length < 2 || trimmed.length > 40) {
      setFormError('Никнейм должен содержать от 2 до 40 символов.');
      return;
    }
    if (bio.trim().length > 240) {
      setFormError('Описание «О себе» не должно превышать 240 символов.');
      return;
    }

    setIsSaving(true);
    try {
      await onSaveProfile({
        nickname: trimmed,
        bio: bio.trim(),
        defaultModelVersion,
      });
    } catch {
      setFormError('Не удалось сохранить профиль. Попробуйте ещё раз.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="modal-enter custom-scroll overscroll-contain max-h-[calc(100dvh-2rem)] w-full max-w-[420px] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl shadow-slate-900/15 sm:p-6 dark:border-slate-800 dark:bg-[#12161D] dark:shadow-black/50">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <BrandMark className="h-10 w-10 mt-0.5" />
            <div>
              <h2
                id="auth-modal-title"
                className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100"
              >
                {!firebaseUser
                  ? 'Bestie AI'
                  : mustCompleteRegistration
                    ? 'Регистрация в Bestie AI'
                    : 'Профиль Bestie AI'}
              </h2>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {!firebaseUser
                  ? 'Вход и регистрация в личном аккаунте'
                  : mustCompleteRegistration
                    ? 'Шаг 2 из 2 — выберите никнейм и модель'
                    : firebaseUser.email}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {(authError || formError) && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs leading-relaxed text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
            {formError || authError}
          </div>
        )}

        {!firebaseUser ? (
          <div className="space-y-5">
            <ul className="space-y-2.5 text-[13px] text-slate-600 dark:text-slate-300">
              <li className="flex items-start gap-2.5">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-blue-700 dark:text-blue-400" />
                <span>Личное сохранение всех диалогов в облаке Bestie AI</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-blue-700 dark:text-blue-400" />
                <span>Доступ ко всем 12 моделям от Ghost 1.0 до Sovereign 9.0</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-blue-700 dark:text-blue-400" />
                <span>Запоминание выбранной модели по умолчанию и профиля</span>
              </li>
            </ul>

            <button
              type="button"
              onClick={onSignInGoogle}
              disabled={isSigningIn}
              className="flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-slate-300 bg-white px-4 text-sm font-medium text-slate-900 shadow-xs transition-all hover:bg-slate-50 hover:border-slate-400 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:border-slate-700 dark:bg-[#1A2029] dark:text-slate-100 dark:hover:bg-[#222A35] dark:focus-visible:ring-offset-[#12161D]"
            >
              <GoogleIcon />
              <span>
                {isSigningIn
                  ? 'Открываю окно входа…'
                  : 'Продолжить через Google'}
              </span>
            </button>

            <p className="text-center text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              После входа вы укажете никнейм в Bestie AI. Ваши переписки видны
              только вам.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="bestie-nickname"
                className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Никнейм в Bestie AI
              </label>
              <input
                id="bestie-nickname"
                type="text"
                required
                minLength={2}
                maxLength={40}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="Например, Даня"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-base text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/15 sm:text-sm dark:border-slate-700 dark:bg-[#0B0F14] dark:text-slate-100 dark:focus:border-blue-500"
              />
            </div>

            <div>
              <label
                htmlFor="bestie-bio"
                className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Коротко о себе (необязательно)
              </label>
              <textarea
                id="bestie-bio"
                rows={2}
                maxLength={240}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Например, делаю игры в Roblox Studio и сайты"
                className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/15 sm:text-sm dark:border-slate-700 dark:bg-[#0B0F14] dark:text-slate-100 dark:focus:border-blue-500"
              />
            </div>

            <div>
              <label
                htmlFor="bestie-default-model"
                className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Модель по умолчанию
              </label>
              <select
                id="bestie-default-model"
                value={defaultModelVersion}
                onChange={(e) =>
                  setDefaultModelVersion(e.target.value as ModelVersionId)
                }
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-base text-slate-900 transition-colors focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/15 sm:text-sm dark:border-slate-700 dark:bg-[#0B0F14] dark:text-slate-100 dark:focus:border-blue-500"
              >
                {MODEL_VERSIONS.map((m) => (
                  <option key={m.id} value={m.id}>
                    Ур. {m.tier} — {m.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Выйти</span>
              </button>

              <button
                type="submit"
                disabled={isSaving}
                className="h-10 rounded-xl bg-blue-700 px-5 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                {isSaving
                  ? 'Сохраняю…'
                  : mustCompleteRegistration
                    ? 'Создать профиль'
                    : 'Сохранить'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
