import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  Download,
  Menu,
  Trash2,
  User,
} from 'lucide-react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import type {
  ChatMessage,
  Conversation,
  DraftAttachment,
  HtmlPreviewState,
  MessageAttachment,
  ModelVersionId,
  PersonaId,
  ProviderStatus,
  UserProfile,
} from './types/chat';
import { DEFAULT_MODEL_VERSION, getModelVersion, MODEL_VERSIONS } from './lib/models';
import { getPersona, PERSONAS } from './lib/personas';
import {
  applyTheme,
  createTitleFromText,
  exportConversationToMarkdown,
  getInitialTheme,
  loadConversations,
  saveConversations,
  type ThemeMode,
} from './lib/storage';
import { auth, googleProvider } from './lib/firebase';
import {
  createConversationDoc,
  createMessageDoc,
  createUserProfile,
  deleteConversationWithMessages,
  fetchConversationMessages,
  fetchUserConversations,
  fetchUserProfile,
  updateConversationDoc,
  updateMessageDoc,
  updateUserProfile,
} from './lib/firestoreStore';
import { Sidebar } from './components/Sidebar';
import { MessageItem } from './components/MessageItem';
import { ChatComposer } from './components/ChatComposer';
import { HtmlPreviewPanel } from './components/HtmlPreviewPanel';
import { AuthModal } from './components/AuthModal';
import { BrandMark } from './components/BrandMark';

const TIER_BAR_WIDTH: Record<number, string> = {
  1: 'w-[8%]',
  2: 'w-[17%]',
  3: 'w-[25%]',
  4: 'w-[33%]',
  5: 'w-[42%]',
  6: 'w-[50%]',
  7: 'w-[58%]',
  8: 'w-[67%]',
  9: 'w-[75%]',
  10: 'w-[83%]',
  11: 'w-[92%]',
  12: 'w-full',
};

const MODEL_GROUPS = [
  { label: 'Базовые · Уровни 1–4', min: 1, max: 4 },
  { label: 'Продвинутые · Уровни 5–8', min: 5, max: 8 },
  { label: 'Экспертные · Уровни 9–12', min: 9, max: 12 },
] as const;

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/[^a-zA-Z0-9_-]/g, '');
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function parseDataUrlBase64(dataUrl: string): string {
  const idx = dataUrl.indexOf(',');
  return idx === -1 ? '' : dataUrl.slice(idx + 1);
}

