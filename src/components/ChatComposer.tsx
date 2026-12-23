import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  FileCode2,
  FileText,
  Paperclip,
  Play,
  Square,
  X,
} from 'lucide-react';
import type { DraftAttachment } from '../types/chat';
import {
  FILE_INPUT_ACCEPT,
  formatFileSize,
  isHtmlFilename,
  MAX_ATTACHMENTS,
  readFileAsDraftAttachment,
} from '../lib/files';

interface ChatComposerProps {
  value: string;
  onChange: (value: string) => void;
  attachments: DraftAttachment[];
  onAttachmentsChange: (attachments: DraftAttachment[]) => void;
  isStreaming: boolean;
  onSend: () => void;
  onStop: () => void;
  onRunHtml?: (title: string, code: string) => void;
}

export function ChatComposer({
  value,
  onChange,
  attachments,
  onAttachmentsChange,
  isStreaming,
  onSend,
  onStop,
  onRunHtml,
}: ChatComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Auto-resize textarea height up to 180px
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [value]);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setFileError(null);

    const remainingSlots = MAX_ATTACHMENTS - attachments.length;
    if (remainingSlots <= 0) {
      setFileError(`Можно прикрепить не более ${MAX_ATTACHMENTS} файлов к одному сообщению.`);
      return;
    }

    const incoming = Array.from(fileList).slice(0, remainingSlots);
    const next: DraftAttachment[] = [...attachments];
    const errors: string[] = [];

    for (const file of incoming) {
      try {
        const parsed = await readFileAsDraftAttachment(file);
        next.push(parsed);
      } catch (err) {
        errors.push(
          err instanceof Error ? err.message : `Не удалось добавить «${file.name}».`
        );
      }
    }

    if (fileList.length > remainingSlots) {
      errors.push(`Добавлены только первые ${remainingSlots} файл(а) из лимита ${MAX_ATTACHMENTS}.`);
    }

    onAttachmentsChange(next);
    if (errors.length > 0) {
      setFileError(errors.join(' '));
    }
  };

  const removeAttachment = (id: string) => {
    onAttachmentsChange(attachments.filter((a) => a.id !== id));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (!isStreaming && (value.trim() || attachments.length > 0)) {
        onSend();
      }
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    void handleFiles(e.dataTransfer.files);
  };

  const canSend = Boolean(value.trim() || attachments.length > 0);

  return (
    <div className="safe-bottom shrink-0 bg-gradient-to-t from-white via-white to-white/80 px-3 pt-2 sm:px-4 sm:pb-4 dark:from-[#0D1117] dark:via-[#0D1117] dark:to-[#0D1117]/80">
      <div className="mx-auto max-w-[780px]">
        {fileError && (
          <div className="mb-2 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
            <span>{fileError}</span>
            <button
              type="button"
              onClick={() => setFileError(null)}
              aria-label="Скрыть ошибку"
              className="ml-2 text-red-600 hover:text-red-800 dark:text-red-400"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`rounded-2xl border bg-white p-2 shadow-sm transition-all dark:bg-[#141921] dark:shadow-none ${
            isDragging
              ? 'border-blue-600 bg-blue-50/40 ring-2 ring-blue-600/20 dark:border-blue-500 dark:bg-blue-950/20'
              : 'border-slate-200 focus-within:border-blue-600/70 focus-within:ring-2 focus-within:ring-blue-600/12 dark:border-slate-800 dark:focus-within:border-blue-500/70 dark:focus-within:ring-blue-500/15'
          }`}
        >
          {attachments.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-2 px-1 pt-1">
              {attachments.map((att) => {
                const isHtmlFile =
                  att.kind === 'text' &&
                  isHtmlFilename(att.name) &&
                  typeof att.textContent === 'string';

                if (att.kind === 'image' && att.previewUrl) {
                  return (
                    <div
                      key={att.id}
                      className="relative inline-flex overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700"
                    >
                      <img
                        src={att.previewUrl}
                        alt={att.name}
                        className="h-16 w-16 object-cover"
                        referrerPolicy="no-referrer"
                      />
                      <button
                        type="button"
                        onClick={() => removeAttachment(att.id)}
                        aria-label={`Удалить ${att.name}`}
                        className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-slate-900/75 text-white transition-colors hover:bg-slate-900"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  );
                }

                return (
                  <div
                    key={att.id}
                    className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-[#0D1117]"
                  >
                    {isHtmlFile ? (
                      <FileCode2 className="h-4 w-4 shrink-0 text-blue-700 dark:text-blue-400" />
                    ) : (
                      <FileText className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
                    )}
                    <div className="min-w-0 max-w-[136px] sm:max-w-[180px]">
                      <div className="truncate font-medium text-slate-800 dark:text-slate-200">
                        {att.name}
                      </div>
                      <div className="text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                        {formatFileSize(att.size)}
                      </div>
                    </div>
                    {isHtmlFile && onRunHtml && (
                      <button
                        type="button"
                        onClick={() => onRunHtml(att.name, att.textContent || '')}
                        title="Запустить HTML"
                        className="flex h-6 items-center gap-1 rounded bg-blue-700 px-2 text-[11px] font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 dark:bg-blue-600 dark:hover:bg-blue-500"
                      >
                        <Play className="h-2.5 w-2.5 fill-current" />
                        <span>Запуск</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removeAttachment(att.id)}
                      aria-label={`Удалить ${att.name}`}
                      className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-slate-400 hover:bg-slate-200 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex items-end gap-2">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept={FILE_INPUT_ACCEPT}
              className="hidden"
              onChange={(e) => {
                void handleFiles(e.target.files);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isStreaming}
              aria-label="Прикрепить файлы"
              title="Прикрепить изображения, PDF, HTML, код или текст (до 4 файлов)"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <Paperclip className="h-[18px] w-[18px]" />
            </button>

            <textarea
              ref={textareaRef}
              rows={1}
              value={value}
              onChange={(e) => onChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Напишите сообщение или прикрепите файлы…"
              className="custom-scroll max-h-[180px] min-h-[40px] flex-1 resize-none bg-transparent py-2.5 text-[16px] leading-snug text-slate-900 placeholder:text-slate-400 focus:outline-none sm:text-[15px] dark:text-slate-100 dark:placeholder:text-slate-500"
            />

            {isStreaming ? (
              <button
                type="button"
                onClick={onStop}
                aria-label="Остановить ответ"
                title="Остановить"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-600 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onSend}
                disabled={!canSend}
                aria-label="Отправить сообщение"
                title="Отправить (Enter)"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-700 text-white transition-colors hover:bg-blue-800 disabled:bg-slate-200 disabled:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:bg-blue-600 dark:hover:bg-blue-500 dark:disabled:bg-slate-800 dark:disabled:text-slate-500"
              >
                <ArrowUp className="h-[18px] w-[18px]" />
              </button>
            )}
          </div>
        </div>

        <p className="mt-1.5 text-center text-[11px] text-slate-500 sm:mt-2 sm:text-[12px] dark:text-slate-400">
          <span className="hidden sm:inline">Enter — отправить · Shift+Enter — новая строка · </span>
          До 4 файлов: фото, PDF, HTML, код, текст
        </p>
      </div>
    </div>
  );
}
