import { closeDuplicateTabs, listOpenTabs, pinTabKey, unpinTabKey } from './background/tabOps'
import {
  appendSession,
  applySessionPatch,
  loadState,
  removeShortcutLocal,
  saveState,
  upsertShortcutLocal,
} from './shared/storage'
import { elapsedMs } from './shared/timer'
import { sessionTitleOrUntitled } from './shared/labels'
import {
  ALARM_NAME,
  type ActiveTimer,
  type AppState,
  type ClientMessage,
  type ServerMessage,
} from './shared/types'

function tabsPayload(
  result: Awaited<ReturnType<typeof listOpenTabs>>,
): Extract<ServerMessage, { type: 'TABS' }> {
  const titlesReadable = result.tabs.some((t) => Boolean(t.url) || !(t.title.startsWith('未命名') || t.title.startsWith('Untitled')))
  return {
    type: 'TABS',
    tabs: result.tabs,
    pinnedKeys: result.pinnedKeys,
    titlesReadable,
  }
}

const MIN_SAVE_MS = 5_000
function resolvedSessionTitle(title: string): string {
  return sessionTitleOrUntitled(title)
}

function broadcast(state: AppState): void {
  const message: ServerMessage = { type: 'STATE', state }
  // Fire-and-forget, and never await inside a message handler —
  // awaiting sendMessage here can close the reply port of ADD_TODO / START.
  try {
    void chrome.runtime.sendMessage(message).catch(() => {
      // No listening pages — fine.
    })
  } catch {
    // Extension context edge cases
  }
}

async function persist(state: AppState): Promise<AppState> {
  await saveState(state)
  // Defer so sendResponse for the current request can finish first.
  setTimeout(() => broadcast(state), 0)
  return state
}

async function clearAlarm(): Promise<void> {
  await chrome.alarms.clear(ALARM_NAME)
}

async function scheduleAlarm(): Promise<void> {
  // Free timer only — no countdown alarm
  await clearAlarm()
}

function newId(): string {
  return crypto.randomUUID()
}

async function notifyComplete(title: string): Promise<void> {
  const state = await loadState()
  if (!state.settings.notificationsEnabled) return
  const label = sessionTitleOrUntitled(title)
  await chrome.notifications.create(`focus-done-${Date.now()}`, {
    type: 'basic',
    iconUrl: chrome.runtime.getURL('icon-128.png'),
    title: 'Focus complete',
    message: `${label} is done. Take a break, then start the next round when ready.`,
    priority: 2,
  })
}

/**
 * End the running/paused timer: save the session and clear active
 * so the UI returns to the wall clock immediately.
 */
async function finalizeActive(state: AppState, endedAt: number): Promise<AppState> {
  const active = state.active
  if (!active || active.status === 'completed' || active.status === 'idle') {
    return { ...state, active: null }
  }

  const duration = elapsedMs(active, endedAt)

  const title = resolvedSessionTitle(active.title)
  let sessions = state.sessions

  if (duration >= MIN_SAVE_MS && !sessions.some((s) => s.id === active.id)) {
    sessions = appendSession(sessions, {
      id: active.id,
      title,
      mode: 'stopwatch',
      startedAt: endedAt - duration,
      endedAt,
      durationMs: duration,
    })
  }

  return {
    ...state,
    sessions,
    active: null,
  }
}

async function completeTimer(): Promise<void> {
  const state = await loadState()
  const active = state.active
  if (!active || active.status === 'idle' || active.status === 'completed') return

  await clearAlarm()
  const next = await finalizeActive(state, Date.now())
  await persist(next)
  await notifyComplete(active.title)
}

