import { useMemo, useState } from 'react'
import { useOpenTabs, type OpenTab } from '../hooks/useOpenTabs'
import {
  duplicateExtraCount,
  findDuplicateUrls,
  groupTabs,
  hostLabel,
  PREVIEW_COUNT,
  visibleTabsInGroup,
} from '../shared/tabGroups'
import { IconClose, IconPin, IconTimer, IconUnpin } from './icons'

function displayTitle(tab: OpenTab, titlesReadable: boolean): string {
  if (!titlesReadable && (!tab.url || tab.title === 'Untitled tab' || tab.title === '未命名标签')) {
    return 'Page title needs permission'
  }
  if (
    /^标签\s*\d+$/.test(tab.title) ||
    /^Tab\s*\d+$/i.test(tab.title) ||
    /^未命名/.test(tab.title) ||
    /^Untitled\b/i.test(tab.title)
  ) {
    return tab.url ? hostLabel(tab.url) || 'Untitled page' : 'Untitled page'
  }
  return tab.title
}

function Favicon({ tab }: { tab: OpenTab }) {
  const [broken, setBroken] = useState(false)
  if (!tab.favIconUrl || broken || tab.favIconUrl.startsWith('chrome://')) {
    return <span className="tab-favicon fallback" aria-hidden />
  }
  return (
    <img
      className="tab-favicon"
      src={tab.favIconUrl}
      alt=""
      onError={() => setBroken(true)}
    />
  )
}

interface Props {
  collapsed: boolean
  onToggleCollapse: () => void
  onFocusTab?: (tab: OpenTab) => void
  onToast?: (message: string) => void
}

