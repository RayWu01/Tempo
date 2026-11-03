import { buildDayColorMap, colorFromDayMap } from '../shared/colors'
import { groupDayEntries } from '../shared/history'
import { entryEndMinute, timelineRange, timelineTicks, timelinePosition } from '../shared/timeline'
import { sessionTitleOrUntitled } from '../shared/labels'
import { formatClock } from '../shared/timer'
import type { Session } from '../shared/types'
import type { SessionPatch } from '../shared/storage'
import { HistoryRecord } from './HistoryRecord'

const time = (ts: number) => new Date(ts).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

export function HistoryDay({ entries, date, sessions, onSave, onDelete }: {
  entries: Session[]; date: Date; sessions: Session[]
  onSave: (patch: SessionPatch) => Promise<boolean>
  onDelete: (record: Session) => Promise<boolean>
}) {
  const ordered = [...entries].sort((a, b) => a.startedAt - b.startedAt)
  const colors = buildDayColorMap(ordered.map((entry) => entry.title))
  const groups = groupDayEntries(ordered)
  const total = groups.reduce((sum, group) => sum + group.durationMs, 0)
  const endMinute = (entry: Session) => entryEndMinute(entry, date)
  const endLabel = (entry: Session) => endMinute(entry) === 1440 ? '24:00' : time(entry.endedAt)
  const range = timelineRange(ordered, date)
  const { start, end } = range
  const span = end - start
  const ticks = timelineTicks(range)

  return <>
    <div className="history-day-rail" role="img" aria-label="Task-colored daily timeline; task names and exact times are available in the summaries below">
      {ordered.map((entry) => <span key={entry.id} style={{ ...timelinePosition(entry, date, range), background: colorFromDayMap(colors, entry.title) }} title={`${sessionTitleOrUntitled(entry.title)} · ${time(entry.startedAt)}–${endLabel(entry)} · ${formatClock(entry.durationMs)}`} />)}
    </div>
    <div className="history-hours">{ticks.map((tick) => <span key={tick} style={{ left: `${(tick - start) / span * 100}%` }}>{String(tick / 60).padStart(2, '0')}</span>)}</div>
    <div className="history-task-list">
      {groups.map((group) => {
        const color = colorFromDayMap(colors, group.title)
        return <details className="history-task" key={group.title}>
          <summary>
            <span className="history-task-dot" style={{ background: color }} aria-hidden="true" />
            <span className="history-task-name">{group.title}</span>
            <span className="history-task-bar" aria-hidden="true"><span style={{ width: `${total ? group.durationMs / total * 100 : 0}%`, background: color }} /></span>
            <span className="history-task-duration">{formatClock(group.durationMs)}</span>
            <span className="history-task-chevron" aria-hidden="true">›</span>
          </summary>
          <ol className="history-task-entries" aria-label={`${group.title} time segments`}>
            {group.entries.map((entry) => {
              const record = sessions.find((session) => session.id === entry.id)
              return record && <HistoryRecord key={entry.id} record={record} label={`${time(entry.startedAt)} — ${endLabel(entry)}`} duration={entry.durationMs} onSave={onSave} onDelete={onDelete} />
            })}
          </ol>
        </details>
      })}
    </div>
  </>
}
