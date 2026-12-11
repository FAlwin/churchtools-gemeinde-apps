import { describe, expect, it } from 'vitest';
import { neueEinstellungen } from './vorlagen';
import { pruefeAntworten, type Antworten, type OeffentlicheEinstellungen } from './formular';
import { kontaktnameEinsetzen, personNameVersteckt } from './einzelnName';
import { personenNamen } from './senden';

/** E79 – Einzelpersonen fragen den Namen nur einmal. Die Felder kommen vom Erzeuger (`neueEinstellungen`). */

const mit = (wer: OeffentlicheEinstellungen['wer']): OeffentlicheEinstellungen => ({
  ...neueEinstellungen('einfach'),
  wer,
});
const kontaktId = (e: OeffentlicheEinstellungen) =>
  e.formular.anmeldung.find((f) => f.typ === 'name')!.id;
const personId = (e: OeffentlicheEinstellungen) =>
  e.formular.person.find((f) => f.typ === 'name')!.id;

function antworten(e: OeffentlicheEinstellungen): Antworten {
  return {
    anmeldung: { [kontaktId(e)]: { vor: 'Maria', nach: 'Beispiel' } },
    personen: [{ birth: '1990-01-01' }],
  };
}

describe('Name nur einmal bei Einzelpersonen (E79)', () => {
  it('einzeln: Person 1 bekommt den Kontaktnamen, alles andere bleibt', () => {
    const e = mit('einzeln');
    const neu = kontaktnameEinsetzen(e, antworten(e));
    expect(neu.personen[0][personId(e)]).toEqual({ vor: 'Maria', nach: 'Beispiel' });
    expect(neu.personen[0].birth).toBe('1990-01-01');
    expect(neu.anmeldung).toEqual(antworten(e).anmeldung);
  });

  it('einzeln: das leere Namensfeld blockiert die Pflichtprüfung nicht mehr', () => {
    const e = mit('einzeln');
    const roh = antworten(e);
    expect(pruefeAntworten(e, roh)).toContain(`personen.0.${personId(e)}.vor`);
    const offen = pruefeAntworten(e, kontaktnameEinsetzen(e, roh));
    expect(offen.filter((p) => p.includes(personId(e)))).toEqual([]);
    expect(personenNamen(e, kontaktnameEinsetzen(e, roh))).toEqual(['Maria Beispiel']);
  });

  it('einzeln: fehlt der Kontaktname, bleibt es Pflicht (kein Name = nicht anmelden)', () => {
    const e = mit('einzeln');
    const leer: Antworten = { anmeldung: {}, personen: [{}] };
    expect(pruefeAntworten(e, kontaktnameEinsetzen(e, leer))).toContain(
      `anmeldung.${kontaktId(e)}.vor`,
    );
  });

  it('einzeln und Familie: nur das Namensfeld von Person 1 wird nicht gezeichnet', () => {
    for (const wer of ['einzeln', 'familie'] as const) {
      const e = mit(wer);
      const versteckt = (i: number) =>
        e.formular.person.filter((f) => personNameVersteckt(e, f, i)).map((f) => f.id);
      expect(versteckt(0), wer).toEqual([personId(e)]);
      // Die weiteren Personen nennen ihren Namen selbst (A2-3b).
      expect(versteckt(1), wer).toEqual([]);
      expect(e.formular.anmeldung.some((f) => personNameVersteckt(e, f, 0))).toBe(false);
    }
  });

  it('Familie (A2-3b, E86): Person 1 ist, wer ausfüllt – sie heißt wie der Kontakt, Person 2 bleibt, wie sie ist', () => {
    const e = mit('familie');
    const roh: Antworten = {
      ...antworten(e),
      personen: [{ birth: '1990-01-01' }, { [personId(e)]: { vor: 'Lea', nach: 'Beispiel' } }],
    };
    const neu = kontaktnameEinsetzen(e, roh);
    expect(neu.personen[0][personId(e)]).toEqual({ vor: 'Maria', nach: 'Beispiel' });
    expect(neu.personen[1]).toBe(roh.personen[1]);
    expect(pruefeAntworten(e, neu).filter((p) => p.includes(personId(e)))).toEqual([]);
  });

  it('Kinder: nichts ändert sich, nichts wird versteckt', () => {
    const e = mit('kinder');
    const roh = antworten(e);
    expect(kontaktnameEinsetzen(e, roh)).toBe(roh);
    expect(e.formular.person.some((f) => personNameVersteckt(e, f, 0))).toBe(false);
  });
});
