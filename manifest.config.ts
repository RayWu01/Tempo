import { defineManifest } from '@crxjs/vite-plugin'

export default defineManifest(async () => ({
  manifest_version: 3,
  name: 'Tempo',
  description: 'Local focus timer, task log, and daily timeline',
  version: '0.7.0',
  action: {
    default_title: 'Tempo',
  },
  icons: {
    '16': 'public/icon-16.png',
    '32': 'public/icon-32.png',
    '48': 'public/icon-48.png',
    '128': 'public/icon-128.png',
  },
  chrome_url_overrides: {
    newtab: 'index.html',
  },
  background: {
    service_worker: 'src/background.ts',
    type: 'module',
  },
  permissions: ['storage', 'alarms', 'notifications', 'tabs'],
  host_permissions: ['<all_urls>'],
  optional_host_permissions: ['<all_urls>'],
}))
