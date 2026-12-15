/* Sequenzplaner – kleines Popover am Anker (kein Fenster): schließt bei Klick daneben, Esc, Scrollen der Seite oder neuem Zeichnen. */
let aktiv = null;
export function popZu() { if (!aktiv) return; const {el, anker} = aktiv; aktiv = null; el.remove(); anker?.setAttribute?.('aria-expanded', 'false'); }
export const popOffen = () => aktiv?.el || null;
/* html: Inhalt, anker: Element, an dem das Popover hängt. Gibt das Popover-Element zurück. */
export function popZeig(anker, html, klasse = '') {
  popZu();
  const el = document.createElement('div'); el.className = 'vp ' + klasse; el.setAttribute('role', 'dialog'); el.innerHTML = html;
  document.body.append(el); aktiv = {el, anker}; anker.setAttribute('aria-expanded', 'true');
  popStellen(el, anker);
  return el;
}
/* unter dem Anker, bei Platzmangel darüber; nie über den Rand hinaus */
export function popStellen(el, anker) {
  const r = anker.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight;
  el.style.left = Math.max(10, Math.min(r.left, innerWidth - w - 10)) + scrollX + 'px';
  el.style.top = (r.bottom + h + 10 > innerHeight && r.top - h - 6 > 0 ? r.top - h - 4 : r.bottom + 4) + scrollY + 'px';
}
document.addEventListener('pointerdown', ev => { if (aktiv && !aktiv.el.contains(ev.target) && !aktiv.anker?.contains?.(ev.target)) popZu(); }, true);
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && aktiv) { const a = aktiv.anker; popZu(); a?.focus?.(); } });
