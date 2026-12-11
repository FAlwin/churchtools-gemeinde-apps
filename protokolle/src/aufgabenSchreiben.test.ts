import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { neueAufgabe, statusSetzen, type Aufgabe } from '@shared/protokolle/aufgaben';
import { fehlerMeldung } from '@ui/ct/fehlerMeldung';
import { aufgabeAendern, aufgabenSchreiben, aufgabenWerte } from './aufgabenSchreiben';
import { MODUL, nachbauEnde, nachbauStarten, werteVon, type Nachbau } from './nachbau.testhilfe';

/** To-Dos in „Mitarbeit“ schreiben (S4-2) gegen die nachgestellte ChurchTools-Instanz. */
let ct: Nachbau;
const KAT = 65;
const ORT = { modul: MODUL, kategorie: KAT };
const AM = '2026-10-24T18:00:00Z';
const todo = (id: string, text = id): Aufgabe =>
  neueAufgabe({ id, gruppe: 194, sitzung: 's1', text, von: 1, am: AM });
const ablegen = (...a: Aufgabe[]) => {
  for (const x of a) werteVon(ct, KAT).push({ id: ct.naechste++, value: JSON.stringify(x) });
};
const schreibAufrufe = () => ct.aufrufe.filter((x) => !x.startsWith('GET'));
const ICH = { person: 1, name: 'Alwin Friesen' };
const schreiben = (planen: Parameters<typeof aufgabenSchreiben>[1]) =>
  aufgabenSchreiben(ORT, planen, ICH);
const aendern = (id: string, f: (a: Aufgabe) => Aufgabe, anlegen: () => Aufgabe) =>
  aufgabeAendern(ORT, id, f, anlegen, ICH);

beforeEach(() => {
  ct = nachbauStarten();
  ct.kategorien.push({ id: KAT, shorty: 'mitarbeit-g194', name: 'Mitarbeit · Technik' });
});
afterEach(nachbauEnde);

describe('aufgabenWerte', () => {
  it('liest alle To-Dos (auch gelöschte), Fremdes übergangen, bei doppelter ID der kleinste Wert', () => {
    werteVon(ct, KAT).push(
      { id: 9, value: JSON.stringify({ ...todo('t1'), text: 'zweiter' }) },
      { id: 3, value: JSON.stringify(todo('t1')) },
      { id: 4, value: 'kaputt' },
      { id: 5, value: JSON.stringify({ ...todo('t2'), geloescht: true }) },
    );
    return aufgabenWerte(ORT).then((w) =>
      expect(w.map((x) => [x.wert, x.aufgabe.id, x.aufgabe.text])).toEqual([
        [3, 't1', 't1'],
        [5, 't2', 't2'],
      ]),
    );
  });
});

describe('aufgabenSchreiben', () => {
  it('legt an, ändert, liest nach und liefert den frischen Stand', async () => {
    ablegen(todo('t1'));
    const r = await schreiben(() => ({
      anlegen: [todo('t2')],
      aendern: [{ ...todo('t1'), text: 'neu' }],
    }));
    expect(r.map((a) => [a.id, a.text])).toEqual([
      ['t1', 'neu'],
      ['t2', 't2'],
    ]);
  });

  it('plant auf dem frisch gelesenen Stand – ein inzwischen gesetzter Status bleibt', async () => {
    ablegen(statusSetzen(todo('t1'), 'erledigt', 19, AM));
    const r = await schreiben((vorhanden) => ({
      anlegen: [],
      aendern: vorhanden.map((a) => ({ ...a, text: 'neu' })),
    }));
    expect(r[0]).toMatchObject({ text: 'neu', status: 'erledigt' });
  });

  it('nichts zu tun → nur lesen, nichts schreiben', async () => {
    ablegen(todo('t1'));
    await schreiben(() => ({ anlegen: [], aendern: [] }));
    expect(schreibAufrufe()).toEqual([]);
  });

  it('legt ein To-Do nicht doppelt an, das schon da ist (abgebrochenes Speichern davor)', async () => {
    ablegen(todo('t1'));
    await schreiben(() => ({ anlegen: [todo('t1')], aendern: [] }));
    expect(schreibAufrufe()).toEqual([]);
  });

  it('ChurchTools sagt 201, legt aber nichts an → Fehler', async () => {
    ct.schluckeWert = () => true;
    const e = await schreiben(() => ({ anlegen: [todo('t1')], aendern: [] })).catch(
      (x: unknown) => x,
    );
    // Nicht „ChurchTools antwortet gerade nicht“ (#1320): ChurchTools hat geantwortet, nur nicht übernommen.
    expect(fehlerMeldung(e).text).toBe(
      'ChurchTools hat ein neues To-Do nicht übernommen. Bitte noch einmal versuchen.',
    );
  });

  it('ChurchTools sagt 200, ändert aber nichts → Fehler', async () => {
    ablegen(todo('t1'));
    ct.schlucken.add('PUT WERT');
    const e = await schreiben(() => ({
      anlegen: [],
      aendern: [{ ...todo('t1'), text: 'x' }],
    })).catch((x: unknown) => x);
    expect(fehlerMeldung(e).text).toBe(
      'ChurchTools hat ein To-Do nicht übernommen. Bitte noch einmal versuchen.',
    );
  });

  it('ein zu änderndes To-Do ist verschwunden → Fehler statt still neu anlegen', async () => {
    const e = await schreiben(() => ({ anlegen: [], aendern: [todo('t1')] })).catch(
      (x: unknown) => x,
    );
    expect(fehlerMeldung(e)).toEqual({
      text: 'Ein To-Do ist inzwischen verschwunden – bitte neu laden.',
      nochmal: true,
    });
  });
});

