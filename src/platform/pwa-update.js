/* Sequenzplaner – Hinweis auf neue Versionen der Web-App.
   Der Service Worker lädt eine neue Version im Hintergrund, aktiv wird sie aber erst, wenn alle Fenster der App geschlossen
   sind. Bei einer installierten App auf dem Handy dauert das ewig. Darum zeigen wir einen Hinweis „Jetzt neu laden“ und
   geben die neue Version dann selbst frei. Zusätzlich wird beim Zurückkehren zur App und stündlich nach einer neuen Version gesucht. */

/* Ein Wächter pro Seite. `zeigen(anwenden)` wird aufgerufen, sobald eine neue Version bereitsteht; `anwenden()` aktiviert sie
   und lädt die Seite neu. Die neue Version wartet, bis wir sie freigeben, damit nichts mitten in der Arbeit wechselt. */
export function updateWaechter({zeigen, sw = globalThis.navigator?.serviceWorker, doc = globalThis.document, alleMs = 60 * 60 * 1000, neuLaden = () => globalThis.location.reload()} = {}) {
  if (!sw || typeof sw.addEventListener !== 'function') return () => {};
  let gezeigt = false;
  const anwenden = w => {
    let fertig = false; const los = () => { if (!fertig) { fertig = true; neuLaden(); } };
    sw.addEventListener('controllerchange', los, {once: true});
    try { w.postMessage({type: 'SKIP_WAITING'}); } catch { los(); }
    setTimeout(los, 4000);
  };
  const melden = w => { if (!w || gezeigt || !sw.controller) return; gezeigt = true; zeigen(() => anwenden(w)); };
  Promise.resolve(sw.ready).then(reg => {
    if (!reg) return;
    melden(reg.waiting);
    reg.addEventListener?.('updatefound', () => {
      const n = reg.installing;
      n?.addEventListener?.('statechange', () => { if (n.state === 'installed') melden(reg.waiting || n); });
    });
  }).catch(() => {});
  const pruefen = () => Promise.resolve(sw.getRegistration?.()).then(r => r?.update?.()).catch(() => {});
  const onSicht = () => { if (doc?.visibilityState === 'visible') pruefen(); };
  doc?.addEventListener?.('visibilitychange', onSicht);
  const t = setInterval(pruefen, alleMs);
  return () => { doc?.removeEventListener?.('visibilitychange', onSicht); clearInterval(t); };
}

/* Manuell prüfen (Einstellungen): true = es gibt eine neue Version, false = aktuell, null = nicht möglich */
export async function jetztPruefen(sw = globalThis.navigator?.serviceWorker) {
  try {
    const r = await sw?.getRegistration?.(); if (!r) return null;
    await r.update();
    return !!(r.installing || r.waiting);
  } catch { return null; }
}

/* Leiste „Neue Version“ oberhalb von Dialogen (Popover) und mit Rückfall ohne Popover */
export function updateLeiste(anwenden, doc = document) {
  if (doc.getElementById('updLeiste')) return;
  const b = doc.createElement('div');
  b.id = 'updLeiste'; b.className = 'updleiste'; b.setAttribute('role', 'status'); b.setAttribute('popover', 'manual');
  b.innerHTML = '<span>Eine neue Version des Sequenzplaners ist bereit.</span><button type="button" class="tbtn" data-upd="jetzt">Jetzt neu laden</button><button type="button" class="tbtn mut" data-upd="spaeter">Später</button>';
  b.addEventListener('click', ev => {
    const a = ev.target.closest?.('[data-upd]')?.dataset.upd;
    if (a === 'jetzt') { b.querySelector('[data-upd=jetzt]').textContent = 'Lädt …'; anwenden(); } else if (a === 'spaeter') b.remove();
  });
  doc.body.append(b);
  try { b.showPopover(); } catch { /* ohne Popover-Unterstützung bleibt die Leiste normal fixiert */ }
}
