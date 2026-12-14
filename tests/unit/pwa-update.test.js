import {describe, expect, it, vi} from 'vitest';
import {jetztPruefen, updateWaechter} from '../../src/platform/pwa-update.js';

/* Minimaler Ersatz für navigator.serviceWorker mit Registrierung */
const fake = ({controller = {}, waiting = null} = {}) => {
  const l = {}, rl = {}, add = (o, t, f) => (o[t] ||= []).push(f);
  const reg = {waiting, installing: null, update: vi.fn(async () => {}), addEventListener: (t, f) => add(rl, t, f), neu: w => { reg.installing = w; (rl.updatefound || []).forEach(f => f()); }};
  const sw = {controller, ready: Promise.resolve(reg), getRegistration: async () => reg, addEventListener: (t, f) => add(l, t, f), wechsel: () => (l.controllerchange || []).forEach(f => f())};
  return {sw, reg};
};
const worker = () => { const l = {}; return {state: 'installing', postMessage: vi.fn(), addEventListener: (t, f) => (l[t] ||= []).push(f), setze(st) { this.state = st; (l.statechange || []).forEach(f => f()); }}; };
const warten = () => new Promise(r => setTimeout(r, 0));
const doc = () => { const l = {}; return {visibilityState: 'visible', addEventListener: (t, f) => (l[t] ||= []).push(f), removeEventListener() {}, sicht: () => (l.visibilitychange || []).forEach(f => f())}; };

describe('Hinweis auf neue Version', () => {
  it('meldet eine neue Version, die schon bereitsteht', async () => {
    const w = worker(), {sw} = fake({waiting: w}), zeigen = vi.fn(), weg = updateWaechter({zeigen, sw, doc: doc()});
    await warten(); expect(zeigen).toHaveBeenCalledTimes(1); weg();
  });
  it('meldet eine neue Version, sobald sie fertig geladen ist, und nur einmal', async () => {
    const {sw, reg} = fake(), zeigen = vi.fn(), weg = updateWaechter({zeigen, sw, doc: doc()});
    await warten();
    const w = worker(); reg.neu(w); w.setze('installing'); expect(zeigen).not.toHaveBeenCalled();
    reg.waiting = w; w.setze('installed'); w.setze('installed');
    expect(zeigen).toHaveBeenCalledTimes(1); weg();
  });
  it('freigeben: SKIP_WAITING senden und nach der Übernahme neu laden', async () => {
    const w = worker(), {sw} = fake({waiting: w}), neuLaden = vi.fn();
    let anwenden; const weg = updateWaechter({zeigen: a => { anwenden = a; }, sw, doc: doc(), neuLaden});
    await warten(); anwenden();
    expect(w.postMessage).toHaveBeenCalledWith({type: 'SKIP_WAITING'});
    expect(neuLaden).not.toHaveBeenCalled(); sw.wechsel(); sw.wechsel();
    expect(neuLaden).toHaveBeenCalledTimes(1); weg();
  });
  it('meldet nichts bei der Erstinstallation (Seite noch ohne Steuerung)', async () => {
    const w = worker(), {sw} = fake({controller: null, waiting: w}), zeigen = vi.fn(), weg = updateWaechter({zeigen, sw, doc: doc()});
    await warten(); expect(zeigen).not.toHaveBeenCalled(); weg();
  });
  it('sucht beim Zurückkehren zur App nach einer neuen Version', async () => {
    const {sw, reg} = fake(), d = doc(), weg = updateWaechter({zeigen() {}, sw, doc: d});
    d.sicht(); await warten(); expect(reg.update).toHaveBeenCalled(); weg();
  });
  it('arbeitet ohne Service Worker still weiter', async () => {
    expect(updateWaechter({zeigen() {}, sw: undefined})()).toBeUndefined();
    expect(await jetztPruefen(undefined)).toBeNull();
    const {sw, reg} = fake(); reg.installing = {};
    expect(await jetztPruefen(sw)).toBe(true);
    reg.installing = null;
    expect(await jetztPruefen(sw)).toBe(false);
  });
});
