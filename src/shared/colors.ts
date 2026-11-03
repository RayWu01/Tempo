import { isUntitledSessionTitle, UNTITLED_SESSION } from './labels'

/**
 * Day-order palette — assigned by first appearance today, not by title hash.
 * Hues are maximally separated for same-day distinction.
 */
const DAY_PALETTE = [
  '#2563eb', // blue
  '#ea580c', // orange
  '#16a34a', // green
  '#9333ea', // purple
  '#0891b2', // cyan
  '#dc2626', // red
  '#ca8a04', // gold
  '#db2777', // pink
] as const

const UNTITLED_KEY = UNTITLED_SESSION
/** Distinct from rail grey so untitled blocks stay visible */
const UNTITLED_COLOR = '#57534e'

function titleKey(title: string): string {
  return isUntitledSessionTitle(title) ? UNTITLED_KEY : title.trim()
}

/** Map title → color by order of first appearance (stable for the day view). */
export function buildDayColorMap(titlesInOrder: string[]): Map<string, string> {
  const map = new Map<string, string>()
  let index = 0
  for (const title of titlesInOrder) {
    const key = titleKey(title)
    if (map.has(key)) continue
    if (key === UNTITLED_KEY) {
      map.set(key, UNTITLED_COLOR)
      continue
    }
    map.set(key, DAY_PALETTE[index % DAY_PALETTE.length])
    index += 1
  }
  return map
}

export function colorFromDayMap(map: Map<string, string>, title: string): string {
  return map.get(titleKey(title)) ?? UNTITLED_COLOR
}

/** Soft fill — light wash of the same hue */
export function softColorForTitle(color: string): string {
  return `color-mix(in srgb, ${color} 18%, transparent)`
}
