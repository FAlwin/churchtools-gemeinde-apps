import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as V from '@ui/ct/verbindung';
import { plusTage } from '@shared/ct/datum';
import { datenRechteNummernAus } from '@shared/ct/rollenRechte';
import { _vergissGemeindeZeitzone, heuteImKalender, merkeGemeindeZeitzone } from '@shared/ct/zeit';
import {
  NACHWEIS_AUFGABE_ERNEUT,
  NACHWEIS_AUFGABE_ERSTE,
  NACHWEIS_LEITER_RECHTE,
  NACHWEIS_STAND_KATEGORIE,
  NACHWEIS_TEILNEHMER_RECHTE,
  nachweisNotiz,
  type NachweisEinstellungen,
} from '@shared/anmeldung/nachweise';
import {
  nachweisGueltigBis,
  personStand,
  plusJahre,
  standFuerLeitung,
} from '@shared/anmeldung/nachweisStand';
import {
  angabenWert,
  leereAngaben,
  nachweisAngabenKuerzel,
} from '@shared/anmeldung/nachweisAngaben';
import { standAusWert } from '@shared/anmeldung/nachweisStandAblage';
import { EinsichtTeilweise, einsichtFesthalten, einsichtNachziehen } from './nachweisEinsicht';
import { nachweisPersonenLesen, type NachweisPerson } from './nachweisPersonen';
import { nachweiseSeiteLaden } from './nachweisArten';
import { FalschesNachweisCt, offeneAufgabe } from './nachweisArten.testutil';

/**
 * Einsicht festhalten und Nachziehen (N2b) gegen ein nachgestelltes ChurchTools. „Heute“ ist der echte Kalendertag der
 * Gemeinde (die Seite liest ihn selbst); alle Tage werden daraus gerechnet. Soll-Werte aus den Erzeugern
 * (`nachweisGueltigBis`, `angabenWert`), nicht aus abgeschriebenen Literalen. Die Wartezeit ist eine eingespritzte
 * Funktion – kein Test wartet wirklich.
 */
vi.mock('@ui/ct/verbindung', () => ({
  KeinSpeicherRecht: class KeinSpeicherRecht extends Error {},
  ctAnfrage: vi.fn(),
  ctDaten: vi.fn(),
  ctAlleSeiten: vi.fn(),
  istUeberlastet: () => false,
}));
const ct = vi.mocked(V);
/** Der Datenspeicher (Ablage „Nachweis-Stand“, N3a) läuft über denselben ersetzten Anschluss. */
vi.mock('@ui/ct/modulPort', async () =>
  (await import('./nachweisArten.testutil')).modulPortImTest(),
);

let falsch: FalschesNachweisCt;
const HEUTE = heuteImKalender();
const E: NachweisEinstellungen = { gueltigJahre: 3, ab: 'ausstellung', betreff: 'B', text: 'T' };
const TEILNEHMER = 53;
const AUSGESTELLT = plusTage(HEUTE, -8);
const BIS = plusJahre(AUSGESTELLT, 3);

beforeEach(() => {
  merkeGemeindeZeitzone({ timezone: 'Europe/Berlin' });
  falsch = new FalschesNachweisCt().mitArt();
  falsch.serverHeute = HEUTE;
  ct.ctDaten.mockReset().mockImplementation((pfad: string) => falsch.holen(pfad));
  ct.ctAlleSeiten.mockReset().mockImplementation((pfad: string) => falsch.alleSeiten(pfad));
  ct.ctAnfrage.mockReset().mockImplementation(async (pfad: string, opt?: unknown) => {
    const o = (opt ?? {}) as { method?: string; body?: string };
    const kopf = o.method ?? 'GET';
    if (kopf === 'GET') return { data: await falsch.holen(pfad) };
    return await falsch.schicken(
      pfad,
      kopf,
      typeof o.body === 'string' ? JSON.parse(o.body) : undefined,
    );
  });
});
afterEach(() => _vergissGemeindeZeitzone());

function art(e: NachweisEinstellungen = E) {
  const g = falsch.gruppeAnlegen('Nachweis: Führungszeugnis', nachweisNotiz(e));
  // N5a: die Angaben liegen im Datenspeicher – die Kategorie dieser Art ist eingerichtet (kein Gruppenfeld mehr).
  falsch.angabenKategorieAnlegen(g.id);
  return g;
}
const dabei = (g: number, personId: number, titel = `Person ${personId}`) =>
  falsch.mitgliedSetzen(g, { personId, title: titel, groupTypeRoleId: TEILNEHMER });
const reihe = () => falsch.aufrufe.map((a) => `${a.methode} ${a.pfad}`);
const lesen = async (g: number, e: NachweisEinstellungen = E) =>
  (await nachweisPersonenLesen({ id: g, einstellungen: e }, TEILNEHMER))!;
const angaben = (g: number, personId: number) => falsch.angabenVon(g, personId);
/** Der Pfad der Werte der Angaben-Kategorie einer Art (Modul 13 des falschen ChurchTools). */
const werte = (g: number) => {
  const k = falsch.basis.kategorien.find((x) => x.shorty === nachweisAngabenKuerzel(g))!.id;
  return `/custommodules/13/customdatacategories/${k}/customdatavalues`;
};
const aufgaben = (g: number) => falsch.aufgaben.get(g) ?? [];
const sofort = () => vi.fn(() => Promise.resolve());

