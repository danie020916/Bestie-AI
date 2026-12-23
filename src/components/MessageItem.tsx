import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  FileCode2,
  FileText,
  Play,
  RotateCcw,
} from 'lucide-react';
import type { ChatMessage, MessageAttachment } from '../types/chat';
import { getModelVersion } from '../lib/models';
import {
  downloadTextFile,
  formatFileSize,
  isHtmlFilename,
} from '../lib/files';
import { formatTime } from '../lib/storage';
import { MarkdownContent } from './MarkdownContent';
import { BrandMark } from './BrandMark';

interface MessageItemProps {
  message: ChatMessage;
  isStreaming?: boolean;
  isLastAssistant?: boolean;
  onRegenerate?: () => void;
  onRunHtml?: (title: string, code: string) => void;
}

export function MessageItem({
  message,
  isStreaming,
  isLastAssistant,
  onRegenerate,
  onRunHtml,
}: MessageItemProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  if (message.role === 'user') {
    const normalizedAttachments: MessageAttachment[] =
      message.attachments && message.attachments.length > 0
        ? message.attachments
        : message.attachment
          ? [
              {
                name: message.attachment.name,
                mimeType: message.attachment.mimeType,
                kind: 'image',
                size: 0,
                dataUrl: message.attachment.dataUrl,
              },
            ]
          : [];

    return (
      <div className="message-enter flex justify-end">
        <div className="max-w-[85%] space-y-2 sm:max-w-[76%]">
          {normalizedAttachments.length > 0 && (
            <div className="flex flex-wrap justify-end gap-2">
              {normalizedAttachments.map((att, idx) => {
                if (att.kind === 'image' && att.dataUrl) {
                  return (
                    <img
                      key={`${att.name}-${idx}`}
                      src={att.dataUrl}
                      alt={att.name}
                      className="max-h-64 rounded-2xl border border-slate-200 object-cover dark:border-slate-800"
                      referrerPolicy="no-referrer"
                    />
                  );
                }

                const isHtmlFile =
                  att.kind === 'text' &&
                  isHtmlFilename(att.name) &&
                  typeof att.textContent === 'string';

                return (
                  <div
                    key={`${att.name}-${idx}`}
                    className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#161B22]"
                  >
                    {isHtmlFile ? (
                      <FileCode2 className="h-4 w-4 shrink-0 text-blue-700 dark:text-blue-400" />
                    ) : (
                      <FileText className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
                    )}
                    <div className="min-w-0 max-w-[200px]">
                      <div className="truncate font-medium text-slate-900 dark:text-slate-100">
                        {att.name}
                      </div>
                      {att.size > 0 && (
                        <div className="text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                          {formatFileSize(att.size)}
                        </div>
                      )}
                    </div>
                    {isHtmlFile && onRunHtml && (
                      <button
                        type="button"
                        onClick={() => onRunHtml(att.name, att.textContent || '')}
                        className="inline-flex h-7 items-center gap-1 rounded-md bg-blue-700 px-2 text-[11px] font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 dark:bg-blue-600 dark:hover:bg-blue-500"
                      >
                        <Play className="h-3 w-3 fill-current" />
                        <span>Запустить</span>
                      </button>
                    )}
                    {att.kind === 'text' && typeof att.textContent === 'string' && (
                      <button
                        type="button"
                        onClick={() =>
                          downloadTextFile(
                            att.name,
                            att.textContent || '',
                            isHtmlFile
                              ? 'text/html;charset=utf-8'
                              : 'text/plain;charset=utf-8'
                          )
                        }
                        title="Скачать файл"
                        aria-label={`Скачать ${att.name}`}
                        className="flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {message.text && (
            <div className="rounded-2xl border border-slate-200/80 bg-slate-100/90 px-4 py-3 text-[15px] leading-[1.6] text-slate-900 shadow-xs whitespace-pre-wrap break-words dark:border-slate-700/60 dark:bg-[#1E2530] dark:text-slate-100">
              {message.text}
            </div>
          )}
          <div className="px-1 text-right text-[11px] text-slate-400 tabular-nums dark:text-slate-500">
            {formatTime(message.createdAt)}
          </div>
        </div>
      </div>
    );
  }

  const authorLabel = getModelVersion(message.modelVersion).name;

  return (
    <div className="message-enter group flex justify-start">
      <div className="min-w-0 max-w-full flex-1">
        <div className="mb-1.5 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <BrandMark className="h-5 w-5 shrink-0" />
          <span className="font-display font-semibold text-slate-900 dark:text-slate-100">
            {authorLabel}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{formatTime(message.createdAt)}</span>
        </div>

        {message.error && !message.text ? (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/35 dark:text-red-300">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
              <div className="min-w-0 flex-1 space-y-2">
                <p>{message.error}</p>
                {onRegenerate && (
                  <button
                    type="button"
                    onClick={onRegenerate}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-700 transition-colors hover:bg-red-50 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300 dark:hover:bg-red-900/40"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Повторить</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <>
            {isStreaming && !message.text ? (
              <div className="py-2 text-sm text-slate-500 dark:text-slate-400">
                <span>
                  {getModelVersion(message.modelVersion).tier >= 7
                    ? 'Глубокий анализ'
                    : getModelVersion(message.modelVersion).tier >= 2
                      ? 'Разбираю задачу'
                      : 'Думаю'}
                </span>
                <span className="streaming-caret" aria-hidden="true" />
              </div>
            ) : (
              <MarkdownContent
                content={message.text}
                isStreaming={isStreaming}
                onRunHtml={onRunHtml}
              />
            )}

            {message.error && (
              <div className="mt-3 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/35 dark:text-red-300">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{message.error}</span>
              </div>
            )}

            {!isStreaming && message.text && (
              <div
                className={`mt-2 flex items-center gap-1 transition-opacity ${
                  isLastAssistant
                    ? 'opacity-100'
                    : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
                }`}
              >
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>Скопировано</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Копировать</span>
                    </>
                  )}
                </button>
                {isLastAssistant && onRegenerate && (
                  <button
                    type="button"
                    onClick={onRegenerate}
                    className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Повторить</span>
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
