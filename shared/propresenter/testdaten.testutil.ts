/**
 * Testdaten für `shared/propresenter` – ein Ablauf wie in der Test-Instanz (Termin 397) und ein nachgestelltes ProPresenter,
 * das beim `PUT` jedem Eintrag eine neue UUID gibt (gemessen §8). Die Tests bauen Soll-Listen immer über `sollListe`,
 * nie als Literal – sonst blieben sie bei einem Fehler im Erzeuger grün.
 */
import type { CtAgendaItem } from '../ct/typen';
import { liedKatalog, sollListe } from './soll';
import type { PpArrangement, PpEintrag } from './typen';
import { merklisteNachSchreiben, type NeuerEintrag } from './zusammenfuehren';
import type { MerkEintrag } from './typen';

export const TERMIN = 397;

let naechsteId = 1000;
export function punkt(p: Partial<CtAgendaItem> & { title: string }): CtAgendaItem {
  return { id: naechsteId++, type: 'normal', duration: 0, ...p };
}

export const lied = (titel: string, arrangement = 'Normal', dauer = 240): CtAgendaItem =>
  punkt({
    title: 'Lied',
    type: 'song',
    duration: dauer,
    song: { songId: 1, arrangementId: 1, title: titel, arrangement, key: 'G', bpm: null },
  });

/** Bibliotheken in ProPresenter: „Du hast Erbarmen“ mit Master + Normal, „All die Fülle“ nur Master. */
export const BIBLIOTHEKEN = [
  {
    items: [
      { uuid: 'PRAES-ERBARMEN', name: 'Du hast Erbarmen' },
      { uuid: 'PRAES-FUELLE', name: 'All die Fülle ist in dir' },
    ],
  },
];
export const KATALOG = liedKatalog(BIBLIOTHEKEN);
export const ARRANGEMENTS: Record<string, PpArrangement[]> = {
  'PRAES-ERBARMEN': [
    { id: { uuid: 'ARR-MASTER', name: 'Master' } },
    { id: { uuid: 'ARR-NORMAL', name: 'Normal' } },
  ],
  'PRAES-FUELLE': [],
};
export const soll = (items: readonly CtAgendaItem[]) =>
  sollListe(items, KATALOG, (uuid) => ARRANGEMENTS[uuid]);

/** Ein ProPresenter zum Nachstellen: `PUT` vergibt jedem Eintrag eine neue UUID, `GET` liefert sie zurück. */
export class PpNachbau {
  playlist: PpEintrag[] = [];
  merk: MerkEintrag[] = [];
  private zaehler = 0;

  /** Schreibt die zusammengeführte Liste wie `PUT /v1/playlist/{id}` und setzt die Merkliste wie die Brücke danach. */
  schreibe(neu: readonly NeuerEintrag[]): void {
    this.playlist = neu.map((n) => {
      const e = structuredClone(n.eintrag);
      e.id = { ...e.id, uuid: `PP-${++this.zaehler}` };
      return e;
    });
    this.merk = merklisteNachSchreiben(neu, this.playlist);
  }

  /** Der Operator legt etwas auf einen Eintrag (die UUID bleibt gleich, §8). */
  lege(name: string, was: Partial<PpEintrag>): void {
    const e = this.finde(name);
    const uuid = e.id.uuid;
    Object.assign(e, was);
    e.id = { ...e.id, uuid };
  }

  finde(name: string): PpEintrag {
    const e = this.playlist.find((x) => x.id.name === name);
    if (!e) throw new Error(`kein Eintrag „${name}“ in ${this.namen().join(', ')}`);
    return e;
  }

  namen(): string[] {
    return this.playlist.map((e) => e.id.name);
  }
}

/** Ein Lied, wie der Operator es auf einen Platzhalter legt – Präsentation mit eigenem Arrangement. */
export const vorbereitetesLied = (name = 'Vermeldungen'): Partial<PpEintrag> => ({
  type: 'presentation',
  id: { uuid: '', name, index: 0 },
  presentation_info: {
    presentation_uuid: `PRAES-${name}`,
    arrangement_name: 'Normal',
    arrangement_uuid: 'ARR-X',
  },
});
