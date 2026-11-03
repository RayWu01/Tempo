import { useCallback, useEffect, useState } from 'react'
import { send } from '../messaging'
import { tabPinKey, type OpenTab } from '../shared/tabs'
import type { ServerMessage, TabDto } from '../shared/types'

export type { OpenTab }

function toOpenTab(tab: TabDto): OpenTab {
  return { ...tab }
}

function friendlyTabError(raw: string): string {
  if (/未知消息|操作无法识别|Unrecognized action/i.test(raw)) {
    return 'Extension background is outdated. Reload it at chrome://extensions'
  }
  if (/Receiving end|连接|无响应|Extension context|not responding/i.test(raw)) {
    return 'Extension not ready. Refresh it at chrome://extensions and try again'
  }
  return raw
}

/** Close exact-URL duplicates in-page (does not depend on SW message handlers). */
async function closeDuplicateTabsLocal(): Promise<number> {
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
      if (tab.id != null && tab.id !== keep?.id) toClose.push(tab.id)
    }
  }
  if (toClose.length > 0) await chrome.tabs.remove(toClose)
  return toClose.length
}

export function useOpenTabs() {
  const [tabs, setTabs] = useState<OpenTab[]>([])
  const [pinnedKeys, setPinnedKeys] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [titlesReadable, setTitlesReadable] = useState(true)

  const applyTabsMessage = useCallback((message: ServerMessage) => {
    if (message.type === 'TABS') {
      setTabs(message.tabs.map(toOpenTab))
      setPinnedKeys(message.pinnedKeys)
      setTitlesReadable(message.titlesReadable)
      setError(null)
    } else if (message.type === 'ERROR') {
      setError(friendlyTabError(message.message))
    }
  }, [])

  const refresh = useCallback(async () => {
    try {
      const response = await send({ type: 'LIST_TABS' })
      applyTabsMessage(response)
    } catch (err) {
      setError(friendlyTabError(err instanceof Error ? err.message : 'Could not read tabs'))
    }
  }, [applyTabsMessage])

  useEffect(() => {
    void refresh()

    let timer: number | undefined
    const bump = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        void refresh()
      }, 150)
    }

    const onUpdated: Parameters<typeof chrome.tabs.onUpdated.addListener>[0] = (
      _id,
      info,
    ) => {
      if (
        info.title != null ||
        info.url != null ||
        info.favIconUrl != null ||
        info.status === 'complete'
      ) {
        bump()
      }
    }

    chrome.tabs.onCreated.addListener(bump)
    chrome.tabs.onRemoved.addListener(bump)
    chrome.tabs.onUpdated.addListener(onUpdated)
    chrome.tabs.onActivated.addListener(bump)
    chrome.tabs.onMoved.addListener(bump)
    chrome.windows.onFocusChanged.addListener(bump)

    return () => {
      window.clearTimeout(timer)
      chrome.tabs.onCreated.removeListener(bump)
      chrome.tabs.onRemoved.removeListener(bump)
      chrome.tabs.onUpdated.removeListener(onUpdated)
      chrome.tabs.onActivated.removeListener(bump)
      chrome.tabs.onMoved.removeListener(bump)
      chrome.windows.onFocusChanged.removeListener(bump)
    }
  }, [refresh])

  const activate = useCallback(async (tab: OpenTab) => {
    try {
      const response = await send({
        type: 'ACTIVATE_TAB',
        tabId: tab.id,
        windowId: tab.windowId,
      })
      applyTabsMessage(response)
    } catch (err) {
      setError(friendlyTabError(err instanceof Error ? err.message : 'Could not switch tab'))
    }
  }, [applyTabsMessage])

  const close = useCallback(async (tabId: number) => {
    try {
      const response = await send({ type: 'CLOSE_TAB', tabId })
      applyTabsMessage(response)
    } catch (err) {
      setError(friendlyTabError(err instanceof Error ? err.message : 'Could not close tab'))
    }
  }, [applyTabsMessage])

  const closeDuplicates = useCallback(async (): Promise<number> => {
    try {
      const closed = await closeDuplicateTabsLocal()
      setError(null)
      await refresh()
      return closed
    } catch (err) {
      setError(friendlyTabError(err instanceof Error ? err.message : 'Could not clean duplicates'))
      return 0
    }
  }, [refresh])

  const pinToTop = useCallback(async (tab: OpenTab) => {
    const response = await send({ type: 'PIN_TAB', key: tabPinKey(tab) })
    applyTabsMessage(response)
  }, [applyTabsMessage])

  const unpin = useCallback(async (tab: OpenTab) => {
    const response = await send({ type: 'UNPIN_TAB', key: tabPinKey(tab) })
    applyTabsMessage(response)
  }, [applyTabsMessage])

  const requestTitleAccess = useCallback(async () => {
    try {
      const granted = await chrome.permissions.request({ origins: ['<all_urls>'] })
      if (!granted) {
        setError('Permission needed to show page titles')
        return false
      }
      await refresh()
      return true
    } catch (err) {
      setError(friendlyTabError(err instanceof Error ? err.message : 'Permission request failed'))
      return false
    }
  }, [refresh])

  const isPinned = useCallback(
    (tab: OpenTab) => pinnedKeys.includes(tabPinKey(tab)),
    [pinnedKeys],
  )

  return {
    tabs,
    pinnedKeys,
    error,
    titlesReadable,
    refresh,
    activate,
    close,
    closeDuplicates,
    pinToTop,
    unpin,
    isPinned,
    requestTitleAccess,
  }
}
