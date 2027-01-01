import { useCallback, useEffect, useRef, useState } from 'react'
import {
  buildBookmarkView,
  type BookmarkGroup,
  type BookmarkLink,
  type BookmarkTreeNodeLike,
} from '../shared/bookmarks'

const UNAVAILABLE_MESSAGE =
  'Bookmarks unavailable. Reload Tempo at chrome://extensions to grant bookmark access.'

function bookmarksApi(): typeof chrome.bookmarks | null {
  if (typeof chrome === 'undefined') return null
  if (!chrome.bookmarks || typeof chrome.bookmarks.getTree !== 'function') return null
  return chrome.bookmarks
}

/** Read live bookmarks from this browser profile; never writes to storage. */
export function useBookmarks() {
  const [loose, setLoose] = useState<BookmarkLink[]>([])
  const [groups, setGroups] = useState<BookmarkGroup[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const requestId = useRef(0)

  const refresh = useCallback(async () => {
    const id = ++requestId.current
    const api = bookmarksApi()
    if (!api) {
      await Promise.resolve()
      if (id !== requestId.current) return
      setLoose([])
      setGroups([])
      setError(UNAVAILABLE_MESSAGE)
      setLoading(false)
      return
    }
    try {
      const tree = await api.getTree()
      if (id !== requestId.current) return
      const view = buildBookmarkView(tree as BookmarkTreeNodeLike[])
      setLoose(view.loose)
      setGroups(view.groups)
      setError(null)
    } catch (err) {
      if (id !== requestId.current) return
      setError(
        err instanceof Error && err.message
          ? err.message
          : 'Could not read bookmarks from this browser',
      )
    } finally {
      if (id === requestId.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()

    const api = bookmarksApi()
    if (!api) return

    let timer: number | undefined
    const bump = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        void refresh()
      }, 80)
    }

    api.onCreated?.addListener(bump)
    api.onRemoved?.addListener(bump)
    api.onChanged?.addListener(bump)
    api.onMoved?.addListener(bump)
    api.onChildrenReordered?.addListener(bump)
    api.onImportEnded?.addListener(bump)

    return () => {
      window.clearTimeout(timer)
      api.onCreated?.removeListener(bump)
      api.onRemoved?.removeListener(bump)
      api.onChanged?.removeListener(bump)
      api.onMoved?.removeListener(bump)
      api.onChildrenReordered?.removeListener(bump)
      api.onImportEnded?.removeListener(bump)
    }
  }, [refresh])

  return { loose, groups, loading, error, refresh }
}
