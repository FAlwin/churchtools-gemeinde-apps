/**
 * **Testdaten: eine Familie fragt an** (H3, Beispiel aus `plan-h3-angefragt.md`): Miriam 150 €, Jonas und Lotte je 90 €,
 * 20 € Rabatt ab dem zweiten Kind – zusammen 310 €. Für den Plan, das Schreiben und das Fenster.
 */
import type { OeffentlicheEinstellungen } from './formular';
import { mitgliederstandAus, type MitgliedRoh, type PersonDaten, type VerlaufRoh } from './liste';
import { FELDER, dazu, e as testE, mitglieder } from './liste.testdaten';
import { euroText } from './preis';
import { antworten } from './senden.testdaten';

export const [MIRIAM, JONAS, LOTTE] = [10, 11, 12];
export const TAG = '2026-10-17';

export function preise(je: 'person' | 'anmeldung' = 'person'): OeffentlicheEinstellungen {
  const x = testE();
  x.preis = {
    ...x.preis,
    grundpreis: {
      ...x.preis.grundpreis,
      betragCent: je === 'person' ? 15000 : 10000,
      gilt: je,
    },
    ...(je === 'person'
      ? {
          alter: [{ von: 0, bis: 17, art: 'fest' as const, wert: 9000 }],
          anpassungen: [
            {
              art: 'rabatt' as const,
              bezeichnung: 'Geschwister',
              bedingung: 'abKind' as const,
              bis: '',
              abKind: 2,
              einheit: 'euro' as const,
              wert: 2000,
              gilt: 'person' as const,
            },
          ],
        }
      : {}),
  };
  return x;
}

type Status = 'active' | 'requested' | 'waiting';
/** Die Familie, wie das Formular sie schreibt; der Betrag steht bei Miriam. */
export function familie(
  x: OeffentlicheEinstellungen,
  cent: number,
  ...status: Status[]
): MitgliedRoh[] {
  const a = antworten();
  a.personen = [
    { pname: { vor: 'Miriam', nach: 'Beispiel' }, birth: '1990-01-01' },
    { pname: { vor: 'Jonas', nach: 'Beispiel' }, birth: '2017-05-01' },
    { pname: { vor: 'Lotte', nach: 'Beispiel' }, birth: '2020-02-02' },
  ];
  const roh = mitglieder('AAAAAA', [true, true, true], MIRIAM, { antworten: a, anfrage: true });
  roh.forEach((m, i) => (m.groupMemberStatus = status[i]));
  setze(roh, MIRIAM, { [x.ctFelder.betrag]: euroText(cent) });
  return roh;
}
/** Felder bei einer Person setzen – wie `PATCH /groups/{id}/members/{personId}`. */
export function setze(roh: MitgliedRoh[], personId: number, felder: Record<number, string | null>) {
  const m = roh.find((y) => y.personId === personId)!;
  for (const [id, value] of Object.entries(felder)) {
    const f = m.fields!.find((y) => Number(y.id) === Number(id));
    if (f) f.value = value;
    else m.fields!.push({ id: Number(id), value });
  }
}
const person = (name: string, geburtstag: string): PersonDaten => ({
  name,
  email: 'maria@beispiel.test',
  geburtstag,
  adresse: null,
});
const PERSONEN = new Map([
  [MIRIAM, person('Miriam Beispiel', '1990-01-01')],
  [JONAS, person('Jonas Beispiel', '2017-05-01')],
  [LOTTE, person('Lotte Beispiel', '2020-02-02')],
]);
export const stand = (roh: MitgliedRoh[], v: VerlaufRoh[] = []) =>
  mitgliederstandAus(roh, v, FELDER, new Set([35]), PERSONEN);
export const verlauf = [MIRIAM, JONAS, LOTTE].map((id) => dazu(id, TAG));
