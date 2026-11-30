import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { istAufgabe } from '@shared/protokolle/aufgaben';
import {
  istThemenreihe,
  neueThemenreihe,
  neueZeile,
  type Themenreihe,
} from '@shared/protokolle/themenreihe';
import { ladeMitarbeit } from './lesen';
import { MODUL, nachbauEnde, nachbauStarten, werteVon, type Nachbau } from './nachbau.testhilfe';
import { aufgabenWerte } from './aufgabenSchreiben';
import {
  ladeThemenreihen,
  ReiheGeaendert,
  themenreiheLoeschen,
  themenreiheSpeichern,
} from './themenreiheSchreiben';

/** Die Reihen in „Mitarbeit“ gegen die nachgestellte ChurchTools-Instanz. */
let ct: Nachbau;
const KAT = 66;
const ORT = { modul: MODUL, kategorie: KAT };
const AM = '2026-11-27T10:00:00Z';
const reihe = (name = 'Jona', zeilen = [neueZeile('a', '2027-01-13')]): Themenreihe =>
  neueThemenreihe({ id: 'r1', gruppe: 194, name, zeilen, von: 1, am: AM });
const gespeichert = (): Themenreihe[] =>
  werteVon(ct, KAT)
    .map((w) => JSON.parse(w.value) as unknown)
    .filter(istThemenreihe);

beforeEach(() => {
  ct = nachbauStarten();
  ct.kategorien.push({ id: KAT, shorty: 'mitarbeit-g194', name: 'Mitarbeit · Technik' });
});
afterEach(nachbauEnde);

describe('themenreiheSpeichern', () => {
  it('legt die Reihe an und liest nach – ein zweiter Versuch mit derselben ID legt keine zweite an', async () => {
    const r = await themenreiheSpeichern(ORT, reihe(), null, 1, AM);
    expect(gespeichert()).toEqual([r]);
    await themenreiheSpeichern(ORT, reihe(), null, 1, AM);
    expect(gespeichert()).toHaveLength(1);
  });

  it('ändert denselben Wert und stempelt Person und Zeit; nie gelöscht', async () => {
    const erste = await themenreiheSpeichern(ORT, reihe(), null, 1, AM);
    const zweite = await themenreiheSpeichern(
      ORT,
      reihe('Jona neu'),
      erste,
      7,
      '2026-11-28T08:00:00Z',
    );
    expect(zweite).toMatchObject({ name: 'Jona neu', von: 7, am: '2026-11-28T08:00:00Z' });
    expect(werteVon(ct, KAT)).toHaveLength(1);
    expect(ct.aufrufe.some((x) => x.startsWith('DELETE'))).toBe(false);
  });

  it('hat jemand inzwischen anders gespeichert: nichts überschrieben, ReiheGeaendert', async () => {
    const erste = await themenreiheSpeichern(ORT, reihe(), null, 1, AM);
    await themenreiheSpeichern(ORT, reihe('Von der anderen Person'), erste, 7, AM);
    await expect(
      themenreiheSpeichern(ORT, reihe('Meine Fassung'), erste, 1, AM),
    ).rejects.toBeInstanceOf(ReiheGeaendert);
    expect(gespeichert()[0].name).toBe('Von der anderen Person');
  });

  it('der Wert ist inzwischen verschwunden: nicht still neu angelegt', async () => {
    const erste = await themenreiheSpeichern(ORT, reihe(), null, 1, AM);
    for (const w of werteVon(ct, KAT)) w.value = '{}';
    await expect(themenreiheSpeichern(ORT, reihe('x'), erste, 1, AM)).rejects.toBeInstanceOf(
      ReiheGeaendert,
    );
  });

  it('verschwunden und der Stand sieht aus wie der gesehene: trotzdem nicht still neu angelegt', async () => {
    const erste = await themenreiheSpeichern(ORT, reihe(), null, 1, AM);
    for (const w of werteVon(ct, KAT)) w.value = '{}';
    // Gleiche Person, gleiche Zeit, gleicher Inhalt: der Vergleich mit dem gesehenen Stand allein träfe nichts.
    await expect(themenreiheSpeichern(ORT, reihe(), erste, 1, AM)).rejects.toBeInstanceOf(
      ReiheGeaendert,
    );
    expect(gespeichert()).toEqual([]);
  });

  it('ChurchTools nimmt sie nicht an (201, aber nichts gespeichert): Fehler', async () => {
    ct.schluckeWert = () => true;
    await expect(themenreiheSpeichern(ORT, reihe(), null, 1, AM)).rejects.toThrow(
      /nicht übernommen/,
    );
    expect(gespeichert()).toEqual([]);
  });

  it('ein vorübergehender Fehler (503) beim Schreiben: Fehler, nichts angelegt', async () => {
    ct.fehlerBei = { methode: 'POST', status: 503 };
    await expect(themenreiheSpeichern(ORT, reihe(), null, 1, AM)).rejects.toThrow();
    expect(gespeichert()).toEqual([]);
  });
});

