import { dateKey } from './history'
import { elapsedMs } from './timer'
import type { ActiveTimer, Session } from './types'

export type TimelineRange = { start: number; end: number }
export const DEFAULT_RANGE: TimelineRange = { start: 540, end: 1200 }

export function minuteOfDay(timestamp: number): number {
  const date = new Date(timestamp)
  return date.getHours() * 60 + date.getMinutes() + date.getSeconds() / 60 + date.getMilliseconds() / 60000
}

export function entryEndMinute(entry: Session, date: Date): number {
  return dateKey(new Date(entry.endedAt)) !== dateKey(date) ? 1440 : minuteOfDay(entry.endedAt)
}

/** Entries must already be clipped to the selected local day. */
export function timelineRange(entries: Session[], date: Date, previous = DEFAULT_RANGE): TimelineRange {
  return {
    start: Math.min(previous.start, DEFAULT_RANGE.start, ...entries.map((entry) => Math.floor(minuteOfDay(entry.startedAt) / 60) * 60)),
    end: Math.max(previous.end, DEFAULT_RANGE.end, ...entries.map((entry) => Math.ceil(entryEndMinute(entry, date) / 60) * 60)),
  }
}

export function timelineTicks({ start, end }: TimelineRange): number[] {
  const step = end - start > 1080 ? 240 : 180
  const ticks = [start]
  for (let tick = Math.ceil(start / step) * step; tick < end; tick += step) {
    if (tick - start >= 120 && end - tick >= 120) ticks.push(tick)
  }
  return [...ticks, end]
}

export function timelinePosition(entry: Session, date: Date, range: TimelineRange) {
  const start = minuteOfDay(entry.startedAt)
  const end = entryEndMinute(entry, date)
  return { left: `${(start - range.start) / (range.end - range.start) * 100}%`, width: `${Math.max(0, end - start) / (range.end - range.start) * 100}%` }
}

/** Match the service worker's final session boundaries without writing a live record. */
export function liveSession(active: ActiveTimer | null, now: number): Session | null {
  if (!active || active.status !== 'running' || active.segmentStartedAt == null) return null
  const end = Math.max(now, active.segmentStartedAt)
  const duration = Math.max(1, elapsedMs(active, end))
  return { id: `live:${active.id}`, title: active.title, mode: active.mode, startedAt: end - duration, endedAt: end, durationMs: duration }
}
