/* Gemeinsamer Datenzustand der App (Sammlungen wie in der Datenbank) und Grundeinstellungen.
   S wird vom Speicher befüllt; die Kernfunktionen lesen daraus. */

import {FAECHER_LISTE} from './fachvorlagen.js';
/* plaene {id = Klassen-ID, items:[{id, typ, titel, …, gehalten (abgehakt), mat (vorbereitet), geplant (fertig geplant, boolean, fehlt = nicht geplant), ablauf (optional {einstieg, erarbeitung, sicherung, uebung} als Text)}]} */
/* operatoren: je Fach eine PDF-Operatorenliste {id = Fach-Kürzel, fach, name, groesse, daten (Base64), hochgeladen} */
/* dienste {id, name, ort, typ: einmalig | wiederholend, datum | start, ende, tage [1–5], pause (Stunde nach der Pause, 0 = keine), erstellt} (Termine: src/core/dienste.js) */
export const COLL = ['klassen', 'termine', 'regeln', 'schuljahre', 'einstellungen', 'themen', 'plaene', 'material', 'operatoren', 'dienste'];
export const ARTEN = {
  fahrt: {n: 'Klassenfahrt / Exkursion', c: 'red', aus: true},
  tag: {n: 'Wandertag / Projekttag', c: 'red', aus: true},
  frei: {n: 'Unterrichtsfrei (ganze Schule)', c: 'red', aus: true},
  ich: {n: 'Eigene Abwesenheit (Fortbildung …)', c: 'red', aus: true},
  pruef: {n: 'Prüfung / Sonderveranstaltung', c: 'red', aus: true},
  sperre: {n: 'Keine Leistungsnachweise', c: 'amber', aus: false},
  hinweis: {n: 'Hinweis ohne Ausfall', c: 'amber', aus: false},
  sonst: {n: 'Sonstiges', c: '', aus: false}
};
export const DEF_LISTEN = {faecher: FAECHER_LISTE,
  kurse: [{k: 'regulär', n: 'regulärer Unterricht'}, {k: 'NTG', n: 'NTG'}, {k: 'spätbeginnend', n: 'spätbeginnend'}, {k: 'gA', n: 'grundlegendes Anforderungsniveau (gA)'}, {k: 'eA', n: 'erhöhtes Anforderungsniveau (eA)'}]};
export const DEF_ALLG = {ankuendigung: 7, ankuendigungKa: 7, zeugnisPuffer: 0, doppel: true};
export const S = {klassen: [], termine: [], regeln: [], schuljahre: [], einstellungen: [], themen: [], plaene: [], material: [], operatoren: [], dienste: []};
export function listen() { const d = S.einstellungen.find(x => x.id === 'listen') || {}; return {faecher: d.faecher?.length ? d.faecher : DEF_LISTEN.faecher, kurse: d.kurse?.length ? d.kurse : DEF_LISTEN.kurse}; }
export const allg = () => ({...DEF_ALLG, ...(S.einstellungen.find(x => x.id === 'allg') || {}), id: undefined});
export const thema = id => S.themen.find(t => t.id === id);
export const plan = kid => S.plaene.find(p => p.id === kid);
export const LNT = {sa: 'Schulaufgabe', ka: 'Kurzarbeit', ex: 'Stegreifaufgabe'};
