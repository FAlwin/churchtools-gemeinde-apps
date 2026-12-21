import { describe, expect, it } from 'vitest';
import type { VersionPort } from '../ct/versionierterWert';
import { Fehler } from '../dienstplan/einteilen.testutil';
import { KAT, MODUL, speicher } from '../dienstplan/entwuerfe.testutil';
import {
  EINSTELLUNGEN_KATEGORIE,
  einstellungenLesen,
  einstellungenSpeichern,
} from '../dienstplan/liveEinstellungen';
import {
  ppEinstellungAus,
  ppEinstellungLesen,
  ppEinstellungSpeichern,
  STANDARD_PP_EINSTELLUNG,
} from './einstellung';

const ALEX = { personId: 1, name: 'Alex' };
const modul = () => Promise.resolve(MODUL);

/** Der Speicher der Erweiterung mit der Kategorie „Einstellungen“ (oder ohne). */
function aufbau(mitKategorie = true) {
  const { s, port } = speicher();
  const kategorien = mitKategorie
    ? [{ id: KAT, shorty: EINSTELLUNGEN_KATEGORIE.kuerzel, name: EINSTELLUNGEN_KATEGORIE.name }]
    : [];
  const p: VersionPort = {
    ...port,
    daten: <T>(pfad: string) =>
      pfad === `/custommodules/${MODUL}/customdatacategories`
        ? Promise.resolve(structuredClone(kategorien) as T)
        : port.daten<T>(pfad),
  };
  return { s, p };
}

describe('ppEinstellungAus', () => {
  it('liest { mitschalten }', () => {
    expect(ppEinstellungAus({ mitschalten: false })).toEqual({ mitschalten: false });
  });
  it.each([null, {}, { mitschalten: 'ja' }, []])('%j ist ungültig', (roh) => {
    expect(ppEinstellungAus(roh)).toBeNull();
  });
});

describe('ppEinstellungLesen', () => {
  it('ohne Kategorie und ohne Wert: an (Alwin 11.12.2026)', async () => {
    expect(STANDARD_PP_EINSTELLUNG.mitschalten).toBe(true);
    expect((await ppEinstellungLesen(aufbau(false).p, modul)).inhalt.mitschalten).toBe(true);
    expect(await ppEinstellungLesen(aufbau().p, modul)).toMatchObject({
      inhalt: { mitschalten: true },
      gespeichert: null,
      fehler: null,
    });
  });

  it('ein Lesefehler ist ein eigenes Ergebnis – nicht „kein Wert“', async () => {
    const { s, p } = aufbau();
    s.lesenWirft = new Fehler(503);
    expect(await ppEinstellungLesen(p, modul)).toMatchObject({
      fehler: 'voruebergehend',
      gespeichert: null,
    });
  });

  it('gespeichert „aus“ wird gelesen – und bleibt, wenn die Betriebsart gespeichert wird', async () => {
    const { p } = aufbau();
    const r = await ppEinstellungSpeichern(p, modul, { mitschalten: false }, ALEX, null);
    expect(r.ok).toBe(true);
    // Ein Dienstplaner bis v2.5.0 speichert nur die Betriebsart – das eigene Dokument bleibt davon unberührt.
    expect(
      (
        await einstellungenSpeichern(
          p,
          modul,
          { betriebsart: 'klicken', leitungSteuert: true },
          ALEX,
          null,
        )
      ).ok,
    ).toBe(true);
    expect((await ppEinstellungLesen(p, modul)).inhalt.mitschalten).toBe(false);
    expect((await einstellungenLesen(p, modul)).betriebsart).toBe('klicken');
  });

  it('ein Wert in fremder Form: Standard „an“, als unlesbar markiert', async () => {
    const { s, p } = aufbau();
    s.werte.push({
      id: 1,
      dataCategoryId: KAT,
      value: JSON.stringify({
        art: 'dienstplaner-propresenter',
        fassung: 1,
        version: 1,
        zeit: 'z',
        von: ALEX,
        inhalt: { mitschalten: 'nein' },
      }),
    });
    expect(await ppEinstellungLesen(p, modul)).toMatchObject({
      inhalt: { mitschalten: true },
      unlesbar: true,
    });
  });

  it('Speichern mit veralteter Version überschreibt nichts', async () => {
    const { p } = aufbau();
    await ppEinstellungSpeichern(p, modul, { mitschalten: false }, ALEX, null);
    const r = await ppEinstellungSpeichern(p, modul, { mitschalten: true }, ALEX, null);
    expect(r).toMatchObject({ ok: false, grund: 'konflikt' });
    expect((await ppEinstellungLesen(p, modul)).inhalt.mitschalten).toBe(false);
  });
});
