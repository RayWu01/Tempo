/**
 * Background-only tab helpers. Do NOT import this from the newtab UI,
 * or Vite may merge it into a shared chunk and break minified bindings.
 */

export type TabDto = {
  id: number
  title: string
  url: string
  favIconUrl?: string
  active: boolean
  browserPinned: boolean
  windowId: number
  index: number
}

const PINNED_TABS_KEY = 'focusTimelinePinnedTabs'

function pinKey(tab: Pick<TabDto, 'id' | 'url'>): string {
  const url = tab.url.trim()
  if (url && !url.startsWith('chrome://newtab') && !url.startsWith('chrome://new-tab-page')) {
    return url
  }
  return `id:${tab.id}`
}

function titleFromUrl(url: string): string {
  if (!url) return ''
  try {
    const u = new URL(url)
    if (u.protocol === 'chrome:' || u.protocol === 'chrome-extension:' || u.protocol === 'edge:') {
      return u.hostname || u.pathname.replace(/^\//, '') || url
    }
    if (u.protocol === 'file:') {
      const parts = u.pathname.split('/').filter(Boolean)
      return decodeURIComponent(parts[parts.length - 1] || url)
    }
    return u.hostname.replace(/^www\./, '') || url
  } catch {
    return url
  }
}

function mapTab(tab: chrome.tabs.Tab): TabDto | null {
  if (tab.id == null) return null
  const url = tab.url || tab.pendingUrl || ''
  const rawTitle = tab.title?.trim() || ''
  const title = rawTitle || titleFromUrl(url) || `Untitled tab`
  return {
    id: tab.id,
    title,
    url,
    favIconUrl: tab.favIconUrl,
    active: Boolean(tab.active),
    browserPinned: Boolean(tab.pinned),
    windowId: tab.windowId,
    index: tab.index,
  }
}

function sortTabs(tabs: TabDto[], pinnedKeys: string[]): TabDto[] {
  const rank = new Map(pinnedKeys.map((key, i) => [key, i]))
  return tabs.slice().sort((a, b) => {
    const aKey = pinKey(a)
    const bKey = pinKey(b)
    const aRank = rank.has(aKey) ? rank.get(aKey)! : Number.POSITIVE_INFINITY
    const bRank = rank.has(bKey) ? rank.get(bKey)! : Number.POSITIVE_INFINITY
    if (aRank !== bRank) return aRank - bRank
    if (a.windowId !== b.windowId) return a.windowId - b.windowId
    if (a.browserPinned !== b.browserPinned) return a.browserPinned ? -1 : 1
    return a.index - b.index
  })
}

async function loadPinnedKeys(): Promise<string[]> {
  const result = await chrome.storage.local.get(PINNED_TABS_KEY)
  const raw = result[PINNED_TABS_KEY]
  return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : []
}

async function savePinnedKeys(keys: string[]): Promise<void> {
  await chrome.storage.local.set({ [PINNED_TABS_KEY]: keys })
}

export async function listOpenTabs(): Promise<{ tabs: TabDto[]; pinnedKeys: string[] }> {
  const [all, pinnedKeys] = await Promise.all([chrome.tabs.query({}), loadPinnedKeys()])
  const extId = chrome.runtime.id
  const mapped = all
    .map(mapTab)
    .filter((t): t is TabDto => t != null)
    .filter((t) => {
      const url = t.url
      if (url.startsWith(`chrome-extension://${extId}`)) return false
      if (url === 'chrome://newtab/' || url === 'chrome://new-tab-page/') return false
      return true
    })
  return { tabs: sortTabs(mapped, pinnedKeys), pinnedKeys }
}

export async function pinTabKey(key: string): Promise<{ tabs: TabDto[]; pinnedKeys: string[] }> {
  const current = await loadPinnedKeys()
  await savePinnedKeys([key, ...current.filter((k) => k !== key)])
  return listOpenTabs()
}

export async function unpinTabKey(key: string): Promise<{ tabs: TabDto[]; pinnedKeys: string[] }> {
  const current = await loadPinnedKeys()
  await savePinnedKeys(current.filter((k) => k !== key))
  return listOpenTabs()
}

/** Keep one tab per exact URL (prefer active), close the rest */
export async function closeDuplicateTabs(): Promise<{ tabs: TabDto[]; pinnedKeys: string[] }> {
  const all = await chrome.tabs.query({})
  const byUrl = new Map<string, chrome.tabs.Tab[]>()
  for (const tab of all) {
    const url = tab.url || ''
    if (!url || url.startsWith('chrome://') || url.startsWith('chrome-extension://')) continue
    const list = byUrl.get(url) ?? []
    list.push(tab)
    byUrl.set(url, list)
  }
  const toClose: number[] = []
  for (const list of byUrl.values()) {
    if (list.length < 2) continue
    const keep = list.find((t) => t.active) ?? list[0]
    for (const tab of list) {
      if (tab.id != null && tab.id !== keep.id) toClose.push(tab.id)
    }
  }
  if (toClose.length > 0) await chrome.tabs.remove(toClose)
  return listOpenTabs()
}

export function tabPinKeyFromDto(tab: TabDto): string {
  return pinKey(tab)
}
