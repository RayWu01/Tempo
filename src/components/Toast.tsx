import type { ToastView } from '../hooks/useToast'

interface Props {
  toast: ToastView | null
}

export function Toast({ toast }: Props) {
  if (!toast) return null
  return (
    <div className={`toast ${toast.actionLabel ? 'has-action' : ''}`} role="status" aria-live="polite">
      <span className="toast-msg">{toast.message}</span>
      {toast.actionLabel && toast.onAction ? (
        <button type="button" className="toast-action" onClick={toast.onAction}>
          {toast.actionLabel}
        </button>
      ) : null}
    </div>
  )
}
