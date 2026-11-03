/** System placeholder when a focus session has no title */
export const UNTITLED_SESSION = 'Untitled'
/** Legacy Chinese placeholder still present in older stored sessions */
export const LEGACY_UNTITLED_SESSION = '未命名事项'

export function sessionTitleOrUntitled(title: string): string {
  const t = title.trim()
  if (!t || t === LEGACY_UNTITLED_SESSION) return UNTITLED_SESSION
  return t
}

export function isUntitledSessionTitle(title: string): boolean {
  const t = title.trim()
  return !t || t === UNTITLED_SESSION || t === LEGACY_UNTITLED_SESSION
}
