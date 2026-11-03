import { useCallback, useEffect, useRef, useState } from 'react'

export type ToastPayload = {
  message: string
  actionLabel?: string
  onAction?: () => void
  /** Default 2400; action toasts stay longer */
  durationMs?: number
}

export type ToastView = {
  message: string
  actionLabel?: string
  onAction?: () => void
}

export function useToast(defaultDurationMs = 2400) {
  const [toast, setToast] = useState<ToastView | null>(null)
  const timerRef = useRef<number | undefined>(undefined)

  const clearToast = useCallback(() => {
    window.clearTimeout(timerRef.current)
    setToast(null)
  }, [])

  const showToast = useCallback(
    (next: string | ToastPayload) => {
      window.clearTimeout(timerRef.current)
      const payload: ToastPayload = typeof next === 'string' ? { message: next } : next
      const view: ToastView = {
        message: payload.message,
        actionLabel: payload.actionLabel,
        onAction: payload.onAction
          ? () => {
              payload.onAction?.()
              clearToast()
            }
          : undefined,
      }
      setToast(view)
      const ms =
        payload.durationMs ??
        (payload.actionLabel ? Math.max(defaultDurationMs, 6500) : defaultDurationMs)
      timerRef.current = window.setTimeout(() => setToast(null), ms)
    },
    [clearToast, defaultDurationMs],
  )

  useEffect(() => () => window.clearTimeout(timerRef.current), [])

  return { toast, showToast, clearToast }
}
