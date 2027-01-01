import { emptyState } from '../src/shared/storage'
import { elapsedMs } from '../src/shared/timer'
import { STORAGE_KEY, type AppState, type ClientMessage, type ServerMessage, type TabDto } from '../src/shared/types'

const documentationMode = new URLSearchParams(location.search).has('tour')
const KEY = documentationMode ? 'tempo-documentation-demo-v1' : 'tempo-isolated-preview-v1'
function seed(): AppState {
  const state = emptyState()
  const today = new Date()
  const at = (offset: number, hour: number, minute = 0) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset, hour, minute).getTime()
  const add = (offset: number, title: string, hour: number, minute: number, duration: number) => {
    const startedAt = at(offset, hour, minute)
    state.sessions.push({ id: crypto.randomUUID(), title, mode: 'stopwatch', startedAt, endedAt: startedAt + duration * 60000, durationMs: duration * 60000 })
  }
  add(0, '读书', 8, 20, 35)
  add(0, '产品设计', 9, 15, 80)
  add(0, '读书', 11, 0, 25)
  add(0, '晚间学习', 20, 30, 45)
  add(0, '', 15, 0, 1)
  for (let offset = -1; offset >= -32; offset--) {
    if (offset % 4 === 0) continue
    add(offset, '读书', 9, 0, 25 + Math.abs(offset) * 3)
    add(offset, '产品设计', 14, 0, 40 + Math.abs(offset) * 5)
  }
  add(-1, '跨午夜学习', 23, 40, 40)
  state.todos = [{ id: 'demo-todo', text: '整理本周学习笔记', done: false, createdAt: Date.now() }]
  state.shortcuts = [{ id: 'demo-link', title: '阅读清单（示例）', url: 'https://example.com' }]
  if (documentationMode) {
    const names: Record<string, string> = { '读书': 'Read a chapter', '产品设计': 'Website redesign', '晚间学习': 'Learn TypeScript', '跨午夜学习': 'Reading notes', '': 'Quick check-in' }
    state.sessions = state.sessions.map((session) => ({ ...session, title: names[session.title] ?? session.title }))
    state.todos = ['Draft the project outline', 'Review meeting notes', 'Book a dentist appointment'].map((text, i) => ({ id: `doc-todo-${i}`, text, done: false, createdAt: Date.now() }))
    state.shortcuts = [{ id: 'doc-link-1', title: 'Design reference', url: 'https://example.com/design' }, { id: 'doc-link-2', title: 'Weekend reading', url: 'https://example.org/reading' }]
  }
  return state
}
type Listener = (...args: any[]) => void
function event() {
  const listeners = new Set<Listener>()
  return { addListener: (fn: Listener) => listeners.add(fn), removeListener: (fn: Listener) => listeners.delete(fn), emit: (...args: any[]) => listeners.forEach((fn) => fn(...args)) }
}
const changes = event()
const messages = event()
const tabChanges = event()
const bookmarkChanges = event()
const bookmarkTree = [
  {
    id: '0',
    title: '',
    children: [
      {
        id: '1',
        title: 'Bookmarks Bar',
        children: [
          {
            id: '10',
            title: 'Work',
            children: [
              { id: '100', title: 'Project notes', url: 'https://example.com/notes' },
              { id: '101', title: 'Design reference', url: 'https://example.com/design' },
            ],
          },
          {
            id: '11',
            title: 'Reading',
            children: [
              { id: '110', title: 'Weekend reading', url: 'https://example.org/reading' },
              { id: '111', title: 'Deep dive into a very long bookmark title that should truncate cleanly', url: 'https://example.org/very/long/path' },
            ],
          },
        ],
      },
      {
        id: '2',
        title: 'Other Bookmarks',
        children: [],
      },
    ],
  },
]
const read = (): AppState => {
  const raw = localStorage.getItem(KEY)
  if (raw) return JSON.parse(raw)
  const state = seed()
  localStorage.setItem(KEY, JSON.stringify(state))
  return state
}
function write(state: AppState) {
  const oldValue = read()
  localStorage.setItem(KEY, JSON.stringify(state))
  changes.emit({ [STORAGE_KEY]: { oldValue, newValue: state } }, 'local')
}
window.addEventListener('storage', (e) => {
  if (e.key === KEY && e.newValue) changes.emit({ [STORAGE_KEY]: { newValue: JSON.parse(e.newValue) } }, 'local')
})
let tabs: TabDto[] = [{ id: 1, title: '阅读资料 · 示例标签页', url: 'https://example.com/reading', active: true, browserPinned: false, windowId: 1, index: 0 }, { id: 2, title: '设计参考 · 示例标签页', url: 'https://example.org/design', active: false, browserPinned: false, windowId: 1, index: 1 }]
if (documentationMode) tabs = ['Project brief', 'TypeScript handbook', 'Design inspiration', 'Reading list'].map((title, i) => ({ id: i + 1, title, url: `https://example.com/page-${i}`, active: i === 0, browserPinned: false, windowId: 1, index: i }))
let pinnedKeys: string[] = []
const tabState = (): ServerMessage => ({ type: 'TABS', tabs, pinnedKeys })
function handle(message: ClientMessage): ServerMessage {
  const state = read()
  const now = Date.now()
  switch (message.type) {
    case 'GET_STATE': return { type: 'STATE', state }
    case 'LIST_TABS': return tabState()
    case 'ACTIVATE_TAB': tabs = tabs.map((tab) => ({ ...tab, active: tab.id === message.tabId })); return tabState()
    case 'CLOSE_TAB': tabs = tabs.filter((tab) => tab.id !== message.tabId); return tabState()
    case 'PIN_TAB': pinnedKeys = [...new Set([...pinnedKeys, message.key])]; return tabState()
    case 'UNPIN_TAB': pinnedKeys = pinnedKeys.filter((key) => key !== message.key); return tabState()
    case 'START':
      if (state.active) return { type: 'ERROR', message: 'Finish the current timer first.' }
      state.active = { id: crypto.randomUUID(), title: message.title, todoId: message.todoId ?? null, mode: 'stopwatch', status: 'running', segmentStartedAt: now, accumulatedMs: 0, durationMs: null, completedAt: null }
      break
    case 'UPDATE_TITLE': if (state.active) state.active.title = message.title; break
    case 'STOP': {
      if (state.active) {
        const durationMs = elapsedMs(state.active, now)
        if (durationMs >= 1000) state.sessions.unshift({ id: state.active.id, title: state.active.title, mode: state.active.mode, startedAt: now - durationMs, endedAt: now, durationMs })
        state.active = null
      }
      break
    }
    case 'UPDATE_SETTINGS': state.settings = { ...state.settings, ...message.settings }; break
    case 'ADD_TODO': state.todos.push({ id: crypto.randomUUID(), text: message.text, done: false, createdAt: now }); break
    case 'TOGGLE_TODO': state.todos = state.todos.map((todo) => todo.id === message.id ? { ...todo, done: !todo.done } : todo); break
    case 'UPDATE_TODO': state.todos = state.todos.map((todo) => todo.id === message.id ? { ...todo, text: message.text } : todo); break
    case 'REMOVE_TODO': state.todos = state.todos.filter((todo) => todo.id !== message.id); break
    default: return { type: 'ERROR', message: 'This action is not simulated in the preview.' }
  }
  write(state)
  return { type: 'STATE', state }
}

