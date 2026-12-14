/* Datums- und Formathilfen. Datum immer als String JJJJ-MM-TT, gerechnet zur lokalen Mittagszeit. */

export const TAGE = ['', 'Mo', 'Di', 'Mi', 'Do', 'Fr'];
export const MONATE = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
export const newId = p => p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
/* Datum: immer lokale Mittagszeit, Strings JJJJ-MM-TT */
export const P = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const D = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
export const add = (s, n) => { const d = P(s); d.setDate(d.getDate() + n); return D(d); };
export const wd = s => { const g = P(s).getDay(); return g === 0 ? 7 : g; };
export const kurzD = s => { const d = P(s); return TAGE[wd(s)] ? TAGE[wd(s)] + ', ' + d.getDate() + '.' + (d.getMonth() + 1) + '.' : d.getDate() + '.' + (d.getMonth() + 1) + '.'; };
export const langD = s => { const d = P(s); return d.getDate() + '.' + (d.getMonth() + 1) + '.' + d.getFullYear(); };
export const heute = () => D(new Date());
export const sumL = arr => arr.reduce((a, s) => a + (s.len || 1), 0);
export const stdLabel = s => (s.len || 1) > 1 ? `${s.std}.–${s.bis}. Std.` : `${s.std}. Std.`;
/* ----- Kalender ----- */
export const MONLANG = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
/* ISO-8601-Kalenderwoche: die Woche gehört zu dem Jahr, in dem ihr Donnerstag liegt. Rechnung in UTC, damit Sommerzeit nicht stört. */
export const kw = s => { const [y, m, d] = String(s).split('-').map(Number), t = Date.UTC(y, m - 1, d), nr = new Date(t).getUTCDay() || 7, don = t + (4 - nr) * 864e5, jan1 = Date.UTC(new Date(don).getUTCFullYear(), 0, 1); return Math.floor((don - jan1) / 864e5 / 7) + 1; };
export const tageZw = (a, b) => Math.round((P(b) - P(a)) / 864e5);
export const key = s => s.d + '|' + String(s.std).padStart(2, '0');
export const kurzT = (s, n) => { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
