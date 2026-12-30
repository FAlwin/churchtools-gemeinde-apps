import { describe, expect, it } from 'vitest';
import type { Feld, OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import { bausteinFeld, einordnen } from '@shared/anmeldung/baukasten';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import { reihe } from '@shared/anmeldung/teilnehmende';
import { kastenPfeilZiel, pfeil, sichtbareListe } from './baukastenReihe';

/** Aus den Erzeugern (Vorlagen), nicht von Hand: Reihenfolge und Marken stimmen dann mit dem Betrieb überein. */
const mit = (wer: OeffentlicheEinstellungen['wer']) => ({ ...neueEinstellungen('freizeit'), wer });
const feld = (e: OeffentlicheEinstellungen, id: string): Feld =>
  [...e.formular.anmeldung, ...e.formular.person].find((f) => f.id === id)!;
const grund = (p: ReturnType<typeof pfeil>) => (p.art === 'grund' ? p.grund : p.art);

const nieOben = (f: Feld) => f.typ === 'price' || f.typ === 'privacy';
/** „Weitere Personen“ mit einer eigenen Frage direkt unter dem Kasten, vor Preis und Datenschutz. */
function mitFrageDarunter(): OeffentlicheEinstellungen {
  const roh = mit('familie');
  const f = bausteinFeld('text', 'x1');
  const e = { ...roh, formular: einordnen(roh.formular, 'x1', 'anmeldung', 'price', f) };
  // „Vor den Preis“ heißt über dem Kasten – hier soll sie darunter stehen.
  for (const x of e.formular.anmeldung) if (x.id === 'x1' || nieOben(x)) x.unterKasten = true;
  expect(reihe(e.formular).unten[0].id).toBe('x1');
  return e;
}

describe('pfeil – an der Grenze des Blocks sagt er, warum es nicht weitergeht', () => {
  it.each([
    ['familie', 'jede Person', 'Weitere Personen'],
    ['kinder', 'jedes Kind', 'Kinder anmelden'],
  ] as const)('%s, nach oben: Grund und Ausweg mit der Frage darüber', (wer, jede, name) => {
    const e = mit(wer);
    const erste = sichtbareListe(e, 'person').find((f) => f.id !== 'pname')!;
    // Bei „Kinder“ steht der Name darüber – er ist dort zu sehen und bildet die Grenze.
    const f = wer === 'kinder' ? feld(e, 'pname') : erste;
    const nachbar = reihe(e.formular).oben.at(-1)!;
    expect(grund(pfeil(e, f, 'person', -1))).toBe(
      `„${f.frage}“ wird für ${jede} gefragt. Was darüber steht, gibt es nur einmal je Anmeldung. ` +
        `Du kannst stattdessen „${nachbar.frage}“ unter den Kasten „${name}“ setzen.`,
    );
  });

  it('nach unten: der Preis darunter kann nicht ausweichen, also steht da nur der Grund', () => {
    const e = mit('familie');
    const letzte = sichtbareListe(e, 'person').at(-1)!;
    expect(reihe(e.formular).unten[0].typ).toBe('price');
    expect(grund(pfeil(e, letzte, 'person', 1))).toMatch(
      /Was unter dem Kasten „Weitere Personen“ steht, gibt es nur einmal je Anmeldung\.$/,
    );
  });

  it('nach unten mit einer Frage darunter: der Ausweg führt sie nach oben', () => {
    const e = mitFrageDarunter();
    const letzte = sichtbareListe(e, 'person').at(-1)!;
    expect(grund(pfeil(e, letzte, 'person', 1))).toMatch(
      /Du kannst stattdessen „Neue Frage“ über die Fragen zur ersten Person setzen\.$/,
    );
  });

  it('nur für die erste Person: eigener Satz', () => {
    const e = mit('familie');
    const erste = sichtbareListe(e, 'person')[0];
    erste.nurErste = true;
    expect(grund(pfeil(e, erste, 'person', -1))).toMatch(
      /^Die Fragen zur ersten Person stehen zusammen direkt über dem Kasten „Weitere Personen“\./,
    );
  });

  it('kein Ausweg, wenn eine Bedingung dadurch bräche oder nur Name und E-Mail darüber stehen', () => {
    const e = mitFrageDarunter();
    const erste = sichtbareListe(e, 'person')[0];
    const { oben, unten } = reihe(e.formular);
    expect(grund(pfeil(e, erste, 'person', -1))).toMatch(/stattdessen/);
    // Die Frage unter dem Kasten hängt an der letzten Frage darüber: Sie darf nicht hinter ihn rutschen.
    const quelle = oben.at(-1)!;
    unten[0].bed = { modus: 'eine', regeln: [{ feld: quelle.id, op: 'ausgefuellt' }] };
    expect(grund(pfeil(e, erste, 'person', -1))).not.toMatch(/stattdessen/);

    const nur = mit('familie');
    nur.formular.anmeldung = nur.formular.anmeldung.filter(
      (f) => f.id === 'name' || f.id === 'mail' || nieOben(f),
    );
    const p = pfeil(nur, sichtbareListe(nur, 'person')[0], 'person', -1);
    expect(p.art).toBe('grund');
    expect(grund(p)).not.toMatch(/stattdessen/);
  });

  it('der Preis direkt unter dem Kasten sagt, warum er nicht höher kann', () => {
    const e = mit('familie');
    expect(grund(pfeil(e, feld(e, 'price'), 'anmeldung', -1))).toMatch(/^Der Preis rechnet aus/);
    // Frei sortiert (G2) gibt es keinen Kasten: Der Preis darf überall stehen.
    expect(pfeil(mit('einzeln'), feld(e, 'price'), 'anmeldung', -1).art).toBe('frei');
  });

  it('innerhalb des Bereichs frei; ganz oben und ganz unten im Formular ist einfach Schluss', () => {
    const e = mit('familie');
    const anm = sichtbareListe(e, 'anmeldung');
    expect(pfeil(e, anm[1], 'anmeldung', -1)).toEqual({ art: 'frei', vorId: anm[0].id });
    expect(pfeil(e, anm[0], 'anmeldung', 1)).toEqual({ art: 'frei', vorId: anm[2].id });
    expect(pfeil(e, anm[0], 'anmeldung', -1)).toEqual({ art: 'ende' });
    expect(pfeil(e, anm.at(-1)!, 'anmeldung', 1)).toEqual({ art: 'ende' });
  });
});

describe('sichtbareListe – ohne das Namensfeld, das niemand sieht', () => {
  it.each([
    ['einzeln', false],
    ['familie', false],
    ['kinder', true],
  ] as const)('%s: Name der Person dabei = %s', (wer, dabei) => {
    expect(sichtbareListe(mit(wer), 'person').some((f) => f.id === 'pname')).toBe(dabei);
  });

  it('eine Person: am obersten sichtbaren Personenfeld geht „nach oben“ nicht – vorher speicherte es ohne Wirkung', () => {
    const e = mit('einzeln');
    expect(pfeil(e, sichtbareListe(e, 'person')[0], 'person', -1)).toEqual({ art: 'ende' });
  });
});

describe('kastenPfeilZiel', () => {
  it('vor das letzte Feld darüber, hinter das erste darunter; ohne Nachbarn nirgendwohin', () => {
    const { formular } = mit('familie');
    const { oben, unten } = reihe(formular);
    expect(kastenPfeilZiel(formular, -1)).toBe(oben.at(-1)!.id);
    expect(kastenPfeilZiel(formular, 1)).toBe(unten[1].id);
    expect(kastenPfeilZiel({ ...formular, anmeldung: unten }, -1)).toBeUndefined();
    expect(kastenPfeilZiel({ ...formular, anmeldung: oben.map((f) => f) }, 1)).toBeUndefined();
  });
});
