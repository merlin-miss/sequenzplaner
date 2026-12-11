/* Testdaten in den gemeinsamen Zustand legen (wie der Speicher: Arrays immer ersetzen, nie verändern) */
import {S, COLL} from '../../src/core/zustand.js';
import fs from 'node:fs';

export function leeren() { for (const c of COLL) S[c] = []; }
export function laden(extra = {}) {
  const d = JSON.parse(fs.readFileSync(new URL('../fixtures/testdaten.json', import.meta.url), 'utf-8')).sammlungen;
  for (const c of COLL) S[c] = [...(d[c] || []), ...(extra[c] || [])];
}
export const klasse = id => S.klassen.find(k => k.id === id);
