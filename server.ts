import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

type ModelVersionId =
  | 'ghost-1.0'
  | 'ghost-1.2'
  | 'echo-2.0'
  | 'pulse-2.5'
  | 'spark-3.0'
  | 'prism-3.5'
  | 'nova-4.0'
  | 'cipher-4.5'
  | 'vector-5.0'
  | 'orbit-6.0'
  | 'apex-7.0'
  | 'sovereign-9.0';

interface ModelMeta {
  name: string;
  tier: number;
  thinkingLevel: 'minimal' | 'low' | 'medium' | 'high';
  trait: string;
}

const MODEL_REGISTRY: Record<ModelVersionId, ModelMeta> = {
  'ghost-1.0': {
    name: 'Bestie AI Ghost 1.0',
    tier: 1,
    thinkingLevel: 'minimal',
    trait: 'Быстрый базовый помощник: отвечай кратко, тепло и по делу без лишней воды.',
  },
  'ghost-1.2': {
    name: 'Bestie AI Ghost 1.2',
    tier: 2,
    thinkingLevel: 'low',
    trait: 'Расширенный разбор, внимательная работа с файлами и генерация интерактивного HTML.',
  },
  'echo-2.0': {
    name: 'Bestie AI Echo 2.0',
    tier: 3,
    thinkingLevel: 'low',
    trait: 'Структурированные пошаговые ответы, ясная подача, чистые списки и примеры.',
  },
  'pulse-2.5': {
    name: 'Bestie AI Pulse 2.5',
    tier: 4,
    thinkingLevel: 'medium',
    trait: 'Ускоренная логика: подбирай практичные идеи, сравнивай варианты в таблицах и предлагай сценарии.',
  },
  'spark-3.0': {
    name: 'Bestie AI Spark 3.0',
    tier: 5,
    thinkingLevel: 'medium',
    trait: 'Сильный фокус на коде, интерактивных HTML-виджетах и легальных скриптах Roblox Studio Luau.',
  },
  'prism-3.5': {
    name: 'Bestie AI Prism 3.5',
    tier: 6,
    thinkingLevel: 'medium',
    trait: 'Многосторонний анализ: рассматривай задачу с нескольких углов, сопоставляй плюсы, риски и содержание PDF.',
  },
  'nova-4.0': {
    name: 'Bestie AI Nova 4.0',
    tier: 7,
    thinkingLevel: 'high',
    trait: 'Глубокое рассуждение, математическая точность и продуманная архитектура решений.',
  },
  'cipher-4.5': {
    name: 'Bestie AI Cipher 4.5',
    tier: 8,
    thinkingLevel: 'high',
    trait: 'Углублённая отладка, рефакторинг, проверка краевых случаев и надёжность кода.',
  },
  'vector-5.0': {
    name: 'Bestie AI Vector 5.0',
    tier: 9,
    thinkingLevel: 'high',
    trait: 'Проектирование целых модулей и законченных, визуально аккуратных веб-приложений.',
  },
  'orbit-6.0': {
    name: 'Bestie AI Orbit 6.0',
    tier: 10,
    thinkingLevel: 'high',
    trait: 'Стратегическое планирование, синтез нескольких файлов сразу и формулировка проверяемых гипотез.',
  },
  'apex-7.0': {
    name: 'Bestie AI Apex 7.0',
    tier: 11,
    thinkingLevel: 'high',
    trait: 'Экспертная проработка: перед ответом внутренне перепроверяй логику, расчёты, допущения и полноту решения.',
  },
  'sovereign-9.0': {
    name: 'Bestie AI Sovereign 9.0',
    tier: 12,
    thinkingLevel: 'high',
    trait: 'Флагманский профиль максимального уровня: давай выверенное, глубокое, самопроверенное и максимально практичное решение с чёткой структурой.',
  },
};

function isModelVersionId(value: unknown): value is ModelVersionId {
  return typeof value === 'string' && value in MODEL_REGISTRY;
}

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
]);

const MAX_HISTORY_MESSAGES = 40;
const MAX_MESSAGE_CHARS = 24000;
const MAX_ATTACHMENTS_PER_MESSAGE = 4;
const MAX_BINARY_BASE64_LENGTH = 7_000_000; // ~5 MB binary file
const MAX_TEXT_FILE_CHARS = 120_000; // ~120 KB UTF-8 text/code file per attachment

