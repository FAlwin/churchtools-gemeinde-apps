import { describe, expect, it } from 'vitest';
import { FASSUNGEN } from '@shared/propresenter/buehne';
import {
  buehneAusAdresse,
  buehnenAdresse,
  SCHLUESSEL_PLATZHALTER,
  type BuehnenEinstellung,
} from './reiter';

const VORGABE = { aufbau: 'jetzt', erledigt: 'grau', infos: 'alle', schwarz: false } as const;
const BASIS = 'https://ecg.church.tools';

describe('buehneAusAdresse', () => {
  it('liest Schlüssel und Ansicht', () => {
    expect(buehneAusAdresse('#/buehne?login_token=abc%2B1&ansicht=klein')).toEqual({
      schluessel: 'abc+1',
      ansicht: 'klein',
      zustaende: false,
      ...VORGABE,
    });
  });
  it('ohne Anhang: ohne Schlüssel, Fassung nach Größe', () => {
    expect(buehneAusAdresse('#/buehne')).toEqual({
      schluessel: null,
      ansicht: null,
      zustaende: false,
      ...VORGABE,
    });
  });
  it('die Galerie beim Entwickeln', () => {
    expect(buehneAusAdresse('#/buehne?zustaende')?.zustaende).toBe(true);
  });
  it('andere Adressen sind keine Bühne', () => {
    for (const h of ['', '#/start', '#/buehnex', '#/termin/3/live', '#/buehne/1'])
      expect(buehneAusAdresse(h), h).toBeNull();
  });

  it('liest Aufbau, Erledigte und Infos des Ablaufs', () => {
    expect(
      buehneAusAdresse('#/buehne?ansicht=ablauf&aufbau=liste&erledigt=weg&infos=6,5'),
    ).toMatchObject({ ansicht: 'ablauf', aufbau: 'liste', erledigt: 'weg', infos: [5, 6] });
    expect(buehneAusAdresse('#/buehne?infos=keine')?.infos).toBe('keine');
    expect(buehneAusAdresse('#/buehne?infos=alle')?.infos).toBe('alle');
  });

  it('unbekannte Werte gelten wie keine Angabe', () => {
    const a = buehneAusAdresse('#/buehne?aufbau=quer&erledigt=gelb&infos=technik');
    expect(a).toMatchObject(VORGABE);
    // Eine halb kaputte Liste nimmt nicht still Gruppen weg.
    expect(buehneAusAdresse('#/buehne?infos=5,x')?.infos).toBe('alle');
    expect(buehneAusAdresse('#/buehne?infos=')?.infos).toBe('alle');
    expect(buehneAusAdresse('#/buehne?infos=0')?.infos).toBe('alle');
  });
});

