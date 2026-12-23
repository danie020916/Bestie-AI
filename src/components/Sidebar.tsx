import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  MessageSquare,
  Moon,
  Pencil,
  Plus,
  Search,
  Sun,
  Trash2,
  User,
  X,
} from 'lucide-react';
import type {
  Conversation,
  ModelVersionId,
  PersonaId,
  ProviderStatus,
  UserProfile,
} from '../types/chat';
import { MODEL_VERSIONS } from '../lib/models';
import { PERSONAS } from '../lib/personas';
import { groupConversationsByDate, type ThemeMode } from '../lib/storage';
import { BrandMark } from './BrandMark';

interface SidebarProps {
  conversations: Conversation[];
  activeId: string | null;
  activePersona: PersonaId;
  activeModelVersion: ModelVersionId;
  theme: ThemeMode;
  isOpen: boolean;
  onClose: () => void;
  onSelectConversation: (id: string) => void;
  onNewChat: () => void;
  onDeleteConversation: (id: string) => void;
  onRenameConversation: (id: string, title: string) => void;
  onChangePersona: (persona: PersonaId) => void;
  onChangeModelVersion: (version: ModelVersionId) => void;
  onToggleTheme: () => void;
  providerStatus: ProviderStatus | null;
  userProfile: UserProfile | null;
  isSignedIn: boolean;
  onOpenAuth: () => void;
}