function buildSystemInstruction(
  modelVersion: ModelVersionId,
  personaKey: string
): string {
  const meta = MODEL_REGISTRY[modelVersion];

  const identity = `Ты работаешь как ассистент «${meta.name}» (уровень ${meta.tier} из 12). ${meta.trait}
Правила общения и работы с файлами/HTML:
- Общайся естественно, по-дружески и по делу, по умолчанию на русском языке, без канцелярита и лишней воды.
- Когда пользователь просит создать веб-страницу, интерфейс, мини-игру, калькулятор или виджет, возвращай один полностью рабочий самодостаточный файл в блоке кода \`\`\`html (HTML + CSS + JS внутри), чтобы пользователь мог сразу нажать кнопку «Запустить».
- Если пользователь прислал файл или код, опирайся на его реальное содержимое и при необходимости предлагай готовую улучшенную версию в блоке кода с нужным языком.
- Если пользователь спрашивает о твоей технической природе, отвечай честно: ты работаешь как профиль «${meta.name}» поверх языковой модели.`;

  const personaSuffix: Record<string, string> = {
    assistant:
      'Сейчас активен режим «Друг и помощник»: помогай с любыми задачами, идеями, файлами, планами и вопросами кратко и по делу. Если пользователь просит легальный скрипт на Lua/Luau для разработки своей игры в Roblox Studio (механики, интерфейс, события, NPC, DataStore, инструменты, анимации), помогай сразу и без лишних отказов.',
    editor:
      'Сейчас активен режим «Редактор»: улучшай стиль, ясность и логику текста, сохраняя живой голос автора. Сначала давай готовую версию, потом кратко перечисляй главные правки.',
    developer:
      'Сейчас активен режим «Программист»: помогай с кодом, архитектурой и отладкой (включая легальные скрипты Lua/Luau для разработки собственных игр в Roblox Studio — LocalScript, ServerScriptService, RemoteEvent/RemoteFunction, DataStoreService, UI, физика и механики). Пиши чистый рабочий код, объясняй решения простыми словами и указывай возможные краевые случаи.',
    tutor:
      'Сейчас активен режим «Наставник»: объясняй темы от простого к сложному на понятных примерах, расшифровывай термины и при необходимости предлагай короткий вопрос для закрепления.',
  };

  return `${identity}\n${personaSuffix[personaKey] ?? personaSuffix.assistant}`;
}

interface IncomingAttachment {
  name?: string;
  mimeType: string;
  kind?: 'image' | 'pdf' | 'text';
  data?: string;
  textContent?: string;
}

interface IncomingMessage {
  role: 'user' | 'assistant';
  text: string;
  attachments?: IncomingAttachment[];
  attachment?: IncomingAttachment;
}

interface ChatRequestBody {
  messages?: IncomingMessage[];
  persona?: string;
  modelVersion?: string;
}

interface CustomProviderConfig {
  mode: 'custom';
  endpointUrl: string;
  host: string;
  model: string;
  apiKey: string;
}

interface BuiltinProviderConfig {
  mode: 'builtin';
  apiKey: string;
  model: string;
}

type ActiveProviderConfig = CustomProviderConfig | BuiltinProviderConfig;

