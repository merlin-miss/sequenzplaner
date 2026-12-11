import {defineConfig} from 'vite';
import {fileURLToPath} from 'node:url';
import {viteSingleFile} from 'vite-plugin-singlefile';

const pfad = p => fileURLToPath(new URL(p, import.meta.url));

/* npm run build          → dist/ (Web, Grundlage für PWA und Tauri; alles offline gebündelt)
   npm run build:artifact → dist-artifact/index.html (eine Datei fürs Claude-Artifact;
                            Schriften und Export-Bibliotheken wie bisher aus dem Netz, damit sie klein bleibt) */
export default defineConfig(({mode}) => mode === 'artifact'
  ? {
      plugins: [viteSingleFile()],
      resolve: {alias: [
        {find: /^\.\/lib\/libs\.js$/, replacement: pfad('./src/lib/libs-cdn.js')},
        {find: /^\.\/fonts\.js$/, replacement: pfad('./src/fonts-cdn.js')},
        {find: /^\.\/tauri\.js$/, replacement: pfad('./src/platform/leer.js')},
      ]},
      build: {outDir: 'dist-artifact', minify: false, chunkSizeWarningLimit: 4000},
    }
  : {base: './', clearScreen: false, server: {port: 5173, strictPort: true}, build: {outDir: 'dist', chunkSizeWarningLimit: 1500}});
