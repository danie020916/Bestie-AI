import React, { useEffect, useState } from 'react';
import {
  Code2,
  Download,
  Eye,
  Maximize2,
  Minimize2,
  Monitor,
  RotateCw,
  Smartphone,
  X,
} from 'lucide-react';
import { downloadTextFile } from '../lib/files';

interface HtmlPreviewPanelProps {
  title: string;
  initialCode: string;
  onClose: () => void;
}

export function HtmlPreviewPanel({
  title,
  initialCode,
  onClose,
}: HtmlPreviewPanelProps) {
  const [code, setCode] = useState(initialCode);
  const [runKey, setRunKey] = useState(0);
  const [tab, setTab] = useState<'preview' | 'code'>('preview');
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [isExpanded, setIsExpanded] = useState(false);

  // Reset editor and iframe whenever a new snippet is launched
  useEffect(() => {
    setCode(initialCode);
    setRunKey((k) => k + 1);
    setTab('preview');
  }, [initialCode, title]);

  const handleDownload = () => {
    const safeName = title
      .toLowerCase()
      .replace(/[^a-zа-яё0-9._-]+/gi, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48);
    const filename = safeName
      ? safeName.endsWith('.html') || safeName.endsWith('.htm')
        ? safeName
        : `${safeName}.html`
      : 'page.html';
    downloadTextFile(filename, code, 'text/html;charset=utf-8');
  };

  const handleRerun = () => {
    setRunKey((k) => k + 1);
    setTab('preview');
  };

  // Wrap bare HTML snippets cleanly without mutating full documents
  const srcDoc = (() => {
    const trimmed = code.trim();
    if (/<!doctype\s+html/i.test(trimmed) || /<html[\s>]/i.test(trimmed)) {
      return code;
    }
    return `<!doctype html>
<html lang="ru">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <style>body { font-family: system-ui, -apple-system, sans-serif; margin: 16px; }</style>
  </head>
  <body>
${code}
  </body>
</html>`;
  })();

  return (
    <section
      aria-label="Запуск HTML"
      className={`safe-top fixed inset-0 z-40 flex flex-col bg-white dark:bg-[#0D1117] lg:static lg:z-auto lg:h-full lg:border-l lg:border-slate-200 lg:pt-0 dark:lg:border-slate-800 ${
        isExpanded
          ? 'lg:w-[70%] lg:min-w-[540px]'
          : 'lg:w-[46%] lg:min-w-[400px] lg:max-w-[760px]'
      }`}
    >
      {/* Toolbar */}
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-slate-200 px-3 dark:border-slate-800">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex shrink-0 items-center rounded-lg bg-slate-100 p-0.5 dark:bg-[#161B22]">
            <button
              type="button"
              onClick={() => setTab('preview')}
              className={`inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                tab === 'preview'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-[#21262D] dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              <span>Превью</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('code')}
              className={`inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                tab === 'code'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-[#21262D] dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              <Code2 className="h-3.5 w-3.5" />
              <span>Код</span>
            </button>
          </div>
          <span className="hidden min-w-0 truncate text-xs text-slate-500 sm:inline dark:text-slate-400">
            {title}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {tab === 'preview' && (
            <div className="hidden items-center rounded-lg bg-slate-100 p-0.5 sm:flex dark:bg-[#161B22]">
              <button
                type="button"
                onClick={() => setViewport('desktop')}
                title="Вид для компьютера"
                aria-label="Вид для компьютера"
                className={`flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
                  viewport === 'desktop'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-[#21262D] dark:text-slate-100'
                    : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                <Monitor className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewport('mobile')}
                title="Вид для телефона"
                aria-label="Вид для телефона"
                className={`flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
                  viewport === 'mobile'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-[#21262D] dark:text-slate-100'
                    : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={handleRerun}
            title="Перезапустить"
            aria-label="Перезапустить HTML"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <RotateCw className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={handleDownload}
            title="Скачать .html"
            aria-label="Скачать HTML файл"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <Download className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setIsExpanded((v) => !v)}
            title={isExpanded ? 'Обычная ширина' : 'Расширить панель'}
            aria-label={isExpanded ? 'Обычная ширина' : 'Расширить панель'}
            className="hidden h-8 w-8 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 lg:flex dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            {isExpanded ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onClose}
            title="Закрыть превью"
            aria-label="Закрыть превью"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Body */}
      {tab === 'preview' ? (
        <div className="safe-bottom flex flex-1 items-center justify-center overflow-auto bg-slate-100 p-2.5 sm:p-3 lg:pb-3 dark:bg-[#0B0F14]">
          <div
            className={`h-full overflow-hidden rounded-lg border border-slate-200 bg-white transition-all dark:border-slate-800 ${
              viewport === 'mobile' ? 'w-[390px] max-w-full shadow-sm' : 'w-full'
            }`}
          >
            <iframe
              key={runKey}
              title={`HTML-превью: ${title}`}
              srcDoc={srcDoc}
              sandbox="allow-scripts allow-forms allow-modals"
              referrerPolicy="no-referrer"
              className="h-full w-full border-0 bg-white"
            />
          </div>
        </div>
      ) : (
        <div className="flex flex-1 flex-col bg-[#F8FAFC] dark:bg-[#0B0F14]">
          <textarea
            value={code}
            onChange={(e) => setCode(e.target.value)}
            spellCheck={false}
            aria-label="Редактор HTML кода"
            className="custom-scroll overscroll-contain flex-1 resize-none bg-transparent p-3.5 font-mono text-[14px] leading-relaxed text-slate-800 focus:outline-none sm:p-4 sm:text-[13px] dark:text-slate-200"
          />
          <div className="safe-bottom flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-3.5 py-2.5 text-xs text-slate-500 sm:px-4 lg:pb-2.5 dark:border-slate-800 dark:text-slate-400">
            <span className="text-[11px] sm:text-xs">Песочница изолирована от данных приложения</span>
            <button
              type="button"
              onClick={handleRerun}
              className="rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              Запустить изменения
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
