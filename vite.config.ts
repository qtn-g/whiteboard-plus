import { readdirSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

import { PDF_ASSET_FOLDER, PDF_ASSETS_PATH } from './src/services/pdf/pdf.constants.ts';

import type { Plugin } from 'vite';

// White, as the theme's paper: the window's frame when installed.
const THEME_COLOR = '#ffffff';

const PDFJS_ROOT = fileURLToPath(new URL('./node_modules/pdfjs-dist/', import.meta.url));

/** pdf.js's engine for the scripts a PDF may carry, and its licences: the app runs none, so the build leaves it out. */
const PDFJS_UNUSED_FILE = /quickjs/iu;

/** The type the dev server gives a file pdf.js fetches: its decoders' fallbacks are imported as modules. */
const PDFJS_CONTENT_TYPE: Readonly<Record<string, string>> = { '.js': 'text/javascript', '.wasm': 'application/wasm' };

const PDFJS_DEFAULT_CONTENT_TYPE = 'application/octet-stream';

/** Each file pdf.js fetches by name, as `[where the app serves it, where it is in node_modules]`. */
const pdfjsAssets = (): readonly (readonly [string, string])[] =>
  Object.values(PDF_ASSET_FOLDER).flatMap((folder) =>
    readdirSync(join(PDFJS_ROOT, folder))
      .filter((name) => !PDFJS_UNUSED_FILE.test(name))
      .map((name) => [`${PDF_ASSETS_PATH}${folder}/${name}`, join(PDFJS_ROOT, folder, name)] as const),
  );

/**
 * pdf.js's decoders, colour profiles and standard fonts, at fixed addresses: the build writes them out, so the service
 * worker precaches them, and the dev server serves them from node_modules.
 */
const pdfjsAssetsPlugin = (): Plugin => ({
  configureServer(server) {
    const sources = new Map(pdfjsAssets().map(([fileName, source]) => [`${server.config.base}${fileName}`, source]));
    server.middlewares.use((request, response, next) => {
      const source = sources.get(request.url ?? '');
      if (!source) {
        next();
        return;
      }
      response.setHeader('Content-Type', PDFJS_CONTENT_TYPE[extname(source)] ?? PDFJS_DEFAULT_CONTENT_TYPE);
      response.end(readFileSync(source));
    });
  },
  generateBundle() {
    pdfjsAssets().forEach(([fileName, source]) => {
      this.emitFile({ fileName, source: readFileSync(source), type: 'asset' });
    });
  },
  name: 'whiteboard-plus:pdfjs-assets',
});

export default defineConfig({
  oxc: { jsx: { importSource: '@jadis/core', runtime: 'automatic' } },
  plugins: [
    pdfjsAssetsPlugin(),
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
        // No start_url nor scope: the plugin gives the build's base, so the installed app opens where it is served,
        // at the root locally, under the repository's name on GitHub Pages.
        theme_color: THEME_COLOR,
      },
      registerType: 'prompt',
      workbox: {
        cleanupOutdatedCaches: true,
        // Every file the build makes, so a lesson runs with no network at all: pdf.js's worker is an `.mjs`, its image
        // decoders `.wasm`, its colour profile an `.icc`, its standard fonts `.pfb` and `.ttf`.
        globPatterns: ['**/*.{js,mjs,css,html,svg,png,ico,webmanifest,woff,woff2,wasm,icc,pfb,ttf}'],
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
