import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Check, Copy, Download, Play } from 'lucide-react';
import {
  downloadTextFile,
  extensionForLanguage,
  isHtmlLanguage,
} from '../lib/files';

interface CodeBlockProps {
  language: string;
  code: string;
  onRunHtml?: (title: string, code: string) => void;
}

function CodeBlock({ language, code, onRunHtml }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const isHtml =
    isHtmlLanguage(language) ||
    (!language && /<!doctype\s+html|<html[\s>]/i.test(code));

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleDownload = () => {
    const ext = isHtml ? 'html' : extensionForLanguage(language);
    const mime =
      ext === 'html'
        ? 'text/html;charset=utf-8'
        : ext === 'json'
          ? 'application/json;charset=utf-8'
          : ext === 'svg'
            ? 'image/svg+xml;charset=utf-8'
            : 'text/plain;charset=utf-8';
    downloadTextFile(`bestie-file.${ext}`, code, mime);
  };

  return (
    <div className="my-4 overflow-hidden rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#161B22]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-3 py-1.5 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
        <span className="font-mono">{language || (isHtml ? 'html' : 'текст')}</span>
        <div className="flex items-center gap-1">
          {isHtml && onRunHtml && (
            <button
              type="button"
              onClick={() => onRunHtml('HTML-страница', code)}
              className="inline-flex items-center gap-1 rounded-md bg-blue-700 px-2.5 py-1 text-xs font-medium text-white transition-colors hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 whitespace-nowrap shrink-0 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <Play className="h-3 w-3 fill-current" />
              <span>Запустить</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleDownload}
            title="Скачать файлом"
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-200/70 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 whitespace-nowrap shrink-0 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Скачать</span>
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-200/70 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 whitespace-nowrap shrink-0 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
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
        </div>
      </div>
      <pre className="custom-scroll overflow-x-auto p-3.5 text-[13px] leading-relaxed text-slate-800 dark:text-slate-200">
        <code>{code}</code>
      </pre>
    </div>
  );
}

interface MarkdownContentProps {
  content: string;
  isStreaming?: boolean;
  onRunHtml?: (title: string, code: string) => void;
}

export function MarkdownContent({
  content,
  isStreaming,
  onRunHtml,
}: MarkdownContentProps) {
  return (
    <div className="text-[15px] leading-[1.68] text-slate-800 dark:text-slate-200 break-words">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          p: ({ children }) => <p className="mb-3.5 last:mb-0">{children}</p>,
          h1: ({ children }) => (
            <h1 className="font-display mb-3 mt-5 first:mt-0 text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="font-display mb-2.5 mt-5 first:mt-0 text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="font-display mb-2 mt-4 first:mt-0 text-base font-semibold text-slate-900 dark:text-slate-100">
              {children}
            </h3>
          ),
          ul: ({ children }) => (
            <ul className="mb-3.5 ml-5 list-disc space-y-1.5 marker:text-slate-400 dark:marker:text-slate-500">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="mb-3.5 ml-5 list-decimal space-y-1.5 marker:text-slate-500 dark:marker:text-slate-400">
              {children}
            </ol>
          ),
          li: ({ children }) => <li className="pl-1">{children}</li>,
          strong: ({ children }) => (
            <strong className="font-semibold text-slate-900 dark:text-slate-100">
              {children}
            </strong>
          ),
          em: ({ children }) => <em className="italic">{children}</em>,
          blockquote: ({ children }) => (
            <blockquote className="my-4 rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3 text-slate-700 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-300">
              {children}
            </blockquote>
          ),
          hr: () => (
            <hr className="my-5 border-slate-200 dark:border-slate-800" />
          ),
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-700 underline decoration-blue-700/30 underline-offset-2 transition-colors hover:decoration-blue-700 dark:text-blue-400 dark:decoration-blue-400/30 dark:hover:decoration-blue-400"
            >
              {children}
            </a>
          ),
          table: ({ children }) => (
            <div className="custom-scroll my-4 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
              <table className="w-full border-collapse text-left text-sm">
                {children}
              </table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#161B22]">
              {children}
            </thead>
          ),
          tbody: ({ children }) => (
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {children}
            </tbody>
          ),
          th: ({ children }) => (
            <th className="px-3.5 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="px-3.5 py-2.5 text-slate-700 tabular-nums dark:text-slate-300">
              {children}
            </td>
          ),
          code: ({ className, children }) => {
            const match = /language-([\w-]+)/.exec(className || '');
            const text = String(children).replace(/\n$/, '');
            const isBlock = Boolean(match) || text.includes('\n');
            if (isBlock) {
              return (
                <CodeBlock
                  language={match?.[1] || ''}
                  code={text}
                  onRunHtml={onRunHtml}
                />
              );
            }
            return (
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[13px] text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                {children}
              </code>
            );
          },
          pre: ({ children }) => <>{children}</>,
        }}
      >
        {content}
      </ReactMarkdown>
      {isStreaming && <span className="streaming-caret" aria-hidden="true" />}
    </div>
  );
}
