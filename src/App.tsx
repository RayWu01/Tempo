import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { DayTimeline } from './components/DayTimeline'
import { SettingsPanel } from './components/SettingsPanel'
import { SideTools } from './components/SideTools'
import { Toast } from './components/Toast'
import { TodoPanel } from './components/TodoPanel'
import { useAppState } from './hooks/useAppState'
import { useToast } from './hooks/useToast'
import type { OpenTab } from './hooks/useOpenTabs'
import { dateLabel, greetingForHour } from './shared/greeting'
import { sessionTitleOrUntitled } from './shared/labels'
import { elapsedMs, formatClock } from './shared/timer'
import type { TodoItem } from './shared/types'

export default function App() {
  const { state, ready, error, dispatch } = useAppState()
  const { toast, showToast } = useToast()
  const [title, setTitle] = useState('')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [now, setNow] = useState(Date.now())
  const [focusHint, setFocusHint] = useState<string | null>(null)
  const [clockTick, setClockTick] = useState(() => new Date())
  const offeredMarkDoneRef = useRef<string | null>(null)
  const titleComposingRef = useRef(false)

  const active = state.active
  const busy = active?.status === 'running' || active?.status === 'paused'
  const leftOpen = state.settings.leftSidebarOpen
  const rightOpen = state.settings.rightSidebarOpen

  const offerMarkTodoDone = useCallback(
    (todoId: string | null | undefined, message: string) => {
      if (!todoId) {
        showToast(message)
        return
      }
      const todo = (state.todos ?? []).find((t) => t.id === todoId)
      if (!todo || todo.done) {
        showToast(message)
        return
      }
      showToast({
        message,
        actionLabel: 'Mark done',
        onAction: () => {
          void dispatch({ type: 'TOGGLE_TODO', id: todoId }).then((ok) => {
            if (ok) showToast('Todo marked done')
          })
        },
      })
    },
    [dispatch, showToast, state.todos],
  )

  useEffect(() => {
    if (active) setTitle(active.title)
    // Sync when a round starts or lands on completed (e.g. fill Untitled)
  }, [active?.id, active?.status])

  useEffect(() => {
    if (active?.status !== 'running') return
    const id = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(id)
  }, [active?.status])

  useEffect(() => {
    if (!focusHint) return
    const t = window.setTimeout(() => setFocusHint(null), 2600)
    return () => window.clearTimeout(t)
  }, [focusHint])

  /** Wall clock while idle — align to minute boundaries */
  useEffect(() => {
    const tick = () => setClockTick(new Date())
    tick()
    const msToNextMinute = 60_000 - (Date.now() % 60_000) + 20
    let intervalId: number | undefined
    const timeoutId = window.setTimeout(() => {
      tick()
      intervalId = window.setInterval(tick, 60_000)
    }, msToNextMinute)
    return () => {
      window.clearTimeout(timeoutId)
      if (intervalId != null) window.clearInterval(intervalId)
    }
  }, [])

  const wallClock = useMemo(() => {
    const h = String(clockTick.getHours()).padStart(2, '0')
    const m = String(clockTick.getMinutes()).padStart(2, '0')
    return `${h}:${m}`
  }, [clockTick])

  const display = useMemo(() => {
    // Idle / no session: wall clock; running shows elapsed
    if (!active || active.status === 'idle' || active.status === 'completed') {
      return wallClock
    }
    return formatClock(elapsedMs(active, now))
  }, [active, now, wallClock])

  const statusLabel = useMemo(() => {
    if (!active || active.status === 'idle' || active.status === 'completed') return 'Now'
    return 'Focusing…'
  }, [active])

  const timing = active?.status === 'running' || active?.status === 'paused'

  const primaryAction = () => {
    if (!timing) {
      void dispatch({ type: 'START', title }).then(() => {
        showToast(title.trim() ? `Started · ${title.trim()}` : 'Focus started')
      })
      return
    }
    const todoId = active?.todoId
    const sessionId = active?.id
    const label = sessionTitleOrUntitled(active?.title ?? '')
    void dispatch({ type: 'STOP' }).then((ok) => {
      if (!ok || !sessionId) return
      if (offeredMarkDoneRef.current === sessionId) return
      offeredMarkDoneRef.current = sessionId
      offerMarkTodoDone(todoId, `Ended · ${label}`)
    })
  }

  const primaryLabel = timing ? 'End' : 'Start Timer'

  const startFromTodo = (todo: TodoItem) => {
    if (busy) {
      setFocusHint('End the current focus session first')
      showToast('End the current focus session first')
      return
    }
    setFocusHint(null)
    setTitle(todo.text)
    void dispatch({
      type: 'START',
      title: todo.text,
      todoId: todo.id,
    }).then(() => showToast(`Focus · ${todo.text}`))
  }

  const startFromTab = (tab: OpenTab) => {
    if (busy) {
      showToast('End the current focus session first')
      return
    }
    const label = tab.title.trim() || 'Untitled page'
    setTitle(label)
    void dispatch({ type: 'START', title: label }).then(() =>
      showToast(`Focus · ${label}`),
    )
  }

  const shellClass = [
    'shell',
    leftOpen ? '' : 'shell-left-collapsed',
    rightOpen ? '' : 'shell-right-collapsed',
  ]
    .filter(Boolean)
    .join(' ')

  const greet = greetingForHour(clockTick.getHours())
  const today = dateLabel(clockTick)

  return (
    <div className={shellClass}>
      <TodoPanel
        todos={state.todos ?? []}
        shortcuts={state.shortcuts ?? []}
        activeTodoId={active?.todoId ?? null}
        busy={Boolean(busy)}
        collapsed={!leftOpen}
        onToggleCollapse={() =>
          void dispatch({
            type: 'UPDATE_SETTINGS',
            settings: { leftSidebarOpen: !leftOpen },
          })
        }
        onAdd={(text) => dispatch({ type: 'ADD_TODO', text })}
        onToggle={(id) => void dispatch({ type: 'TOGGLE_TODO', id })}
        onRename={(id, text) => void dispatch({ type: 'UPDATE_TODO', id, text })}
        onRemove={(id) => void dispatch({ type: 'REMOVE_TODO', id })}
        onUpsertShortcut={(input) => dispatch({ type: 'UPSERT_SHORTCUT', ...input })}
        onRemoveShortcut={(id) => dispatch({ type: 'REMOVE_SHORTCUT', id })}
        onFocus={startFromTodo}
        focusHint={focusHint}
        onToast={showToast}
      />

      <div className="page">
        <header className="top">
          <div>
            <p className="brand">{greet}</p>
            <p className="brand-sub">
              {today}
              <span className="brand-sep">·</span>
              Tempo
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            aria-label="Settings"
            onClick={() => setSettingsOpen(true)}
          >
            Settings
          </button>
        </header>

        <main className="stage">
          <p className={`status ${active?.status === 'running' ? 'live' : ''}`}>
            {statusLabel || '\u00a0'}
          </p>
          <div className={`clock ${active?.status === 'running' ? 'live' : ''}`}>{display}</div>

          <label className="title-field">
            <span className="sr-only">Task</span>
            <input
              value={title}
              placeholder="Enter task name"
              onCompositionStart={() => {
                titleComposingRef.current = true
              }}
              onCompositionEnd={(e) => {
                titleComposingRef.current = false
                const next = e.currentTarget.value
                setTitle(next)
                if (active) void dispatch({ type: 'UPDATE_TITLE', title: next })
              }}
              onChange={(e) => {
                const next = e.target.value
                setTitle(next)
                if (active && !titleComposingRef.current) {
                  void dispatch({ type: 'UPDATE_TITLE', title: next })
                }
              }}
            />
          </label>

          <div className="actions">
            <button type="button" className="primary" onClick={primaryAction}>
              {primaryLabel}
            </button>
          </div>

          {error && <p className="error">{error}</p>}
          {!ready && <p className="hint">Loading…</p>}
        </main>

        <DayTimeline
          sessions={state.sessions}
          active={active}
          now={Math.max(now, clockTick.getTime())}
          onUpdateSession={(patch) => void dispatch({ type: 'UPDATE_SESSION', ...patch })}
          onDeleteSession={(id) => void dispatch({ type: 'DELETE_SESSION', id })}
        />

        <SettingsPanel
          open={settingsOpen}
          settings={state.settings}
          onClose={() => setSettingsOpen(false)}
          onChange={(settings) => void dispatch({ type: 'UPDATE_SETTINGS', settings })}
        />
      </div>

      <SideTools
        collapsed={!rightOpen}
        onToggleCollapse={() =>
          void dispatch({
            type: 'UPDATE_SETTINGS',
            settings: { rightSidebarOpen: !rightOpen },
          })
        }
        onFocusTab={startFromTab}
        onToast={showToast}
      />

      <Toast toast={toast} />
    </div>
  )
}
