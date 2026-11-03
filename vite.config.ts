import { crx } from '@crxjs/vite-plugin'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import manifest from './manifest.config.ts'

export default defineConfig(({ command }) => ({
  // Relative paths are required for chrome-extension:// pages.
  // Absolute `/assets/...` often fails to load → blank new tab.
  base: './',
  plugins: [react(), crx({ manifest })],
  build: {
    outDir: command === 'serve' ? 'dist-dev' : 'dist',
    modulePreload: false,
  },
}))
