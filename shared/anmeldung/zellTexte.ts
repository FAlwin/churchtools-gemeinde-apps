/**
 * **Zellen der Tabelle, die mehr sind als die Antwort auf eine Frage** – Personen, Bezahlt, Warteliste. Die Erweiterung
 * zeichnet daraus ihre Etiketten, die Excel-Datei nimmt den Text (H2) – beide aus EINER Regel.
 */
import type { ListenAnmeldung, ListenPerson } from './liste';
import { tagMonat } from '../ct/datum';

/** „Warteliste 3“ – ohne bekannten Platz nur „Warteliste“. */
export const warteText = (p: Pick<ListenPerson, 'warteplatz'>) =>
  `Warteliste${p.warteplatz ? ` ${p.warteplatz}` : ''}`;

/** Der Stand einer Person: „Platz“, „angefragt“ (H3) oder „Warteliste 3“ – die EINE Stelle für Tabelle und Excel. */
export const statusText = (p: Pick<ListenPerson, 'status' | 'warteplatz'>) =>
  p.status === 'wartet' ? warteText(p) : p.status === 'angefragt' ? 'angefragt' : 'Platz';

/** „Mila 8“ – ohne Geburtsdatum nur der Vorname. */
export const personText = (p: Pick<ListenPerson, 'vor' | 'alter'>) =>
  p.alter === null ? p.vor : `${p.vor} ${p.alter}`;

/** Alle Personen einer Anmeldung: „Daniel 41, Mila 8 (Warteliste 3)“. */
export const personenText = (x: ListenAnmeldung) =>
  x.personen
    .map((p) => (p.status === 'aktiv' ? personText(p) : `${personText(p)} (${statusText(p)})`))
    .join(', ');

/** Unter der Zahl der Personen: „+ 2 auf der Warteliste · 3 angefragt“ – leer, wenn alle einen Platz haben. */
export const ohnePlatz = (wartend: number, angefragt: number) => {
  const teile = [
    ...(wartend ? [`${wartend} auf der Warteliste`] : []),
    ...(angefragt ? [`${angefragt} angefragt`] : []),
  ];
  return teile.length ? { klein: `+ ${teile.join(' · ')}` } : {};
};

/** Alle warten: Das Formular schreibt „0,00 €“ – gezahlt wird erst beim Nachrücken (22.10.2026). */
export const erstBeimNachruecken = (x: ListenAnmeldung) =>
  x.personen.every((p) => p.status === 'wartet') && !x.betragCent;

/** „Überweisung 14.11.“, „offen“ – leer, wenn es nichts zu zahlen gibt. */
export function bezahltText(x: ListenAnmeldung, kostet: boolean): string {
  if (!kostet || x.betragCent === null || x.betragCent <= 0) return '';
  if (x.bezahlt)
    return `${x.zahlart ?? 'bezahlt'}${x.bezahltAm ? ` ${tagMonat(x.bezahltAm)}` : ''}`;
  return x.zahlungOffen ? 'offen' : '';
}
