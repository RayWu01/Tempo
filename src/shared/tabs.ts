export interface OpenTab {
  id: number
  title: string
  url: string
  favIconUrl?: string
  active: boolean
  browserPinned: boolean
  windowId: number
  index: number
}

export function tabPinKey(tab: Pick<OpenTab, 'id' | 'url'>): string {
  const url = tab.url.trim()
  if (url && !url.startsWith('chrome://newtab') && !url.startsWith('chrome://new-tab-page')) {
    return url
  }
  return `id:${tab.id}`
}