describe('buehnenAdresse – bauen und wieder lesen', () => {
  const ANSICHTEN = [null, ...FASSUNGEN] as const;
  const AUFBAUTEN = ['jetzt', 'liste'] as const;
  const ERLEDIGT = ['grau', 'weg'] as const;
  const INFOS = ['alle', 'keine', [5], [5, 6, 12]] as const;

  it('hin und zurück gleich – für alle Kombinationen', () => {
    for (const ansicht of ANSICHTEN)
      for (const aufbau of AUFBAUTEN)
        for (const erledigt of ERLEDIGT)
          for (const infos of INFOS)
            for (const schwarz of [false, true]) {
              const e: BuehnenEinstellung = { ansicht, aufbau, erledigt, infos, schwarz };
              const adresse = buehnenAdresse(BASIS, e, 'dienstplaner');
              const gelesen = buehneAusAdresse(adresse.slice(adresse.indexOf('#')));
              expect(gelesen?.ansicht, adresse).toBe(ansicht);
              expect(gelesen?.schwarz, adresse).toBe(schwarz);
              // Aufbau, Erledigte und Infos gibt es nur bei „ablauf“ – sonst bleibt die Vorgabe.
              const { schwarz: _s, ...ohneHintergrund } = VORGABE;
              expect(gelesen, adresse).toMatchObject(
                ansicht === 'ablauf' ? { aufbau, erledigt, infos } : ohneHintergrund,
              );
            }
  });

  it('ohne eingefügten Schlüssel steht der Platzhalter – zweimal', () => {
    const a = buehnenAdresse(BASIS, { ansicht: 'ablauf', ...VORGABE }, 'dienstplaner');
    expect(a.split(`login_token=${SCHLUESSEL_PLATZHALTER}`)).toHaveLength(3);
    expect(a.match(/login_token=([^&#]*)/g)).toEqual([
      `login_token=${SCHLUESSEL_PLATZHALTER}`,
      `login_token=${SCHLUESSEL_PLATZHALTER}`,
    ]);
    expect(SCHLUESSEL_PLATZHALTER).toBe('HIER');
  });

  it('ein eingefügter Schlüssel steht zweimal darin, kodiert; leer oder nur Leerzeichen = Platzhalter', () => {
    const a = buehnenAdresse(BASIS, { ansicht: null, ...VORGABE }, 'dienstplaner', ' a&b#c ');
    expect(a).toBe(
      'https://ecg.church.tools/ccm/dienstplaner/?login_token=a%26b%23c#/buehne?login_token=a%26b%23c',
    );
    expect(buehneAusAdresse(a.slice(a.indexOf('#')))?.schluessel).toBe('a&b#c');
    expect(buehnenAdresse(BASIS, { ansicht: null, ...VORGABE }, 'dienstplaner', '   ')).toContain(
      'login_token=HIER#',
    );
  });

  it('kurze Adresse: Vorgaben fehlen, automatisch hat kein „ansicht“', () => {
    expect(buehnenAdresse(BASIS, { ansicht: null, ...VORGABE }, 'dienstplaner')).toBe(
      'https://ecg.church.tools/ccm/dienstplaner/?login_token=HIER#/buehne?login_token=HIER',
    );
    expect(buehnenAdresse(BASIS, { ansicht: 'ablauf', ...VORGABE }, 'dienstplaner')).toBe(
      'https://ecg.church.tools/ccm/dienstplaner/?login_token=HIER#/buehne?login_token=HIER&ansicht=ablauf',
    );
  });

  it('die volle Adresse des Ablaufs, Schrägstrich der Basis stört nicht', () => {
    expect(
      buehnenAdresse(
        `${BASIS}/`,
        { ansicht: 'ablauf', aufbau: 'liste', erledigt: 'weg', infos: [6, 5], schwarz: false },
        'dienstplaner',
      ),
    ).toBe(
      'https://ecg.church.tools/ccm/dienstplaner/?login_token=HIER#/buehne?login_token=HIER&ansicht=ablauf&aufbau=liste&erledigt=weg&infos=5,6',
    );
  });

  it('Hintergrund: ohne Angabe durchsichtig (ProPresenter), „schwarz“ für Bildschirme mit Browser', () => {
    expect(buehneAusAdresse('#/buehne?login_token=x')?.schwarz).toBe(false);
    expect(buehneAusAdresse('#/buehne?hintergrund=schwarz')?.schwarz).toBe(true);
    expect(buehneAusAdresse('#/buehne?hintergrund=weiss')?.schwarz).toBe(false);
    expect(
      buehnenAdresse(BASIS, { ansicht: 'zeit', ...VORGABE, schwarz: true }, 'dienstplaner'),
    ).toBe(
      'https://ecg.church.tools/ccm/dienstplaner/?login_token=HIER#/buehne?login_token=HIER&ansicht=zeit&hintergrund=schwarz',
    );
  });

  it('Einstellungen des Ablaufs stehen bei anderen Fassungen nicht in der Adresse', () => {
    expect(
      buehnenAdresse(
        BASIS,
        { ansicht: 'voll', aufbau: 'liste', erledigt: 'weg', infos: 'keine', schwarz: false },
        'dienstplaner',
      ),
    ).not.toMatch(/aufbau|erledigt|infos/);
  });
});
