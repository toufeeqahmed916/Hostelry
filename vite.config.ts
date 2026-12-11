import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    // Installable app + offline shell. The app files are saved on the phone,
    // so it opens even with no signal. Each hostel's own name and icon come
    // from Supabase at run time (see src/lib/brandDocument.ts); this is the
    // plain Hostelry default.
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false, // registered in src/pwa.ts
      includeAssets: ['favicon.svg', 'icon-192.png', 'icon-512.png'],
      manifest: {
        name: 'Hostelry',
        short_name: 'Hostelry',
        description: 'Hostel management',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#ffffff',
        theme_color: '#000000',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Push alerts: shows them and opens the right page on tap (public/push-sw.js).
        importScripts: ['push-sw.js'],
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // Big tools only used for receipt PDFs/images: fetched when first used, not on install.
        globIgnores: ['**/jspdf*', '**/html2canvas*', '**/purify*', '**/index.es-*', 'hostelry-logo.png'],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // App files skipped above (file names change with every update, so cache-first is safe)
            urlPattern: /\/assets\/.*\.js$/i,
            handler: 'CacheFirst',
            options: { cacheName: 'lazy-assets', expiration: { maxEntries: 30, maxAgeSeconds: 90 * 24 * 3600 } },
          },
          {
            // Google fonts (Inter, icons, Urdu): keep for a year
            urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/i,
            handler: 'CacheFirst',
            options: { cacheName: 'fonts', expiration: { maxEntries: 40, maxAgeSeconds: 31536000 }, cacheableResponse: { statuses: [0, 200] } },
          },
          {
            // Hostel logos (public bucket)
            urlPattern: /\/storage\/v1\/object\/public\/logos\/.*/i,
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'logos', expiration: { maxEntries: 30 }, cacheableResponse: { statuses: [0, 200] } },
          },
          {
            // Per-hostel install details
            urlPattern: /\/rest\/v1\/rpc\/get_app_manifest/i,
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'manifest', expiration: { maxEntries: 5 }, cacheableResponse: { statuses: [0, 200] } },
          },
        ],
      },
    }),
  ],
  server: {
    port: 5173,
  },
  build: {
    rollupOptions: {
      output: {
        // Libraries in their own files: they rarely change, so phones keep them
        // cached between our updates and only download the app code again.
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          supabase: ['@supabase/supabase-js'],
          query: ['@tanstack/react-query'],
          i18n: ['i18next', 'react-i18next'],
        },
      },
    },
  },
});
