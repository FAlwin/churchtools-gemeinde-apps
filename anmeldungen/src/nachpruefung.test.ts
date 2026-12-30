import { describe, expect, it } from 'vitest';
import { STICHTAG, e, mitglieder, stand } from '@shared/anmeldung/liste.testdaten';
import { nachpruefungAus } from './nachpruefung';

describe('nachpruefungAus', () => {
  it('zählt die Plätze und prüft die Bedingungen an denselben Anmeldungen wie die Liste (F1e)', () => {
    const x = e();
    const st = stand(mitglieder('AAAAAA', [true, false], 10));
    expect(nachpruefungAus(x, st, 10, STICHTAG)).toMatchObject({
      plaetze: { belegt: 1, wartend: 1, max: 10 },
      bedingungen: [],
    });
    // Erst nachher eingestellt: Allergien nur ohne Telefon – Jonas hat welche angegeben, Maria ein Telefon.
    x.formular.person.find((f) => f.id === 'allergy')!.bed = {
      modus: 'eine',
      regeln: [{ feld: 'tel', op: 'leer' }],
    };
    const n = nachpruefungAus(x, st, 10, STICHTAG);
    expect(n.bedingungen.map((b) => [b.name, b.art])).toEqual([['Jonas Beispiel', 'frage']]);
    expect(n.hinweise).toBe(1);
  });

  it('H3: zählt Angefragte nach der Regel der Veranstaltung – Plätze und Anmeldungen', () => {
    const x = { ...e(), begrenzung: { anmeldungen: 1, personen: null } };
    const roh = [
      ...mitglieder('AAAAAA', [true, true], 10),
      ...mitglieder('BBBBBB', [true, true], 20).map((m) => ({
        ...m,
        groupMemberStatus: 'requested',
      })),
    ];
    const pruefe = (haelt: boolean) =>
      nachpruefungAus(x, stand(roh), 1, STICHTAG, { an: true, haelt });
    expect(pruefe(true)).toMatchObject({
      plaetze: { belegt: 4, angefragt: 2, haelt: true },
      begrenzt: { zuViel: 1 },
    });
    expect(pruefe(false)).toMatchObject({
      plaetze: { belegt: 2, angefragt: 2, haelt: false },
      begrenzt: { zuViel: 0 },
    });
  });
});
