import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BLOCKNOTE_DOKUMENT } from '@shared/protokolle/dokument.testdaten';
import type { Block } from '@shared/protokolle/dokument';
import {
  istTeil,
  sperreVon,
  teileBauen,
  type ProtokollKopf,
  type Schreiber,
} from '@shared/protokolle/speicher';
import {
  protokollLesen,
  schreibenUebernehmen,
  freigabeZuruecknehmen,
  freigeben,
  speichern,
  sperreFreigeben,
  sperreNehmen,
  treffenVerknuepfen,
  type ProtokollOrt,
} from './schreiben';
import { festesProtokollWert } from '@shared/protokolle/festePunkte';
import { verlaufAus } from '@shared/protokolle/freigabe';
import { dokumentDerSitzung, istKopf } from '@shared/protokolle/speicher';
import { fehlerMeldung } from '@ui/ct/fehlerMeldung';
import { NichtUebernommen } from '@ui/ct/fehler';
import { MODUL, nachbauEnde, nachbauStarten, werteVon, type Nachbau } from './nachbau.testhilfe';

/** Schreiben am Protokoll (S4-1) gegen die nachgestellte ChurchTools-Instanz (`nachbau.testhilfe.ts`). */
let ct: Nachbau;
const KAT = 62;
const ORT: ProtokollOrt = { modul: MODUL, kategorie: KAT, sitzung: 's1' };
const JETZT = new Date('2026-10-24T18:00:00Z');
const ICH: Schreiber = { person: 1, name: 'Alwin', fenster: 'f1' };
const ZWEITES_FENSTER: Schreiber = { ...ICH, fenster: 'f2' };
const JOHANN: Schreiber = { person: 7, name: 'Johann', fenster: 'j1' };

const NEU: Block[] = [
  { id: 'h1', type: 'heading', props: { level: 1 }, content: 'Andacht', children: [] },
  { id: 'p1', type: 'paragraph', content: 'Römer 12', children: [] },
];

/** Legt das Protokoll so ab, wie S3/S4 es tun: Kopf + Teile aus `teileBauen`. */
function ablegen(kopf: Partial<ProtokollKopf> = {}, dok: readonly Block[] = BLOCKNOTE_DOKUMENT) {
  const { stand, werte } = teileBauen(dok, 's1');
  const k: ProtokollKopf = {
    art: 'protokoll',
    fassung: 1,
    sitzung: 's1',
    titel: 'Leitungssitzung',
    status: 'entwurf',
    beginn: '2026-10-24T17:00:00Z',
    termin: { kalender: 4, id: 114 },
    treffen: 15,
    freigabe: null,
    sperre: null,
    stand,
    ...kopf,
  };
  const liste = werteVon(ct, KAT);
  liste.push({ id: ct.naechste++, value: JSON.stringify(k) });
  for (const w of werte) liste.push({ id: ct.naechste++, value: w });
  return stand;
}

const kopfImSpeicher = (): ProtokollKopf =>
  JSON.parse(werteVon(ct, KAT).find((w) => w.value.includes('"art":"protokoll"'))!.value);
const teileImSpeicher = () =>
  werteVon(ct, KAT)
    .map((w) => JSON.parse(w.value) as unknown)
    .filter(istTeil);
const schreibAufrufe = () => ct.aufrufe.filter((a) => !a.startsWith('GET'));

