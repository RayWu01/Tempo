import { emptyState, sanitizeRecentTitles } from './storage'
import { DEFAULT_SETTINGS, type AppState } from './types'

/** Harden state from storage / SW so UI never crashes on missing fields. */
export function normalizeAppState(raw: Partial<AppState> | null | undefined): AppState {
  const base = emptyState()
  if (!raw || typeof raw !== 'object') return base

  const active = raw.active
    ? {
        ...raw.active,
        todoId: raw.active.todoId ?? null,
        title: raw.active.title ?? '',
        status: raw.active.status ?? 'idle',
        mode: raw.active.mode ?? 'stopwatch',
        segmentStartedAt: raw.active.segmentStartedAt ?? null,
        accumulatedMs: raw.active.accumulatedMs ?? 0,
        durationMs: raw.active.durationMs ?? null,
        completedAt: raw.active.completedAt ?? null,
        id: raw.active.id ?? crypto.randomUUID(),
      }
    : null

  return {
    settings: { ...DEFAULT_SETTINGS, ...raw.settings },
    active,
    sessions: Array.isArray(raw.sessions) ? raw.sessions : [],
    recentTitles: sanitizeRecentTitles(
      Array.isArray(raw.recentTitles) ? raw.recentTitles.map(String) : [],
    ),
    todos: Array.isArray(raw.todos) ? raw.todos : [],
    shortcuts: Array.isArray(raw.shortcuts) ? raw.shortcuts : [],
  }
}
