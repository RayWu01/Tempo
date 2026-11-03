import { useEffect, useRef, useState } from 'react'
import { buildDayColorMap, colorFromDayMap } from '../shared/colors'
import { sessionTitleOrUntitled } from '../shared/labels'
import { formatClock } from '../shared/timer'
import { dateKey, dayEntries } from '../shared/history'
import { liveSession, timelineRange, timelineTicks, timelinePosition } from '../shared/timeline'
import type { ActiveTimer, Session } from '../shared/types'
import { IconTrash } from './icons'

interface Props {
  sessions: Session[]
  active: ActiveTimer | null
  now: number
  onUpdateSession: (patch: {
    id: string
    title: string
    startedAt: number
    endedAt: number
  }) => void
  onDeleteSession: (id: string) => void
}

function titleKey(title: string): string {
  return sessionTitleOrUntitled(title)
}

function toTimeValue(ts: number): string {
  const d = new Date(ts)
  return [d.getHours(), d.getMinutes(), d.getSeconds()].map((value) => String(value).padStart(2, '0')).join(':')
}

/** Apply local time onto the calendar day of `baseTs`. */
function applyTimeOnDay(baseTs: number, hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(hhmm.trim())
  if (!m) return null
  const h = Number(m[1])
  const min = Number(m[2])
  const sec = Number(m[3] ?? 0)
  if (h < 0 || h > 23 || min < 0 || min > 59 || sec > 59) return null
  const d = new Date(baseTs)
  d.setHours(h, min, sec, 0)
  return d.getTime()
}

type ProjectStat = {
  key: string
  title: string
  totalMs: number
  color: string
  entries: Session[]
}