beforeEach(() => {
  ct = nachbauStarten();
  ct.kategorien.push({ id: KAT, shorty: 'protokolle-g194', name: 'Protokolle · Technik' });
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(nachbauEnde);

describe('speichern', () => {
  it('schreibt neue Teile, stellt den Kopf um, räumt die alten weg – und liest unverändert zurück', async () => {
    const alt = ablegen();
    const r = await speichern(ORT, ICH, alt, NEU, JETZT);
    expect(r.art).toBe('ok');
    const kopf = kopfImSpeicher();
    expect(kopf.stand).not.toBe(alt);
    expect(kopf.sperre).toEqual(sperreVon(ICH, JETZT));
    // Felder, die das Speichern nicht betrifft, bleiben (Termin, Treffen).
    expect(kopf.termin).toEqual({ kalender: 4, id: 114 });
    expect(kopf.treffen).toBe(15);
    expect(teileImSpeicher().every((t) => t.stand === kopf.stand)).toBe(true);
    expect((await protokollLesen(ORT)).dokument).toEqual(NEU);
  });

  it('Reihenfolge: erst Teile anlegen, dann Kopf, dann alte Teile löschen', async () => {
    const alt = ablegen();
    await speichern(ORT, ICH, alt, NEU, JETZT);
    const art = schreibAufrufe().map((a) => a.split(' ')[0]);
    expect(art).toEqual(['POST', 'PUT', 'DELETE']);
  });

  it('unverändertes Dokument: nur das Lebenszeichen der Sperre, keine Teile', async () => {
    const alt = ablegen();
    const r = await speichern(ORT, ICH, alt, BLOCKNOTE_DOKUMENT, JETZT);
    expect(r.art).toBe('ok');
    expect(schreibAufrufe().map((a) => a.split(' ')[0])).toEqual(['PUT']);
    expect(kopfImSpeicher().sperre?.seit).toBe(JETZT.toISOString());
  });

  it('jemand anderes schreibt gerade: nichts geschrieben, Sperre gemeldet', async () => {
    const fremd = sperreVon(JOHANN, new Date('2026-10-24T17:58:00Z'));
    const alt = ablegen({ sperre: fremd });
    expect(await speichern(ORT, ICH, alt, NEU, JETZT)).toEqual({ art: 'gesperrt', sperre: fremd });
    expect(schreibAufrufe()).toEqual([]);
  });

  it('ich selbst in einem anderen Fenster: ebenfalls gesperrt', async () => {
    const alt = ablegen({ sperre: sperreVon(ZWEITES_FENSTER, JETZT) });
    expect((await speichern(ORT, ICH, alt, NEU, JETZT)).art).toBe('gesperrt');
    expect(schreibAufrufe()).toEqual([]);
  });

  it('inzwischen hat jemand gespeichert (anderer Stand): nicht überschreiben', async () => {
    ablegen();
    expect(await speichern(ORT, ICH, 'alter-stand', NEU, JETZT)).toEqual({ art: 'veraendert' });
    expect(schreibAufrufe()).toEqual([]);
  });

  it('freigegeben oder ohne Kopf: nichts geschrieben', async () => {
    const alt = ablegen({ status: 'frei' });
    expect(await speichern(ORT, ICH, alt, NEU, JETZT)).toEqual({ art: 'fest' });
    expect(await speichern({ ...ORT, sitzung: 'fehlt' }, ICH, alt, NEU, JETZT)).toEqual({
      art: 'weg',
    });
    expect(schreibAufrufe()).toEqual([]);
  });

  it('ChurchTools sagt 201, legt den Teil aber nicht an: Fehler, Kopf und altes Dokument bleiben', async () => {
    const alt = ablegen();
    ct.schluckeWert = () => true;
    const e = await speichern(ORT, ICH, alt, NEU, JETZT).catch((x: unknown) => x);
    // Nicht als Klartext-Fehler (#1320): `fehlerMeldung` machte daraus „antwortet gerade nicht“, ChurchTools hat aber geantwortet.
    expect(e).toBeInstanceOf(NichtUebernommen);
    expect(fehlerMeldung(e).text).toBe(
      'ChurchTools hat alle Teile des Protokolls nicht übernommen. Bitte noch einmal versuchen.',
    );
    expect(kopfImSpeicher().stand).toBe(alt);
    expect((await protokollLesen(ORT)).dokument).toEqual(BLOCKNOTE_DOKUMENT);
  });

  it('ChurchTools sagt 200 zum Kopf, ändert ihn aber nicht: Fehler, altes Dokument bleibt lesbar', async () => {
    const alt = ablegen();
    ct.schlucken.add('PUT WERT');
    const e = await speichern(ORT, ICH, alt, NEU, JETZT).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(NichtUebernommen);
    expect(fehlerMeldung(e).text).toBe(
      'ChurchTools hat die Schreibsperre nicht übernommen. Bitte noch einmal versuchen.',
    );
    expect((await protokollLesen(ORT)).dokument).toEqual(BLOCKNOTE_DOKUMENT);
  });

  it('die Sperre ist schon meine, ChurchTools sagt 200 zum Kopf und ändert den Stand nicht: sagt, WAS nicht übernommen ist', async () => {
    const alt = ablegen({ sperre: sperreVon(ICH, JETZT) });
    ct.schlucken.add('PUT WERT');
    const e = await speichern(ORT, ICH, alt, NEU, JETZT).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(NichtUebernommen);
    expect(fehlerMeldung(e).text).toBe(
      'ChurchTools hat den neuen Stand des Protokolls nicht übernommen. Bitte noch einmal versuchen.',
    );
  });

  it('vorübergehender Fehler beim Anlegen: geworfen, nichts verloren', async () => {
    const alt = ablegen();
    ct.fehlerBei = { methode: 'POST', status: 503 };
    await expect(speichern(ORT, ICH, alt, NEU, JETZT)).rejects.toThrow();
    ct.fehlerBei = null;
    expect((await protokollLesen(ORT)).dokument).toEqual(BLOCKNOTE_DOKUMENT);
    expect((await speichern(ORT, ICH, alt, NEU, JETZT)).art).toBe('ok');
  });

  it('Aufräumen scheitert: trotzdem gespeichert; das nächste Speichern räumt mit auf', async () => {
    const alt = ablegen();
    ct.schlucken.add('DELETE WERT');
    const r = await speichern(ORT, ICH, alt, NEU, JETZT);
    expect(r.art).toBe('ok');
    expect(new Set(teileImSpeicher().map((t) => t.stand)).size).toBe(2);
    expect((await protokollLesen(ORT)).dokument).toEqual(NEU);
    ct.schlucken.delete('DELETE WERT');
    const NOCHMAL: Block[] = [...NEU, { id: 'p2', type: 'paragraph', content: 'mehr' }];
    await speichern(ORT, ICH, kopfImSpeicher().stand, NOCHMAL, JETZT);
    expect(new Set(teileImSpeicher().map((t) => t.stand)).size).toBe(1);
  });

  it('derselbe Text wie liegengebliebene Teile: keine doppelten Teile, lesbar', async () => {
    const alt = ablegen();
    ct.schlucken.add('DELETE WERT');
    await speichern(ORT, ICH, alt, NEU, JETZT);
    // Zurück zum alten Text – die alten Teile liegen noch da und werden wiederverwendet.
    const r = await speichern(ORT, ICH, kopfImSpeicher().stand, BLOCKNOTE_DOKUMENT, JETZT);
    expect(r.art).toBe('ok');
    expect(kopfImSpeicher().stand).toBe(alt);
    expect((await protokollLesen(ORT)).dokument).toEqual(BLOCKNOTE_DOKUMENT);
    const anzahl = teileBauen(BLOCKNOTE_DOKUMENT, 's1').werte.length;
    expect(teileImSpeicher().filter((t) => t.stand === alt)).toHaveLength(anzahl);
  });

  it('Aufräumen mit echtem Fehler (503): trotzdem gespeichert, nicht geworfen', async () => {
    const alt = ablegen();
    ct.fehlerBei = { methode: 'DELETE', status: 503 };
    expect((await speichern(ORT, ICH, alt, NEU, JETZT)).art).toBe('ok');
    ct.fehlerBei = null;
    expect((await protokollLesen(ORT)).dokument).toEqual(NEU);
  });

  it('übernimmt jemand die Sperre, während ich Teile schreibe: Kopf nicht überschrieben', async () => {
    const alt = ablegen();
    ct.schluckeWert = () => {
      // Genau jetzt nimmt Johann die Sperre (zweites Fenster).
      const w = werteVon(ct, KAT).find((x) => x.value.includes('"art":"protokoll"'))!;
      w.value = JSON.stringify({ ...kopfImSpeicher(), sperre: sperreVon(JOHANN, JETZT) });
      ct.schluckeWert = null;
      return false;
    };
    const r = await speichern(ORT, ICH, alt, NEU, JETZT);
    expect(r.art).toBe('gesperrt');
    expect(kopfImSpeicher().stand).toBe(alt);
    expect(kopfImSpeicher().sperre?.von).toBe(JOHANN.person);
  });
});

describe('Sperre nehmen, übernehmen, freigeben', () => {
  it('nimmt die freie Sperre und liest sie nach', async () => {
    const alt = ablegen();
    const r = await sperreNehmen(ORT, ICH, alt, JETZT);
    expect(r.art).toBe('ok');
    expect(kopfImSpeicher().sperre).toEqual(sperreVon(ICH, JETZT));
  });

  it('eine verlassene Sperre (älter als 10 Minuten) darf man nehmen', async () => {
    const alt = ablegen({ sperre: sperreVon(JOHANN, new Date('2026-10-24T17:49:00Z')) });
    expect((await sperreNehmen(ORT, ICH, alt, JETZT)).art).toBe('ok');
  });

  it('nimmt keine fremde Sperre – das geht nur bewusst mit Übernehmen', async () => {
    const alt = ablegen({ sperre: sperreVon(JOHANN, JETZT) });
    expect((await sperreNehmen(ORT, ICH, alt, JETZT)).art).toBe('gesperrt');
    expect(schreibAufrufe()).toEqual([]);
  });

  it('Übernehmen nimmt die fremde Sperre und liefert den zuletzt gespeicherten Stand', async () => {
    ablegen({ sperre: sperreVon(JOHANN, JETZT) });
    const r = await schreibenUebernehmen(ORT, ICH, JETZT);
    expect(r.art).toBe('ok');
    if (r.art === 'ok') expect(r.dokument).toEqual(BLOCKNOTE_DOKUMENT);
    expect(kopfImSpeicher().sperre?.fenster).toBe('f1');
    // Johanns Fenster merkt es beim nächsten Speichern.
    expect((await speichern(ORT, JOHANN, kopfImSpeicher().stand, NEU, JETZT)).art).toBe('gesperrt');
  });

  it('Übernehmen eines freigegebenen Protokolls: fest', async () => {
    ablegen({ status: 'frei', sperre: sperreVon(JOHANN, JETZT) });
    expect((await schreibenUebernehmen(ORT, ICH, JETZT)).art).toBe('fest');
    expect(schreibAufrufe()).toEqual([]);
  });

  it('Freigeben löscht nur die eigene Sperre', async () => {
    ablegen({ sperre: sperreVon(JOHANN, JETZT) });
    expect(await sperreFreigeben(ORT, ICH, JETZT)).toBe(false);
    expect(kopfImSpeicher().sperre?.von).toBe(JOHANN.person);
    expect(await sperreFreigeben(ORT, JOHANN, JETZT)).toBe(true);
    expect(kopfImSpeicher().sperre).toBeNull();
  });
});

describe('speichern mit Abgleich vorher (S4-2)', () => {
  it('läuft nach der Prüfung und vor dem ersten Schreiben am Protokoll', async () => {
    const alt = ablegen();
    const reihenfolge: string[] = [];
    const r = await speichern(ORT, ICH, alt, NEU, JETZT, () => {
      reihenfolge.push(`vorher nach ${schreibAufrufe().length} Schreibaufrufen`);
      return Promise.resolve();
    });
    expect(r.art).toBe('ok');
    expect(reihenfolge).toEqual(['vorher nach 0 Schreibaufrufen']);
  });

  it('ohne Schreibrecht (fremde Sperre, anderer Stand) läuft er gar nicht', async () => {
    const vorher = vi.fn(() => Promise.resolve());
    const alt = ablegen({ sperre: sperreVon(JOHANN, JETZT) });
    expect((await speichern(ORT, ICH, alt, NEU, JETZT, vorher)).art).toBe('gesperrt');
    expect(await speichern(ORT, ICH, 'anders', NEU, JETZT, vorher)).toMatchObject({
      art: 'gesperrt',
    });
    expect(vorher).not.toHaveBeenCalled();
  });

  it('scheitert er, wird geworfen und am Protokoll nichts geschrieben', async () => {
    const alt = ablegen();
    await expect(
      speichern(ORT, ICH, alt, NEU, JETZT, () => Promise.reject(new Error('Mitarbeit weg'))),
    ).rejects.toThrow('Mitarbeit weg');
    expect(schreibAufrufe()).toEqual([]);
    expect(kopfImSpeicher().stand).toBe(alt);
  });
});

describe('treffenVerknuepfen (S5-3)', () => {
  it('setzt nur das Treffen im Kopf – Sperre, Stand und Dokument bleiben', async () => {
    const stand = ablegen({ treffen: null, sperre: sperreVon(ICH, JETZT) });
    await treffenVerknuepfen(ORT, 77);
    expect(kopfImSpeicher()).toMatchObject({ treffen: 77, stand, sperre: sperreVon(ICH, JETZT) });
    expect((await protokollLesen(ORT)).dokument).toEqual(BLOCKNOTE_DOKUMENT);
  });

  it('schon verknüpft: schreibt nichts', async () => {
    ablegen({ treffen: 77 });
    await treffenVerknuepfen(ORT, 77);
    expect(schreibAufrufe()).toEqual([]);
  });

  it('ChurchTools übernimmt es nicht: wirft', async () => {
    ablegen({ treffen: null });
    ct.schlucken.add('PUT WERT');
    await expect(treffenVerknuepfen(ORT, 77)).rejects.toThrow(/Gruppentreffen am Protokoll/);
  });

  it('Treffen verknüpfen, aber das Protokoll ist nicht lesbar: eigene Meldung statt „antwortet gerade nicht“ (#1320)', async () => {
    ablegen();
    const e = await treffenVerknuepfen({ ...ORT, sitzung: 'fehlt' }, 77).catch((x: unknown) => x);
    expect(fehlerMeldung(e)).toEqual({
      text: 'Das Protokoll ist gerade nicht lesbar.',
      nochmal: true,
    });
  });
});

describe('freigeben (S6-1)', () => {
  const WER = { person: 1, name: 'Alwin Friesen' };
  const FEST: Block[] = [
    {
      id: 'v',
      type: 'verweis',
      props: { art: 'letztes-protokoll', fest: festesProtokollWert('okt', true) },
      children: [],
    },
    ...NEU,
  ];
  const lesenAusSpeicher = () => {
    const werte = werteVon(ct, KAT).map((w) => JSON.parse(w.value) as unknown);
    const kopf = werte.find(istKopf)!;
    return {
      kopf,
      dok: dokumentDerSitzung(kopf, werte.filter(istTeil)),
      teile: werte.filter(istTeil).length,
    };
  };

  it('frei: Dokument (festgehalten) gespeichert, Kopf frei mit Vermerk und Verlauf, ohne Sperre; alte Teile weg', async () => {
    const stand = ablegen({ sperre: sperreVon(ICH, JETZT) });
    const vorher = vi.fn(() => Promise.resolve());
    const r = await freigeben(ORT, ICH, stand, FEST, WER, JETZT, vorher);
    expect(r.art).toBe('ok');
    expect(vorher).toHaveBeenCalledTimes(1);
    const { kopf, dok, teile } = lesenAusSpeicher();
    expect(kopf).toMatchObject({
      status: 'frei',
      sperre: null,
      freigabe: { von: 1, am: JETZT.toISOString() },
    });
    expect(verlaufAus(kopf)).toEqual([
      { art: 'freigegeben', von: 1, name: 'Alwin Friesen', am: JETZT.toISOString() },
    ]);
    expect(dok).toEqual(FEST);
    expect(teile).toBe(teileBauen(FEST, 's1').werte.length);
  });

  it('jemand anderes schreibt / inzwischen gespeichert: nichts geschrieben, abgewiesen', async () => {
    const stand = ablegen({ sperre: sperreVon(JOHANN, JETZT) });
    expect((await freigeben(ORT, ICH, stand, FEST, WER, JETZT)).art).toBe('gesperrt');
    expect(lesenAusSpeicher().kopf.status).toBe('entwurf');
    werteVon(ct, KAT).length = 0;
    ablegen();
    expect((await freigeben(ORT, ICH, 'alter-stand', FEST, WER, JETZT)).art).toBe('veraendert');
    expect(lesenAusSpeicher().kopf.status).toBe('entwurf');
  });

  it('ChurchTools übernimmt die Freigabe nicht: Fehler, kein Erfolg', async () => {
    const stand = ablegen();
    ct.schlucken.add('PUT WERT');
    await expect(freigeben(ORT, ICH, stand, FEST, WER, JETZT)).rejects.toThrow(/Freigabe/);
    expect(kopfImSpeicher().status).toBe('entwurf');
  });
});

describe('freigabeZuruecknehmen (S6-1)', () => {
  const WER = { person: 7, name: 'Johann Becker' };
  const FREI: Block[] = [
    {
      id: 'o',
      type: 'verweis',
      props: {
        art: 'offene-aufgaben',
        fest: JSON.stringify({ offen: ['a'], erledigt: [], seit: null }),
      },
      children: [],
    },
    {
      id: 'v',
      type: 'verweis',
      props: { art: 'letztes-protokoll', fest: festesProtokollWert('okt', true) },
      children: [],
    },
    {
      id: 'w',
      type: 'verweis',
      props: { art: 'letztes-protokoll', fest: festesProtokollWert('sept') },
      children: [],
    },
  ];

  it('wieder Entwurf, Verlauf ergänzt, feste Punkte wieder live (die gewählte bleibt)', async () => {
    ablegen({ status: 'frei', freigabe: { von: 1, am: JETZT.toISOString() } }, FREI);
    const r = await freigabeZuruecknehmen(ORT, WER, new Date('2026-10-25T09:00:00Z'));
    expect(r.art).toBe('ok');
    const werte = werteVon(ct, KAT).map((w) => JSON.parse(w.value) as unknown);
    const kopf = werte.find(istKopf)!;
    expect(kopf).toMatchObject({ status: 'entwurf', freigabe: null, sperre: null });
    expect(verlaufAus(kopf).map((e) => e.art + ':' + e.name)).toEqual([
      'zurueckgenommen:Johann Becker',
    ]);
    const dok = dokumentDerSitzung(kopf, werte.filter(istTeil))!;
    expect(dok.map((b) => b.props?.fest)).toEqual(['', '', festesProtokollWert('sept')]);
  });

  it('nicht (mehr) freigegeben: nichts geschrieben', async () => {
    ablegen();
    const vorher = werteVon(ct, KAT).map((w) => w.value);
    expect((await freigabeZuruecknehmen(ORT, WER)).art).toBe('nichtFrei');
    expect(werteVon(ct, KAT).map((w) => w.value)).toEqual(vorher);
  });
});

/** #1318: die volle Folge der Aufrufe samt Lesen – damit ein Umbau nichts dazwischen einschiebt oder weglässt. */
describe('Aufruffolge', () => {
  // Ohne den CSRF-Abruf des Anschlusses – hier zählen die Aufrufe an den Speicher.
  const folge = () => ct.aufrufe.filter((a) => !a.includes('csrf')).map((a) => a.split(' ')[0]);
  const neuZaehlen = () => {
    ct.aufrufe.length = 0;
  };
  const VOLL = ['GET', 'POST', 'GET', 'PUT', 'GET', 'DELETE'];

  it('speichern: lesen, (vorher), Teile, lesen, Kopf, lesen, alte Teile', async () => {
    const alt = ablegen();
    neuZaehlen();
    let beiVorher: string[] = [];
    await speichern(ORT, ICH, alt, NEU, JETZT, () => {
      beiVorher = folge();
      return Promise.resolve();
    });
    expect(beiVorher).toEqual(['GET']);
    expect(folge()).toEqual(VOLL);
  });

  it('freigeben: dieselbe Folge', async () => {
    const alt = ablegen();
    neuZaehlen();
    await freigeben(ORT, ICH, alt, NEU, { person: 1, name: 'Alwin' }, JETZT);
    expect(folge()).toEqual(VOLL);
  });

  /** Ein festgehaltener Punkt: Beim Zurücknehmen ändert sich der Text, also gibt es neue und alte Teile. */
  const MIT_FESTEM_PUNKT: Block[] = [
    {
      id: 'o',
      type: 'verweis',
      props: {
        art: 'offene-aufgaben',
        fest: JSON.stringify({ offen: ['a'], erledigt: [], seit: null }),
      },
      children: [],
    },
  ];
  const freiAblegen = () =>
    ablegen({ status: 'frei', freigabe: { von: 1, am: JETZT.toISOString() } }, MIT_FESTEM_PUNKT);

  it('Freigabe zurücknehmen: dieselbe Folge', async () => {
    freiAblegen();
    neuZaehlen();
    await freigabeZuruecknehmen(ORT, { person: 1, name: 'Alwin' }, JETZT);
    expect(folge()).toEqual(VOLL);
  });

  it('Freigabe zurücknehmen, ChurchTools übernimmt den Kopf nicht: Fehler, nichts gelöscht', async () => {
    freiAblegen();
    ct.schlucken.add('PUT WERT');
    neuZaehlen();
    await expect(freigabeZuruecknehmen(ORT, { person: 1, name: 'Alwin' }, JETZT)).rejects.toThrow(
      /Zurücknehmen der Freigabe/,
    );
    expect(folge()).toEqual(VOLL.slice(0, -1));
  });

  it('speichern: übernimmt jemand die Sperre gleich nach dem Kopf – „gesperrt“, nichts gelöscht', async () => {
    const alt = ablegen();
    const echt = globalThis.fetch;
    vi.stubGlobal('fetch', async (...args: Parameters<typeof fetch>) => {
      const antwort = await echt(...args);
      if (args[1]?.method === 'PUT') {
        const w = werteVon(ct, KAT).find((x) => x.value.includes('"art":"protokoll"'))!;
        w.value = JSON.stringify({ ...kopfImSpeicher(), sperre: sperreVon(JOHANN, JETZT) });
      }
      return antwort;
    });
    neuZaehlen();
    const r = await speichern(ORT, ICH, alt, NEU, JETZT);
    expect(r.art).toBe('gesperrt');
    expect(folge()).toEqual(VOLL.slice(0, -1));
  });

  it('freigeben: übernimmt jemand die Sperre, während ich Teile schreibe – Kopf bleibt, nichts gelöscht', async () => {
    const alt = ablegen();
    ct.schluckeWert = () => {
      const w = werteVon(ct, KAT).find((x) => x.value.includes('"art":"protokoll"'))!;
      w.value = JSON.stringify({ ...kopfImSpeicher(), sperre: sperreVon(JOHANN, JETZT) });
      ct.schluckeWert = null;
      return false;
    };
    neuZaehlen();
    const r = await freigeben(ORT, ICH, alt, NEU, { person: 1, name: 'Alwin' }, JETZT);
    expect(r.art).toBe('gesperrt');
    expect(folge()).toEqual(['GET', 'POST', 'GET']);
    expect(kopfImSpeicher().status).toBe('entwurf');
  });
});
