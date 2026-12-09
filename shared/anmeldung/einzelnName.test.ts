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
    expect(pruefeAntworten(e.formular, roh)).toContain(`personen.0.${personId(e)}.vor`);
    const offen = pruefeAntworten(e.formular, kontaktnameEinsetzen(e, roh));
    expect(offen.filter((p) => p.includes(personId(e)))).toEqual([]);
    expect(personenNamen(e, kontaktnameEinsetzen(e, roh))).toEqual(['Maria Beispiel']);
  });

  it('einzeln: fehlt der Kontaktname, bleibt es Pflicht (kein Name = nicht anmelden)', () => {
    const e = mit('einzeln');
    const leer: Antworten = { anmeldung: {}, personen: [{}] };
    expect(pruefeAntworten(e.formular, kontaktnameEinsetzen(e, leer))).toContain(
      `anmeldung.${kontaktId(e)}.vor`,
    );
  });

  it('einzeln: nur das Namensfeld der Person wird nicht gezeichnet', () => {
    const e = mit('einzeln');
    expect(e.formular.person.filter((f) => personNameVersteckt(e, f)).map((f) => f.id)).toEqual([
      personId(e),
    ]);
    expect(e.formular.anmeldung.some((f) => personNameVersteckt(e, f))).toBe(false);
  });

  it('Familie und Kinder: nichts ändert sich, nichts wird versteckt', () => {
    for (const wer of ['familie', 'kinder'] as const) {
      const e = mit(wer);
      const roh = antworten(e);
      expect(kontaktnameEinsetzen(e, roh)).toBe(roh);
      expect(e.formular.person.some((f) => personNameVersteckt(e, f))).toBe(false);
    }
  });
});