describe('aufgabeAendern', () => {
  it('ändert auf dem frisch gelesenen Stand (Status von jemand anderem bleibt erhalten)', async () => {
    ablegen(statusSetzen(todo('t1'), 'arbeit', 19, AM));
    const r = await aendern(
      't1',
      (a) => ({ ...a, bis: '2026-11-01' }),
      () => todo('x'),
    );
    expect(r.status).toBe('arbeit');
    expect(r.bis).toBe('2026-11-01');
    expect((await aufgabenWerte(ORT))[0].aufgabe).toEqual(r);
  });

  it('gibt es das To-Do noch nicht, entsteht es', async () => {
    const r = await aendern(
      't1',
      (a) => ({ ...a, wer: [7] }),
      () => todo('t1', 'neu'),
    );
    expect(r).toMatchObject({ id: 't1', text: 'neu', wer: [7] });
    expect((await aufgabenWerte(ORT)).map((x) => x.aufgabe.id)).toEqual(['t1']);
  });

  it('nicht übernommen → Fehler', async () => {
    ablegen(todo('t1'));
    ct.schlucken.add('PUT WERT');
    const e = await aendern(
      't1',
      (a) => ({ ...a, wer: [7] }),
      () => todo('x'),
    ).catch((x: unknown) => x);
    // Der Weg über `mitarbeitWerte` (To-Dos, Vorschläge, Reihen, Vermerke): derselbe Typ, der Text nennt das Was.
    expect(fehlerMeldung(e).text).toBe(
      'ChurchTools hat das To-Do nicht übernommen. Bitte noch einmal versuchen.',
    );
  });
});

describe('Name im Verlauf (S7-2a: Mitglieder sahen „Person 1“)', () => {
  const namen = (a: Aufgabe) => a.verlauf.map((v) => [v.von, v.name]);
  it('aufgabeAendern stempelt den eigenen Vornamen an die eigenen Einträge – fremde bleiben ohne', async () => {
    ablegen(statusSetzen(todo('t1'), 'arbeit', 19, AM));
    const r = await aendern(
      't1',
      (a) => statusSetzen(a, 'erledigt', 1, AM),
      () => todo('x'),
    );
    expect(namen(r)).toEqual([
      [1, 'Alwin'],
      [19, undefined],
      [1, 'Alwin'],
    ]);
    expect((await aufgabenWerte(ORT))[0].aufgabe).toEqual(r);
  });
  it('aufgabenSchreiben (Protokoll speichern) stempelt Angelegtes und Geändertes', async () => {
    ablegen(todo('t1'));
    const r = await schreiben(() => ({
      anlegen: [todo('t2')],
      aendern: [{ ...todo('t1'), text: 'neu' }],
    }));
    expect(r.map(namen)).toEqual([[[1, 'Alwin']], [[1, 'Alwin']]]);
  });
});
