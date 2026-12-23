import type { AttachmentKind, DraftAttachment } from '../types/chat';

export const MAX_ATTACHMENTS = 4;
export const MAX_BINARY_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_TEXT_BYTES = 120 * 1024; // 120 KB

export const IMAGE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
]);

const TEXT_EXTENSIONS = new Set([
  'txt',
  'md',
  'markdown',
  'html',
  'htm',
  'css',
  'scss',
  'js',
  'mjs',
  'cjs',
  'jsx',
  'ts',
  'tsx',
  'json',
  'csv',
  'tsv',
  'xml',
  'svg',
  'py',
  'sql',
  'yaml',
  'yml',
  'toml',
  'ini',
  'env',
  'sh',
  'bat',
  'ps1',
  'log',
  'c',
  'cpp',
  'h',
  'java',
  'kt',
  'go',
  'rs',
  'php',
  'rb',
  'lua',
  'luau',
  'vue',
  'svelte',
]);

export const FILE_INPUT_ACCEPT = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'application/pdf',
  '.txt',
  '.md',
  '.html',
  '.htm',
  '.css',
  '.js',
  '.jsx',
  '.ts',
  '.tsx',
  '.json',
  '.csv',
  '.xml',
  '.svg',
  '.py',
  '.sql',
  '.yaml',
  '.yml',
  '.sh',
  '.log',
  '.c',
  '.cpp',
  '.java',
  '.go',
  '.rs',
  '.php',
  '.lua',
  '.luau',
].join(',');

export function getExtension(filename: string): string {
  const parts = filename.toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

export function isHtmlFilename(filename: string): boolean {
  const ext = getExtension(filename);
  return ext === 'html' || ext === 'htm';
}

export function isHtmlLanguage(lang: string): boolean {
  const normalized = lang.toLowerCase().trim();
  return normalized === 'html' || normalized === 'htm';
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1).replace(/\.0$/, '')} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(/\.0$/, '')} МБ`;
}

function detectKind(file: File): AttachmentKind | null {
  if (IMAGE_MIME_TYPES.has(file.type)) return 'image';
  if (file.type === 'application/pdf' || getExtension(file.name) === 'pdf') {
    return 'pdf';
  }
  const ext = getExtension(file.name);
  if (file.type.startsWith('text/') || TEXT_EXTENSIONS.has(ext)) {
    return 'text';
  }
  if (
    file.type === 'application/json' ||
    file.type === 'application/xml' ||
    file.type === 'application/javascript'
  ) {
    return 'text';
  }
  return null;
}

export function readFileAsDraftAttachment(file: File): Promise<DraftAttachment> {
  return new Promise((resolve, reject) => {
    const kind = detectKind(file);
    if (!kind) {
      reject(
        new Error(
          `Формат файла «${file.name}» не поддерживается. Можно загружать изображения, PDF, HTML, код и текст.`
        )
      );
      return;
    }

    const id =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    if (kind === 'text') {
      if (file.size > MAX_TEXT_BYTES) {
        reject(
          new Error(
            `Текстовый файл «${file.name}» слишком большой (максимум 120 КБ).`
          )
        );
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const textContent = typeof reader.result === 'string' ? reader.result : '';
        resolve({
          id,
          name: file.name,
          mimeType: file.type || (isHtmlFilename(file.name) ? 'text/html' : 'text/plain'),
          kind: 'text',
          size: file.size,
          textContent,
        });
      };
      reader.onerror = () => reject(new Error(`Не удалось прочитать «${file.name}».`));
      reader.readAsText(file, 'utf-8');
      return;
    }

    if (file.size > MAX_BINARY_BYTES) {
      reject(
        new Error(`Файл «${file.name}» превышает лимит 5 МБ.`)
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      if (commaIdx === -1) {
        reject(new Error(`Не удалось прочитать «${file.name}».`));
        return;
      }
      resolve({
        id,
        name: file.name,
        mimeType: kind === 'pdf' ? 'application/pdf' : file.type,
        kind,
        size: file.size,
        data: result.slice(commaIdx + 1),
        previewUrl: result,
      });
    };
    reader.onerror = () => reject(new Error(`Не удалось прочитать «${file.name}».`));
    reader.readAsDataURL(file);
  });
}

const LANG_TO_EXT: Record<string, string> = {
  html: 'html',
  htm: 'html',
  css: 'css',
  scss: 'scss',
  javascript: 'js',
  js: 'js',
  typescript: 'ts',
  ts: 'ts',
  tsx: 'tsx',
  jsx: 'jsx',
  json: 'json',
  python: 'py',
  py: 'py',
  sql: 'sql',
  markdown: 'md',
  md: 'md',
  xml: 'xml',
  svg: 'svg',
  yaml: 'yml',
  yml: 'yml',
  bash: 'sh',
  sh: 'sh',
  csv: 'csv',
  lua: 'lua',
  luau: 'luau',
  txt: 'txt',
};

export function extensionForLanguage(language: string): string {
  const norm = language.toLowerCase().trim();
  return LANG_TO_EXT[norm] || 'txt';
}

export function downloadTextFile(
  filename: string,
  content: string,
  mimeType = 'text/plain;charset=utf-8'
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