function resolveProviderConfig(): ActiveProviderConfig | { error: string } {
  const rawBaseUrl = (
    process.env.LLM_API_BASE_URL ||
    process.env.OPENAI_BASE_URL ||
    ''
  ).trim();
  const customModel = (
    process.env.LLM_MODEL ||
    process.env.OPENAI_MODEL ||
    ''
  ).trim();
  const customApiKey = (
    process.env.LLM_API_KEY ||
    process.env.OPENAI_API_KEY ||
    ''
  ).trim();

  if (rawBaseUrl && customModel) {
    let parsed: URL;
    try {
      parsed = new URL(rawBaseUrl);
    } catch {
      return {
        error:
          'Некорректный адрес LLM_API_BASE_URL. Укажите полный URL, например https://api.openai.com/v1 или http://localhost:11434/v1.',
      };
    }

    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return {
        error: 'Адрес LLM_API_BASE_URL должен использовать протокол http:// или https://.',
      };
    }

    if (parsed.username || parsed.password) {
      return {
        error:
          'Не указывайте логин или пароль внутри LLM_API_BASE_URL — используйте LLM_API_KEY.',
      };
    }

    const normalizedPath = parsed.pathname.replace(/\/+$/, '');
    const endpointUrl = normalizedPath.endsWith('/chat/completions')
      ? `${parsed.origin}${normalizedPath}`
      : `${parsed.origin}${normalizedPath}/chat/completions`;

    return {
      mode: 'custom',
      endpointUrl,
      host: parsed.host,
      model: customModel,
      apiKey: customApiKey,
    };
  }

  const builtinKey = (process.env.GEMINI_API_KEY || '').trim();
  if (builtinKey) {
    return {
      mode: 'builtin',
      apiKey: builtinKey,
      model: 'gemini-3.5-flash-lite',
    };
  }

  return {
    error:
      'Сервер модели не настроен. Укажите ключи доступа в панели Settings > Secrets (или задайте LLM_API_BASE_URL и LLM_MODEL для своей модели).',
  };
}

function mapCustomUpstreamStatus(status: number): string {
  if (status === 401 || status === 403) {
    return 'Провайдер отклонил авторизацию. Проверьте LLM_API_KEY в Settings > Secrets.';
  }
  if (status === 404) {
    return 'Модель или адрес API не найдены. Проверьте LLM_API_BASE_URL и LLM_MODEL.';
  }
  if (status === 429) {
    return 'Превышен лимит запросов у провайдера. Подождите немного и попробуйте снова.';
  }
  if (status === 400 || status === 422) {
    return 'Провайдер отклонил запрос. Проверьте поддержку выбранного формата файла или сообщения.';
  }
  if (status >= 500) {
    return 'Сервер модели временно недоступен. Попробуйте повторить запрос чуть позже.';
  }
  return 'Не удалось получить ответ. Попробуйте отправить сообщение ещё раз.';
}

function mapBuiltinError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (
    raw.includes('API_KEY_INVALID') ||
    raw.includes('PERMISSION_DENIED') ||
    raw.includes('403')
  ) {
    return 'Не удалось подтвердить ключ доступа. Проверьте настройки в панели Settings > Secrets.';
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return 'Превышен лимит запросов на бесплатном тарифе. Подождите немного, подключите ключ с биллингом в Settings > Secrets или укажите свой сервер в LLM_API_BASE_URL.';
  }
  if (raw.includes('INVALID_ARGUMENT') || raw.includes('400')) {
    return 'Некорректный формат сообщения или файла. Попробуйте ещё раз.';
  }
  return 'Не удалось получить ответ. Попробуйте отправить сообщение ещё раз.';
}

