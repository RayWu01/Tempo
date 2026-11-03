import { useState } from 'react'
import { dateKey } from '../shared/history'
import { formatClock } from '../shared/timer'
import type { Session } from '../shared/types'
import type { SessionPatch } from '../shared/storage'

function localTime(timestamp: number) {
  const date = new Date(timestamp)
  return `${dateKey(date)}T${[date.getHours(), date.getMinutes(), date.getSeconds()].map((n) => String(n).padStart(2, '0')).join(':')}`
}

export function HistoryRecord({ record, label, duration, onSave, onDelete }: {
  record: Session; label: string; duration: number
  onSave: (patch: SessionPatch) => Promise<boolean>
  onDelete: (record: Session) => Promise<boolean>
}) {
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(record.title)
  const [start, setStart] = useState(localTime(record.startedAt))
  const [end, setEnd] = useState(localTime(record.endedAt))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  // Keep millisecond precision when a date/time field has not changed.
  const startedAt = start === localTime(record.startedAt) ? record.startedAt : new Date(start).getTime()
  const endedAt = end === localTime(record.endedAt) ? record.endedAt : new Date(end).getTime()
  const changedTime = startedAt !== record.startedAt || endedAt !== record.endedAt
  const valid = Number.isFinite(startedAt) && Number.isFinite(endedAt) && endedAt - startedAt >= 1000
  const beginEdit = () => {
    setTitle(record.title)
    setStart(localTime(record.startedAt))
    setEnd(localTime(record.endedAt))
    setError('')
    setEditing(true)
  }
  return <li className="history-record">
    <div className="history-record-line"><span>{label}</span><span className="history-record-duration">{formatClock(duration)}</span>
      {!editing && <button className="history-record-edit" onClick={beginEdit} aria-label={`Edit ${record.title || 'Untitled'}, ${label}`}>Edit</button>}
    </div>
    {editing && <form className="history-record-form" onSubmit={async (event) => {
      event.preventDefault()
      if (!valid || busy) return
      setBusy(true)
      const saved = await onSave({ id: record.id, title, startedAt, endedAt })
      setBusy(false)
      if (saved) setEditing(false)
      else setError('Could not save. Please try again.')
    }}>
      <fieldset disabled={busy}>
        <label>Name<input autoFocus value={title} placeholder="Untitled" onChange={(event) => setTitle(event.target.value)} /></label>
        <div className="history-record-times">
          <label>Start<input type="datetime-local" step="1" required value={start} onChange={(event) => setStart(event.target.value)} /></label>
          <label>End<input type="datetime-local" step="1" required value={end} onChange={(event) => setEnd(event.target.value)} /></label>
        </div>
        {dateKey(new Date(record.startedAt)) !== dateKey(new Date(record.endedAt)) && <p>This record spans multiple days. Changes apply to the entire record.</p>}
        <p role={valid ? undefined : 'alert'}>{valid ? `Duration · ${formatClock(changedTime ? endedAt - startedAt : record.durationMs)}` : 'End must be at least one second after start.'}</p>
        {error && <p role="alert">{error}</p>}
        <div className="history-record-actions">
          <button type="button" className="history-record-delete" onClick={async () => {
            setBusy(true)
            const removed = await onDelete(record)
            if (!removed) { setBusy(false); setError('Could not delete. Please try again.') }
          }}>Delete record</button>
          <button type="button" onClick={() => setEditing(false)}>Cancel</button>
          <button type="submit" className="history-record-save" disabled={!valid}>Save</button>
        </div>
      </fieldset>
    </form>}
  </li>
}