export function Sidebar({
  conversations,
  activeId,
  activePersona,
  activeModelVersion,
  theme,
  isOpen,
  onClose,
  onSelectConversation,
  onNewChat,
  onDeleteConversation,
  onRenameConversation,
  onChangePersona,
  onChangeModelVersion,
  onToggleTheme,
  providerStatus,
  userProfile,
  isSignedIn,
  onOpenAuth,
}: SidebarProps) {
  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const renameInputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (conv) =>
        conv.title.toLowerCase().includes(q) ||
        conv.messages.some((m) => m.text.toLowerCase().includes(q))
    );
  }, [conversations, query]);

  const groups = useMemo(() => groupConversationsByDate(filtered), [filtered]);

  const startRename = (conv: Conversation, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(conv.id);
    setEditingTitle(conv.title);
    window.setTimeout(() => renameInputRef.current?.focus(), 0);
  };

  const commitRename = () => {
    if (editingId) {
      const next = editingTitle.trim();
      if (next) {
        onRenameConversation(editingId, next);
      }
    }
    setEditingId(null);
    setEditingTitle('');
  };

  const initial = userProfile?.nickname
    ? userProfile.nickname.trim().charAt(0).toUpperCase()
    : null;

  const sidebarContent = (
    <aside
      className="safe-top flex h-full w-[min(86vw,288px)] shrink-0 flex-col border-r border-slate-200/90 bg-[#F5F7FA] text-slate-900 lg:w-[276px] dark:border-slate-800/90 dark:bg-[#0A0D12] dark:text-slate-100"
      aria-label="История диалогов"
    >
      {/* Brand row */}
      <div className="flex h-14 shrink-0 items-center justify-between px-4">
        <button
          type="button"
          onClick={onNewChat}
          className="flex items-center gap-2.5 rounded-lg transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 whitespace-nowrap shrink-0"
        >
          <BrandMark className="h-7 w-7 rounded-lg" />
          <span className="font-display text-[16px] font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Bestie AI
          </span>
        </button>
        <button
          type="button"
          onClick={onClose}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-900 lg:hidden dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          aria-label="Закрыть панель"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* New chat + search */}
      <div className="flex flex-col gap-2 px-3 pb-3">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onClose();
          }}
          className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 whitespace-nowrap shrink-0 dark:bg-blue-600 dark:hover:bg-blue-500 dark:focus-visible:ring-offset-[#0A0D12]"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span>Новый чат</span>
        </button>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск по чатам"
            className="h-9 w-full rounded-xl border border-slate-200 bg-white pl-8 pr-8 text-[16px] text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 lg:text-[13px] dark:border-slate-800 dark:bg-[#12161D] dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-blue-500"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Очистить поиск"
              className="absolute right-2 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* History list */}
      <div className="custom-scroll overscroll-contain flex-1 overflow-y-auto px-2.5 pb-4">
        {groups.length === 0 ? (
          <div className="px-3 py-10 text-center text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            {query.trim()
              ? 'По этому запросу диалоги не найдены.'
              : 'Начните разговор — история появится здесь.'}
          </div>
        ) : (
          <div className="space-y-4">
            {groups.map((group) => (
              <div key={group.label}>
                <div className="mb-1.5 px-2.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {group.label}
                </div>
                <ul className="space-y-0.5">
                  {group.items.map((conv) => {
                    const isActive = conv.id === activeId;
                    const isEditing = conv.id === editingId;
                    return (
                      <li key={conv.id}>
                        <div
                          onClick={() => {
                            if (!isEditing) {
                              onSelectConversation(conv.id);
                              onClose();
                            }
                          }}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (!isEditing && (e.key === 'Enter' || e.key === ' ')) {
                              e.preventDefault();
                              onSelectConversation(conv.id);
                              onClose();
                            }
                          }}
                          className={`group relative flex h-9 cursor-pointer items-center gap-2 rounded-lg px-2.5 text-[13px] transition-colors ${
                            isActive
                              ? 'bg-white font-medium text-slate-900 shadow-xs ring-1 ring-slate-200/80 dark:bg-[#161B22] dark:text-slate-100 dark:ring-slate-800'
                              : 'text-slate-700 hover:bg-slate-200/55 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/50 dark:hover:text-slate-100'
                          }`}
                        >
                          <MessageSquare
                            className={`h-3.5 w-3.5 shrink-0 ${
                              isActive
                                ? 'text-blue-700 dark:text-blue-400'
                                : 'text-slate-400 dark:text-slate-500'
                            }`}
                          />
                          {isEditing ? (
                            <input
                              ref={renameInputRef}
                              type="text"
                              value={editingTitle}
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) => setEditingTitle(e.target.value)}
                              onBlur={commitRename}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  commitRename();
                                } else if (e.key === 'Escape') {
                                  setEditingId(null);
                                  setEditingTitle('');
                                }
                              }}
                              className="h-7 min-w-0 flex-1 rounded border border-blue-600 bg-white px-1.5 text-[13px] text-slate-900 focus:outline-none dark:border-blue-500 dark:bg-[#0D1117] dark:text-slate-100"
                            />
                          ) : (
                            <span className="min-w-0 flex-1 truncate">
                              {conv.title}
                            </span>
                          )}

                          {isEditing ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                commitRename();
                              }}
                              aria-label="Сохранить название"
                              className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-blue-700 hover:bg-blue-100 dark:text-blue-400 dark:hover:bg-blue-900/40"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                          ) : (
                            <div
                              className={`flex shrink-0 items-center gap-0.5 transition-opacity ${
                                isActive
                                  ? 'opacity-100'
                                  : 'opacity-80 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-within:opacity-100'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={(e) => startRename(conv, e)}
                                aria-label="Переименовать диалог"
                                title="Переименовать"
                                className="flex h-6 w-6 items-center justify-center rounded text-slate-400 hover:bg-slate-200/80 hover:text-slate-900 dark:hover:bg-slate-700 dark:hover:text-slate-100"
                              >
                                <Pencil className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onDeleteConversation(conv.id);
                                }}
                                aria-label="Удалить диалог"
                                title="Удалить"
                                className="flex h-6 w-6 items-center justify-center rounded text-slate-400 hover:bg-red-100 hover:text-red-700 dark:hover:bg-red-900/40 dark:hover:text-red-400"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Bottom controls */}
      <div className="safe-bottom shrink-0 space-y-2 border-t border-slate-200/90 p-3 dark:border-slate-800/90">
        <div className="grid grid-cols-1 gap-2">
          <div>
            <label
              htmlFor="model-version-select"
              className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400"
            >
              Модель
            </label>
            <select
              id="model-version-select"
              value={activeModelVersion}
              onChange={(e) => onChangeModelVersion(e.target.value as ModelVersionId)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-[16px] font-medium text-slate-900 transition-colors focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 lg:h-9 lg:text-[13px] dark:border-slate-800 dark:bg-[#12161D] dark:text-slate-100 dark:focus:border-blue-500"
            >
              {MODEL_VERSIONS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.tier}. {m.shortName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="persona-select"
              className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400"
            >
              Режим общения
            </label>
            <select
              id="persona-select"
              value={activePersona}
              onChange={(e) => onChangePersona(e.target.value as PersonaId)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-[16px] text-slate-900 transition-colors focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 lg:h-9 lg:text-[13px] dark:border-slate-800 dark:bg-[#12161D] dark:text-slate-100 dark:focus:border-blue-500"
            >
              {PERSONAS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenAuth}
          className="flex h-10 w-full items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-2.5 text-[13px] font-medium text-slate-800 transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 whitespace-nowrap dark:border-slate-800 dark:bg-[#12161D] dark:text-slate-100 dark:hover:border-slate-700 dark:hover:bg-[#161B22]"
        >
          {initial ? (
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-700 text-[11px] font-semibold text-white dark:bg-blue-600">
              {initial}
            </span>
          ) : (
            <User className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
          )}
          <span className="min-w-0 flex-1 truncate text-left">
            {isSignedIn
              ? userProfile?.nickname || 'Завершить регистрацию'
              : 'Войти / Регистрация'}
          </span>
        </button>

        <div className="flex items-center justify-between gap-2 px-1 pt-0.5">
          {providerStatus ? (
            <span className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {providerStatus.configured
                ? providerStatus.host || 'Bestie AI · 12 моделей'
                : 'Сервер не настроен'}
            </span>
          ) : (
            <span className="text-[11px] text-slate-400">Bestie AI</span>
          )}

          <button
            type="button"
            onClick={onToggleTheme}
            title={theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'}
            aria-label={theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            {theme === 'dark' ? (
              <Sun className="h-3.5 w-3.5" />
            ) : (
              <Moon className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden h-full lg:flex">{sidebarContent}</div>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/45 backdrop-blur-[1px]"
            onClick={onClose}
            aria-hidden="true"
          />
          <div className="relative z-10 flex h-full shadow-2xl">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
