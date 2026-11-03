import type { OpenTab } from './tabs'

export const PREVIEW_COUNT = 5

/** Homepages that deserve a single “Home pages” bucket */
const HOMEPAGE_RULES: Array<{ label: string; test: (u: URL) => boolean }> = [
  {
    label: 'Gmail',
    test: (u) =>
      (u.hostname === 'mail.google.com' || u.hostname === 'gmail.com') &&
      (u.pathname === '/' || u.pathname.startsWith('/mail/u/')),
  },
  {
    label: 'GitHub',
    test: (u) => u.hostname === 'github.com' && (u.pathname === '/' || u.pathname === ''),
  },
  {
    label: 'YouTube',
    test: (u) =>
      (u.hostname === 'www.youtube.com' || u.hostname === 'youtube.com') &&
      (u.pathname === '/' || u.pathname === ''),
  },
  {
    label: 'X',
    test: (u) =>
      (u.hostname === 'x.com' || u.hostname === 'twitter.com') &&
      (u.pathname === '/' || u.pathname === '/home'),
  },
  {
    label: 'LinkedIn',
    test: (u) =>
      u.hostname.endsWith('linkedin.com') &&
      (u.pathname === '/' || u.pathname === '/feed/' || u.pathname === '/feed'),
  },
]

export type TabGroup = {
  key: string
  label: string
  tabs: OpenTab[]
  kind: 'homepage' | 'domain' | 'pinned' | 'other'
}

/** Domain/homepage groups need at least this many tabs to stand alone */
const MIN_GROUP_SIZE = 3

export function parseUrl(url: string): URL | null {
  try {
    return new URL(url)
  } catch {
    return null
  }
}

/** Host label; localhost shows port so projects stay distinct */
export function hostLabel(url: string): string {
  const u = parseUrl(url)
  if (!u) return url || ''
  if (u.protocol === 'file:') return 'Local files'
  if (u.protocol === 'chrome:' || u.protocol === 'chrome-extension:') {
    return u.hostname || u.protocol.replace(':', '')
  }
  const host = u.hostname.replace(/^www\./, '')
  if (host === 'localhost' || host === '127.0.0.1' || host.endsWith('.localhost')) {
    return u.port ? `${host}:${u.port}` : host
  }
  return host
}

function homepageMatch(url: string): boolean {
  const u = parseUrl(url)
  if (!u) return false
  return HOMEPAGE_RULES.some((rule) => rule.test(u))
}

function pinKeyOf(tab: OpenTab): string {
  const url = tab.url.trim()
  if (url && !url.startsWith('chrome://newtab') && !url.startsWith('chrome://new-tab-page')) {
    return url
  }
  return `id:${tab.id}`
}

export function groupTabs(tabs: OpenTab[], pinnedKeys: string[]): TabGroup[] {
  const pinned: OpenTab[] = []
  const homes: OpenTab[] = []
  const byDomain = new Map<string, OpenTab[]>()

  for (const tab of tabs) {
    if (pinnedKeys.includes(pinKeyOf(tab))) {
      pinned.push(tab)
      continue
    }
    if (homepageMatch(tab.url)) {
      homes.push(tab)
      continue
    }
    const label = hostLabel(tab.url) || 'Other'
    const list = byDomain.get(label) ?? []
    list.push(tab)
    byDomain.set(label, list)
  }

  const groups: TabGroup[] = []
  if (pinned.length) {
    groups.push({ key: '__pinned__', label: 'Pinned', tabs: pinned, kind: 'pinned' })
  }

  const others: OpenTab[] = []

  if (homes.length >= MIN_GROUP_SIZE) {
    groups.push({ key: '__homes__', label: 'Home pages', tabs: homes, kind: 'homepage' })
  } else if (homes.length > 0) {
    others.push(...homes)
  }

  const domains = [...byDomain.entries()].sort((a, b) => {
    if (b[1].length !== a[1].length) return b[1].length - a[1].length
    return a[0].localeCompare(b[0], 'en')
  })
  for (const [label, list] of domains) {
    if (list.length >= MIN_GROUP_SIZE) {
      groups.push({ key: `domain:${label}`, label, tabs: list, kind: 'domain' })
    } else {
      others.push(...list)
    }
  }

  if (others.length > 0) {
    groups.push({ key: '__other__', label: 'Other', tabs: others, kind: 'other' })
  }
  return groups
}

export function visibleTabsInGroup(
  tabs: OpenTab[],
  expanded: boolean,
): { visible: OpenTab[]; hidden: number } {
  if (expanded || tabs.length <= PREVIEW_COUNT) {
    return { visible: tabs, hidden: 0 }
  }
  return { visible: tabs.slice(0, PREVIEW_COUNT), hidden: tabs.length - PREVIEW_COUNT }
}

/** Exact-URL duplicates */
export function findDuplicateUrls(tabs: OpenTab[]): Map<string, OpenTab[]> {
  const map = new Map<string, OpenTab[]>()
  for (const tab of tabs) {
    const url = tab.url.trim()
    if (!url || url.startsWith('chrome://') || url.startsWith('chrome-extension://')) continue
    const list = map.get(url) ?? []
    list.push(tab)
    map.set(url, list)
  }
  const dupes = new Map<string, OpenTab[]>()
  for (const [url, list] of map) {
    if (list.length > 1) dupes.set(url, list)
  }
  return dupes
}

export function duplicateExtraCount(dupes: Map<string, OpenTab[]>): number {
  let n = 0
  for (const list of dupes.values()) n += list.length - 1
  return n
}
