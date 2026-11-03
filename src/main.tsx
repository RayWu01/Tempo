import '@fontsource/dm-sans/400.css'
import '@fontsource/dm-sans/500.css'
import '@fontsource/dm-sans/600.css'
import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/500.css'
import { Component, StrictMode, useEffect, useState, type ErrorInfo, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { HistoryPage } from './components/HistoryPage'
import './index.css'

class RootErrorBoundary extends Component<
  { children: ReactNode },
  { error: Error | null }
> {
  state = { error: null as Error | null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Tempo failed to render', error, info)
  }

  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: 32, fontFamily: 'sans-serif', color: '#1f2420' }}>
          <h1 style={{ fontSize: 18 }}>Page failed to load</h1>
          <p style={{ color: '#6b726c' }}>{this.state.error.message}</p>
          <p style={{ color: '#6b726c' }}>
            Go to chrome://extensions and reload Tempo. Keep the extension installed to preserve your records.
          </p>
        </div>
      )
    }
    return this.props.children
  }
}

function PageRoute() {
  const [hash, setHash] = useState(window.location.hash)
  useEffect(() => {
    const change = () => setHash(window.location.hash)
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])
  useEffect(() => { document.title = hash === '#history' ? 'History · Tempo' : 'Tempo' }, [hash])
  return hash === '#history' ? <HistoryPage /> : <App />
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RootErrorBoundary>
      <PageRoute />
    </RootErrorBoundary>
  </StrictMode>,
)
