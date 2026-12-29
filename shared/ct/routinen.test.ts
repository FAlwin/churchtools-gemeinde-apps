import { describe, expect, it } from 'vitest';
import { idAusAntwort } from './ctId';
import { istRoutineDerRolle, routineNeu } from './routinen';

/** Gemeinsam für Organigramm (Gruppenwechsel) und Dienstplaner (Abfragen), #1321. */
describe('istRoutineDerRolle', () => {
  it('die Rolle zählt, auch wenn ChurchTools sie als Text liefert', () => {
    expect(istRoutineDerRolle({ groupTypeRoleId: 8, groupMemberStatus: 'active' }, 8)).toBe(true);
    expect(istRoutineDerRolle({ groupTypeRoleId: '8', groupMemberStatus: 'active' }, 8)).toBe(true);
  });

  it('eine andere oder fehlende Rolle zählt nicht', () => {
    for (const groupTypeRoleId of [9, null, undefined])
      expect(istRoutineDerRolle({ groupTypeRoleId, groupMemberStatus: 'active' }, 8)).toBe(false);
  });

  it('ein anderer Status zählt nicht – „zu löschen“ hat eine eigene Routine', () => {
    for (const groupMemberStatus of ['to_delete', 'requested', undefined])
      expect(istRoutineDerRolle({ groupTypeRoleId: 8, groupMemberStatus }, 8)).toBe(false);
  });

  it('erkennt die Routine wieder, die `routineNeu` anlegt', () => {
    const { domainContext } = routineNeu('Test', 50, 8);
    expect(domainContext.groupId).toBe(50);
    expect(istRoutineDerRolle(domainContext, 8)).toBe(true);
  });
});

describe('idAusAntwort', () => {
  it('liest die neue Nummer', () => {
    expect(idAusAntwort({ id: 12 })).toBe(12);
    expect(idAusAntwort({ id: '12' })).toBe(12);
  });

  it('ohne Nummer: null, nie 0', () => {
    for (const a of [null, undefined, {}, { id: null }, { id: '' }, 'ok'])
      expect(idAusAntwort(a)).toBeNull();
  });
});