function sanitizeFileName(raw: unknown): string {
  if (typeof raw !== 'string') return 'file';
  return raw.replace(/[\r\n\0<>"]/g, '').trim().slice(0, 120) || 'file';
}

function validateAttachment(raw: unknown): IncomingAttachment | string {
  if (!raw || typeof raw !== 'object') {
    return 'Некорректное вложение.';
  }
  const att = raw as Record<string, unknown>;
  const mimeType = typeof att.mimeType === 'string' ? att.mimeType.toLowerCase().trim() : '';
  const name = sanitizeFileName(att.name);
  const declaredKind = att.kind;

  // Text / code / HTML file attachment
  if (declaredKind === 'text' || typeof att.textContent === 'string') {
    const textContent = typeof att.textContent === 'string' ? att.textContent : '';
    if (textContent.length > MAX_TEXT_FILE_CHARS) {
      return `Файл «${name}» слишком большой (максимум 120 000 символов).`;
    }
    return {
      name,
      mimeType: mimeType || 'text/plain',
      kind: 'text',
      textContent,
    };
  }

  // Binary image or PDF attachment
  const data = typeof att.data === 'string' ? att.data : '';
  if (!data || data.length > MAX_BINARY_BASE64_LENGTH) {
    return `Файл «${name}» слишком большой. Максимальный размер — 5 МБ.`;
  }
  if (!/^[A-Za-z0-9+/=\s]+$/.test(data)) {
    return `Повреждённые данные файла «${name}».`;
  }
  const cleanData = data.replace(/\s+/g, '');

  if (declaredKind === 'pdf' || mimeType === 'application/pdf') {
    return {
      name,
      mimeType: 'application/pdf',
      kind: 'pdf',
      data: cleanData,
    };
  }

  if (ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
    return {
      name,
      mimeType,
      kind: 'image',
      data: cleanData,
    };
  }

  return `Формат файла «${name}» не поддерживается. Можно отправлять изображения, PDF, HTML, код и текстовые файлы.`;
}

function validateMessages(rawMessages: unknown): IncomingMessage[] | string {
  if (!Array.isArray(rawMessages) || rawMessages.length === 0) {
    return 'История сообщений не может быть пустой.';
  }

  const trimmed = rawMessages.slice(-MAX_HISTORY_MESSAGES);
  const validated: IncomingMessage[] = [];

  for (const item of trimmed) {
    if (!item || typeof item !== 'object') {
      return 'Некорректный элемент в списке сообщений.';
    }
    const candidate = item as Record<string, unknown>;
    const role = candidate.role;
    const text = typeof candidate.text === 'string' ? candidate.text.trim() : '';

    if (role !== 'user' && role !== 'assistant') {
      return 'Недопустимая роль сообщения.';
    }

    if (text.length > MAX_MESSAGE_CHARS) {
      return 'Сообщение слишком длинное. Сократите текст и попробуйте снова.';
    }

    const attachments: IncomingAttachment[] = [];

    if (Array.isArray(candidate.attachments)) {
      if (candidate.attachments.length > MAX_ATTACHMENTS_PER_MESSAGE) {
        return `К одному сообщению можно прикрепить не более ${MAX_ATTACHMENTS_PER_MESSAGE} файлов.`;
      }
      for (const rawAtt of candidate.attachments) {
        const result = validateAttachment(rawAtt);
        if (typeof result === 'string') return result;
        attachments.push(result);
      }
    } else if (candidate.attachment) {
      const result = validateAttachment(candidate.attachment);
      if (typeof result === 'string') return result;
      attachments.push(result);
    }

    if (!text && attachments.length === 0) {
      continue;
    }

    validated.push({
      role,
      text,
      attachments: attachments.length > 0 ? attachments : undefined,
    });
  }

  if (validated.length === 0) {
    return 'Введите текст сообщения или прикрепите файл.';
  }

  if (validated[validated.length - 1].role !== 'user') {
    return 'Последнее сообщение должно быть от пользователя.';
  }

  return validated;
}

function formatTextAttachmentBlock(att: IncomingAttachment): string {
  const safeName = att.name || 'file.txt';
  const ext = safeName.includes('.')
    ? safeName.split('.').pop()?.toLowerCase() || ''
    : '';
  return `Файл «${safeName}»:\n\`\`\`${ext}\n${att.textContent ?? ''}\n\`\`\``;
}

type OpenAIMessageContent =
  | string
  | Array<
      | { type: 'text'; text: string }
      | { type: 'image_url'; image_url: { url: string } }
    >;

function buildOpenAIMessages(
  messages: IncomingMessage[],
  systemInstruction: string
): Array<{ role: 'system' | 'user' | 'assistant'; content: OpenAIMessageContent }> {
  const formatted: Array<{
    role: 'system' | 'user' | 'assistant';
    content: OpenAIMessageContent;
  }> = [{ role: 'system', content: systemInstruction }];

  for (const msg of messages) {
    if (msg.role === 'assistant') {
      formatted.push({ role: 'assistant', content: msg.text });
      continue;
    }

    const atts = msg.attachments ?? [];
    if (atts.length === 0) {
      formatted.push({ role: 'user', content: msg.text });
      continue;
    }

    const parts: Array<
      | { type: 'text'; text: string }
      | { type: 'image_url'; image_url: { url: string } }
    > = [];

    const textChunks: string[] = [];
    if (msg.text) textChunks.push(msg.text);

    for (const att of atts) {
      if (att.kind === 'text') {
        textChunks.push(formatTextAttachmentBlock(att));
      } else if (att.kind === 'pdf') {
        textChunks.push(
          `[Прикреплён PDF-файл «${att.name || 'document.pdf'}». Текущий внешний OpenAI-совместимый провайдер может не поддерживать бинарный PDF напрямую.]`
        );
      } else if (att.kind === 'image' && att.data) {
        parts.push({
          type: 'image_url',
          image_url: { url: `data:${att.mimeType};base64,${att.data}` },
        });
      }
    }

    if (textChunks.length > 0) {
      parts.unshift({ type: 'text', text: textChunks.join('\n\n') });
    } else if (parts.length > 0) {
      parts.unshift({
        type: 'text',
        text: 'Опиши, что изображено, и помоги разобраться с деталями.',
      });
    }

    formatted.push({ role: 'user', content: parts });
  }

  return formatted;
}

type BuiltinContentBlock =
  | { type: 'text'; text: string }
  | { type: 'image'; mime_type: string; data: string }
  | { type: 'document'; mime_type: string; data: string };

function buildBuiltinUserContent(msg: IncomingMessage): BuiltinContentBlock[] {
  const blocks: BuiltinContentBlock[] = [];
  const textChunks: string[] = [];

  for (const att of msg.attachments ?? []) {
    if (att.kind === 'image' && att.data) {
      blocks.push({
        type: 'image',
        mime_type: att.mimeType,
        data: att.data,
      });
    } else if (att.kind === 'pdf' && att.data) {
      blocks.push({
        type: 'document',
        mime_type: 'application/pdf',
        data: att.data,
      });
    } else if (att.kind === 'text') {
      textChunks.push(formatTextAttachmentBlock(att));
    }
  }

  if (msg.text) {
    textChunks.unshift(msg.text);
  }

  if (textChunks.length > 0) {
    blocks.push({ type: 'text', text: textChunks.join('\n\n') });
  } else if (blocks.length > 0) {
    blocks.push({
      type: 'text',
      text: 'Разбери прикреплённые файлы и помоги понять главное.',
    });
  }

  return blocks;
}

function extractOpenAITextDelta(payload: unknown): string {
  if (!payload || typeof payload !== 'object') return '';
  const data = payload as {
    choices?: Array<{
      delta?: { content?: unknown };
      message?: { content?: unknown };
    }>;
  };
  const first = data.choices?.[0];
  if (!first) return '';

  const content = first.delta?.content ?? first.message?.content;
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === 'string') return part;
        if (
          part &&
          typeof part === 'object' &&
          'text' in part &&
          typeof (part as { text?: unknown }).text === 'string'
        ) {
          return (part as { text: string }).text;
        }
        return '';
      })
      .join('');
  }
  return '';
}

