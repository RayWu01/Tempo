/**
 * Pure helpers for turning the browser bookmark tree into left-rail bookmarks.
 * Bookmarks are read live from chrome.bookmarks; nothing here is persisted.
 */

export interface BookmarkTreeNodeLike {
  id?: string
  title?: string
  url?: string
  children?: BookmarkTreeNodeLike[]
}

export interface BookmarkLink {
  id: string
  title: string
  url: string
}

export interface BookmarkGroup {
  id: string
  /** Folder name, or "Parent / Child" for nested folders. */
  title: string
  /** Full path from the bookmark container, e.g. "Bookmarks Bar / Work / Docs". */
  path: string
  items: BookmarkLink[]
  /** Valid, deduplicated URLs in bookmark order for "Open all". */
  openAllUrls: string[]
}

export interface BookmarkView {
  /** Loose bookmarks saved directly under a root container, in tree order. */
  loose: BookmarkLink[]
  /** Folder groups in tree order. Root containers never become groups. */
  groups: BookmarkGroup[]
}

const OPENABLE_PROTOCOLS = new Set(['http:', 'https:'])

/** Trim, validate, and canonicalize a bookmark URL. Only http(s) links open. */
export function normalizeBookmarkUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const text = raw.trim()
  if (!text) return null
  try {
    const url = new URL(text)
    if (!OPENABLE_PROTOCOLS.has(url.protocol.toLowerCase())) return null
    if (!url.hostname) return null
    return url.href
  } catch {
    return null
  }
}

/** Use the saved title, or fall back to the host name so rows never look blank. */
export function bookmarkDisplayTitle(rawTitle: unknown, url: string): string {
  const title = typeof rawTitle === 'string' ? rawTitle.trim() : ''
  if (title) return title
  try {
    const host = new URL(url).hostname.replace(/^www\./i, '')
    return host || url
  } catch {
    return url
  }
}

/** Valid URLs only, deduplicated while keeping first-seen order. */
export function dedupeBookmarkUrls(urls: readonly string[]): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const raw of urls) {
    const url = normalizeBookmarkUrl(raw)
    if (!url || seen.has(url)) continue
    seen.add(url)
    result.push(url)
  }
  return result
}

function cleanTitle(raw: unknown, fallback: string): string {
  const text = typeof raw === 'string' ? raw.trim() : ''
  return text || fallback
}

function isFolder(node: BookmarkTreeNodeLike): boolean {
  return typeof node.url !== 'string' && Array.isArray(node.children)
}

function collectLinks(folder: BookmarkTreeNodeLike): BookmarkLink[] {
  const links: BookmarkLink[] = []
  const children = folder.children ?? []
  children.forEach((child, index) => {
    const url = normalizeBookmarkUrl(child.url)
    if (!url) return
    links.push({
      id: child.id?.trim() || `${folder.id ?? 'folder'}-${index}`,
      title: bookmarkDisplayTitle(child.title, url),
      url,
    })
  })
  return links
}

function walkFolder(
  node: BookmarkTreeNodeLike,
  containerName: string,
  parentTrail: string[],
  groups: BookmarkGroup[],
): void {
  // Each folder with direct bookmarks becomes one flat group. Folders that only
  // contain subfolders are omitted; empty folders never appear.
  const name = cleanTitle(node.title, 'Untitled folder')
  const trail = [...parentTrail, name]
  const title = trail.join(' / ')
  const path = [containerName, ...trail].join(' / ')

  const items = collectLinks(node)
  if (items.length > 0) {
    groups.push({
      id: node.id?.trim() || path,
      title,
      path,
      items,
      openAllUrls: dedupeBookmarkUrls(items.map((item) => item.url)),
    })
  }

  for (const child of node.children ?? []) {
    if (isFolder(child)) {
      walkFolder(child, containerName, trail, groups)
    }
  }
}

function collectContainer(
  container: BookmarkTreeNodeLike,
  containerName: string,
  loose: BookmarkLink[],
  groups: BookmarkGroup[],
): void {
  // Direct bookmarks at the container root are loose: never a group, never a
  // group header. Folders below the container still become groups.
  loose.push(...collectLinks(container))
  for (const child of container.children ?? []) {
    if (isFolder(child)) {
      walkFolder(child, containerName, [], groups)
    }
  }
}

/**
 * Build loose bookmarks and folder groups from chrome.bookmarks.getTree() output.
 * Order follows the browser bookmark tree: Bookmark Bar, Other Bookmarks,
 * Mobile Bookmarks (when present), then folders/links in their saved order.
 * Bookmarks saved directly under a root container are returned in `loose` and
 * are never grouped under the container name.
 */
export function buildBookmarkView(
  tree: readonly BookmarkTreeNodeLike[],
): BookmarkView {
  const loose: BookmarkLink[] = []
  const groups: BookmarkGroup[] = []
  for (const root of tree) {
    if (!root) continue
    const children = Array.isArray(root.children) ? root.children : []
    const rootTitle = cleanTitle(root.title, '')
    const isSyntheticRoot =
      root.id === '0' || (typeof root.url !== 'string' && !rootTitle && children.length > 0)
    if (isSyntheticRoot) {
      for (const container of children) {
        if (!container || typeof container.url === 'string') continue
        const containerName = cleanTitle(container.title, 'Bookmarks')
        collectContainer(container, containerName, loose, groups)
      }
    } else {
      if (typeof root.url === 'string') continue
      const containerName = cleanTitle(root.title, 'Bookmarks')
      collectContainer(root, containerName, loose, groups)
    }
  }
  return { loose, groups }
}

/** Folder groups only; loose bookmarks are intentionally excluded. */
export function buildBookmarkGroups(
  tree: readonly BookmarkTreeNodeLike[],
): BookmarkGroup[] {
  return buildBookmarkView(tree).groups
}
