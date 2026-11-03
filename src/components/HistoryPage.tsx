import { useEffect, useMemo, useState } from 'react'
import { useAppState } from '../hooks/useAppState'
import { dateKey, dayEntries, durationLabel, heatLevel } from '../shared/history'
import { HistoryDay } from './HistoryDay'
import type { Session } from '../shared/types'

const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export function HistoryPage() {
  const { state, ready, error, dispatch } = useAppState()
  const [deleted, setDeleted] = useState<Session[]>([])
  const [restoring, setRestoring] = useState(false)
  const [today, setToday] = useState(() => new Date())
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1))
  const [selected, setSelected] = useState(() => new Date(today.getFullYear(), today.getMonth(), today.getDate()))
  useEffect(() => {
    document.title = 'History · Tempo'
    const tick = window.setInterval(() => setToday(new Date()), 60_000)
    return () => window.clearInterval(tick)
  }, [])
  const days = useMemo(() => Array.from(
    { length: new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate() },
    (_, i) => {
      const date = new Date(month.getFullYear(), month.getMonth(), i + 1)
      const entries = dayEntries(state.sessions, date)
      return { date, total: entries.reduce((sum, entry) => sum + entry.durationMs, 0) }
    },
  ), [month, state.sessions])
  const entries = useMemo(() => dayEntries(state.sessions, selected), [state.sessions, selected])
  const total = days.reduce((sum, day) => sum + day.total, 0)
  const recordedDays = days.filter((day) => day.total > 0).length
  const dayTotal = entries.reduce((sum, entry) => sum + entry.durationMs, 0)
  const currentMonth = month.getFullYear() === today.getFullYear() && month.getMonth() === today.getMonth()
  const shiftMonth = (offset: number) => {
    const next = new Date(month.getFullYear(), month.getMonth() + offset, 1)
    setMonth(next)
    const last = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate()
    const isCurrentMonth = next.getMonth() === today.getMonth() && next.getFullYear() === today.getFullYear()
    const day = Math.min(selected.getDate(), isCurrentMonth ? today.getDate() : last)
    setSelected(new Date(next.getFullYear(), next.getMonth(), day))
  }
  const resetToday = () => {
    setMonth(new Date(today.getFullYear(), today.getMonth(), 1))
    setSelected(new Date(today.getFullYear(), today.getMonth(), today.getDate()))
  }

  return <main className="history-page">
    <header className="history-top"><a href="index.html">← Timer</a><span>Tempo / History</span><span>Stored on this device</span></header>
    <section aria-label="Monthly focus history">
      <div className="history-heading">
        <div><p className="history-eyebrow">YOUR TIME, OVER TIME</p><h1>{month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</h1></div>
        <nav aria-label="Month navigation"><button onClick={resetToday}>Today</button><button aria-label="Previous month" onClick={() => shiftMonth(-1)}>←</button><button aria-label="Next month" disabled={currentMonth} onClick={() => shiftMonth(1)}>→</button></nav>
      </div>
      <div className="history-summary"><span><strong>{durationLabel(total)}</strong> total</span><span><strong>{recordedDays}</strong> recorded days</span><span title="Average across days with recorded sessions"><strong>{durationLabel(recordedDays ? total / recordedDays : 0)}</strong> / recorded day</span></div>
      {error && <p role="alert" className="error">{error}</p>}
      {!ready ? <p role="status">Loading your records…</p> : <>
        <div className="history-calendar" aria-label="Select a day to view its records">
          {weekdays.map((day) => <span className="history-weekday" key={day}>{day}</span>)}
          {Array.from({ length: (month.getDay() + 6) % 7 }, (_, i) => <span key={`blank-${i}`} />)}
          {days.map(({ date, total: duration }) => <button key={dateKey(date)}
            className={`history-day heat-${heatLevel(duration)}${dateKey(date) === dateKey(today) ? ' is-today' : ''}`}
            aria-pressed={dateKey(date) === dateKey(selected)}
            aria-label={`${date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}, ${durationLabel(duration)} recorded${dateKey(date) === dateKey(today) ? ', today' : ''}`}
            title={`${dateKey(date)} · ${durationLabel(duration)}`}
            disabled={dateKey(date) > dateKey(today)} onClick={() => setSelected(date)}>
            <span>{date.getDate()}</span><small>{duration > 0 ? durationLabel(duration) : '—'}</small>
          </button>)}
        </div>
        <div className="history-legend"><span>Recorded time</span>{['None', '<1h', '1–2h', '2–4h', '4h+'].map((label, i) => <span key={label}><i className={`heat-${i}`} />{label}</span>)}</div>
      </>}
    </section>
    <section className="history-detail" aria-label="Selected day records" aria-live="polite">
      <div className="history-detail-heading"><h2>{selected.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })}</h2><span>{durationLabel(dayTotal)}</span></div>
      {ready && entries.length === 0 ? <p className="history-empty">No time recorded on this day.</p> : <>
        <HistoryDay key={dateKey(selected)} entries={entries} date={selected} sessions={state.sessions}
          onSave={(patch) => dispatch({ type: 'UPDATE_SESSION', ...patch })}
          onDelete={async (record) => {
            const removed = await dispatch({ type: 'DELETE_SESSION', id: record.id })
            if (removed) setDeleted((previous) => [...previous, record])
            return removed
          }} />
      </>}
    </section>
    {deleted.length > 0 && <div className="history-undo" role="status"><span>Record deleted · {deleted.at(-1)?.title || 'Untitled'}</span><button disabled={restoring} onClick={async () => {
      const record = deleted.at(-1)
      if (!record || restoring) return
      setRestoring(true)
      if (await dispatch({ type: 'RESTORE_SESSION', session: record })) setDeleted((previous) => previous.filter((item) => item.id !== record.id))
      setRestoring(false)
    }}>Undo</button></div>}
    <footer className="history-footer">A quiet record of where your time went.</footer>
  </main>
}