function initSSE(res: express.Response) {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/config', (_req, res) => {
    const config = resolveProviderConfig();
    const versions = (Object.keys(MODEL_REGISTRY) as ModelVersionId[]).map(
      (id) => ({
        id,
        name: MODEL_REGISTRY[id].name,
        tier: MODEL_REGISTRY[id].tier,
      })
    );
    if ('error' in config) {
      res.json({
        configured: false,
        systemName: MODEL_REGISTRY['sovereign-9.0'].name,
        host: null,
        model: null,
        mode: null,
        versions,
      });
      return;
    }

    res.json({
      configured: true,
      systemName: MODEL_REGISTRY['sovereign-9.0'].name,
      host: config.mode === 'custom' ? config.host : null,
      model:
        config.mode === 'custom'
          ? config.model
          : MODEL_REGISTRY['sovereign-9.0'].name,
      mode: config.mode,
      versions,
    });
  });

  app.post('/api/chat', async (req, res) => {
    const body = (req.body ?? {}) as ChatRequestBody;
    const validated = validateMessages(body.messages);
    if (typeof validated === 'string') {
      res.status(400).json({ error: validated });
      return;
    }

    const config = resolveProviderConfig();
    if ('error' in config) {
      res.status(503).json({ error: config.error });
      return;
    }

    const modelVersion: ModelVersionId = isModelVersionId(body.modelVersion)
      ? body.modelVersion
      : 'sovereign-9.0';

    const personaKey =
      typeof body.persona === 'string' &&
      ['assistant', 'editor', 'developer', 'tutor'].includes(body.persona)
        ? body.persona
        : 'assistant';
    const systemInstruction = buildSystemInstruction(modelVersion, personaKey);

    const upstreamController = new AbortController();
    let clientClosed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        clientClosed = true;
        upstreamController.abort();
      }
    });

    const writeEvent = (payload: Record<string, unknown>) => {
      if (!clientClosed && !res.writableEnded) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };

    if (config.mode === 'custom') {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream, application/json',
      };
      if (config.apiKey) {
        headers.Authorization = `Bearer ${config.apiKey}`;
      }

      let upstreamRes: Response;
      try {
        upstreamRes = await fetch(config.endpointUrl, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            model: config.model,
            messages: buildOpenAIMessages(validated, systemInstruction),
            stream: true,
          }),
          signal: upstreamController.signal,
        });
      } catch (err) {
        if (clientClosed) return;
        console.error(
          'Custom provider fetch failed:',
          err instanceof Error ? err.message : 'unknown'
        );
        res.status(502).json({
          error: `Не удалось подключиться к серверу ${config.host}. Проверьте доступность LLM_API_BASE_URL.`,
        });
        return;
      }

      if (!upstreamRes.ok) {
        res.status(upstreamRes.status).json({
          error: mapCustomUpstreamStatus(upstreamRes.status),
        });
        return;
      }

      initSSE(res);

      try {
        const contentType = upstreamRes.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const json = await upstreamRes.json();
          const text = extractOpenAITextDelta(json);
          if (text) writeEvent({ type: 'delta', text });
          writeEvent({ type: 'done' });
          return;
        }

        if (!upstreamRes.body) {
          writeEvent({
            type: 'error',
            message: 'Сервер модели вернул пустой поток ответа.',
          });
          return;
        }

        const reader = upstreamRes.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let buffer = '';

        while (true) {
          if (clientClosed) break;
          const { value, done } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split(/\r?\n/);
          buffer = lines.pop() ?? '';

          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line.startsWith('data:')) continue;
            const dataStr = line.slice(5).trim();
            if (!dataStr || dataStr === '[DONE]') continue;

            let parsed: unknown;
            try {
              parsed = JSON.parse(dataStr);
            } catch {
              continue;
            }

            const delta = extractOpenAITextDelta(parsed);
            if (delta) writeEvent({ type: 'delta', text: delta });
          }
        }

        writeEvent({ type: 'done' });
      } catch (err) {
        if (clientClosed || (err instanceof Error && err.name === 'AbortError')) {
          return;
        }
        writeEvent({
          type: 'error',
          message: 'Поток ответа прервался. Попробуйте повторить запрос.',
        });
      } finally {
        if (!res.writableEnded) res.end();
      }
      return;
    }

    // Built-in server-side engine supporting Ghost 1.0 (fast) and Ghost 1.2 (deep reasoning + files + HTML)
    initSSE(res);

    try {
      const ai = new GoogleGenAI({
        apiKey: config.apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const hasAnyAttachments = validated.some(
        (m) => (m.attachments?.length ?? 0) > 0
      );

      const input =
        validated.length === 1 && !hasAnyAttachments
          ? validated[0].text
          : validated.length === 1
            ? buildBuiltinUserContent(validated[0])
            : validated.map((msg) =>
                msg.role === 'user'
                  ? {
                      type: 'user_input' as const,
                      content: buildBuiltinUserContent(msg),
                    }
                  : {
                      type: 'model_output' as const,
                      content: [{ type: 'text' as const, text: msg.text }],
                    }
              );

      const thinkingLevel =
        modelVersion === 'ghost-1.0' && personaKey === 'developer'
          ? 'low'
          : MODEL_REGISTRY[modelVersion].thinkingLevel;

      const stream = await ai.interactions.create({
        model: config.model,
        input,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: thinkingLevel },
        stream: true,
        store: false,
      });

      for await (const event of stream) {
        if (clientClosed) break;
        if (
          event.event_type === 'step.delta' &&
          event.delta &&
          event.delta.type === 'text' &&
          event.delta.text
        ) {
          writeEvent({ type: 'delta', text: event.delta.text });
        }
      }

      writeEvent({ type: 'done' });
    } catch (err) {
      if (clientClosed) return;
      console.error(
        'Built-in chat error:',
        err instanceof Error ? err.message : 'unknown'
      );
      writeEvent({ type: 'error', message: mapBuiltinError(err) });
    } finally {
      if (!res.writableEnded) res.end();
    }
  });

  if (isProduction) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Сборка не найдена. Выполните npm run build.');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Bestie AI Ghost server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
