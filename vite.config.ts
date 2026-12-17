import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

// White, as the theme's paper: the window's frame when installed.
const THEME_COLOR = '#ffffff';

export default defineConfig({
  oxc: { jsx: { importSource: '@jadis/core', runtime: 'automatic' } },
  plugins: [
    VitePWA({
      // The app registers its worker itself, to say when a new version is ready rather than reload during a lesson.
      injectRegister: false,
      manifest: {
        background_color: '#ffffff',
        description: 'Le tableau interactif de la classe : partage d’écran, tableau blanc et annotations, hors ligne.',
        display: 'standalone',
        icons: [
          { sizes: '192x192', src: 'pwa-192.png', type: 'image/png' },
          { sizes: '512x512', src: 'pwa-512.png', type: 'image/png' },
          { purpose: 'maskable', sizes: '512x512', src: 'maskable-512.png', type: 'image/png' },
        ],
        lang: 'fr',
        name: 'Whiteboard+',
        short_name: 'Whiteboard+',
        start_url: '/',
        theme_color: THEME_COLOR,
      },
      registerType: 'prompt',
      workbox: {
        cleanupOutdatedCaches: true,
        // Every file the build makes, so a lesson runs with no network at all: pdf.js's worker is an `.mjs`.
        globPatterns: ['**/*.{js,mjs,css,html,svg,png,ico,webmanifest,woff,woff2}'],
        navigateFallback: 'index.html',
      },
    }),
  ],
  // jlib and the app must share one copy of Jadis, or `instanceof` and the JSX types break.
  resolve: { dedupe: ['@jadis/core'] },
  test: {
    environment: 'jsdom',
    include: ['tests/unit/**/*.test.{ts,tsx}'],
    setupFiles: ['tests/unit/support/setup.ts'],
  },
});