export default function App() {
  const [conversations, setConversations] = useState<Conversation[]>(() =>
    loadConversations()
  );
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draftPersona, setDraftPersona] = useState<PersonaId>('assistant');
  const [draftModelVersion, setDraftModelVersion] = useState<ModelVersionId>(
    DEFAULT_MODEL_VERSION
  );
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<DraftAttachment[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(
    null
  );
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [isEditingHeaderTitle, setIsEditingHeaderTitle] = useState(false);
  const [headerTitleDraft, setHeaderTitleDraft] = useState('');
  const [providerStatus, setProviderStatus] = useState<ProviderStatus | null>(
    null
  );
  const [htmlPreview, setHtmlPreview] = useState<HtmlPreviewState | null>(null);

  // Firebase Auth & Bestie Registration state
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [mustCompleteRegistration, setMustCompleteRegistration] = useState(false);
  const loadedMessagesRef = useRef<Set<string>>(new Set());

  const abortRef = useRef<AbortController | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const autoScrollRef = useRef(true);
  const headerTitleInputRef = useRef<HTMLInputElement>(null);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeId) ?? null,
    [conversations, activeId]
  );

  const currentPersonaId: PersonaId = activeConversation
    ? activeConversation.persona
    : draftPersona;
  const currentPersona = getPersona(currentPersonaId);

  const currentModelVersion: ModelVersionId = activeConversation
    ? activeConversation.modelVersion ?? DEFAULT_MODEL_VERSION
    : draftModelVersion;
  const currentModel = getModelVersion(currentModelVersion);

  const cloudUid = firebaseUser && userProfile ? firebaseUser.uid : null;

  // Save guest conversations in localStorage only when signed out
  useEffect(() => {
    if (!authReady || firebaseUser) return;
    saveConversations(conversations);
  }, [conversations, authReady, firebaseUser]);

  // Listen to Firebase Auth state changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthError(null);
      loadedMessagesRef.current.clear();

      if (!user) {
        setUserProfile(null);
        setMustCompleteRegistration(false);
        setConversations(loadConversations());
        setActiveId(null);
        setAuthReady(true);
        return;
      }

      try {
        const profile = await fetchUserProfile(user.uid);
        if (profile) {
          setUserProfile(profile);
          setDraftModelVersion(profile.defaultModelVersion);
          setMustCompleteRegistration(false);
          const remoteConvs = await fetchUserConversations(user.uid);
          setConversations(remoteConvs);
          setActiveId(null);
        } else {
          // Signed in for the first time — prompt Bestie registration completion
          setUserProfile(null);
          setMustCompleteRegistration(true);
          setAuthModalOpen(true);
          setConversations([]);
          setActiveId(null);
        }
      } catch (err) {
        console.error('Failed to load user data:', err instanceof Error ? err.message : 'unknown');
        setAuthError('Не удалось загрузить профиль. Проверьте соединение.');
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, []);

  // Load messages lazily from Firestore when selecting a cloud conversation
  useEffect(() => {
    if (!cloudUid || !activeId) return;
    if (loadedMessagesRef.current.has(activeId)) return;
    loadedMessagesRef.current.add(activeId);

    fetchConversationMessages(cloudUid, activeId)
      .then((msgs) => {
        setConversations((prev) =>
          prev.map((c) =>
            c.id === activeId && c.messages.length === 0
              ? { ...c, messages: msgs }
              : c
          )
        );
      })
      .catch(() => {
        loadedMessagesRef.current.delete(activeId);
      });
  }, [cloudUid, activeId]);

  // Check server-side provider configuration (non-secret info only)
  useEffect(() => {
    let active = true;
    fetch('/api/config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ProviderStatus | null) => {
        if (active && data && typeof data.configured === 'boolean') {
          setProviderStatus(data);
        }
      })
      .catch(() => {
        // Leave null if unreachable
      });
    return () => {
      active = false;
    };
  }, []);

  // Cancel any in-flight stream on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'auto') => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
  }, []);

  const handleScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const isNearBottom = distanceFromBottom < 120;
    autoScrollRef.current = isNearBottom;
    setShowScrollBottom(!isNearBottom && el.scrollHeight > el.clientHeight + 200);
  }, []);

  useEffect(() => {
    if (autoScrollRef.current) {
      scrollToBottom('auto');
    }
  }, [activeConversation?.messages, scrollToBottom]);

  useEffect(() => {
    autoScrollRef.current = true;
    setShowScrollBottom(false);
    scrollToBottom('auto');
  }, [activeId, scrollToBottom]);

  const handleSignInGoogle = async () => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user') {
        setAuthError('Окно входа было закрыто.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Браузер заблокировал всплывающее окно. Разрешите всплывающие окна.');
      } else {
        setAuthError('Не удалось выполнить вход. Попробуйте ещё раз.');
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setAuthModalOpen(false);
    } catch {
      setAuthError('Не удалось выйти из аккаунта.');
    }
  };

  const handleSaveProfile = async (data: {
    nickname: string;
    bio: string;
    defaultModelVersion: ModelVersionId;
  }) => {
    if (!firebaseUser) return;
    if (userProfile) {
      await updateUserProfile(firebaseUser.uid, data);
      setUserProfile({ ...userProfile, ...data });
    } else {
      const created = await createUserProfile({
        uid: firebaseUser.uid,
        email: firebaseUser.email || '',
        nickname: data.nickname,
        bio: data.bio,
        defaultModelVersion: data.defaultModelVersion,
      });
      setUserProfile(created);
      setMustCompleteRegistration(false);
      const remoteConvs = await fetchUserConversations(firebaseUser.uid);
      setConversations(remoteConvs);
    }
    setDraftModelVersion(data.defaultModelVersion);
    setAuthModalOpen(false);
  };

  const handleToggleTheme = () => {
    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    applyTheme(next);
  };

  const handleNewChat = () => {
    if (isStreaming) abortRef.current?.abort();
    setActiveId(null);
    setInput('');
    setAttachments([]);
    setIsEditingHeaderTitle(false);
  };

  const handleSelectConversation = (id: string) => {
    if (isStreaming) abortRef.current?.abort();
    setActiveId(id);
    setIsEditingHeaderTitle(false);
  };

  const handleDeleteConversation = (id: string) => {
    if (id === activeId && isStreaming) abortRef.current?.abort();
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (id === activeId) setActiveId(null);
    if (cloudUid) {
      void deleteConversationWithMessages(cloudUid, id).catch(() => {});
    }
  };

  const handleRenameConversation = (id: string, title: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, title } : c))
    );
    if (cloudUid) {
      void updateConversationDoc(cloudUid, id, { title }).catch(() => {});
    }
  };

  const handleChangePersona = (persona: PersonaId) => {
    if (activeConversation) {
      setConversations((prev) =>
        prev.map((c) =>
          c.id === activeConversation.id ? { ...c, persona } : c
        )
      );
      if (cloudUid) {
        void updateConversationDoc(cloudUid, activeConversation.id, {
          persona,
        }).catch(() => {});
      }
    } else {
      setDraftPersona(persona);
    }
  };

  const handleChangeModelVersion = (modelVersion: ModelVersionId) => {
    if (activeConversation) {
      setConversations((prev) =>
        prev.map((c) =>
          c.id === activeConversation.id ? { ...c, modelVersion } : c
        )
      );
      if (cloudUid) {
        void updateConversationDoc(cloudUid, activeConversation.id, {
          modelVersion,
        }).catch(() => {});
      }
    } else {
      setDraftModelVersion(modelVersion);
    }
  };

  const handleRunHtml = useCallback((title: string, code: string) => {
    setHtmlPreview({ title, code });
  }, []);

  const streamAssistantResponse = useCallback(
    async (
      conversationId: string,
      historyForApi: ChatMessage[],
      persona: PersonaId,
      modelVersion: ModelVersionId,
      assistantMessageId: string,
      persistUid: string | null
    ) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setIsStreaming(true);
      setStreamingMessageId(assistantMessageId);
      autoScrollRef.current = true;

      let accumulatedText = '';
      let finalError: string | undefined;

      const updateAssistantMessage = (
        updater: (msg: ChatMessage) => ChatMessage
      ) => {
        setConversations((prev) =>
          prev.map((conv) => {
            if (conv.id !== conversationId) return conv;
            return {
              ...conv,
              updatedAt: Date.now(),
              messages: conv.messages.map((m) =>
                m.id === assistantMessageId ? updater(m) : m
              ),
            };
          })
        );
      };

      try {
        const apiMessages = historyForApi
          .filter((m) => !m.error || m.text.trim().length > 0)
          .map((m) => {
            const msgAtts: Array<{
              name: string;
              mimeType: string;
              kind: 'image' | 'pdf' | 'text';
              data?: string;
              textContent?: string;
            }> = [];

            const rawList: MessageAttachment[] =
              m.attachments && m.attachments.length > 0
                ? m.attachments
                : m.attachment
                  ? [
                      {
                        name: m.attachment.name,
                        mimeType: m.attachment.mimeType,
                        kind: 'image',
                        size: 0,
                        dataUrl: m.attachment.dataUrl,
                      },
                    ]
                  : [];

            for (const att of rawList) {
              if (att.kind === 'text' && typeof att.textContent === 'string') {
                msgAtts.push({
                  name: att.name,
                  mimeType: att.mimeType,
                  kind: 'text',
                  textContent: att.textContent,
                });
              } else if (
                (att.kind === 'image' || att.kind === 'pdf') &&
                att.dataUrl
              ) {
                const base64 = parseDataUrlBase64(att.dataUrl);
                if (base64) {
                  msgAtts.push({
                    name: att.name,
                    mimeType: att.mimeType,
                    kind: att.kind,
                    data: base64,
                  });
                }
              }
            }

            return {
              role: m.role,
              text: m.text,
              attachments: msgAtts.length > 0 ? msgAtts : undefined,
            };
          });

        const response = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: apiMessages,
            persona,
            modelVersion,
          }),
          signal: controller.signal,
        });

        const contentType = response.headers.get('content-type') || '';

        if (!response.ok && contentType.includes('application/json')) {
          const data = (await response.json()) as { error?: string };
          finalError =
            data.error ||
            'Не удалось получить ответ от сервиса. Попробуйте ещё раз.';
          updateAssistantMessage((m) => ({ ...m, error: finalError }));
          return;
        }

        if (!response.body) {
          finalError = 'Пустой ответ от сервера. Попробуйте ещё раз.';
          updateAssistantMessage((m) => ({ ...m, error: finalError }));
          return;
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let buffer = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const events = buffer.split('\n\n');
          buffer = events.pop() ?? '';

          for (const rawEvent of events) {
            const line = rawEvent
              .split('\n')
              .find((l) => l.startsWith('data:'));
            if (!line) continue;
            const jsonStr = line.slice(5).trim();
            if (!jsonStr) continue;

            let parsed: { type?: string; text?: string; message?: string };
            try {
              parsed = JSON.parse(jsonStr);
            } catch {
              continue;
            }

            if (parsed.type === 'delta' && parsed.text) {
              accumulatedText += parsed.text;
              const deltaText = parsed.text;
              updateAssistantMessage((m) => ({
                ...m,
                text: m.text + deltaText,
              }));
            } else if (parsed.type === 'error' && parsed.message) {
              finalError = parsed.message;
              const errMsg = parsed.message;
              updateAssistantMessage((m) => ({
                ...m,
                error: errMsg,
              }));
            }
          }
        }
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
        finalError =
          'Проблема с соединением. Проверьте подключение и попробуйте повторить запрос.';
        updateAssistantMessage((m) => ({ ...m, error: finalError }));
      } finally {
        if (persistUid && (accumulatedText || finalError)) {
          void updateMessageDoc(persistUid, conversationId, assistantMessageId, {
            text: accumulatedText,
            error: finalError,
            modelVersion,
          }).catch(() => {});
          void updateConversationDoc(persistUid, conversationId, {
            modelVersion,
          }).catch(() => {});
        }
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
        setIsStreaming(false);
        setStreamingMessageId(null);
      }
    },
    []
  );

  const sendMessage = useCallback(
    async (overrideText?: string) => {
      if (isStreaming) return;
      const text = (overrideText ?? input).trim();
      const currentAttachments = overrideText !== undefined ? [] : attachments;

      if (!text && currentAttachments.length === 0) return;

      const now = Date.now();
      const messageAttachments: MessageAttachment[] = currentAttachments.map(
        (att) => ({
          name: att.name,
          mimeType: att.mimeType,
          kind: att.kind,
          size: att.size,
          dataUrl: att.previewUrl,
          textContent: att.textContent,
        })
      );

      const userMessage: ChatMessage = {
        id: generateId(),
        role: 'user',
        text,
        createdAt: now,
        attachments:
          messageAttachments.length > 0 ? messageAttachments : undefined,
      };

      const targetModelVersion: ModelVersionId = activeConversation
        ? activeConversation.modelVersion ?? DEFAULT_MODEL_VERSION
        : draftModelVersion;

      const assistantMessage: ChatMessage = {
        id: generateId(),
        role: 'assistant',
        text: '',
        createdAt: now,
        modelVersion: targetModelVersion,
      };

      let targetConversationId: string;
      let historyForApi: ChatMessage[];
      let personaForCall: PersonaId;
      let convTitle = '';
      let isNewConversation = false;

      if (activeConversation) {
        targetConversationId = activeConversation.id;
        personaForCall = activeConversation.persona;
        historyForApi = [...activeConversation.messages, userMessage];

        setConversations((prev) =>
          prev
            .map((conv) =>
              conv.id === targetConversationId
                ? {
                    ...conv,
                    updatedAt: now,
                    messages: [...conv.messages, userMessage, assistantMessage],
                  }
                : conv
            )
            .sort((a, b) => b.updatedAt - a.updatedAt)
        );
      } else {
        isNewConversation = true;
        targetConversationId = generateId();
        loadedMessagesRef.current.add(targetConversationId);
        personaForCall = draftPersona;
        convTitle = createTitleFromText(
          text || currentAttachments[0]?.name || 'Новый диалог'
        );
        historyForApi = [userMessage];

        const newConv: Conversation = {
          id: targetConversationId,
          title: convTitle,
          persona: draftPersona,
          modelVersion: draftModelVersion,
          createdAt: now,
          updatedAt: now,
          messages: [userMessage, assistantMessage],
        };

        setConversations((prev) => [newConv, ...prev]);
        setActiveId(targetConversationId);
      }

      if (overrideText === undefined) {
        setInput('');
        setAttachments([]);
      }

      if (cloudUid) {
        try {
          if (isNewConversation) {
            await createConversationDoc(cloudUid, {
              id: targetConversationId,
              title: convTitle,
              persona: personaForCall,
              modelVersion: targetModelVersion,
            });
          }
          await createMessageDoc(cloudUid, targetConversationId, userMessage);
          await createMessageDoc(cloudUid, targetConversationId, assistantMessage);
        } catch (err) {
          console.error(
            'Cloud persistence failed:',
            err instanceof Error ? err.message : 'unknown'
          );
        }
      }

      await streamAssistantResponse(
        targetConversationId,
        historyForApi,
        personaForCall,
        targetModelVersion,
        assistantMessage.id,
        cloudUid
      );
    },
    [
      activeConversation,
      attachments,
      cloudUid,
      draftModelVersion,
      draftPersona,
      input,
      isStreaming,
      streamAssistantResponse,
    ]
  );

  const handleStop = () => {
    abortRef.current?.abort();
  };

  const handleRegenerate = useCallback(async () => {
    if (!activeConversation || isStreaming) return;
    const msgs = activeConversation.messages;
    if (msgs.length === 0) return;

    const lastUserIndex = (() => {
      for (let i = msgs.length - 1; i >= 0; i--) {
        if (msgs[i].role === 'user') return i;
      }
      return -1;
    })();

    if (lastUserIndex === -1) return;

    const targetModelVersion: ModelVersionId =
      activeConversation.modelVersion ?? DEFAULT_MODEL_VERSION;

    const historyForApi = msgs.slice(0, lastUserIndex + 1);
    const assistantMessage: ChatMessage = {
      id: generateId(),
      role: 'assistant',
      text: '',
      createdAt: Date.now(),
      modelVersion: targetModelVersion,
    };

    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeConversation.id
          ? {
              ...c,
              updatedAt: Date.now(),
              messages: [...historyForApi, assistantMessage],
            }
          : c
      )
    );

    if (cloudUid) {
      await createMessageDoc(
        cloudUid,
        activeConversation.id,
        assistantMessage
      ).catch(() => {});
    }

    await streamAssistantResponse(
      activeConversation.id,
      historyForApi,
      activeConversation.persona,
      targetModelVersion,
      assistantMessage.id,
      cloudUid
    );
  }, [activeConversation, cloudUid, isStreaming, streamAssistantResponse]);

  const startHeaderRename = () => {
    if (!activeConversation) return;
    setHeaderTitleDraft(activeConversation.title);
    setIsEditingHeaderTitle(true);
    window.setTimeout(() => headerTitleInputRef.current?.focus(), 0);
  };

  const commitHeaderRename = () => {
    if (activeConversation && isEditingHeaderTitle) {
      const next = headerTitleDraft.trim();
      if (next) {
        handleRenameConversation(activeConversation.id, next);
      }
    }
    setIsEditingHeaderTitle(false);
  };

  const lastAssistantId = useMemo(() => {
    if (!activeConversation) return null;
    for (let i = activeConversation.messages.length - 1; i >= 0; i--) {
      if (activeConversation.messages[i].role === 'assistant') {
        return activeConversation.messages[i].id;
      }
    }
    return null;
  }, [activeConversation]);

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-white text-slate-900 dark:bg-[#0D1117] dark:text-slate-100">
      <Sidebar
        conversations={conversations}
        activeId={activeId}
        activePersona={currentPersonaId}
        activeModelVersion={currentModelVersion}
        theme={theme}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onSelectConversation={handleSelectConversation}
        onNewChat={handleNewChat}
        onDeleteConversation={handleDeleteConversation}
        onRenameConversation={handleRenameConversation}
        onChangePersona={handleChangePersona}
        onChangeModelVersion={handleChangeModelVersion}
        onToggleTheme={handleToggleTheme}
        providerStatus={providerStatus}
        userProfile={userProfile}
        isSignedIn={Boolean(firebaseUser)}
        onOpenAuth={() => setAuthModalOpen(true)}
      />

      {/* Main chat pane */}
      <main className="relative flex min-w-0 flex-1 flex-col">
        {/* Clean single-line top bar */}
        <header className="safe-top flex min-h-14 shrink-0 items-center justify-between gap-2 border-b border-slate-200/90 bg-white/85 px-3 backdrop-blur-md sm:gap-3 sm:px-4 lg:px-6 dark:border-slate-800/90 dark:bg-[#0D1117]/85">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Открыть список диалогов"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 lg:hidden dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <Menu className="h-5 w-5" />
            </button>

            {activeConversation ? (
              <div className="flex min-w-0 items-center gap-2">
                {isEditingHeaderTitle ? (
                  <input
                    ref={headerTitleInputRef}
                    type="text"
                    value={headerTitleDraft}
                    onChange={(e) => setHeaderTitleDraft(e.target.value)}
                    onBlur={commitHeaderRename}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        commitHeaderRename();
                      } else if (e.key === 'Escape') {
                        setIsEditingHeaderTitle(false);
                      }
                    }}
                    className="h-8 w-56 max-w-full rounded-md border border-blue-600 bg-white px-2 text-sm font-medium text-slate-900 focus:outline-none dark:border-blue-500 dark:bg-[#161B22] dark:text-slate-100"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={startHeaderRename}
                    title="Нажмите, чтобы переименовать"
                    className="truncate text-left font-display text-[15px] font-semibold text-slate-900 transition-colors hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded dark:text-slate-100 dark:hover:text-blue-400"
                  >
                    {activeConversation.title}
                  </button>
                )}
                <span
                  aria-hidden="true"
                  className="hidden text-slate-300 sm:inline dark:text-slate-600"
                >
                  ·
                </span>
                <span className="hidden text-xs text-slate-500 whitespace-nowrap shrink-0 sm:inline dark:text-slate-400">
                  Уровень {currentModel.tier} · {currentModel.shortName}
                </span>
              </div>
            ) : (
              <div className="flex min-w-0 items-center gap-2">
                <span className="font-display text-[15px] font-semibold text-slate-900 whitespace-nowrap shrink-0 dark:text-slate-100">
                  {currentModel.name}
                </span>
                <span
                  aria-hidden="true"
                  className="hidden text-slate-300 sm:inline dark:text-slate-600"
                >
                  ·
                </span>
                <span className="hidden text-xs text-slate-500 whitespace-nowrap shrink-0 sm:inline dark:text-slate-400">
                  Уровень {currentModel.tier} из 12
                </span>
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <select
              aria-label="Выбор модели Bestie AI"
              value={currentModelVersion}
              onChange={(e) =>
                handleChangeModelVersion(e.target.value as ModelVersionId)
              }
              className="hidden h-9 max-w-[205px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 transition-colors focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600 md:block dark:border-slate-800 dark:bg-[#161B22] dark:text-slate-100 dark:focus:border-blue-500"
            >
              {MODEL_VERSIONS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.tier}. {m.shortName}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              aria-label={firebaseUser ? userProfile?.nickname || 'Профиль' : 'Регистрация'}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 shadow-xs transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0 dark:border-slate-800 dark:bg-[#161B22] dark:text-slate-200 dark:hover:border-slate-700 dark:hover:bg-slate-800"
            >
              {firebaseUser ? (
                <span
                  aria-hidden="true"
                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-900 text-[10px] font-semibold text-white dark:bg-blue-600"
                >
                  {(userProfile?.nickname || firebaseUser.displayName || 'B')
                    .trim()
                    .charAt(0)
                    .toUpperCase()}
                </span>
              ) : (
                <User className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
              )}
              <span className="hidden max-w-[116px] truncate sm:inline">
                {firebaseUser
                  ? userProfile?.nickname || 'Профиль'
                  : 'Регистрация'}
              </span>
            </button>

            {activeConversation && activeConversation.messages.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => exportConversationToMarkdown(activeConversation)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 whitespace-nowrap shrink-0 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Экспорт</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteConversation(activeConversation.id)}
                  aria-label="Удалить текущий диалог"
                  title="Удалить диалог"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-red-50 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 dark:text-slate-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </>
            )}
          </div>
        </header>

        {/* Scrollable message thread / welcome state */}
        <div
          ref={scrollContainerRef}
          onScroll={handleScroll}
          className={`custom-scroll overscroll-contain relative flex-1 overflow-y-auto px-3.5 sm:px-5 lg:px-6 ${
            !activeConversation || activeConversation.messages.length === 0
              ? 'welcome-canvas'
              : ''
          }`}
        >
          {!activeConversation || activeConversation.messages.length === 0 ? (
            <div className="mx-auto flex min-h-full max-w-[860px] flex-col justify-center py-6 sm:py-8 lg:py-10">
              <div className="mb-7">
                <div className="mb-4 flex items-center gap-3">
                  <BrandMark className="h-11 w-11 shrink-0" />
                  <div className="min-w-0">
                    <div className="font-display text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Bestie AI
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600 dark:text-slate-400">
                      <span className="font-medium text-slate-900 dark:text-slate-100">
                        {currentModel.shortName}
                      </span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                        ·
                      </span>
                      <span className="tabular-nums">
                        Уровень {currentModel.tier} из 12
                      </span>
                      <span aria-hidden="true" className="hidden text-slate-300 sm:inline dark:text-slate-600">
                        ·
                      </span>
                      <span className="hidden sm:inline">
                        {currentModel.description.replace(/^Уровень \d+ · /, '')}
                      </span>
                    </div>
                  </div>
                </div>
                <h1 className="font-display text-[clamp(1.85rem,3.2vw,2.55rem)] font-bold leading-[1.12] tracking-tight text-slate-900 [text-wrap:balance] dark:text-slate-100">
                  {currentPersona.greetingTitle}
                </h1>
                <p className="mt-2.5 max-w-[62ch] text-[15px] leading-relaxed text-slate-600 dark:text-slate-400">
                  Выберите уровень модели и режим работы. Более высокие уровни подключают углублённый анализ, более строгую проверку кода и расширенный контекст.
                </p>
              </div>

              {providerStatus && !providerStatus.configured && (
                <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50/85 px-4 py-3 text-sm leading-relaxed text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                  <p className="font-medium">Подключите сервер модели</p>
                  <p className="mt-1 text-[13px] text-amber-800 dark:text-amber-300/90">
                    Задайте в настройках сервера{' '}
                    <code className="rounded bg-amber-100 px-1 py-0.5 text-[12px] dark:bg-amber-900/50">
                      LLM_API_BASE_URL
                    </code>
                    ,{' '}
                    <code className="rounded bg-amber-100 px-1 py-0.5 text-[12px] dark:bg-amber-900/50">
                      LLM_MODEL
                    </code>{' '}
                    и{' '}
                    <code className="rounded bg-amber-100 px-1 py-0.5 text-[12px] dark:bg-amber-900/50">
                      LLM_API_KEY
                    </code>{' '}
                    либо стандартный ключ сервера в Settings &gt; Secrets.
                  </p>
                </div>
              )}

              {/* 3-group 12 ascending Bestie AI models selector */}
              <div className="mb-7 space-y-4">
                {MODEL_GROUPS.map((group) => {
                  const groupModels = MODEL_VERSIONS.filter(
                    (m) => m.tier >= group.min && m.tier <= group.max
                  );
                  return (
                    <div key={group.label}>
                      <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        {group.label}
                      </div>
                      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
                        {groupModels.map((m) => {
                          const selected = m.id === currentModelVersion;
                          const widthClass = TIER_BAR_WIDTH[m.tier] ?? 'w-full';
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => handleChangeModelVersion(m.id)}
                              aria-pressed={selected}
                              className={`flex min-w-0 flex-col items-start rounded-xl border px-2.5 py-2 text-left transition-all sm:px-3 sm:py-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                                selected
                                  ? 'border-blue-600 bg-blue-50/80 shadow-xs dark:border-blue-500 dark:bg-blue-950/35'
                                  : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/80 dark:border-slate-800 dark:bg-[#12161D] dark:hover:border-slate-700 dark:hover:bg-[#161B22]'
                              }`}
                            >
                              <div className="flex w-full items-baseline justify-between gap-2">
                                <span className="truncate font-display text-[13px] font-semibold text-slate-900 dark:text-slate-100">
                                  {m.shortName}
                                </span>
                                <span
                                  className={`shrink-0 text-[11px] font-medium tabular-nums ${
                                    selected
                                      ? 'text-blue-700 dark:text-blue-400'
                                      : 'text-slate-500 dark:text-slate-400'
                                  }`}
                                >
                                  Ур. {m.tier}
                                </span>
                              </div>
                              <span className="mt-0.5 line-clamp-1 text-[11px] text-slate-600 dark:text-slate-400">
                                {m.description.replace(/^Уровень \d+ · /, '')}
                              </span>
                              <div
                                aria-hidden="true"
                                className="mt-2.5 h-[3px] w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
                              >
                                <div
                                  className={`h-full rounded-full transition-all ${widthClass} ${
                                    selected
                                      ? 'bg-blue-600 dark:bg-blue-500'
                                      : 'bg-slate-300 dark:bg-slate-600'
                                  }`}
                                />
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Interactive persona mode segmented control */}
              <div className="custom-scroll mb-3.5 flex max-w-full flex-nowrap items-center gap-1 self-start overflow-x-auto rounded-xl border border-slate-200/80 bg-slate-100/90 p-1 sm:flex-wrap dark:border-slate-800 dark:bg-[#161B22]">
                {PERSONAS.map((p) => {
                  const selected = p.id === currentPersonaId;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleChangePersona(p.id)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                        selected
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-[#21262D] dark:text-slate-100'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                      }`}
                    >
                      {p.name}
                    </button>
                  );
                })}
              </div>

              {/* Starter prompts grid */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {currentPersona.suggestions.map((suggestion) => (
                  <button
                    key={suggestion.title}
                    type="button"
                    onClick={() => sendMessage(suggestion.prompt)}
                    className="group flex flex-col items-start rounded-xl border border-slate-200 bg-white p-4 text-left transition-all hover:border-blue-600/40 hover:bg-slate-50/70 hover:shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-800 dark:bg-[#12161D] dark:hover:border-blue-500/40 dark:hover:bg-[#161B22]"
                  >
                    <span className="font-display text-sm font-semibold text-slate-900 transition-colors group-hover:text-blue-700 dark:text-slate-100 dark:group-hover:text-blue-400">
                      {suggestion.title}
                    </span>
                    <span className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-slate-600 dark:text-slate-400">
                      {suggestion.prompt}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-[780px] space-y-7 py-7">
              {activeConversation.messages.map((msg) => (
                <MessageItem
                  key={msg.id}
                  message={msg}
                  isStreaming={isStreaming && msg.id === streamingMessageId}
                  isLastAssistant={msg.id === lastAssistantId}
                  onRegenerate={
                    msg.id === lastAssistantId && !isStreaming
                      ? handleRegenerate
                      : undefined
                  }
                  onRunHtml={handleRunHtml}
                />
              ))}
            </div>
          )}
        </div>

        {/* Scroll-to-bottom floating affordance */}
        {showScrollBottom && (
          <button
            type="button"
            onClick={() => {
              autoScrollRef.current = true;
              scrollToBottom('smooth');
            }}
            aria-label="Прокрутить вниз"
            className="absolute bottom-[142px] right-4 z-20 flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-sm transition-colors hover:bg-slate-50 hover:text-slate-900 sm:bottom-[136px] sm:right-6 dark:border-slate-700 dark:bg-[#161B22] dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <ArrowDown className="h-4 w-4" />
          </button>
        )}

        <ChatComposer
          value={input}
          onChange={setInput}
          attachments={attachments}
          onAttachmentsChange={setAttachments}
          isStreaming={isStreaming}
          onSend={() => sendMessage()}
          onStop={handleStop}
          onRunHtml={handleRunHtml}
        />
      </main>

      {/* Isolated HTML Preview split pane */}
      {htmlPreview && (
        <HtmlPreviewPanel
          title={htmlPreview.title}
          initialCode={htmlPreview.code}
          onClose={() => setHtmlPreview(null)}
        />
      )}

      {/* Bestie Sign-In & Registration modal */}
      <AuthModal
        isOpen={authModalOpen}
        firebaseUser={firebaseUser}
        profile={userProfile}
        isSigningIn={isSigningIn}
        authError={authError}
        mustCompleteRegistration={mustCompleteRegistration}
        onClose={() => setAuthModalOpen(false)}
        onSignInGoogle={() => void handleSignInGoogle()}
        onSignOut={() => void handleSignOut()}
        onSaveProfile={handleSaveProfile}
      />
    </div>
  );
}