describe('Reihe in „Mitarbeit“ ist kein To-Do', () => {
  it('kein To-Do-Leser sieht sie – weder die Liste zum Schreiben noch die Übersichten', async () => {
    await themenreiheSpeichern(ORT, reihe(), null, 1, AM);
    expect(await aufgabenWerte(ORT)).toEqual([]);
    const m = await ladeMitarbeit(MODUL, { mitarbeit: KAT });
    expect(m.aufgaben).toEqual([]);
    expect(m.todoVorschlaege).toEqual([]);
    expect(m.vorschlaege).toEqual([]);
    expect(m.termine).toEqual([]);
    expect(werteVon(ct, KAT).every((w) => !istAufgabe(JSON.parse(w.value)))).toBe(true);
    expect(await ladeThemenreihen(ORT)).toHaveLength(1);
  });

  it('als gelöscht vermerkte Reihen erscheinen nicht', async () => {
    const r = await themenreiheSpeichern(ORT, reihe(), null, 1, AM);
    const w = werteVon(ct, KAT)[0];
    w.value = JSON.stringify({ ...r, geloescht: { von: 1, am: AM } });
    expect(await ladeThemenreihen(ORT)).toEqual([]);
  });
});

describe('Predigtserie-Schalter in „Mitarbeit“ (Scheibe 4)', () => {
  /** Macht aus dem gespeicherten Wert eine ALTE Reihe – ohne das Feld, wie vor Scheibe 4 geschrieben. */
  const aufAltMachen = () => {
    for (const w of werteVon(ct, KAT)) {
      const { predigtserie: _weg, ...alt } = JSON.parse(w.value) as Record<string, unknown>;
      w.value = JSON.stringify(alt);
    }
  };

  it('neue Reihe: „an“ wird gespeichert und nachgelesen', async () => {
    const r = await themenreiheSpeichern(ORT, reihe(), null, 1, AM);
    expect(r.predigtserie).toBe(true);
    expect(gespeichert()[0].predigtserie).toBe(true);
  });

  it('der Schalter lässt sich umlegen – und wird nicht still verworfen', async () => {
    const erste = await themenreiheSpeichern(ORT, reihe(), null, 1, AM);
    const aus = await themenreiheSpeichern(ORT, { ...erste, predigtserie: false }, erste, 1, AM);
    expect(aus.predigtserie).toBe(false);
    expect(gespeichert()[0].predigtserie).toBe(false);
    const an = await themenreiheSpeichern(ORT, { ...aus, predigtserie: true }, aus, 1, AM);
    expect(an.predigtserie).toBe(true);
  });

  it('eine alte gespeicherte Reihe ohne das Feld wird noch gelesen – als „aus“', async () => {
    await themenreiheSpeichern(ORT, reihe(), null, 1, AM);
    aufAltMachen();
    expect('predigtserie' in (JSON.parse(werteVon(ct, KAT)[0].value) as object)).toBe(false);
    const gelesen = await ladeThemenreihen(ORT);
    expect(gelesen).toHaveLength(1);
    expect(gelesen[0].predigtserie).toBe(false);
  });

  it('eine alte Reihe lässt sich bearbeiten und einschalten (kein „inzwischen geändert“)', async () => {
    await themenreiheSpeichern(ORT, reihe(), null, 1, AM);
    aufAltMachen();
    const [alt] = await ladeThemenreihen(ORT);
    const neu = await themenreiheSpeichern(ORT, { ...alt, predigtserie: true }, alt, 1, AM);
    expect(neu.predigtserie).toBe(true);
    expect(gespeichert()[0].predigtserie).toBe(true);
  });

  it('eine alte Reihe, ohne etwas zu ändern gespeichert, bleibt „aus“ – es schaltet sich nichts von selbst ein', async () => {
    await themenreiheSpeichern(ORT, reihe('Jona', [neueZeile('a', '2027-01-13')]), null, 1, AM);
    aufAltMachen();
    const [alt] = await ladeThemenreihen(ORT);
    const neu = await themenreiheSpeichern(ORT, { ...alt, name: 'Jona 2' }, alt, 1, AM);
    expect(neu.predigtserie).toBe(false);
  });
});

