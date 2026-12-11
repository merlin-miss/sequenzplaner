import {describe, it, expect} from 'vitest';
import {jsonAusText} from '../../src/platform/ki-anthropic.js';

describe('KI-Antwort als JSON lesen', () => {
  it('reines JSON', () => expect(jsonAusText('{"a":1}')).toEqual({a: 1}));
  it('mit Markdown-Zaun', () => expect(jsonAusText('```json\n[{"frage":"x"}]\n```')).toEqual([{frage: 'x'}]));
  it('mit Text davor und danach', () => expect(jsonAusText('Hier ist es: {"stunden":[{"tag":1,"std":3}]} Fertig.')).toEqual({stunden: [{tag: 1, std: 3}]}));
  it('ohne JSON', () => expect(() => jsonAusText('keine Ahnung')).toThrow());
});
