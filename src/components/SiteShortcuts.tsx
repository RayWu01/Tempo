import { useState } from 'react'
import { MAX_SHORTCUTS, type SiteShortcut } from '../shared/types'
import { IconClose } from './icons'

interface Props {
  shortcuts: SiteShortcut[]
  onUpsert: (input: { id?: string; title: string; url: string }) => Promise<boolean>
  onRemove: (id: string) => Promise<boolean>
}

export function SiteShortcuts({ shortcuts, onUpsert, onRemove }: Props) {
  const list = shortcuts ?? []
  const [adding, setAdding] = useState(false)
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  const openUrl = (href: string) => {
    void chrome.tabs.create({ url: href })
  }

  const resetForm = () => {
    setTitle('')
    setUrl('')
    setError(null)
    setAdding(false)
  }

  const submit = async () => {
    setPending(true)
    setError(null)
    const ok = await onUpsert({ title, url })
    setPending(false)
    if (ok) resetForm()
    else setError('Could not save. Check the name and URL.')
  }

  return (
    <section className="site-shortcuts" aria-label="Later">
      <header className="site-shortcuts-head">
        <h2>Later</h2>
        {list.length < MAX_SHORTCUTS && !adding ? (
          <button type="button" className="rail-mini" onClick={() => setAdding(true)}>
            Add
          </button>
        ) : null}
      </header>

      {list.length === 0 && !adding ? (
        <p className="site-shortcuts-empty">Save some go-to websites</p>
      ) : (
        <ul className="site-shortcut-list">
          {list.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className="site-shortcut-link"
                title={item.url}
                onClick={() => openUrl(item.url)}
              >
                {item.title}
              </button>
              <button
                type="button"
                className="icon-action danger"
                title="Remove"
                aria-label={`Remove ${item.title}`}
                onClick={() => void onRemove(item.id)}
              >
                <IconClose />
              </button>
            </li>
          ))}
        </ul>
      )}

      {adding ? (
        <form
          className="site-shortcut-form"
          onSubmit={(e) => {
            e.preventDefault()
            void submit()
          }}
        >
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Name, e.g. GitHub"
            aria-label="Shortcut name"
            autoFocus
          />
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="URL"
            aria-label="Shortcut URL"
          />
          {error ? <p className="side-error">{error}</p> : null}
          <div className="site-shortcut-form-actions">
            <button type="submit" className="side-btn" disabled={pending || !title.trim() || !url.trim()}>
              Save
            </button>
            <button type="button" className="rail-mini" onClick={resetForm}>
              Cancel
            </button>
          </div>
        </form>
      ) : null}
    </section>
  )
}