const eingabe = (
  g: { id: number },
  person: NachweisPerson,
  extra: Partial<Parameters<typeof einsichtFesthalten>[0]> = {},
) => ({
  art: { id: g.id, einstellungen: E },
  person,
  eingesehenAm: HEUTE,
  ausgestelltAm: AUSGESTELLT,
  ergebnis: 'ohne' as const,
  heute: HEUTE,
  ...extra,
});

/** Eine Person mit offener „Einsicht nehmen“ (vor 10 Tagen angelegt). */
async function ersteEinsicht() {
  const g = art();
  dabei(g.id, 10, 'Paula Messnull');
  falsch.aufgabeSetzen(g.id, {
    personId: 10,
    createdDate: `${plusTage(HEUTE, -10)}T10:00:00Z`,
  });
  return { g, person: (await lesen(g.id))[0] };
}

describe('Lesen: die offene Aufgabe trägt Nummer, Titel, Anlagetag und Fälligkeit', () => {
  it('Fälligkeit ist die wirksame (nach dem Verschieben), nicht die ursprüngliche', async () => {
    const g = art();
    dabei(g.id, 10);
    falsch.aufgabeSetzen(g.id, {
      personId: 10,
      title: NACHWEIS_AUFGABE_ERNEUT,
      createdDate: '2026-11-02T10:00:00Z',
      dueDate: '2026-12-01',
      effectiveDueDate: '2029-10-20',
    });
    const [p] = await lesen(g.id);
    expect(p.aufgabe).toEqual({
      id: aufgaben(g.id)[0].id,
      titel: NACHWEIS_AUFGABE_ERNEUT,
      angelegt: '2026-11-02',
      faellig: '2029-10-20',
      seit: '2026-11-02',
    });
  });
});

