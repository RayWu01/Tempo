import { useEffect, useMemo, useRef, useState } from 'react'
import type { SiteShortcut, TodoItem } from '../shared/types'
import { IconTimer, IconTrash } from './icons'
import { BookmarksPanel } from './BookmarksPanel'
import { SiteShortcuts } from './SiteShortcuts'

interface Props {
  todos: TodoItem[]
  shortcuts: SiteShortcut[]
  activeTodoId: string | null
  busy: boolean
  collapsed: boolean
  onToggleCollapse: () => void
  onAdd: (text: string) => Promise<boolean>
  onToggle: (id: string) => void
  onRename: (id: string, text: string) => void
  onRemove: (id: string) => void
  onUpsertShortcut: (input: {
    id?: string
    title: string
    url: string
  }) => Promise<boolean>
  onRemoveShortcut: (id: string) => Promise<boolean>
  onFocus: (todo: TodoItem) => void
  focusHint?: string | null
  onToast?: (message: string) => void
}

export function TodoPanel({
  todos,
  shortcuts,
  activeTodoId,
  busy,
  collapsed,
  onToggleCollapse,
  onAdd,
  onToggle,
  onRename,
  onRemove,
  onUpsertShortcut,
  onRemoveShortcut,
  onFocus,
  focusHint,
  onToast,
}: Props) {
  const [draft, setDraft] = useState('')
  const [pending, setPending] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)
  const [justDoneId, setJustDoneId] = useState<string | null>(null)
  const [showDone, setShowDone] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editDraft, setEditDraft] = useState('')
  const editRef = useRef<HTMLInputElement | null>(null)

  const list = todos ?? []

  const open = useMemo(() => list.filter((t) => !t.done), [list])
  const done = useMemo(() => list.filter((t) => t.done), [list])

  useEffect(() => {
    if (!activeTodoId) return
    const item = list.find((t) => t.id === activeTodoId)
    if (!item?.done) return
    setJustDoneId(item.id)
    const t = window.setTimeout(() => setJustDoneId(null), 2200)
    return () => window.clearTimeout(t)
  }, [activeTodoId, list])

  useEffect(() => {
    if (!editingId) return
    editRef.current?.focus()
    editRef.current?.select()
  }, [editingId])

  const submit = async () => {
    const text = draft.trim()
    if (!text || pending) return
    setPending(true)
    setLocalError(null)
    const ok = await onAdd(text)
    setPending(false)
    if (ok) {
      setDraft('')
      onToast?.('Todo added')
    } else {
      setLocalError('Could not add. Retry or reload the extension.')
    }
  }

  const beginEdit = (todo: TodoItem) => {
    setEditingId(todo.id)
    setEditDraft(todo.text)
  }

  const commitEdit = (todo: TodoItem) => {
    const next = editDraft.trim()
    setEditingId(null)
    if (!next) {
      setEditDraft(todo.text)
      return
    }
    if (next !== todo.text) onRename(todo.id, next)
  }

  const renderRow = (todo: TodoItem) => {
    const focusing = activeTodoId === todo.id
    const editing = editingId === todo.id
    return (
      <li
        key={todo.id}
        className={[
          todo.done ? 'done' : '',
          focusing ? 'focusing' : '',
          justDoneId === todo.id ? 'just-done' : '',
          editing ? 'editing' : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <div className="todo-row-main">
          <label className="todo-check-hit">
            <input
              type="checkbox"
              checked={todo.done}
              onChange={() => onToggle(todo.id)}
              aria-label={todo.done ? 'Mark as not done' : 'Mark as done'}
            />
            <span className="todo-check-box" aria-hidden />
          </label>

          {editing ? (
            <input
              ref={editRef}
              className="todo-edit-input"
              value={editDraft}
              aria-label="Edit todo"
              onChange={(e) => setEditDraft(e.target.value)}
              onBlur={() => commitEdit(todo)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  commitEdit(todo)
                }
                if (e.key === 'Escape') {
                  e.preventDefault()
                  setEditingId(null)
                  setEditDraft(todo.text)
                }
              }}
            />
          ) : (
            <button
              type="button"
              className="todo-text"
              title="Click to edit"
              onClick={() => beginEdit(todo)}
            >
              {todo.text}
            </button>
          )}
        </div>

        <div className="todo-actions">
          {!todo.done && (
            <button
              type="button"
              className="icon-action"
              title={busy && !focusing ? 'End the current focus session first' : 'Start focus with this todo'}
              aria-label="Focus"
              onClick={() => onFocus(todo)}
            >
              <IconTimer />
            </button>
          )}
          <button
            type="button"
            className="icon-action danger"
            title="Delete"
            aria-label="Delete"
            onClick={() => {
              onRemove(todo.id)
              onToast?.('Todo deleted')
            }}
          >
            <IconTrash />
          </button>
        </div>
      </li>
    )
  }

  if (collapsed) {
    return (
      <aside className="side-rail side-rail-left" aria-label="Todo (collapsed)">
        <button type="button" className="rail-toggle" onClick={onToggleCollapse} title="Expand Todo">
          <span>Todo</span>
        </button>
      </aside>
    )
  }

  return (
    <aside className="side-todo" aria-label="Todo">
      <section className="side-section side-todo-section">
        <header className="side-tabs-head">
          <h2>Todo</h2>
          <button
            type="button"
            className={`rail-mini${showDone ? ' active' : ''}`}
            onClick={() => setShowDone((v) => !v)}
            aria-expanded={showDone}
            title={showDone ? 'Back to todos' : 'View completed'}
          >
            Done
          </button>
        </header>

        {!showDone && (
          <form
            className="todo-add"
            onSubmit={(e) => {
              e.preventDefault()
              void submit()
            }}
          >
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Add a todo"
              aria-label="Add todo"
              disabled={pending}
            />
            <button type="submit" className="side-btn" disabled={pending}>
              {pending ? '…' : 'Add'}
            </button>
          </form>
        )}

        {localError && (
          <div className="side-error-row">
            <p className="side-error">{localError}</p>
            <button type="button" className="tab-action" onClick={() => void submit()}>
              Retry
            </button>
          </div>
        )}
        {focusHint && <p className="side-hint">{focusHint}</p>}

        <ul className={`todo-list${showDone ? ' done-list' : ''}`}>
          {showDone ? (
            done.length === 0 ? (
              <li className="tab-empty">No completed items yet</li>
            ) : (
              done.map(renderRow)
            )
          ) : (
            open.map(renderRow)
          )}
        </ul>

        {!showDone && (
          <>
            <SiteShortcuts
              shortcuts={shortcuts}
              onUpsert={onUpsertShortcut}
              onRemove={onRemoveShortcut}
            />
            <BookmarksPanel onToast={onToast} />
          </>
        )}
      </section>
    </aside>
  )
}
