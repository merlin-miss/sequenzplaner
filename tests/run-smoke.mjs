/* startet vite preview, führt den Rauchtest aus und beendet den Server wieder */
import {preview} from 'vite';
import {spawn} from 'node:child_process';
const server = await preview({preview: {port: 4173, host: '127.0.0.1', strictPort: true}});
const lauf = datei => new Promise(res => spawn(process.execPath, [datei], {stdio: 'inherit', env: {...process.env, BASE: 'http://127.0.0.1:4173/'}}).on('exit', res));
let code = await lauf('tests/smoke.mjs');
if (code === 0) code = await lauf('tests/smoke-tauri.mjs');
await server.close();
process.exit(code ?? 1);
