import type { Session } from './types'
import { sessionTitleOrUntitled } from './labels'

export function groupDayEntries(entries: Session[]) {
  const groups = new Map<string, { title: string; durationMs: number; entries: Session[] }>()
  for (const entry of [...entries].sort((a, b) => a.startedAt - b.startedAt)) {
    const title = sessionTitleOrUntitled(entry.title.trim())
    const group = groups.get(title) ?? { title, durationMs: 0, entries: [] }
    group.durationMs += entry.durationMs
    group.entries.push(entry)
    groups.set(title, group)
  }
  return [...groups.values()].sort((a, b) => b.durationMs - a.durationMs)
}

export function dateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function nextDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1)
}

/** Split overnight sessions at local midnight; preserve recorded active duration. */
export function dayEntries(sessions: Session[], date: Date): Session[] {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
  const end = nextDay(date).getTime()
  return sessions.flatMap((session) => {
    const from = Math.max(start, session.startedAt)
    const to = Math.min(end, session.endedAt)
    const span = session.endedAt - session.startedAt
    if (!Number.isFinite(span) || span <= 0 || to <= from || !Number.isFinite(session.durationMs) || session.durationMs <= 0) return []
    return [{ ...session, startedAt: from, endedAt: to, durationMs: session.durationMs * ((to - from) / span) }]
  }).sort((a, b) => a.startedAt - b.startedAt)
}

export function durationLabel(ms: number): string {
  if (ms <= 0) return '0m'
  if (ms < 60_000) return '<1m'
  const minutes = Math.floor(ms / 60_000)
  return minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes}m`
}

export function heatLevel(ms: number): number {
  return ms <= 0 ? 0 : ms < 3_600_000 ? 1 : ms < 7_200_000 ? 2 : ms < 14_400_000 ? 3 : 4
}
