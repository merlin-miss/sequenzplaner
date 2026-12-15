/* Die erzeugten Symbol-Dateien (npm run icons) müssen vorhanden sein und die richtige Größe haben. */
import {existsSync, readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';
import {SYMBOLE, symbolSvg} from '../../src/core/symbol.js';

const lesen = pfad => readFileSync(new URL('../../' + pfad, import.meta.url));
const GROESSEN = {
  'assets/app-icon.png': 1024, 'public/icons/icon-192.png': 192, 'public/icons/icon-512.png': 512,
  'public/icons/maskable-512.png': 512, 'public/icons/apple-touch-icon.png': 180, 'public/icons/favicon-48.png': 48,
  'src-tauri/icons/wahl/pillen.png': 512, 'src-tauri/icons/wahl/strasse.png': 512, 'src-tauri/icons/wahl/verlauf.png': 512,
};
const SIGNATUR = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

describe('Symbol-Dateien', () => {
  for (const [datei, px] of Object.entries(GROESSEN)) {
    it(`${datei} ist ein PNG mit ${px}×${px}`, () => {
      const b = lesen(datei);
      expect(b.subarray(0, 8).equals(SIGNATUR)).toBe(true);
      expect([b.readUInt32BE(16), b.readUInt32BE(20)]).toEqual([px, px]);
    });
  }
  it('apple-touch-icon.png und maskable-512.png sind deckend (RGB ohne Alpha), iOS füllt Transparenz schwarz', () => {
    for (const d of ['public/icons/apple-touch-icon.png', 'public/icons/maskable-512.png']) expect(lesen(d)[25], d).toBe(2);
  });
  it('sequenzplaner-icon.svg und favicon.svg sind das Pillen-SVG', () => {
    for (const d of ['public/icons/sequenzplaner-icon.svg', 'public/icons/favicon.svg']) expect(lesen(d).toString()).toBe(symbolSvg('pillen'));
  });
  it('jedes Symbol hat sein PNG für die Desktop-Hülle', () => {
    for (const s of SYMBOLE) expect(existsSync(new URL(`../../src-tauri/icons/wahl/${s.id}.png`, import.meta.url)), s.id).toBe(true);
  });
});
