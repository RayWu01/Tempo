import { useCallback, useEffect, useState } from 'react'
import { send } from '../messaging'
import { normalizeAppState } from '../shared/normalize'
import {
  deleteSessionLocal,
  emptyState,
  loadState,
  removeShortcutLocal,
  restoreSessionLocal,
  updateSessionLocal,
  upsertShortcutLocal,
} from '../shared/storage'
import {
  STORAGE_KEY,
  type AppState,
  type ClientMessage,
  type ServerMessage,
} from '../shared/types'

function friendlyAppError(raw: string): string {
  if (/未知消息|操作无法识别|Unrecognized action/i.test(raw)) {
    return 'Extension background is outdated. Sessions were saved locally when possible; reload at chrome://extensions if needed.'
  }
  return raw
}

/** Prefer local shortcuts — SW responses may omit them. */
async function mergeWithLocalShortcuts(remote: AppState): Promise<AppState> {
  const local = await loadState()
  return normalizeAppState({
    ...remote,
    shortcuts: local.shortcuts ?? [],
  })
}

export function useAppState() {
  const [state, setState] = useState<AppState>(() => emptyState())
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const apply = useCallback((message: ServerMessage | undefined) => {
    if (!message || typeof message !== 'object') return
    if (message.type === 'STATE') {
      void mergeWithLocalShortcuts(message.state).then((next) => {
        setState(next)
        setError(null)
        setReady(true)
      })
    } else if (message.type === 'ERROR') {
      setError(friendlyAppError(message.message))
    }
  }, [])

  const dispatch = useCallback(
    async (message: ClientMessage): Promise<boolean> => {
      // Session / shortcut edits write storage directly so old service workers still work
      if (message.type === 'RESTORE_SESSION') {
        try {
          const next = await restoreSessionLocal(message.session)
          setState(normalizeAppState(next))
          setError(null)
          return true
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Restore failed')
          return false
        }
      }
      if (message.type === 'UPDATE_SESSION') {
        try {
          const next = await updateSessionLocal(message)
          setState(normalizeAppState(next))
          setError(null)
          return true
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Save failed')
          return false
        }
      }
      if (message.type === 'DELETE_SESSION') {
        try {
          const next = await deleteSessionLocal(message.id)
          setState(normalizeAppState(next))
          setError(null)
          return true
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Delete failed')
          return false
        }
      }
      if (message.type === 'UPSERT_SHORTCUT') {
        try {
          const next = await upsertShortcutLocal(message)
          setState(normalizeAppState(next))
          setError(null)
          return true
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Could not save shortcut')
          return false
        }
      }
      if (message.type === 'REMOVE_SHORTCUT') {
        try {
          const next = await removeShortcutLocal(message.id)
          setState(normalizeAppState(next))
          setError(null)
          return true
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Could not remove shortcut')
          return false
        }
      }

      try {
        const response = await send(message)
        apply(response)
        return response.type !== 'ERROR'
      } catch (err) {
        setError(friendlyAppError(err instanceof Error ? err.message : 'Could not reach timer service'))
        return false
      }
    },
    [apply],
  )

  useEffect(() => {
    // Hydrate from local storage first so shortcuts survive refresh even if SW is stale
    void loadState().then((local) => {
      setState(normalizeAppState(local))
      setReady(true)
    })
    void dispatch({ type: 'GET_STATE' })

    const onMessage = (message: ServerMessage) => {
      if (message?.type === 'STATE') apply(message)
    }
    chrome.runtime.onMessage.addListener(onMessage)

    const onStorage = (
      changes: Record<string, chrome.storage.StorageChange>,
      area: string,
    ) => {
      if (area === 'local' && changes[STORAGE_KEY]) {
        const next = changes[STORAGE_KEY].newValue as AppState | undefined
        if (next) {
          setState(normalizeAppState(next))
          setReady(true)
        } else {
          void loadState().then((local) => setState(normalizeAppState(local)))
        }
      }
    }
    chrome.storage.onChanged.addListener(onStorage)

    return () => {
      chrome.runtime.onMessage.removeListener(onMessage)
      chrome.storage.onChanged.removeListener(onStorage)
    }
  }, [apply, dispatch])

  return { state, ready, error, dispatch }
}
