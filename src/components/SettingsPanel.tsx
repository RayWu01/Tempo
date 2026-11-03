import type { Settings } from '../shared/types'

interface Props {
  open: boolean
  settings: Settings
  onClose: () => void
  onChange: (settings: Partial<Settings>) => void
}

export function SettingsPanel({ open, settings, onClose, onChange }: Props) {
  if (!open) return null

  return (
    <div className="settings-backdrop" onClick={onClose} role="presentation">
      <div
        className="settings-panel"
        role="dialog"
        aria-label="Settings"
        onClick={(e) => e.stopPropagation()}
      >
        <header>
          <h2>Settings</h2>
          <button type="button" className="text-btn" onClick={onClose}>
            Close
          </button>
        </header>

        <label className="field check">
          <input
            type="checkbox"
            checked={settings.notificationsEnabled}
            onChange={(e) => onChange({ notificationsEnabled: e.target.checked })}
          />
          <span>Desktop notifications</span>
        </label>

        <label className="field check">
          <input
            type="checkbox"
            checked={settings.leftSidebarOpen}
            onChange={(e) => onChange({ leftSidebarOpen: e.target.checked })}
          />
          <span>Expand Todo by default</span>
        </label>

        <label className="field check">
          <input
            type="checkbox"
            checked={settings.rightSidebarOpen}
            onChange={(e) => onChange({ rightSidebarOpen: e.target.checked })}
          />
          <span>Expand Tabs by default</span>
        </label>

        <p className="settings-note">
          Data stays in this browser only and is never uploaded.
          <br />
          If Chrome shows a “Customize Chrome” bar at the bottom, right-click it and hide the
          footer (system UI — this extension cannot restyle it).
        </p>
      </div>
    </div>
  )
}