export function SideTools({ collapsed, onToggleCollapse, onFocusTab, onToast }: Props) {
  const {
    tabs,
    pinnedKeys,
    error,
    titlesReadable,
    activate,
    close,
    closeDuplicates,
    pinToTop,
    unpin,
    isPinned,
    requestTitleAccess,
    refresh,
  } = useOpenTabs()
  const [tabFilter, setTabFilter] = useState('')
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({})

  const filteredTabs = useMemo(() => {
    const q = tabFilter.trim().toLowerCase()
    if (!q) return tabs
    return tabs.filter((t) => {
      const title = displayTitle(t, titlesReadable).toLowerCase()
      return (
        title.includes(q) ||
        t.title.toLowerCase().includes(q) ||
        t.url.toLowerCase().includes(q) ||
        hostLabel(t.url).toLowerCase().includes(q)
      )
    })
  }, [tabs, tabFilter, titlesReadable])

  const groups = useMemo(
    () => groupTabs(filteredTabs, pinnedKeys),
    [filteredTabs, pinnedKeys],
  )

  const dupes = useMemo(() => findDuplicateUrls(tabs), [tabs])
  const dupeExtras = duplicateExtraCount(dupes)

  if (collapsed) {
    return (
      <aside className="side-rail side-rail-right" aria-label="Tabs (collapsed)">
        <button type="button" className="rail-toggle" onClick={onToggleCollapse} title="Expand Tabs">
          <span>Tabs</span>
          {tabs.length > 0 ? <em>{tabs.length}</em> : null}
        </button>
      </aside>
    )
  }

  return (
    <aside className="side-tools" aria-label="Tabs">
      <section className="side-section side-tabs">
        <header className="side-tabs-head">
          <h2>Tabs</h2>
          <span className="side-count">{tabs.length}</span>
        </header>

        <input
          className="tab-filter"
          value={tabFilter}
          onChange={(e) => setTabFilter(e.target.value)}
          placeholder="Filter by title or URL"
          aria-label="Filter tabs"
        />

        {dupeExtras > 0 && (
          <div className="tab-dupe-banner">
            <p>
              <strong>{dupeExtras}</strong> duplicate tab{dupeExtras === 1 ? '' : 's'} to clean up
            </p>
            <button
              type="button"
              className="side-btn"
              onClick={() => {
                void closeDuplicates().then((closed) => {
                  if (closed > 0) onToast?.(`Closed ${closed} duplicate${closed === 1 ? '' : 's'}`)
                })
              }}
            >
              Keep one
            </button>
          </div>
        )}

        {error && (
          <div className="side-error-row">
            <p className="side-error">{error}</p>
            <button type="button" className="tab-action" onClick={() => void refresh()}>
              Retry
            </button>
          </div>
        )}

        {!titlesReadable && tabs.length > 0 && (
          <div className="tab-permission">
            <p>Allow access to show page titles and icons.</p>
            <button type="button" className="side-btn" onClick={() => void requestTitleAccess()}>
              Allow & refresh titles
            </button>
          </div>
        )}

        <div className="tab-groups">
          {filteredTabs.length === 0 ? (
            <p className="tab-empty">{error ? 'Failed to load' : 'No matching tabs'}</p>
          ) : (
            groups.map((group) => {
              const expanded = Boolean(expandedGroups[group.key])
              const { visible, hidden } = visibleTabsInGroup(group.tabs, expanded)
              return (
                <div key={group.key} className={`tab-group kind-${group.kind}`}>
                  <header className="tab-group-head">
                    <span className="tab-group-label">{group.label}</span>
                    <span className="side-count">{group.tabs.length}</span>
                  </header>
                  <ul className="tab-list">
                    {visible.map((tab) => {
                      const pinned = isPinned(tab)
                      const title = displayTitle(tab, titlesReadable)
                      const isDupe = (dupes.get(tab.url.trim())?.length ?? 0) > 1
                      return (
                        <li
                          key={tab.id}
                          className={[
                            tab.active ? 'active' : '',
                            pinned ? 'pinned' : '',
                            isDupe ? 'dupe' : '',
                          ]
                            .filter(Boolean)
                            .join(' ')}
                        >
                          <button
                            type="button"
                            className="tab-main"
                            onClick={() => void activate(tab)}
                            title={tab.url || title}
                          >
                            <Favicon tab={tab} />
                            <span className="tab-text">
                              <span className="tab-title">
                                {tab.browserPinned ? <span className="tab-pin">Pin</span> : null}
                                {isDupe ? <span className="tab-pin dupe">Dup</span> : null}
                                {title}
                              </span>
                            </span>
                          </button>
                          <div className="tab-actions">
                            {onFocusTab ? (
                              <button
                                type="button"
                                className="icon-action"
                                title="Start focus with this page title"
                                aria-label="Focus"
                                onClick={() => onFocusTab(tab)}
                              >
                                <IconTimer />
                              </button>
                            ) : null}
                            {pinned ? (
                              <button
                                type="button"
                                className="icon-action"
                                title="Unpin"
                                aria-label="Unpin"
                                onClick={() => void unpin(tab)}
                              >
                                <IconUnpin />
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="icon-action"
                                title="Pin to top"
                                aria-label="Pin"
                                onClick={() => void pinToTop(tab)}
                              >
                                <IconPin />
                              </button>
                            )}
                            <button
                              type="button"
                              className="icon-action danger"
                              title="Close"
                              aria-label="Close"
                              onClick={() => {
                                void close(tab.id)
                                onToast?.('Tab closed')
                              }}
                            >
                              <IconClose />
                            </button>
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                  {hidden > 0 ? (
                    <button
                      type="button"
                      className="tab-more"
                      onClick={() =>
                        setExpandedGroups((prev) => ({ ...prev, [group.key]: true }))
                      }
                    >
                      +{hidden} more
                    </button>
                  ) : null}
                  {expanded && group.tabs.length > PREVIEW_COUNT ? (
                    <button
                      type="button"
                      className="tab-more"
                      onClick={() =>
                        setExpandedGroups((prev) => ({ ...prev, [group.key]: false }))
                      }
                    >
                      Show less
                    </button>
                  ) : null}
                </div>
              )
            })
          )}
        </div>
      </section>
    </aside>
  )
}
