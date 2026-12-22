import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'

// base: './' lets the built app run from any folder or sub-path
// (GitHub Pages, Netlify, a USB stick served locally, etc.).
export default defineConfig({
  define: { __BUILD__: JSON.stringify(new Date().toISOString().slice(0, 16).replace('T', ' ')) },
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      workbox: {
        // Cache everything the app needs so it works fully offline,
        // including the OCR engine and PDF worker.
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,wasm,mjs,traineddata,gz}'],
        maximumFileSizeToCacheInBytes: 30 * 1024 * 1024,
        // push + notification click handlers for the daily reminder
        importScripts: ['push-sw.js'],
      },
      manifest: {
        name: 'LITERA – לומדים ספרות לבגרות',
        short_name: 'LITERA',
        description: 'סביבת למידה אישית לבגרות בספרות',
        lang: 'he',
        dir: 'rtl',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#f7f8fc',
        theme_color: '#4f46e5',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
  },
})