describe('Einsicht festhalten: Reihenfolge Angaben → erledigen → verschieben', () => {
  it('N5b: „zuletzt dabei“ und „behalten“ überleben das Festhalten einer Einsicht', async () => {
    const { g, person } = await ersteEinsicht();
    const z = { tag: plusTage(HEUTE, -30), veranstaltung: 'Kinderfreizeit' };
    falsch.angabenSetzen(g.id, { person: 10, zuletzt: z, behalten: plusTage(HEUTE, -5) });
    await einsichtFesthalten(eingabe(g, person), { warte: sofort() });
    expect(angaben(g.id, 10)).toEqual({
      ...leereAngaben(10),
      eingesehen: HEUTE,
      ausgestellt: AUSGESTELLT,
      ergebnis: 'ohne',
      zuletzt: z,
      behalten: plusTage(HEUTE, -5),
    });
  });

  it('neue Einsicht bei „Einsicht nehmen“: Wert anlegen, complete, postpone – und alles steht danach in ChurchTools', async () => {
    const { g, person } = await ersteEinsicht();
    const alt = aufgaben(g.id)[0];
    const erg = await einsichtFesthalten(eingabe(g, person), { warte: sofort() });
    const neu = aufgaben(g.id).find((a) => a.title === NACHWEIS_AUFGABE_ERNEUT)!;
    expect(reihe()).toEqual([
      `POST ${werte(g.id)}`,
      `POST /followups/${alt.id}/complete`,
      `POST /followups/${neu.id}/postpone`,
    ]);
    // Nie wieder in ein Gruppenfeld (M16/E72).
    expect(falsch.schreibend('/members/')).toEqual([]);
    expect(falsch.aufrufe[2].json).toEqual({ dueDate: BIS });
    expect(alt.doneDate).not.toBeNull();
    expect(neu.effectiveDueDate).toBe(BIS);
    expect(angaben(g.id, 10)).toEqual({
      person: 10,
      eingesehen: HEUTE,
      ausgestellt: AUSGESTELLT,
      ergebnis: 'ohne',
      zuletzt: null,
      behalten: null,
    });
    expect(erg).toMatchObject({
      neu: true,
      erledigt: NACHWEIS_AUFGABE_ERSTE,
      verschoben: true,
      nachziehen: false,
      gueltigBis: BIS,
    });
    expect(erg.text).toBe(
      `Einsicht bei Paula Messnull festgehalten – gültig bis ${BIS.slice(8)}.${BIS.slice(5, 7)}.${BIS.slice(0, 4)}.`,
    );
  });

  it('der Wert je Person kommt aus dem Erzeuger – Ergebnis „eintrag“ und „ohne“ sind verschieden, ein zweites Festhalten ändert denselben Wert', async () => {
    const g = art();
    dabei(g.id, 10);
    const [p] = await lesen(g.id);
    await einsichtFesthalten(eingabe(g, p, { ergebnis: 'eintrag' }), { warte: sofort() });
    expect(falsch.aufrufe[0].json).toEqual({
      dataCategoryId: falsch.basis.kategorien.find(
        (k) => k.shorty === nachweisAngabenKuerzel(g.id),
      )!.id,
      value: angabenWert({
        ...leereAngaben(10),
        eingesehen: HEUTE,
        ausgestellt: AUSGESTELLT,
        ergebnis: 'eintrag',
      }),
    });
    const wertId = falsch.angabenWerte(g.id)[0].id;
    // Berichtigen: dieselbe Wert-Nummer, PUT statt POST, kein zweiter Wert.
    await einsichtFesthalten(eingabe(g, p), { warte: sofort() });
    expect(falsch.angabenWerte(g.id)).toHaveLength(1);
    expect(reihe().filter((r) => r.startsWith('PUT '))).toEqual([`PUT ${werte(g.id)}/${wertId}`]);
    expect(angaben(g.id, 10)?.ergebnis).toBe('ohne');
  });

  it('ohne „Ausgestellt am“ (Art ab Einsicht): die Angabe ist leer (null)', async () => {
    const e: NachweisEinstellungen = { ...E, ab: 'einsicht' };
    const g = art(e);
    dabei(g.id, 10);
    const [p] = await lesen(g.id, e);
    await einsichtFesthalten(
      { ...eingabe(g, p, { ausgestelltAm: null }), art: { id: g.id, einstellungen: e } },
      { warte: sofort() },
    );
    expect(angaben(g.id, 10)).toMatchObject({ eingesehen: HEUTE, ausgestellt: null });
  });

  it('scheitern die Angaben (503), passiert nichts weiter – kein complete, kein postpone', async () => {
    const { g, person } = await ersteEinsicht();
    falsch.scheitert = [{ muster: 'POST /custommodules', status: 503 }];
    await expect(einsichtFesthalten(eingabe(g, person), { warte: sofort() })).rejects.toMatchObject(
      {
        status: 503,
      },
    );
    expect(reihe()).toEqual([`POST ${werte(g.id)}`]);
    expect(aufgaben(g.id)[0].doneDate).toBeNull();
    expect(angaben(g.id, 10)).toBeNull();
  });

  it('ein 201, das nichts übernimmt: Fehler „nicht übernommen“, nichts weiter (nachgelesen)', async () => {
    const { g, person } = await ersteEinsicht();
    falsch.basis.ignoriere = ['customdatavalues'];
    await expect(einsichtFesthalten(eingabe(g, person), { warte: sofort() })).rejects.toMatchObject(
      { status: 502, message: expect.stringContaining('nicht übernommen') },
    );
    expect(reihe()).toEqual([`POST ${werte(g.id)}`]);
    expect(aufgaben(g.id)[0].doneDate).toBeNull();
  });

  it('ein Wert, der anders dasteht als geschrieben (anderes Ergebnis nachgelesen): Fehler, kein Erledigen', async () => {
    const { g, person } = await ersteEinsicht();
    // Eine zweite Sitzung hat gleichzeitig einen NEUEREN Wert (höhere Nummer) mit anderem Ergebnis angelegt.
    const k = falsch.angabenKategorieAnlegen(g.id);
    const echt = falsch.basis.schicken;
    falsch.basis.schicken = async (pfad, methode, json) => {
      const r = await echt(pfad, methode, json);
      if (methode === 'POST' && pfad.endsWith('/customdatavalues'))
        falsch.basis.werte.push({
          id: 9999,
          dataCategoryId: k,
          value: angabenWert({
            ...leereAngaben(10),
            eingesehen: HEUTE,
            ausgestellt: AUSGESTELLT,
            ergebnis: 'eintrag',
          }),
        });
      return r;
    };
    await expect(einsichtFesthalten(eingabe(g, person), { warte: sofort() })).rejects.toMatchObject(
      { status: 502 },
    );
    expect(aufgaben(g.id)[0].doneDate).toBeNull();
  });

  it('doppelte Werte derselben Person: geschrieben wird in den mit der höchsten Nummer, die übrigen werden danach gelöscht – andere Personen bleiben', async () => {
    const { g, person } = await ersteEinsicht();
    const k = falsch.angabenKategorieAnlegen(g.id);
    const wert = (id: number, p: number, e: string | null) => ({
      id,
      dataCategoryId: k,
      value: angabenWert({ ...leereAngaben(p), eingesehen: e }),
    });
    falsch.basis.werte.push(
      wert(5, 10, '2020-01-01'),
      wert(6, 10, '2021-01-01'),
      wert(7, 11, null),
    );
    await einsichtFesthalten(eingabe(g, person), { warte: sofort() });
    expect(reihe().filter((r) => r.startsWith('PUT '))).toEqual([`PUT ${werte(g.id)}/6`]);
    expect(reihe().filter((r) => r.startsWith('DELETE '))).toEqual([`DELETE ${werte(g.id)}/5`]);
    expect(falsch.angabenWerte(g.id).map((w) => w.id)).toEqual([6, 7]);
    expect(angaben(g.id, 10)?.eingesehen).toBe(HEUTE);
  });

  it('die Ablage der Art fehlt (nicht eingerichtet): Fehler 409, nichts geschrieben, nichts erledigt', async () => {
    const g = falsch.gruppeAnlegen('Nachweis: Führungszeugnis', nachweisNotiz(E));
    dabei(g.id, 10, 'Paula Messnull');
    falsch.aufgabeSetzen(g.id, { personId: 10, createdDate: `${plusTage(HEUTE, -10)}T10:00:00Z` });
    // Ohne Kategorie liest die Seite nicht (null) – die Person kommt mit der Aufgabe, wie das Fenster sie hielt.
    const person = {
      personId: 10,
      name: 'Paula Messnull',
      aufgabe: offeneAufgabe(plusTage(HEUTE, -10)),
    };
    await expect(
      einsichtFesthalten(eingabe(g, person as never), { warte: sofort() }),
    ).rejects.toMatchObject({ status: 409 });
    expect(reihe()).toEqual([]);
    expect(aufgaben(g.id)[0].doneDate).toBeNull();
  });

  it('die Werte lassen sich gerade nicht lesen (503): nichts geschrieben – sonst entstünde ein zweiter Wert', async () => {
    const { g, person } = await ersteEinsicht();
    falsch.angabenLesenScheitert = 503;
    await expect(einsichtFesthalten(eingabe(g, person), { warte: sofort() })).rejects.toMatchObject(
      { status: 503 },
    );
    expect(reihe()).toEqual([]);
  });
});

