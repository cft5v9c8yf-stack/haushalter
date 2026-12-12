/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

import pkg from './package.json' with { type: 'json' };

// Served from https://cft5v9c8yf-stack.github.io/haushalter/; BASE_PATH=/pfad/ builds for another path.
const base = process.env.BASE_PATH ?? '/haushalter/';
// The preview web app under /haushalter/vorschau/ (PREVIEW=1): own name, own database, the example household.
const preview = process.env.PREVIEW === '1';

export default defineConfig(({ mode }) => ({
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __PREVIEW__: JSON.stringify(preview),
  },
  // Without the PWA plugin (demo), the update hook resolves to a no-op stub.
  resolve: mode === 'demo' ? { alias: { 'virtual:pwa-register/react': '/src/demo/pwaRegisterStub.ts' } } : undefined,
  // The demo build is a single file without service worker and with hash routing.
  base: mode === 'demo' ? './' : base,
  build: mode === 'demo' ? { outDir: 'dist-demo', assetsInlineLimit: 0 } : undefined,
  plugins: [
    react(),
    // On the home screen the preview is called "Vorschau", so it is not mistaken for the app.
    preview && {
      name: 'preview-title',
      transformIndexHtml: (html: string) =>
        html
          .replace('<meta name="apple-mobile-web-app-title" content="Haushalter" />', '<meta name="apple-mobile-web-app-title" content="Vorschau" />')
          .replace('<title>Haushalter</title>', '<title>Haushalter Vorschau</title>'),
    },
    mode !== 'demo' &&
      VitePWA({
        // A new version waits until the user chooses to update.
        registerType: 'prompt',
        injectRegister: false,
        includeAssets: ['icons/apple-touch-icon.png', 'icons/favicon-64.png'],
        manifest: {
          id: base,
          name: preview ? 'Haushalter Vorschau' : 'Haushalter',
          short_name: preview ? 'Vorschau' : 'Haushalter',
          description: 'Treu verwalten, was anvertraut ist',
          lang: 'de',
          start_url: base,
          scope: base,
          display: 'standalone',
          orientation: 'any',
          background_color: '#F6F4EF',
          theme_color: '#131A26',
          icons: [
            { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          // Everything the app needs ships in the bundle, including fonts.
          globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
          navigateFallback: `${base}index.html`,
          // The preview under vorschau/ has a service worker of its own; the app's must not answer for it.
          navigateFallbackDenylist: preview ? [] : [new RegExp(`^${base}vorschau/`)],
          cleanupOutdatedCaches: true,
        },
      }),
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
  },
}));
