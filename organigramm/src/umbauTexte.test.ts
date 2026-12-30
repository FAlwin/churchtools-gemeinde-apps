import { describe, expect, it } from 'vitest';
import {
  einhaengen,
  KEINE_AENDERUNGEN,
  planGruppen,
  umbauSchritte,
} from '@shared/organigramm/plan';
import type { OrgGruppe } from '@shared/organigramm/gruppen';
import { schrittText } from './umbauTexte';

const g = (id: number, name: string): OrgGruppe => ({
  id,
  name,
  typId: 2,
  farbe: null,
  statusId: 1,
});

/** Stream (12) soll unter Gottesdienst (10); `oben` sind seine heutigen Obergruppen. */
function text(oben: number[]) {
  const heute = {
    gruppen: [g(7, 'Technik'), g(8, 'Medien'), g(10, 'Gottesdienst'), g(12, 'Stream')],
    eltern: new Map([[12, oben]]),
  };
  const a = einhaengen({ ...heute, eltern: new Map([[12, [7]]]) }, KEINE_AENDERUNGEN, 12, 10);
  return schrittText(umbauSchritte(heute, a, new Map())[0], planGruppen(heute, a), () => 'Dienst')
    .wo;
}

describe('schrittText – umhängen', () => {
  it('nennt jede Obergruppe, von der gelöst wird', () => {
    expect(text([7])).toBe('von „Technik“ nach „Gottesdienst“');
    expect(text([7, 8])).toBe('von „Technik“ und „Medien“ nach „Gottesdienst“');
    // Schon auch unter dem Ziel: Dort bleibt sie, gelöst wird nur von Technik.
    expect(text([7, 10])).toBe('von „Technik“ nach „Gottesdienst“');
    expect(text([])).toBe('von eigener Bereich nach „Gottesdienst“');
  });

  it('eine unsichtbare Obergruppe bleibt – vorher und nachher gesagt', () => {
    expect(text([7, 99])).toBe(
      'von „Technik“ nach „Gottesdienst“ · bleibt auch unter einer Gruppe, die du nicht sehen kannst',
    );
    expect(text([10, 99])).toBe(
      'jetzt unter „Gottesdienst“ · bleibt auch unter einer Gruppe, die du nicht sehen kannst',
    );
  });
});