describe('Einsicht festhalten: Fehler beim Erledigen sind vorübergehend, nichts geht kaputt', () => {
  it('complete scheitert (503): Angaben bleiben, Meldung sagt es; der zweite Versuch erledigt – ohne Doppel', async () => {
    const { g, person } = await ersteEinsicht();
    falsch.scheitert = [{ muster: '/complete', status: 503 }];
    const fehler = await einsichtFesthalten(eingabe(g, person), { warte: sofort() }).catch(
      (x) => x,
    );
    expect(fehler).toBeInstanceOf(EinsichtTeilweise);
    expect((fehler as Error).message).toContain('gespeichert');
    expect((fehler as Error).message).toContain('Einsicht nehmen');
    expect(angaben(g.id, 10)?.eingesehen).toBe(HEUTE);
    expect(aufgaben(g.id)[0].doneDate).toBeNull();
    // Noch einmal – dieselbe (veraltete) Person wie im offenen Fenster.
    falsch.scheitert = [];
    const erg = await einsichtFesthalten(eingabe(g, person), { warte: sofort() });
    expect(erg.verschoben).toBe(true);
    expect(aufgaben(g.id).filter((a) => a.title === NACHWEIS_AUFGABE_ERNEUT)).toHaveLength(1);
    expect(aufgaben(g.id)[0].doneDate).not.toBeNull();
  });

  it('complete antwortet 200, erledigt aber nichts: EinsichtTeilweise (nachgelesen)', async () => {
    const { g, person } = await ersteEinsicht();
    falsch.ignoriere = ['/complete'];
    await expect(
      einsichtFesthalten(eingabe(g, person), { warte: sofort() }),
    ).rejects.toBeInstanceOf(EinsichtTeilweise);
    expect(reihe().some((r) => r.includes('/postpone'))).toBe(false);
  });

  it('die Aufgaben lassen sich gerade nicht lesen (503): EinsichtTeilweise, die Angaben stehen', async () => {
    const { g, person } = await ersteEinsicht();
    falsch.aufgabenLesenScheitert = 503;
    await expect(
      einsichtFesthalten(eingabe(g, person), { warte: sofort() }),
    ).rejects.toBeInstanceOf(EinsichtTeilweise);
    expect(angaben(g.id, 10)?.ergebnis).toBe('ohne');
    expect(reihe()).toEqual([`POST ${werte(g.id)}`]);
  });

  it('war die Aufgabe schon erledigt (Abbruch nach dem Erledigen), wird sie nicht noch einmal erledigt', async () => {
    const { g, person } = await ersteEinsicht();
    await einsichtFesthalten(eingabe(g, person), { warte: sofort() });
    const vorher = reihe().filter((r) => r.includes('/complete')).length;
    await einsichtFesthalten(eingabe(g, person), { warte: sofort() });
    expect(reihe().filter((r) => r.includes('/complete')).length).toBe(vorher);
  });
});

