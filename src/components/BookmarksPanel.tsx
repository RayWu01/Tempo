import { useState } from 'react'
import { useBookmarks } from '../hooks/useBookmarks'
import type { BookmarkGroup } from '../shared/bookmarks'
import { IconFolder } from './icons'

interface Props {
  onToast?: (message: string) => void
}

export function BookmarksPanel({ onToast }: Props) {
  const { loose, groups, loading, error, refresh } = useBookmarks()
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const [openingGroupId, setOpeningGroupId] = useState<string | null>(null)

  const toggleGroup = (id: string) => {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const openOne = (url: string) => {
    void chrome.tabs.create({ url }).catch(() => {
      onToast?.('Could not open bookmark')
    })
  }

  const openAll = async (group: BookmarkGroup) => {
    if (group.openAllUrls.length === 0 || openingGroupId) return
    setOpeningGroupId(group.id)
    let opened = 0
    try {
      for (const url of group.openAllUrls) {
        await chrome.tabs.create({ url, active: false })
        opened += 1
      }
    } catch {
      onToast?.(
        opened > 0
          ? `Opened ${opened}, then could not open the rest`
          : 'Could not open bookmarks',
      )
      return
    } finally {
      setOpeningGroupId(null)
    }
    onToast?.(`Opened ${opened} bookmark${opened === 1 ? '' : 's'} in background tabs`)
  }

  const isEmpty = loose.length === 0 && groups.length === 0

  return (
    <section className="bookmark-panel" aria-label="Bookmarks">
      <header className="bookmark-panel-head">
        <h2>Bookmarks</h2>
        {error ? (
          <button type="button" className="rail-mini" onClick={() => void refresh()}>
            Retry
          </button>
        ) : null}
      </header>

      {error ? (
        <p className="side-error">{error}</p>
      ) : loading ? (
        <p className="bookmark-empty">Loading bookmarks…</p>
      ) : isEmpty ? (
        <p className="bookmark-empty">No bookmarks yet</p>
      ) : (
        <>
          {loose.length > 0 ? (
            <ul className="bookmark-loose-list" aria-label="Bookmarks not in folders">
              {loose.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className="bookmark-link"
                    title={`${item.title}\n${item.url}`}
                    onClick={() => openOne(item.url)}
                  >
                    {item.title}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}

          {groups.length > 0 ? (
            <div className="bookmark-groups">
              {groups.map((group, index) => {
                const isOpen = Boolean(expanded[group.id])
                const listId = `bookmark-list-${index}`
                const canOpenAll = group.openAllUrls.length > 0
                return (
                  <div key={group.id} className="bookmark-group">
                    <header className="bookmark-group-head">
                      <button
                        type="button"
                        className="bookmark-group-toggle"
                        aria-expanded={isOpen}
                        aria-controls={listId}
                        title={group.path}
                        onClick={() => toggleGroup(group.id)}
                      >
                        <span className="bookmark-folder-icon" aria-hidden>
                          <IconFolder />
                        </span>
                        <span className="bookmark-group-name">{group.title}</span>
                        <span className="side-count">{group.items.length}</span>
                        <span className="bookmark-caret" aria-hidden>
                          {isOpen ? '▾' : '▸'}
                        </span>
                      </button>
                      <button
                        type="button"
                        className="bookmark-open-all"
                        disabled={!canOpenAll || openingGroupId === group.id}
                        title={
                          canOpenAll
                            ? `Open ${group.openAllUrls.length} link${group.openAllUrls.length === 1 ? '' : 's'} in background tabs`
                            : 'No openable links in this folder'
                        }
                        aria-label={`Open all bookmarks in ${group.title}`}
                        onClick={() => void openAll(group)}
                      >
                        Open all
                      </button>
                    </header>

                    {isOpen ? (
                      <ul className="bookmark-list" id={listId}>
                        {group.items.map((item) => (
                          <li key={item.id}>
                            <button
                              type="button"
                              className="bookmark-link"
                              title={`${item.title}\n${item.url}`}
                              onClick={() => openOne(item.url)}
                            >
                              {item.title}
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                )
              })}
            </div>
          ) : null}
        </>
      )}
    </section>
  )
}
