import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Separate entry and output: never loads extension APIs or overwrites dist.
export default defineConfig({
  root: 'preview',
  plugins: [react()],
  server: { host: '127.0.0.1', port: 4173, strictPort: true, fs: { allow: ['..'] } },
  build: { outDir: '../dist-preview', emptyOutDir: true },
})
