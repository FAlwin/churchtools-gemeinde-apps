import { beforeEach, describe, expect, it, vi } from 'vitest';
import { STANDARD_BEZAHLUNG } from '@shared/anmeldung/bezahlung';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import * as E from './einrichten';
import { schlussPruefen, speichereBezahlung } from './bezahlungSpeichern';

vi.mock('./einrichten', () => ({
  aendereEinstellungen: vi.fn(),
  anmeldungVon: vi.fn(),
  einstellungenVon: vi.fn(),
}));
const m = vi.mocked(E);

const schluss = (bis: string | null) =>
  m.anmeldungVon.mockResolvedValue({ ab: null, bis, maxPlaetze: null, warteliste: false });
const mitDatum = { ...STANDARD_BEZAHLUNG, fristTage: 14, fristAm: '2027-05-01' };

beforeEach(() => vi.clearAllMocks());

describe('Bezahlung speichern mit festem Zahlungsziel', () => {
  it('passt es zum Anmeldeschluss: gespeichert mit 0 Tagen (ältere Formulare nennen dann keine falsche Frist)', async () => {
    schluss('2027-05-01T21:59:00Z');
    await speichereBezahlung(91, mitDatum);
    const aendern = m.aendereEinstellungen.mock.calls[0][1];
    expect(aendern(neueEinstellungen('einfach')).bezahlung).toMatchObject({
      fristAm: '2027-05-01',
      fristTage: 0,
    });
  });

  it('gegen den frisch gelesenen Anmeldeschluss: später oder weg → 422, nichts geschrieben', async () => {
    schluss('2027-05-10T21:59:00Z');
    await expect(speichereBezahlung(91, mitDatum)).rejects.toMatchObject({
      status: 422,
      message: expect.stringMatching(/vor dem Anmeldeschluss/) as string,
    });
    schluss(null);
    await expect(speichereBezahlung(91, mitDatum)).rejects.toMatchObject({ status: 422 });
    await expect(speichereBezahlung(91, { ...mitDatum, fristAm: '' })).rejects.toMatchObject({
      message: expect.stringMatching(/Datum für das Zahlungsziel/) as string,
    });
    expect(m.aendereEinstellungen).not.toHaveBeenCalled();
  });

  it('in Tagen: der Anmeldeschluss wird gar nicht gelesen, kein Datum in den Einstellungen', async () => {
    await speichereBezahlung(91, STANDARD_BEZAHLUNG);
    expect(m.anmeldungVon).not.toHaveBeenCalled();
    const aendern = m.aendereEinstellungen.mock.calls[0][1];
    expect('fristAm' in aendern(neueEinstellungen('einfach')).bezahlung).toBe(false);
  });
});

describe('Anmeldeschluss ändern', () => {
  it('später als das Zahlungsziel oder gelöscht → 422; am selben Tag oder ohne festes Datum → geht', async () => {
    const e = neueEinstellungen('einfach');
    m.einstellungenVon.mockResolvedValue({ ...e, bezahlung: { ...mitDatum, fristTage: 0 } });
    await expect(schlussPruefen(91, '2027-05-02T21:59:00Z')).rejects.toMatchObject({ status: 422 });
    await expect(schlussPruefen(91, null)).rejects.toMatchObject({ status: 422 });
    await expect(schlussPruefen(91, '2027-05-01T21:59:00Z')).resolves.toBeUndefined();
    m.einstellungenVon.mockResolvedValue(e);
    await expect(schlussPruefen(91, null)).resolves.toBeUndefined();
  });
});