export function DayTimeline({ sessions, active: activeTimer, now, onUpdateSession, onDeleteSession }: Props) {
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draftTitle, setDraftTitle] = useState('')
  const [draftStart, setDraftStart] = useState('')
  const [draftEnd, setDraftEnd] = useState('')
  const [editError, setEditError] = useState<string | null>(null)
  const titleRef = useRef<HTMLInputElement | null>(null)
  const editZoneRef = useRef<HTMLDivElement | null>(null)

  const date = new Date(now)
  const day = dateKey(date)
  const todaySessions = dayEntries(sessions, date)
  const live = liveSession(activeTimer, now)
  const railEntries = dayEntries(live ? [...sessions, live] : sessions, date)
  const [retainedRange, setRetainedRange] = useState(() => ({ day, ...timelineRange(railEntries, date) }))
  const range = timelineRange(railEntries, date, retainedRange.day === day ? retainedRange : undefined)
  if (retainedRange.day !== day || retainedRange.start !== range.start || retainedRange.end !== range.end) {
    setRetainedRange({ day, ...range })
  }
  const ticks = timelineTicks(range)

  const dayColors = buildDayColorMap(railEntries.map((s) => s.title))

  const projects = (() => {
    const map = new Map<string, ProjectStat>()
    for (const s of todaySessions) {
      const key = titleKey(s.title)
      const existing = map.get(key)
      if (existing) {
        existing.totalMs += s.durationMs
        existing.entries.push(s)
      } else {
        map.set(key, {
          key,
          title: sessionTitleOrUntitled(s.title),
          totalMs: s.durationMs,
          color: colorFromDayMap(dayColors, s.title),
          entries: [s],
        })
      }
    }
    return [...map.values()]
  })()

  const editingSession = editingId
    ? sessions.find((s) => s.id === editingId) ?? null
    : null

  useEffect(() => {
    if (!editingId) return
    titleRef.current?.focus()
    titleRef.current?.select()
  }, [editingId])

  const beginEditSession = (session: Session) => {
    setEditingId(session.id)
    setDraftTitle(session.title)
    setDraftStart(toTimeValue(session.startedAt))
    setDraftEnd(toTimeValue(session.endedAt))
    setEditError(null)
  }

  const cancelEdit = () => {
    setEditingId(null)
    setDraftTitle('')
    setDraftStart('')
    setDraftEnd('')
    setEditError(null)
  }

  /** Hide editor when interacting outside edit row / timeline blocks */
  useEffect(() => {
    if (!editingId) return
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target
      if (!(target instanceof Node)) return
      if (editZoneRef.current?.contains(target)) return
      if (target instanceof Element && target.closest('.timeline-block')) return
      cancelEdit()
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => document.removeEventListener('pointerdown', onPointerDown, true)
  }, [editingId])

  const commitEdit = () => {
    if (!editingSession) {
      cancelEdit()
      return
    }
    // Renaming a short record must not round its boundaries down to minutes.
    const startedAt = draftStart === toTimeValue(editingSession.startedAt) ? editingSession.startedAt : applyTimeOnDay(editingSession.startedAt, draftStart)
    const endedAt = draftEnd === toTimeValue(editingSession.endedAt) ? editingSession.endedAt : applyTimeOnDay(editingSession.endedAt, draftEnd)
    if (startedAt == null || endedAt == null) {
      setEditError('Enter a valid time, e.g. 11:06')
      return
    }
    if (endedAt <= startedAt) {
      setEditError('End time must be after start time')
      return
    }
    setEditError(null)
    onUpdateSession({
      id: editingSession.id,
      title: draftTitle.trim(),
      startedAt,
      endedAt,
    })
    setEditingId(null)
  }

  const deleteEditing = () => {
    if (!editingSession) return
    if (!window.confirm('Delete this focus session?')) return
    const id = editingSession.id
    cancelEdit()
    onDeleteSession(id)
  }

  return (
    <section className="timeline" aria-label="Today timeline">
      <header className="timeline-head">
        <h2>Today</h2>
        <a className="history-link" href="index.html#history" target="_blank" rel="noopener noreferrer">History ↗</a>
      </header>

      <div className="timeline-track" role="group" aria-label={`Today focus timeline, ${range.start / 60}:00–${range.end / 60}:00`}>
        <div className="timeline-hours">
          {ticks.map((minute) => (
            <span
              key={minute}
              style={{ left: `${((minute - range.start) / (range.end - range.start)) * 100}%` }}
            >
              {String(minute / 60).padStart(2, '0')}
            </span>
          ))}
        </div>
        <div className="timeline-rail">
          {railEntries.map((s) => {
            const pos = timelinePosition(s, date, range)
            const isLive = s.id === live?.id
            const color = colorFromDayMap(dayColors, s.title)
            const active = editingId === s.id
            return (
              <button
                key={s.id}
                type="button"
                className={`timeline-block${active ? ' editing' : ''}`}
                style={{
                  left: pos.left,
                  width: pos.width,
                  background: color,
                }}
                title={`${sessionTitleOrUntitled(s.title)} · ${formatClock(s.durationMs)} ${isLive ? '(recording)' : '(click to edit)'}`}
                aria-label={`${sessionTitleOrUntitled(s.title)} · ${formatClock(s.durationMs)}${isLive ? ' · Recording' : ''}`}
                aria-disabled={isLive}
                onClick={() => { if (!isLive) beginEditSession(sessions.find((record) => record.id === s.id) ?? s) }}
              />
            )
          })}
        </div>
      </div>

      {editingSession ? (
        <div className="block-edit" ref={editZoneRef}>
          <label className="block-edit-field">
            <span>Start</span>
            <input
              type="time"
              step="1"
              value={draftStart}
              onChange={(e) => {
                setDraftStart(e.target.value)
                setEditError(null)
              }}
            />
          </label>
          <label className="block-edit-field">
            <span>End</span>
            <input
              type="time"
              step="1"
              value={draftEnd}
              onChange={(e) => {
                setDraftEnd(e.target.value)
                setEditError(null)
              }}
            />
          </label>
          <label className="block-edit-field block-edit-title">
            <span>Task</span>
            <input
              ref={titleRef}
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              placeholder="Task name for this block"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  commitEdit()
                }
                if (e.key === 'Escape') {
                  e.preventDefault()
                  cancelEdit()
                }
              }}
            />
          </label>
          <div className="block-edit-actions">
            <button type="button" className="side-btn" onClick={() => commitEdit()}>
              Save
            </button>
            <button
              type="button"
              className="icon-action danger"
              title="Delete this block"
              aria-label="Delete this block"
              onClick={deleteEditing}
            >
              <IconTrash />
            </button>
          </div>
          {editError ? <p className="block-edit-error">{editError}</p> : null}
        </div>
      ) : null}

      {projects.length === 0 ? (
        <p className="project-empty">No focus sessions today</p>
      ) : (
        <div className="today-projects" aria-label="Today totals by task">
          {projects.map((p) => (
            <details className="today-project" key={`${day}:${p.key}`}>
              <summary>
              <span className="session-dot" style={{ background: p.color }} aria-hidden />
              <span className="project-name">{p.title}</span>
              <span className="session-dur">{formatClock(p.totalMs)}</span>
              <span className="history-task-chevron" aria-hidden="true">›</span>
              </summary>
              <ol className="today-project-entries" aria-label={`${p.title} time segments`}>
                {p.entries.map((entry) => <li key={entry.id}>
                  <span>{toTimeValue(entry.startedAt)} — {dateKey(new Date(entry.endedAt)) !== day ? '24:00' : toTimeValue(entry.endedAt)}</span>
                  <span className="session-dur">{formatClock(entry.durationMs)}</span>
                  <button type="button" className="today-entry-edit" aria-label={`Edit ${p.title}, ${toTimeValue(entry.startedAt)}`} onClick={() => beginEditSession(sessions.find((record) => record.id === entry.id) ?? entry)}>Edit</button>
                </li>)}
              </ol>
            </details>
          ))}
        </div>
      )}
    </section>
  )
}
