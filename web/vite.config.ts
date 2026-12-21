import path from 'node:path'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
  build: { outDir: '../public', emptyOutDir: true, assetsInlineLimit: 0 }, // CSP has no data: fonts
  server: { proxy: { '/api': 'http://127.0.0.1:3410' } },
})
