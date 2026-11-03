import {
  DEFAULT_SETTINGS,
  MAX_SHORTCUTS,
  STORAGE_KEY,
  type AppState,
  type Session,
  type SiteShortcut,
  type TodoItem,
} from './types'

export function emptyState(): AppState {
  return {
    settings: { ...DEFAULT_SETTINGS },
    active: null,
    sessions: [],
    recentTitles: [],
    todos: [],
    shortcuts: [],
  }
}

function normalizeShortcuts(raw: unknown): SiteShortcut[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((item): item is SiteShortcut => {
      return (
        item != null &&
        typeof item === 'object' &&
        typeof (item as SiteShortcut).id === 'string' &&
        typeof (item as SiteShortcut).title === 'string' &&
        typeof (item as SiteShortcut).url === 'string'
      )
    })
    .map((item) => ({
      id: item.id,
      title: item.title.trim(),
      url: item.url.trim(),
    }))
    .filter((item) => item.title && item.url)
    .slice(0, MAX_SHORTCUTS)
}

export function normalizeShortcutUrl(raw: string): string | null {
  const text = raw.trim()
  if (!text) return null
  const withProtocol =
    /^https?:\/\//i.test(text) || /^chrome:\/\//i.test(text)
      ? text
      : `https://${text}`
  try {
    const u = new URL(withProtocol)
    if (!u.hostname) return null
    return u.toString()
  } catch {
    return null
  }
}

function normalizeTodos(raw: unknown): TodoItem[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((item): item is TodoItem => {
      return (
        item != null &&
        typeof item === 'object' &&
        typeof (item as TodoItem).id === 'string' &&
        typeof (item as TodoItem).text === 'string'
      )
    })
    .map((item) => ({
      id: item.id,
      text: item.text,
      done: Boolean(item.done),
      createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
    }))
}

/** Drop IME composition drafts like you'hua'cha'jian */
export function isImeDraftTitle(title: string): boolean {
  const t = title.trim()
  if (!t) return true
  return /^[a-z]+(?:'[a-z]+)+$/i.test(t)
}

/** Kept for loading older storage that still has recentTitles chips data. */
export function sanitizeRecentTitles(titles: string[]): string[] {
  const seen = new Set<string>()
  const next: string[] = []
  for (const raw of titles) {
    const t = typeof raw === 'string' ? raw.trim() : ''
    if (!t || isImeDraftTitle(t) || seen.has(t)) continue
    seen.add(t)
    next.push(t)
    if (next.length >= 8) break
  }
  return next
}

export async function loadState(): Promise<AppState> {
  const result = await chrome.storage.local.get(STORAGE_KEY)
  const raw = result[STORAGE_KEY] as AppState | undefined
  if (!raw) return emptyState()
  const active = raw.active
    ? {
        ...raw.active,
        todoId: raw.active.todoId ?? null,
      }
    : null
  return {
    settings: { ...DEFAULT_SETTINGS, ...raw.settings },
    active,
    sessions: Array.isArray(raw.sessions) ? raw.sessions : [],
    recentTitles: sanitizeRecentTitles(
      Array.isArray(raw.recentTitles) ? raw.recentTitles.map(String) : [],
    ),
    todos: normalizeTodos(raw.todos),
    shortcuts: normalizeShortcuts(raw.shortcuts),
  }
}

export async function saveState(state: AppState): Promise<void> {
  // Stale service workers may omit `shortcuts` when spreading state — keep prior list.
  let next = state
  if (!Array.isArray(state.shortcuts)) {
    const existing = await chrome.storage.local.get(STORAGE_KEY)
    const prev = existing[STORAGE_KEY] as AppState | undefined
    next = { ...state, shortcuts: normalizeShortcuts(prev?.shortcuts) }
  }
  await chrome.storage.local.set({ [STORAGE_KEY]: next })
}

export function appendSession(sessions: Session[], session: Session): Session[] {
  return [session, ...sessions]
}

export type SessionPatch = {
  id: string
  title: string
  startedAt: number
  endedAt: number
}

export type SessionPatchResult =
  | { ok: true; state: AppState }
  | { ok: false; message: string }

/** Pure session edit — shared by newtab local writes and the service worker. */
export function applySessionPatch(state: AppState, patch: SessionPatch): SessionPatchResult {
  if (!state.sessions.some((s) => s.id === patch.id)) {
    return { ok: false, message: 'This record no longer exists' }
  }
  const title = patch.title.trim()
  const { startedAt, endedAt } = patch
  if (!Number.isFinite(startedAt) || !Number.isFinite(endedAt)) {
    return { ok: false, message: 'Invalid time' }
  }
  if (endedAt <= startedAt) {
    return { ok: false, message: 'End time must be after start time' }
  }
  const durationMs = endedAt - startedAt
  if (durationMs < 1000) {
    return { ok: false, message: 'Duration too short' }
  }
  const sessions = state.sessions.map((s) =>
    s.id === patch.id ? { ...s, title, startedAt, endedAt,
      durationMs: s.startedAt === startedAt && s.endedAt === endedAt ? s.durationMs : durationMs } : s,
  )
  return { ok: true, state: { ...state, sessions } }
}

/** Update one session in local storage (safe from newtab without SW handlers). */
export async function updateSessionLocal(patch: SessionPatch): Promise<AppState> {
  const state = await loadState()
  const result = applySessionPatch(state, patch)
  if (!result.ok) throw new Error(result.message)
  await saveState(result.state)
  return result.state
}

export async function deleteSessionLocal(id: string): Promise<AppState> {
  const state = await loadState()
  const next: AppState = {
    ...state,
    sessions: state.sessions.filter((s) => s.id !== id),
  }
  await saveState(next)
  return next
}

export function restoreSession(state: AppState, session: Session): AppState {
  if (state.sessions.some((s) => s.id === session.id)) return state
  return { ...state, sessions: [...state.sessions, session].sort((a, b) => b.startedAt - a.startedAt) }
}

export async function restoreSessionLocal(session: Session): Promise<AppState> {
  const next = restoreSession(await loadState(), session)
  await saveState(next)
  return next
}

export async function upsertShortcutLocal(input: {
  id?: string
  title: string
  url: string
}): Promise<AppState> {
  const title = input.title.trim()
  const url = normalizeShortcutUrl(input.url)
  if (!title) throw new Error('Name is required')
  if (!url) throw new Error('Invalid URL')

  const state = await loadState()
  const list = Array.isArray(state.shortcuts) ? [...state.shortcuts] : []

  if (input.id) {
    const idx = list.findIndex((s) => s.id === input.id)
    if (idx < 0) throw new Error('Shortcut not found')
    list[idx] = { ...list[idx], title, url }
  } else {
    if (list.length >= MAX_SHORTCUTS) throw new Error(`Up to ${MAX_SHORTCUTS} shortcuts`)
    list.push({ id: crypto.randomUUID(), title, url })
  }

  const next: AppState = { ...state, shortcuts: list }
  await saveState(next)
  return next
}

export async function removeShortcutLocal(id: string): Promise<AppState> {
  const state = await loadState()
  const next: AppState = {
    ...state,
    shortcuts: (state.shortcuts ?? []).filter((s) => s.id !== id),
  }
  await saveState(next)
  return next
}
