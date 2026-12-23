import type { Conversation } from '../types/chat';
import { getModelVersion } from './models';

const STORAGE_KEY = 'beseda_conversations_v1';
const THEME_KEY = 'beseda_theme';

export function loadConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is Conversation =>
          Boolean(item) &&
          typeof item.id === 'string' &&
          typeof item.title === 'string' &&
          Array.isArray(item.messages)
      )
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  } catch {
    return [];
  }
}

export function saveConversations(conversations: Conversation[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations));
  } catch {
    // If localStorage quota is exceeded (e.g. large images/PDFs), strip binary dataUrl while keeping text/HTML files
    try {
      const compact = conversations.map((conv) => ({
        ...conv,
        messages: conv.messages.map((msg) => ({
          ...msg,
          attachment: undefined,
          attachments: msg.attachments?.map((att) =>
            att.kind === 'text' ? att : { ...att, dataUrl: undefined }
          ),
        })),
      }));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
    } catch {
      // Silently ignore if storage is completely unavailable
    }
  }
}

export type ThemeMode = 'light' | 'dark';

export function getInitialTheme(): ThemeMode {
  if (typeof document !== 'undefined') {
    return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
  }
  return 'light';
}

export function applyTheme(theme: ThemeMode): void {
  if (typeof document === 'undefined') return;
  if (theme === 'dark') {
    document.documentElement.classList.add('dark');
  } else {
    document.documentElement.classList.remove('dark');
  }
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore storage errors
  }
}

export function createTitleFromText(text: string): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'Новый диалог';
  return cleaned.length > 48 ? `${cleaned.slice(0, 48).trim()}…` : cleaned;
}

export function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export interface GroupedConversations {
  label: string;
  items: Conversation[];
}

export function groupConversationsByDate(
  conversations: Conversation[]
): GroupedConversations[] {
  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  ).getTime();
  const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;
  const startOfLast7Days = startOfToday - 6 * 24 * 60 * 60 * 1000;

  const today: Conversation[] = [];
  const yesterday: Conversation[] = [];
  const last7: Conversation[] = [];
  const earlier: Conversation[] = [];

  for (const conv of conversations) {
    const ts = conv.updatedAt || conv.createdAt;
    if (ts >= startOfToday) {
      today.push(conv);
    } else if (ts >= startOfYesterday) {
      yesterday.push(conv);
    } else if (ts >= startOfLast7Days) {
      last7.push(conv);
    } else {
      earlier.push(conv);
    }
  }

  const groups: GroupedConversations[] = [];
  if (today.length > 0) groups.push({ label: 'Сегодня', items: today });
  if (yesterday.length > 0) groups.push({ label: 'Вчера', items: yesterday });
  if (last7.length > 0) groups.push({ label: 'Последние 7 дней', items: last7 });
  if (earlier.length > 0) groups.push({ label: 'Ранее', items: earlier });
  return groups;
}

export function exportConversationToMarkdown(conversation: Conversation): void {
  const lines: string[] = [
    `# ${conversation.title}`,
    '',
    `Дата: ${new Date(conversation.createdAt).toLocaleString('ru-RU')}`,
    '',
    '---',
    '',
  ];

  for (const msg of conversation.messages) {
    const author =
      msg.role === 'user' ? 'Вы' : getModelVersion(msg.modelVersion).name;
    const time = formatTime(msg.createdAt);
    lines.push(`**${author}** · ${time}`);
    lines.push('');
    if (msg.attachments && msg.attachments.length > 0) {
      for (const att of msg.attachments) {
        lines.push(`_[Вложен файл: ${att.name}]_`);
      }
      lines.push('');
    } else if (msg.attachment) {
      lines.push(`_[Вложено изображение: ${msg.attachment.name}]_`);
      lines.push('');
    }
    lines.push(msg.text || (msg.error ? `Ошибка: ${msg.error}` : ''));
    lines.push('');
    lines.push('---');
    lines.push('');
  }

  const blob = new Blob([lines.join('\n')], {
    type: 'text/markdown;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeName = conversation.title
    .toLowerCase()
    .replace(/[^a-zа-яё0-9]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50);
  link.href = url;
  link.download = `${safeName || 'beseda'}.md`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