describe('themenreiheLoeschen (weich)', () => {
  const SPAETER = '2026-11-30T09:00:00Z';
  const alsGeschrieben = () => JSON.parse(werteVon(ct, KAT)[0].value) as Themenreihe;

  it('vermerkt `geloescht` am selben Wert, liest nach, löscht nie hart – die Liste zeigt die Reihe nicht mehr', async () => {
    const erste = await themenreiheSpeichern(ORT, reihe(), null, 1, AM);
    const r = await themenreiheLoeschen(ORT, erste, 7, SPAETER);
    expect(r.geloescht).toEqual({ von: 7, am: SPAETER });
    expect(werteVon(ct, KAT)).toHaveLength(1);
    expect(alsGeschrieben().geloescht).toEqual({ von: 7, am: SPAETER });
    expect(alsGeschrieben().zeilen).toEqual(erste.zeilen);
    expect(ct.aufrufe.some((x) => x.startsWith('DELETE'))).toBe(false);
    expect(await ladeThemenreihen(ORT)).toEqual([]);
  });

  it('hat jemand sie inzwischen geändert: nichts geschrieben, ReiheGeaendert', async () => {
    const erste = await themenreiheSpeichern(ORT, reihe(), null, 1, AM);
    await themenreiheSpeichern(ORT, reihe('Von der anderen Person'), erste, 7, AM);
    await expect(themenreiheLoeschen(ORT, erste, 1, SPAETER)).rejects.toBeInstanceOf(
      ReiheGeaendert,
    );
    expect(alsGeschrieben().geloescht).toBeUndefined();
    expect(await ladeThemenreihen(ORT)).toHaveLength(1);
  });

  it('der Wert ist inzwischen verschwunden: nichts neu angelegt, ReiheGeaendert', async () => {
    const erste = await themenreiheSpeichern(ORT, reihe(), null, 1, AM);
    for (const w of werteVon(ct, KAT)) w.value = '{}';
    await expect(themenreiheLoeschen(ORT, erste, 1, SPAETER)).rejects.toBeInstanceOf(
      ReiheGeaendert,
    );
    expect(gespeichert()).toEqual([]);
    expect(werteVon(ct, KAT)).toHaveLength(1);
  });

  it('schon gelöscht (von jemand anderem): Ziel erreicht – der erste Vermerk bleibt stehen', async () => {
    const erste = await themenreiheSpeichern(ORT, reihe(), null, 1, AM);
    await themenreiheLoeschen(ORT, erste, 7, SPAETER);
    const r = await themenreiheLoeschen(ORT, erste, 1, '2026-12-01T00:00:00Z');
    expect(r.geloescht).toEqual({ von: 7, am: SPAETER });
    expect(alsGeschrieben().geloescht).toEqual({ von: 7, am: SPAETER });
  });

  it('403 beim Schreiben: Fehler mit Meldung, die Reihe bleibt, wie sie war', async () => {
    const erste = await themenreiheSpeichern(ORT, reihe(), null, 1, AM);
    const vorher = werteVon(ct, KAT)[0].value;
    ct.fehlerBei = { methode: 'PUT', status: 403 };
    await expect(themenreiheLoeschen(ORT, erste, 1, SPAETER)).rejects.toMatchObject({
      status: 403,
    });
    ct.fehlerBei = null;
    expect(werteVon(ct, KAT)[0].value).toBe(vorher);
    expect(await ladeThemenreihen(ORT)).toHaveLength(1);
  });

  it('503 (Netz/Server) beim Schreiben: Fehler, nichts verändert', async () => {
    const erste = await themenreiheSpeichern(ORT, reihe(), null, 1, AM);
    const vorher = werteVon(ct, KAT)[0].value;
    ct.fehlerBei = { methode: 'PUT', status: 503 };
    await expect(themenreiheLoeschen(ORT, erste, 1, SPAETER)).rejects.toThrow();
    ct.fehlerBei = null;
    expect(werteVon(ct, KAT)[0].value).toBe(vorher);
    expect(await ladeThemenreihen(ORT)).toHaveLength(1);
  });

  it('503 schon beim Lesen: Fehler, nichts geschrieben', async () => {
    const erste = await themenreiheSpeichern(ORT, reihe(), null, 1, AM);
    const vorher = werteVon(ct, KAT)[0].value;
    ct.fehlerBei = { methode: 'GET', status: 503 };
    await expect(themenreiheLoeschen(ORT, erste, 1, SPAETER)).rejects.toThrow();
    ct.fehlerBei = null;
    expect(werteVon(ct, KAT)[0].value).toBe(vorher);
  });

  it('ChurchTools nimmt den Vermerk nicht an (200, aber nichts gespeichert): Fehler statt „gelöscht“', async () => {
    const erste = await themenreiheSpeichern(ORT, reihe(), null, 1, AM);
    ct.schlucken.add(`PUT WERT`);
    await expect(themenreiheLoeschen(ORT, erste, 1, SPAETER)).rejects.toThrow(/nicht übernommen/);
    expect(await ladeThemenreihen(ORT)).toHaveLength(1);
  });
});