// Only this standalone preview entry installs the mock. No extension is contacted.
const mockChrome = {
  runtime: { onMessage: messages, sendMessage: (message: ClientMessage, callback: (response: ServerMessage) => void) => { queueMicrotask(() => callback(handle(message))) } },
  storage: { local: { get: async () => ({ [STORAGE_KEY]: read() }), set: async (value: Record<string, AppState>) => { if (value[STORAGE_KEY]) write(value[STORAGE_KEY]) } }, onChanged: changes },
  tabs: { query: async () => tabs, remove: async (ids: number | number[]) => { tabs = tabs.filter((tab) => !(Array.isArray(ids) ? ids : [ids]).includes(tab.id)); tabChanges.emit() }, create: async () => {}, onCreated: tabChanges, onRemoved: tabChanges, onUpdated: tabChanges, onActivated: tabChanges, onMoved: tabChanges },
  windows: { onFocusChanged: event() },
  bookmarks: {
    getTree: async () => bookmarkTree,
    onCreated: bookmarkChanges,
    onRemoved: bookmarkChanges,
    onChanged: bookmarkChanges,
    onMoved: bookmarkChanges,
    onChildrenReordered: bookmarkChanges,
    onImportEnded: bookmarkChanges,
  },
  permissions: { request: async () => true },
}
Object.assign(window.chrome ?? ((window as unknown as { chrome: object }).chrome = {}), mockChrome)
document.getElementById('reset-preview')?.addEventListener('click', () => { write(seed()); location.reload() })
