import { describe, expect, it } from 'vitest';
import { kategorienBearbeitenIn } from './modulRechte';

describe('kategorienBearbeitenIn – `edit custom category` als Liste von Kategorie-IDs (gemessen 14.12.2026)', () => {
  it('liest die IDs', () => {
    expect(kategorienBearbeitenIn({ 'edit custom category': [33, 39, 114] })).toEqual([
      33, 39, 114,
    ]);
  });

  it('fehlt der Rohwert oder das Recht, darf man nichts', () => {
    expect(kategorienBearbeitenIn(undefined)).toEqual([]);
    expect(kategorienBearbeitenIn(null)).toEqual([]);
    expect(kategorienBearbeitenIn({})).toEqual([]);
  });

  it('keine Liste (ein Häkchen `true`, Text) gilt nicht als „alle“ – nur echte IDs zählen', () => {
    expect(kategorienBearbeitenIn({ 'edit custom category': true })).toEqual([]);
    expect(kategorienBearbeitenIn({ 'edit custom category': [33, '39', null, 114] })).toEqual([
      33, 114,
    ]);
  });

  it('ein anderes Recht (anlegen, Daten ändern) zählt nicht als Umbenennen', () => {
    expect(
      kategorienBearbeitenIn({ 'create custom category': true, 'edit custom data': [33] }),
    ).toEqual([]);
  });
});
