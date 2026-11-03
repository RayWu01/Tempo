/** Kept for older stored sessions; new timers are always stopwatch. */
export type TimerMode = 'pomodoro' | 'stopwatch'
export type TimerStatus = 'idle' | 'running' | 'paused' | 'completed'

export interface Settings {
  notificationsEnabled: boolean
  /** Left todo rail expanded by default */
  leftSidebarOpen: boolean
  /** Right tools rail expanded by default */
  rightSidebarOpen: boolean
}

export interface ActiveTimer {
  id: string
  mode: TimerMode
  status: TimerStatus
  title: string
  /** Linked todo when started from the left todo list */
  todoId: string | null
  /** Wall-clock start of the current running segment */
  segmentStartedAt: number | null
  /** Elapsed time accumulated before the current segment */
  accumulatedMs: number
  /** Legacy pomodoro target; always null for free timers */
  durationMs: number | null
  completedAt: number | null
}

export interface Session {
  id: string
  title: string
  mode: TimerMode
  startedAt: number
  endedAt: number
  durationMs: number
}

export interface TodoItem {
  id: string
  text: string
  done: boolean
  createdAt: number
}

/** Left-rail quick links the user pins */
export interface SiteShortcut {
  id: string
  title: string
  url: string
}

export const MAX_SHORTCUTS = 8

export interface AppState {
  settings: Settings
  active: ActiveTimer | null
  sessions: Session[]
  recentTitles: string[]
  todos: TodoItem[]
  shortcuts: SiteShortcut[]
}

export type ClientMessage =
  | { type: 'GET_STATE' }
  | { type: 'START'; title: string; todoId?: string }
  | { type: 'PAUSE' }
  | { type: 'RESUME' }
  | { type: 'STOP' }
  | { type: 'DISMISS_COMPLETED' }
  | { type: 'UPDATE_TITLE'; title: string }
  | { type: 'UPDATE_SESSION_TITLE'; id: string; title: string }
  | {
      type: 'UPDATE_SESSION'
      id: string
      title: string
      startedAt: number
      endedAt: number
    }
  | { type: 'DELETE_SESSION'; id: string }
  | { type: 'RESTORE_SESSION'; session: Session }
  | { type: 'UPDATE_SETTINGS'; settings: Partial<Settings> }
  | { type: 'ADD_TODO'; text: string }
  | { type: 'TOGGLE_TODO'; id: string }
  | { type: 'UPDATE_TODO'; id: string; text: string }
  | { type: 'REMOVE_TODO'; id: string }
  | { type: 'UPSERT_SHORTCUT'; id?: string; title: string; url: string }
  | { type: 'REMOVE_SHORTCUT'; id: string }
  | { type: 'LIST_TABS' }
  | { type: 'ACTIVATE_TAB'; tabId: number; windowId: number }
  | { type: 'CLOSE_TAB'; tabId: number }
  | { type: 'CLOSE_DUPLICATE_TABS' }
  | { type: 'PIN_TAB'; key: string }
  | { type: 'UNPIN_TAB'; key: string }

export type TabDto = {
  id: number
  title: string
  url: string
  favIconUrl?: string
  active: boolean
  browserPinned: boolean
  windowId: number
  index: number
}

export type ServerMessage =
  | { type: 'STATE'; state: AppState }
  | { type: 'TABS'; tabs: TabDto[]; pinnedKeys: string[]; titlesReadable: boolean }
  | { type: 'ERROR'; message: string }

export const STORAGE_KEY = 'focusTimelineState'
export const ALARM_NAME = 'focus-timer-complete'
export const DEFAULT_SETTINGS: Settings = {
  notificationsEnabled: true,
  leftSidebarOpen: true,
  rightSidebarOpen: true,
}
