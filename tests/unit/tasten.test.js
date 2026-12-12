import {describe, it, expect} from 'vitest';
import {aktionFuer, tasteText, TASTEN} from '../../src/core/tasten.js';

const t = (key, x = {}) => ({key, metaKey: false, ctrlKey: false, altKey: false, shiftKey: false, ...x});

describe('Tastenkürzel', () => {
  it('mit ⌘ bzw. Strg gelten auch beim Tippen', () => {
    expect(aktionFuer(t('k', {metaKey: true}), {tippen: true})).toBe('suche');
    expect(aktionFuer(t('K', {ctrlKey: true}))).toBe('suche');
    expect(aktionFuer(t(',', {metaKey: true}))).toBe('einst');
    expect(aktionFuer(t('s', {ctrlKey: true}), {tippen: true})).toBe('sichern');
    expect(aktionFuer(t('s', {ctrlKey: true, shiftKey: true}))).toBe('');
    expect(aktionFuer(t('z', {metaKey: true}))).toBe(''); /* Rückgängig regelt die Planung selbst */
  });
  it('Buchstaben und Zahlen nur ohne Eingabefeld', () => {
    expect(aktionFuer(t('w'))).toBe('woche');
    expect(aktionFuer(t('P'))).toBe('planung');
    expect(aktionFuer(t('w'), {tippen: true})).toBe('');
    expect(aktionFuer(t('3'))).toBe('klasse:3');
    expect(aktionFuer(t('0'))).toBe('klasse:0');
    expect(aktionFuer(t('ArrowRight'))).toBe('vor');
    expect(aktionFuer(t('w', {altKey: true}))).toBe('');
  });
  it('Fragezeichen öffnet die Hilfe, auch wenn die einfachen Kürzel aus sind', () => {
    expect(aktionFuer(t('?', {shiftKey: true}), {einfach: false})).toBe('hilfe');
    expect(aktionFuer(t('w'), {einfach: false})).toBe('');
    expect(aktionFuer(t('/', {shiftKey: true}))).toBe('suche'); /* deutsche Tastatur: Umschalt+7 */
    expect(aktionFuer(t('?'), {tippen: true})).toBe('');
  });
  it('Anzeige und Liste', () => {
    expect(tasteText('mod', true)).toBe('⌘');
    expect(tasteText('mod', false)).toBe('Strg');
    expect(TASTEN.every(x => x.g && x.k.length && x.t)).toBe(true);
  });
});
