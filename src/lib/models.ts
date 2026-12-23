import type { ModelVersionConfig, ModelVersionId } from '../types/chat';

export const MODEL_VERSIONS: ModelVersionConfig[] = [
  {
    id: 'ghost-1.0',
    tier: 1,
    name: 'Bestie AI Ghost 1.0',
    shortName: 'Ghost 1.0',
    description: 'Уровень 1 · Быстрый базовый помощник на каждый день',
  },
  {
    id: 'ghost-1.2',
    tier: 2,
    name: 'Bestie AI Ghost 1.2',
    shortName: 'Ghost 1.2',
    description: 'Уровень 2 · Расширенный разбор, файлы и HTML-превью',
  },
  {
    id: 'echo-2.0',
    tier: 3,
    name: 'Bestie AI Echo 2.0',
    shortName: 'Echo 2.0',
    description: 'Уровень 3 · Структурированные пошаговые ответы и чистый стиль',
  },
  {
    id: 'pulse-2.5',
    tier: 4,
    name: 'Bestie AI Pulse 2.5',
    shortName: 'Pulse 2.5',
    description: 'Уровень 4 · Ускоренная логика, таблицы, идеи и сценарии',
  },
  {
    id: 'spark-3.0',
    tier: 5,
    name: 'Bestie AI Spark 3.0',
    shortName: 'Spark 3.0',
    description: 'Уровень 5 · Сильный код, HTML-виджеты и Roblox Studio Luau',
  },
  {
    id: 'prism-3.5',
    tier: 6,
    name: 'Bestie AI Prism 3.5',
    shortName: 'Prism 3.5',
    description: 'Уровень 6 · Многостороннее сравнение решений и разбор PDF',
  },
  {
    id: 'nova-4.0',
    tier: 7,
    name: 'Bestie AI Nova 4.0',
    shortName: 'Nova 4.0',
    description: 'Уровень 7 · Глубокое рассуждение, математика и архитектура',
  },
  {
    id: 'cipher-4.5',
    tier: 8,
    name: 'Bestie AI Cipher 4.5',
    shortName: 'Cipher 4.5',
    description: 'Уровень 8 · Углублённая отладка, рефакторинг и краевые случаи',
  },
  {
    id: 'vector-5.0',
    tier: 9,
    name: 'Bestie AI Vector 5.0',
    shortName: 'Vector 5.0',
    description: 'Уровень 9 · Проектирование целых модулей и сложных веб-страниц',
  },
  {
    id: 'orbit-6.0',
    tier: 10,
    name: 'Bestie AI Orbit 6.0',
    shortName: 'Orbit 6.0',
    description: 'Уровень 10 · Стратегия, синтез нескольких файлов и гипотезы',
  },
  {
    id: 'apex-7.0',
    tier: 11,
    name: 'Bestie AI Apex 7.0',
    shortName: 'Apex 7.0',
    description: 'Уровень 11 · Экспертная проработка с внутренней самопроверкой',
  },
  {
    id: 'sovereign-9.0',
    tier: 12,
    name: 'Bestie AI Sovereign 9.0',
    shortName: 'Sovereign 9.0',
    description: 'Уровень 12 · Флагман: максимум анализа, точности и структуры',
  },
];

export const DEFAULT_MODEL_VERSION: ModelVersionId = 'sovereign-9.0';

export function getModelVersion(id?: ModelVersionId): ModelVersionConfig {
  return MODEL_VERSIONS.find((m) => m.id === id) ?? MODEL_VERSIONS[0];
}
