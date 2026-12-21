/* startet vite preview (Web-Build und Web-App-Build), führt die Rauchtests aus und beendet die Server wieder */
import {preview} from 'vite';
import {spawn} from 'node:child_process';
const server = await preview({preview: {port: 4173, host: '127.0.0.1', strictPort: true}});
const serverPwa = await preview({mode: 'pwa', preview: {port: 4174, host: '127.0.0.1', strictPort: true}});
const env = {...process.env, BASE: 'http://127.0.0.1:4173/', BASE_PWA: 'http://127.0.0.1:4174/'};
const lauf = datei => new Promise(res => spawn(process.execPath, [datei], {stdio: 'inherit', env}).on('exit', res));
let code = await lauf('tests/smoke.mjs');
if (code === 0) code = await lauf('tests/smoke-konfigurator.mjs');
if (code === 0) code = await lauf('tests/smoke-tauri.mjs');
if (code === 0) code = await lauf('tests/smoke-pwa.mjs');
if (code === 0) code = await lauf('tests/smoke-mobil.mjs');
if (code === 0) code = await lauf('tests/smoke-layout.mjs');
await server.close(); await serverPwa.close();
process.exit(code ?? 1);