async function handleMessage(message: ClientMessage): Promise<ServerMessage> {
  let state = await loadState()

  switch (message.type) {
    case 'GET_STATE':
      return { type: 'STATE', state }

    case 'START': {
      if (state.active?.status === 'running' || state.active?.status === 'paused') {
        return { type: 'ERROR', message: 'A timer is already running' }
      }
      const now = Date.now()
      const titleFromTodo = message.todoId
        ? state.todos.find((t) => t.id === message.todoId)?.text.trim()
        : undefined
      const active: ActiveTimer = {
        id: newId(),
        mode: 'stopwatch',
        status: 'running',
        title: (titleFromTodo || message.title).trim(),
        todoId: message.todoId ?? null,
        segmentStartedAt: now,
        accumulatedMs: 0,
        durationMs: null,
        completedAt: null,
      }
      state = await persist({ ...state, active })
      await scheduleAlarm()
      return { type: 'STATE', state }
    }

    case 'PAUSE': {
      const active = state.active
      if (!active || active.status !== 'running' || active.segmentStartedAt == null) {
        return { type: 'STATE', state }
      }
      const paused: ActiveTimer = {
        ...active,
        status: 'paused',
        accumulatedMs: elapsedMs(active),
        segmentStartedAt: null,
      }
      await clearAlarm()
      state = await persist({ ...state, active: paused })
      return { type: 'STATE', state }
    }

    case 'RESUME': {
      const active = state.active
      if (!active || active.status !== 'paused') {
        return { type: 'STATE', state }
      }
      const resumed: ActiveTimer = {
        ...active,
        status: 'running',
        segmentStartedAt: Date.now(),
      }
      state = await persist({ ...state, active: resumed })
      await scheduleAlarm()
      return { type: 'STATE', state }
    }

    case 'STOP': {
      if (!state.active) return { type: 'STATE', state }
      await clearAlarm()
      state = await persist(await finalizeActive(state, Date.now()))
      return { type: 'STATE', state }
    }

    case 'DISMISS_COMPLETED': {
      if (state.active?.status === 'completed') {
        state = await persist({ ...state, active: null })
      }
      return { type: 'STATE', state }
    }

    case 'UPDATE_TITLE': {
      if (!state.active) return { type: 'STATE', state }
      const title = message.title
      const sessions = state.sessions.map((s) =>
        s.id === state.active!.id ? { ...s, title: title.trim() } : s,
      )
      // Do not push recentTitles here — IME composition fires every keystroke
      state = await persist({
        ...state,
        active: { ...state.active, title },
        sessions,
      })
      return { type: 'STATE', state }
    }

    case 'UPDATE_SESSION_TITLE': {
      const sessions = state.sessions.map((s) =>
        s.id === message.id ? { ...s, title: message.title.trim() } : s,
      )
      state = await persist({ ...state, sessions })
      return { type: 'STATE', state }
    }

    case 'UPDATE_SESSION': {
      const result = applySessionPatch(state, message)
      if (!result.ok) return { type: 'ERROR', message: result.message }
      state = await persist(result.state)
      return { type: 'STATE', state }
    }

    case 'DELETE_SESSION': {
      const sessions = state.sessions.filter((s) => s.id !== message.id)
      state = await persist({ ...state, sessions })
      return { type: 'STATE', state }
    }

    case 'UPSERT_SHORTCUT': {
      try {
        state = await upsertShortcutLocal(message)
        setTimeout(() => broadcast(state), 0)
        return { type: 'STATE', state }
      } catch (err) {
        return {
          type: 'ERROR',
          message: err instanceof Error ? err.message : 'Could not save shortcut',
        }
      }
    }

    case 'REMOVE_SHORTCUT': {
      try {
        state = await removeShortcutLocal(message.id)
        setTimeout(() => broadcast(state), 0)
        return { type: 'STATE', state }
      } catch (err) {
        return {
          type: 'ERROR',
          message: err instanceof Error ? err.message : 'Could not remove shortcut',
        }
      }
    }

    case 'UPDATE_SETTINGS': {
      state = await persist({
        ...state,
        settings: { ...state.settings, ...message.settings },
      })
      return { type: 'STATE', state }
    }

    case 'ADD_TODO': {
      const text = message.text.trim()
      if (!text) return { type: 'ERROR', message: 'Enter a todo' }
      const todos = Array.isArray(state.todos) ? state.todos : []
      const todo = {
        id: newId(),
        text,
        done: false,
        createdAt: Date.now(),
      }
      state = await persist({ ...state, todos: [todo, ...todos] })
      return { type: 'STATE', state }
    }

    case 'TOGGLE_TODO': {
      const todos = Array.isArray(state.todos) ? state.todos : []
      state = await persist({
        ...state,
        todos: todos.map((t) => (t.id === message.id ? { ...t, done: !t.done } : t)),
      })
      return { type: 'STATE', state }
    }

    case 'UPDATE_TODO': {
      const text = message.text.trim()
      if (!text) {
        return { type: 'ERROR', message: 'Todo cannot be empty' }
      }
      const todos = Array.isArray(state.todos) ? state.todos : []
      state = await persist({
        ...state,
        todos: todos.map((t) => (t.id === message.id ? { ...t, text } : t)),
      })
      return { type: 'STATE', state }
    }

    case 'REMOVE_TODO': {
      const todos = Array.isArray(state.todos) ? state.todos : []
      state = await persist({
        ...state,
        todos: todos.filter((t) => t.id !== message.id),
      })
      return { type: 'STATE', state }
    }

    case 'LIST_TABS':
      return tabsPayload(await listOpenTabs())

    case 'ACTIVATE_TAB': {
      await chrome.tabs.update(message.tabId, { active: true })
      await chrome.windows.update(message.windowId, { focused: true })
      return tabsPayload(await listOpenTabs())
    }

    case 'CLOSE_TAB': {
      await chrome.tabs.remove(message.tabId)
      return tabsPayload(await listOpenTabs())
    }

    case 'CLOSE_DUPLICATE_TABS':
      return tabsPayload(await closeDuplicateTabs())

    case 'PIN_TAB':
      return tabsPayload(await pinTabKey(message.key))

    case 'UNPIN_TAB':
      return tabsPayload(await unpinTabKey(message.key))

    default: {
      const kind =
        message && typeof message === 'object' && 'type' in message
          ? String((message as { type: unknown }).type)
          : 'unknown'
      return {
        type: 'ERROR',
        message: `Unrecognized action (${kind}). Reload this extension at chrome://extensions and try again`,
      }
    }
  }
}

chrome.runtime.onInstalled.addListener(async () => {
  const state = await loadState()
  await saveState(state)
})

chrome.runtime.onMessage.addListener((message: ClientMessage, _sender, sendResponse) => {
  handleMessage(message)
    .then(sendResponse)
    .catch((err: unknown) => {
      const text = err instanceof Error ? err.message : 'Something went wrong'
      sendResponse({ type: 'ERROR', message: text } satisfies ServerMessage)
    })
  return true
})

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === ALARM_NAME) {
    void completeTimer()
  }
})