describe('Einsicht festhalten: „Erneut einsehen“ nachziehen', () => {
  it('erscheint erst beim 3. Hinsehen: es wird gewartet, dann verschoben', async () => {
    const { g, person } = await ersteEinsicht();
    falsch.erneutNachLesen = 2;
    const warte = sofort();
    const erg = await einsichtFesthalten(eingabe(g, person), { warte, pauseMs: 1000 });
    expect(warte.mock.calls).toEqual([[1000], [1000]]);
    expect(erg.verschoben).toBe(true);
    expect(aufgaben(g.id).find((a) => a.title === NACHWEIS_AUFGABE_ERNEUT)!.effectiveDueDate).toBe(
      BIS,
    );
  });

  it('erscheint nie: nach 5 Blicken kein Fehler, der Hinweis sagt „beim nächsten Öffnen“', async () => {
    const { g, person } = await ersteEinsicht();
    falsch.erneutNie = true;
    const warte = sofort();
    const erg = await einsichtFesthalten(eingabe(g, person), { warte });
    expect(warte).toHaveBeenCalledTimes(4);
    expect(erg).toMatchObject({
      verschoben: false,
      nachziehen: true,
      erledigt: NACHWEIS_AUFGABE_ERSTE,
    });
    expect(erg.text).toContain('beim nächsten Öffnen nachgezogen');
    expect(reihe().some((r) => r.includes('/postpone'))).toBe(false);
  });

  it('nach „Erneut einsehen“ kommt die nächste erst morgen: kein Warten, kein Verschieben, Hinweis', async () => {
    const g = art();
    dabei(g.id, 10, 'Mia Muster');
    falsch.angabenSetzen(g.id, { person: 10, eingesehen: plusTage(HEUTE, -1000) });
    falsch.aufgabeSetzen(g.id, {
      personId: 10,
      title: NACHWEIS_AUFGABE_ERNEUT,
      createdDate: `${plusTage(HEUTE, -20)}T10:00:00Z`,
    });
    const [p] = await lesen(g.id);
    const warte = sofort();
    const erg = await einsichtFesthalten(eingabe(g, p), { warte });
    expect(warte).not.toHaveBeenCalled();
    expect(erg).toMatchObject({ neu: true, erledigt: NACHWEIS_AUFGABE_ERNEUT, nachziehen: true });
    expect(reihe().some((r) => r.includes('/postpone'))).toBe(false);
  });

  it('Berichtigung: nichts wird erledigt, die offene „Erneut einsehen“ bekommt das neue Datum', async () => {
    const g = art();
    dabei(g.id, 10, 'Mia Muster');
    // Einsicht vor 20 Tagen; „Erneut einsehen“ ist danach angelegt (vor 10 Tagen) → eine Berichtigung erledigt sie nicht.
    falsch.angabenSetzen(g.id, { person: 10, eingesehen: plusTage(HEUTE, -20) });
    falsch.aufgabeSetzen(g.id, {
      personId: 10,
      title: NACHWEIS_AUFGABE_ERNEUT,
      createdDate: `${plusTage(HEUTE, -10)}T10:00:00Z`,
      dueDate: plusTage(HEUTE, 500),
    });
    const [p] = await lesen(g.id);
    const erg = await einsichtFesthalten(eingabe(g, p, { eingesehenAm: plusTage(HEUTE, -20) }), {
      warte: sofort(),
    });
    expect(reihe().some((r) => r.includes('/complete'))).toBe(false);
    expect(aufgaben(g.id)[0].doneDate).toBeNull();
    expect(aufgaben(g.id)[0].effectiveDueDate).toBe(BIS);
    expect(erg).toMatchObject({ neu: false, erledigt: null, verschoben: true });
    expect(erg.text).toBe('Angaben bei Mia Muster berichtigt.');
  });

  it('Einsicht vor der Anforderung bei offener „Einsicht nehmen“: erledigt sie (Zeugnis schon früher gesehen)', async () => {
    const { g, person } = await ersteEinsicht();
    // Die Aufgabe wurde vor 10 Tagen angelegt; auch eine Einsicht vor 20 Tagen erledigt sie.
    const erg = await einsichtFesthalten(
      eingabe(g, person, { eingesehenAm: plusTage(HEUTE, -20) }),
      {
        warte: sofort(),
      },
    );
    expect(reihe().filter((r) => r.includes('/complete'))).toHaveLength(1);
    expect(erg).toMatchObject({ neu: true, erledigt: NACHWEIS_AUFGABE_ERSTE });
  });

  it('Berichtigung am Tag der Einsicht („Erneut einsehen“ am selben Tag angelegt): nichts wird erledigt (Demo-Fund 20.11.2026)', async () => {
    const g = art();
    dabei(g.id, 10, 'Jonas Weber');
    // Wie in ChurchTools: Einsicht festgehalten vor 17 Tagen, „Erneut einsehen“ am selben Tag angelegt; jetzt nur das
    // Ergebnis ändern (Rücksprache → keine Eintragung).
    falsch.angabenSetzen(g.id, { person: 10, eingesehen: plusTage(HEUTE, -17) });
    falsch.aufgabeSetzen(g.id, {
      personId: 10,
      title: NACHWEIS_AUFGABE_ERNEUT,
      createdDate: `${plusTage(HEUTE, -17)}T10:00:00Z`,
      dueDate: plusTage(HEUTE, 500),
    });
    const [p] = await lesen(g.id);
    const erg = await einsichtFesthalten(eingabe(g, p, { eingesehenAm: plusTage(HEUTE, -17) }), {
      warte: sofort(),
    });
    expect(reihe().some((r) => r.includes('/complete'))).toBe(false);
    expect(aufgaben(g.id)[0].doneDate).toBeNull();
    expect(erg).toMatchObject({ neu: false, erledigt: null });
  });

  it('Gültig bis heute oder früher: nie verschieben – auslassen ist kein Fehler', async () => {
    const { g, person } = await ersteEinsicht();
    const alt = plusJahre(plusTage(HEUTE, -1), -3);
    const erg = await einsichtFesthalten(eingabe(g, person, { ausgestelltAm: alt }), {
      warte: sofort(),
    });
    expect(nachweisGueltigBis(E, { eingesehenAm: HEUTE, ausgestelltAm: alt })).toBe(
      plusTage(HEUTE, -1),
    );
    expect(reihe().filter((r) => r.includes('/postpone'))).toEqual([]);
    expect(reihe().filter((r) => r.includes('/complete'))).toHaveLength(1);
    expect(erg).toMatchObject({ verschoben: false, nachziehen: false });
  });

  it('postpone antwortet 200, das Datum bleibt alt: nachgelesen, EinsichtTeilweise', async () => {
    const { g, person } = await ersteEinsicht();
    falsch.ignoriere = ['/postpone'];
    const fehler = await einsichtFesthalten(eingabe(g, person), { warte: sofort() }).catch(
      (x) => x,
    );
    expect(fehler).toBeInstanceOf(EinsichtTeilweise);
    expect((fehler as Error).message).toContain('Erneut einsehen');
    expect((fehler as Error).message).toContain('erledigt');
  });

  it('postpone scheitert vorübergehend (504): Meldung, der zweite Versuch setzt das Datum', async () => {
    const { g, person } = await ersteEinsicht();
    falsch.scheitert = [{ muster: '/postpone', status: 504 }];
    await expect(
      einsichtFesthalten(eingabe(g, person), { warte: sofort() }),
    ).rejects.toBeInstanceOf(EinsichtTeilweise);
    falsch.scheitert = [];
    const erg = await einsichtFesthalten(eingabe(g, person), { warte: sofort() });
    expect(erg.verschoben).toBe(true);
    expect(aufgaben(g.id).filter((a) => a.title === NACHWEIS_AUFGABE_ERNEUT)).toHaveLength(1);
  });
});

