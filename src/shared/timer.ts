import type { ActiveTimer } from './types'

export function elapsedMs(active: ActiveTimer, now = Date.now()): number {
  if (active.status === 'running' && active.segmentStartedAt != null) {
    return active.accumulatedMs + (now - active.segmentStartedAt)
  }
  if (active.status === 'completed' && active.durationMs != null) {
    return active.durationMs
  }
  return active.accumulatedMs
}

export function formatClock(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000))
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
  }
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

export function dayKey(ts: number): string {
  const d = new Date(ts)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function startOfDay(ts = Date.now()): number {
  const d = new Date(ts)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

export function endOfDay(ts = Date.now()): number {
  return startOfDay(ts) + 24 * 60 * 60 * 1000
}
