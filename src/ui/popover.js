/* Sequenzplaner – kleines Popover am Anker (kein Fenster): schließt bei Klick daneben, Esc, Scrollen der Seite oder neuem Zeichnen. */
let aktiv = null, seit = 0;
export function popZu() { if (!aktiv) return; const {el, anker} = aktiv; aktiv = null; el.remove(); anker?.setAttribute?.('aria-expanded', 'false'); }
export const popOffen = () => aktiv?.el || null;
/* html: Inhalt, anker: Element, an dem das Popover hängt. Gibt das Popover-Element zurück. */
export function popZeig(anker, html, klasse = '') {
  popZu();
  const el = document.createElement('div'); el.className = 'vp ' + klasse; el.setAttribute('role', 'dialog'); el.innerHTML = html;
  document.body.append(el); aktiv = {el, anker}; seit = Date.now(); anker.setAttribute('aria-expanded', 'true');
  popStellen(el, anker);
  return el;
}
/* unter dem Anker, bei Platzmangel darüber, sonst auf der größeren Seite mit Rollbalken; nie über den Rand hinaus */
export function popStellen(el, anker) {
  const r = anker.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight, unten = innerHeight - r.bottom - 12, oben = r.top - 12;
  el.style.left = Math.max(10, Math.min(r.left, innerWidth - w - 10)) + 'px';
  const drunter = h <= unten || (h > oben && unten >= oben), platz = drunter ? unten : oben;
  el.style.maxHeight = Math.max(160, platz) + 'px'; el.style.overflowY = 'auto';
  const hh = Math.min(h, Math.max(160, platz));
  el.style.top = Math.max(8, drunter ? r.bottom + 4 : r.top - hh - 4) + 'px';
}
document.addEventListener('pointerdown', ev => { if (aktiv && !aktiv.el.contains(ev.target) && !aktiv.anker?.contains?.(ev.target)) popZu(); }, true);
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && aktiv) { const a = aktiv.anker; popZu(); a?.focus?.(); } });
/* Das Popover steht fest im Fenster: beim Scrollen der Seite zu (kurz nach dem Öffnen nicht, Fokus kann scrollen) */
addEventListener('scroll', () => { if (aktiv && Date.now() - seit > 250) popZu(); }, {passive: true});