describe('Nachziehen beim Öffnen der Seite', () => {
  /** Eine Art mit sechs Personen – nur die erste soll verschoben werden. */
  function welt() {
    const g = art();
    const gesehen = (id: number, tage = -30) => {
      dabei(g.id, id, `Person ${id}`);
      falsch.angabenSetzen(g.id, { person: id, eingesehen: plusTage(HEUTE, tage) });
      falsch.angabenSetzen(g.id, { person: id, ausgestellt: AUSGESTELLT });
    };
    const erneut = (id: number, angelegt: number, faellig: string | null) =>
      falsch.aufgabeSetzen(g.id, {
        personId: id,
        title: NACHWEIS_AUFGABE_ERNEUT,
        createdDate: `${plusTage(HEUTE, angelegt)}T10:00:00Z`,
        dueDate: faellig,
      });
    // 10: soll verschoben werden (Einsicht -30, Aufgabe -5, Fälligkeit weicht ab)
    gesehen(10);
    erneut(10, -5, plusTage(HEUTE, 700));
    // 11: Fälligkeit stimmt schon
    gesehen(11);
    erneut(11, -5, BIS);
    // 12: die Einsicht hat diese Aufgabe erledigt (Einsicht nach Anlage) – nicht anfassen
    gesehen(12, -2);
    erneut(12, -5, plusTage(HEUTE, 700));
    // 13: offene „Einsicht nehmen“ – nur „Erneut einsehen“ wird verschoben
    gesehen(13);
    falsch.aufgabeSetzen(g.id, { personId: 13, createdDate: `${plusTage(HEUTE, -5)}T10:00:00Z` });
    // 14: Gültig bis ist heute – nie verschieben
    dabei(g.id, 14);
    falsch.angabenSetzen(g.id, { person: 14, eingesehen: plusTage(HEUTE, -30) });
    falsch.angabenSetzen(g.id, { person: 14, ausgestellt: plusJahre(HEUTE, -3) });
    erneut(14, -5, plusTage(HEUTE, 700));
    // 15: noch keine Einsicht
    dabei(g.id, 15);
    erneut(15, -5, plusTage(HEUTE, 700));
    return g;
  }

  it('verschiebt nur die richtige Person, erledigt nie etwas', async () => {
    const g = welt();
    const personen = await lesen(g.id);
    const n = await einsichtNachziehen({ einstellungen: E }, personen, HEUTE);
    expect(n).toBe(1);
    expect(falsch.aufrufe.map((a) => `${a.methode} ${a.pfad}`)).toEqual([
      `POST /followups/${aufgaben(g.id).find((a) => a.personId === 10)!.id}/postpone`,
    ]);
    expect(falsch.aufrufe[0].json).toEqual({ dueDate: BIS });
    expect(aufgaben(g.id).every((a) => a.doneDate === null)).toBe(true);
  });

  it('ein Fehler bei einer Person blockiert nichts: die nächste wird trotzdem versucht, nichts wird geworfen', async () => {
    const g = welt();
    dabei(g.id, 20);
    falsch.angabenSetzen(g.id, { person: 20, eingesehen: plusTage(HEUTE, -30) });
    falsch.angabenSetzen(g.id, { person: 20, ausgestellt: AUSGESTELLT });
    falsch.aufgabeSetzen(g.id, {
      personId: 20,
      title: NACHWEIS_AUFGABE_ERNEUT,
      createdDate: `${plusTage(HEUTE, -5)}T10:00:00Z`,
      dueDate: plusTage(HEUTE, 700),
    });
    falsch.scheitert = [{ muster: '/postpone', status: 503 }];
    const n = await einsichtNachziehen({ einstellungen: E }, await lesen(g.id), HEUTE);
    expect(n).toBe(0);
    expect(falsch.aufrufe.filter((a) => a.pfad.includes('/postpone'))).toHaveLength(2);
  });

  it('die Seite lädt: zieht nach und liest danach einmal neu (die neue Fälligkeit steht da)', async () => {
    const g = welt();
    const s = await nachweiseSeiteLaden();
    const p10 = s.arten[0].personen!.find((p) => p.personId === 10)!;
    expect(p10.aufgabe?.faellig).toBe(BIS);
    expect(falsch.aufrufe.filter((a) => a.pfad.includes('/postpone'))).toHaveLength(1);
    // Zweites Öffnen: nichts mehr zu tun.
    falsch.aufrufe = [];
    await nachweiseSeiteLaden();
    expect(falsch.aufrufe).toEqual([]);
    expect(g.id).toBeGreaterThan(0);
  });

  it('die Seite lädt trotz Fehler beim Nachziehen', async () => {
    welt();
    falsch.scheitert = [{ muster: '/postpone', status: 500 }];
    const s = await nachweiseSeiteLaden();
    expect(s.arten[0].personen).toHaveLength(6);
  });

  it('wer die Mitglieder nicht sehen darf (personen null), bekommt nichts verschoben', async () => {
    const g = welt();
    falsch.ohneMitgliederRecht.add(g.id);
    const s = await nachweiseSeiteLaden();
    expect(s.arten[0].personen).toBeNull();
    // Als Admin zieht die Seite Rechte und Ablage nach (N3a) – sonst nichts, auch kein Stand (Personen nicht gelesen).
    expect(
      falsch.aufrufe.filter(
        (a) => !a.pfad.startsWith('/permissions/') && !a.pfad.endsWith('/customdatacategories'),
      ),
    ).toEqual([]);
  });

  it('eine Art, die nicht deine ist (kein Admin, keine Leitung), wird nicht angefasst', async () => {
    welt();
    falsch.global = { churchcore: { 'view birthdays': true }, churchdb: { 'view alldata': true } };
    const s = await nachweiseSeiteLaden();
    expect(s.arten).toEqual([]);
    expect(falsch.aufrufe).toEqual([]);
  });
});

