import {defineConfig} from 'vite';
import {fileURLToPath} from 'node:url';
import {viteSingleFile} from 'vite-plugin-singlefile';
import {VitePWA} from 'vite-plugin-pwa';

const pfad = p => fileURLToPath(new URL(p, import.meta.url));

/* Kopfzeilen nur für die Web-App: Home-Bildschirm-Symbol, Farbe der Statusleiste */
const webAppKopf = () => ({
  name: 'web-app-kopf',
  transformIndexHtml: () => [
    {tag: 'link', attrs: {rel: 'icon', type: 'image/svg+xml', href: 'icons/favicon.svg'}, injectTo: 'head'},
    {tag: 'link', attrs: {rel: 'icon', type: 'image/png', href: 'icons/favicon-48.png'}, injectTo: 'head'},
    {tag: 'link', attrs: {rel: 'apple-touch-icon', href: 'icons/apple-touch-icon.png'}, injectTo: 'head'},
    {tag: 'meta', attrs: {name: 'apple-mobile-web-app-capable', content: 'yes'}, injectTo: 'head'},
    {tag: 'meta', attrs: {name: 'mobile-web-app-capable', content: 'yes'}, injectTo: 'head'},
    {tag: 'meta', attrs: {name: 'apple-mobile-web-app-title', content: 'Sequenzplaner'}, injectTo: 'head'},
    {tag: 'meta', attrs: {name: 'theme-color', content: '#faf6f5', media: '(prefers-color-scheme: light)'}, injectTo: 'head'},
    {tag: 'meta', attrs: {name: 'theme-color', content: '#100a0d', media: '(prefers-color-scheme: dark)'}, injectTo: 'head'},
  ],
});

/* Installierbare Web-App: Manifest und Service Worker, der alle Dateien für den Offline-Betrieb vorhält.
   Neue Versionen werden im Hintergrund geladen und beim nächsten Start aktiv. */
const webApp = () => VitePWA({
  registerType: 'autoUpdate',
  injectRegister: 'script',
  includeAssets: ['icons/*.png', 'icons/favicon.svg'],
  manifest: {
    id: './',
    name: 'Sequenzplaner',
    short_name: 'Sequenzplaner',
    description: 'Unterrichtssequenzen, Leistungsnachweise und Wochenplanung',
    lang: 'de',
    start_url: './#woche',
    scope: './',
    display: 'standalone',
    background_color: '#faf6f5',
    theme_color: '#f43f5e',
    icons: [
      {src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png'},
      {src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png'},
      {src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable'},
    ],
  },
  workbox: {
    globPatterns: ['**/*.{js,css,html,woff2,png,svg}'],
    maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
    navigateFallback: 'index.html',
    cleanupOutdatedCaches: true,
  },
});

/* npm run build          → dist/ (Web, Grundlage für Tauri; alles offline gebündelt)
   npm run build:pwa      → dist-pwa/ (installierbare Web-App fürs Handy, für GitHub Pages)
   npm run build:artifact → dist-artifact/index.html (eine Datei fürs Claude-Artifact;
                            Schriften und Export-Bibliotheken wie bisher aus dem Netz, damit sie klein bleibt) */
export default defineConfig(({mode}) => mode === 'pwa'
  ? {base: './', plugins: [webAppKopf(), webApp()], build: {outDir: 'dist-pwa', chunkSizeWarningLimit: 1500}}
  : mode === 'artifact'
  ? {
      plugins: [viteSingleFile()],
      resolve: {alias: [
        {find: /^\.\/lib\/libs\.js$/, replacement: pfad('./src/lib/libs-cdn.js')},
        {find: /^\.\/fonts\.js$/, replacement: pfad('./src/fonts-cdn.js')},
        {find: /^\.\/tauri\.js$/, replacement: pfad('./src/platform/leer.js')},
        {find: /^\.\/browser\.js$/, replacement: pfad('./src/platform/leer.js')},
      ]},
      publicDir: false,
      build: {outDir: 'dist-artifact', minify: false, chunkSizeWarningLimit: 4000},
    }
  : {base: './', clearScreen: false, server: {port: 5173, strictPort: true}, build: {outDir: 'dist', chunkSizeWarningLimit: 1500}});