describe('Stand für die Leitungen beim Öffnen der Seite (N3a)', () => {
  const OHNE_ADMIN = { churchcore: { 'view birthdays': true } };
  /** Paula (10) gültig, Rita (11) Rücksprache mit Datum, Otto (12) angefordert. */
  function welt() {
    const g = art();
    dabei(g.id, 10, 'Paula Messnull');
    falsch.angabenSetzen(g.id, { person: 10, eingesehen: plusTage(HEUTE, -3) });
    falsch.angabenSetzen(g.id, { person: 10, ausgestellt: AUSGESTELLT });
    dabei(g.id, 11, 'Rita Messvier');
    falsch.angabenSetzen(g.id, { person: 11, eingesehen: plusTage(HEUTE, -3) });
    falsch.angabenSetzen(g.id, { person: 11, ausgestellt: AUSGESTELLT });
    falsch.angabenSetzen(g.id, { person: 11, ergebnis: 'eintrag' });
    dabei(g.id, 12, 'Otto Messnull');
    falsch.aufgabeSetzen(g.id, { personId: 12, createdDate: `${HEUTE}T10:00:00Z` });
    return g;
  }
  /** Die Kategorie „Nachweis-Stand“ ist da (neben den Kategorien der Angaben, die `art()` angelegt hat). */
  const kategorieDa = () => {
    falsch.basis.kategorien.push({ id: 900, shorty: NACHWEIS_STAND_KATEGORIE.kuerzel, name: 'x' });
    return 900;
  };
  const stand = (gruppe: number) =>
    falsch.basis.werte.map((w) => standAusWert(w)).find((x) => x?.gruppe === gruppe)?.personen;
  const alsVertrauensperson = (g: { id: number }) => {
    falsch.global = OHNE_ADMIN;
    falsch.mitgliedSetzen(g.id, {
      personId: falsch.ichId,
      groupTypeRoleId: 56,
      title: 'Anna Leitung',
    });
  };

  it('schreibt je Person den Wert aus der einen Regel – Rücksprache als „rot“, nie mit Datum', async () => {
    const g = welt();
    kategorieDa();
    const s = await nachweiseSeiteLaden();
    const soll = new Map(
      s.arten[0].personen!.map((p) => [
        p.personId,
        standFuerLeitung(personStand(p, E, HEUTE).stand),
      ]),
    );
    expect(stand(g.id)).toEqual(soll);
    expect(stand(g.id)!.get(10)).toBe(BIS);
    expect(stand(g.id)!.get(11)).toBe('rot');
    expect(stand(g.id)!.get(12)).toBe('offen');
    // Nichts aus den Gruppenfeldern außer dem Tag: kein Ergebnis, kein Ausstellungsdatum.
    const standText = falsch.basis.werte.find((w) => standAusWert(w))!.value;
    expect(standText).not.toContain(AUSGESTELLT);
    expect(standText).not.toContain('eintrag');
  });

  it('wer ausgetreten ist, fällt beim nächsten Öffnen weg', async () => {
    const g = welt();
    kategorieDa();
    await nachweiseSeiteLaden();
    falsch.mitglieder.set(
      g.id,
      falsch.mitglieder.get(g.id)!.filter((m) => m.personId !== 12),
    );
    await nachweiseSeiteLaden();
    expect([...stand(g.id)!.keys()].sort()).toEqual([10, 11]);
    expect(falsch.basis.werte.filter((w) => standAusWert(w))).toHaveLength(1);
  });

  /** Alles, was die Einrichtung setzt, steht schon da. */
  const rechteDa = () => {
    const n = datenRechteNummernAus(falsch.basis.definitionen, 'anmeldungen')!;
    falsch.basis.rechte.set(56, [
      ...NACHWEIS_LEITER_RECHTE.map(({ authId, dataId }) => ({ authId, dataId })),
      { authId: n.modulSehen, dataId: null },
    ]);
    falsch.basis.rechte.set(
      53,
      NACHWEIS_TEILNEHMER_RECHTE.map(({ authId, dataId }) => ({ authId, dataId })),
    );
  };
  const eingerichtet = () =>
    reihe().filter((x) => x.includes('/permissions') || x.endsWith('/customdatacategories'));

  it('Admin öffnet, Rechte und Ablage fehlen: Es wird nichts eingerichtet, die Seite sagt es', async () => {
    welt();
    const vorher = structuredClone([...falsch.basis.rechte]);
    const s = await nachweiseSeiteLaden();
    expect(s.luecke).toBe(true);
    expect(s.arten[0].personen).toHaveLength(3);
    expect(eingerichtet()).toEqual([]);
    expect([...falsch.basis.rechte]).toEqual(vorher);
  });

  it('Lücke: ein fehlendes Recht allein genügt, eine fehlende Ablage allein auch; steht alles, ist keine da', async () => {
    const g = welt();
    rechteDa();
    expect((await nachweiseSeiteLaden()).luecke).toBe(true);
    kategorieDa();
    expect((await nachweiseSeiteLaden()).luecke).toBeUndefined();
    const alle = falsch.basis.rechte.get(56)!;
    falsch.basis.rechte.set(
      56,
      alle.filter((r) => r.authId !== 10118),
    );
    expect((await nachweiseSeiteLaden()).luecke).toBe(true);
    // Bewusst entzogen ist keine Lücke, die sich beheben ließe.
    falsch.basis.rechte.set(
      56,
      alle.map((r) => (r.authId === 10118 ? { ...r, type: 'revoke' } : r)),
    );
    expect((await nachweiseSeiteLaden()).luecke).toBeUndefined();
    falsch.basis.rechte.set(56, alle);
    falsch.basis.kategorien = falsch.basis.kategorien.filter(
      (k) => k.shorty !== nachweisAngabenKuerzel(g.id),
    );
    expect((await nachweiseSeiteLaden()).luecke).toBe(true);
  });

  it('Vertrauensperson (kein Admin): schreibt den Stand, fasst keine Rechte und keine Kategorie an', async () => {
    const g = welt();
    alsVertrauensperson(g);
    kategorieDa();
    await nachweiseSeiteLaden();
    expect(stand(g.id)?.get(10)).toBe(BIS);
    expect(
      reihe().filter((x) => x.includes('/permissions') || x.endsWith('/customdatacategories')),
    ).toEqual([]);
  });

  it('Vertrauensperson ohne sichtbare Kategorie: nichts geschrieben, kein Anlegen, die Seite lädt', async () => {
    const g = welt();
    alsVertrauensperson(g);
    const s = await nachweiseSeiteLaden();
    expect(s.arten).toHaveLength(1);
    expect(falsch.aufrufe.filter((a) => a.pfad.includes('/custommodules'))).toEqual([]);
  });

  it('Werte gerade nicht lesbar (503): die Seite lädt, nichts geschrieben, nichts gelöscht', async () => {
    const g = welt();
    alsVertrauensperson(g);
    kategorieDa();
    const alt = { id: 1, dataCategoryId: 900, value: 'alt' };
    falsch.basis.werte.push(alt);
    falsch.basis.werteLesenScheitert = 503;
    falsch.basis.werteLesenScheitertKategorie = 900;
    const s = await nachweiseSeiteLaden();
    expect(s.arten[0].personen).toHaveLength(3);
    expect(falsch.aufrufe.filter((a) => a.pfad.includes('/customdatavalues'))).toEqual([]);
    expect(falsch.basis.werte).toContainEqual(alt);
  });

  it('Angaben gerade nicht lesbar (503): die Seite wirft – nie „keine Angaben“; der Stand wird nicht überschrieben', async () => {
    const g = welt();
    alsVertrauensperson(g);
    kategorieDa();
    falsch.angabenLesenScheitert = 503;
    await expect(nachweiseSeiteLaden()).rejects.toMatchObject({ status: 503 });
    expect(falsch.aufrufe.filter((a) => a.pfad.includes('/customdatavalues'))).toEqual([]);
  });

  it('Kategorie der Angaben nicht zu sehen (fehlt noch / kein Recht): Personen null – der Stand bleibt unberührt, kein „alle offen“', async () => {
    const g = welt();
    falsch.basis.kategorien = falsch.basis.kategorien.filter(
      (k) => k.shorty !== nachweisAngabenKuerzel(g.id),
    );
    alsVertrauensperson(g);
    const stand0 = kategorieDa();
    falsch.basis.werte.push({ id: 1, dataCategoryId: stand0, value: 'alt' });
    const s = await nachweiseSeiteLaden();
    expect(s.arten[0].personen).toBeNull();
    expect(falsch.aufrufe.filter((a) => a.pfad.includes('/customdatavalues'))).toEqual([]);
  });

  it('eine Art ohne gültige Einstellungen bekommt keinen Stand', async () => {
    const g = falsch.gruppeAnlegen('Nachweis: Halb');
    dabei(g.id, 10);
    await nachweiseSeiteLaden();
    expect(stand(g.id)).toBeUndefined();
    expect(falsch.basis.werte).toEqual([]);
  });
});
