// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import * as Personen from '@ui/ct/personen';
import type { Gefunden } from '@ui/ct/personen';
import { plusTage } from '@shared/ct/datum';
import { heuteImKalender } from '@shared/ct/zeit';
import { plusJahre, standText } from '@shared/anmeldung/nachweisStand';
import type { NachweisEinstellungen } from '@shared/anmeldung/nachweise';
import * as Arten from './nachweisArten';
import * as Eintragen from './nachweisPersonEintragen';
import { EingetragenOhneEinsicht, SchonInDerGruppe, mailSatz } from './nachweisPersonEintragen';
import {
  personenMitStand,
  type NachweisArtMitPersonen,
  type NachweisPerson,
} from './nachweisPersonen';
import { NachweisSeite } from './NachweisSeite';

/**
 * „Person eintragen“ (N4) – was die Person sieht und anstößt. Was in ChurchTools geschieht, prüft
 * `nachweisPersonEintragen.test.ts`; hier sind Seite, Suche und Eintragen ersetzt.
 */
vi.mock('./nachweisArten', async (original) => ({
  ...(await original<typeof import('./nachweisArten')>()),
  nachweiseSeiteLaden: vi.fn(),
}));
vi.mock('./nachweisPersonEintragen', async (original) => ({
  ...(await original<typeof import('./nachweisPersonEintragen')>()),
  personZumNachweis: vi.fn(),
}));
vi.mock('@ui/ct/personen', async (original) => ({
  ...(await original<typeof import('@ui/ct/personen')>()),
  personenSuchen: vi.fn(),
}));
const arten = vi.mocked(Arten);
const eintragen = vi.mocked(Eintragen.personZumNachweis);
const suchen = vi.mocked(Personen.personenSuchen);

const HEUTE = heuteImKalender();
const E: NachweisEinstellungen = { gueltigJahre: 3, ab: 'ausstellung', betreff: 'B', text: 'T' };
const TOM: NachweisPerson = {
  personId: 4,
  name: 'Tom Klein',
  eingesehenAm: plusTage(HEUTE, -30),
  ausgestelltAm: plusTage(HEUTE, -40),
  ergebnis: 'ohne',
  aufgabe: null,
  profil: null,
  eingetragenAm: null,
  zuletzt: null,
  behalten: null,
};
const FZ: NachweisArtMitPersonen = {
  id: 61,
  gruppenName: 'Nachweis: Führungszeugnis',
  name: 'Führungszeugnis',
  einstellungen: E,
  vertrauen: [{ personId: 7, name: 'Anna Leitung' }],
  personen: [TOM],
};
const LENA: Gefunden = {
  personId: 20,
  vor: 'Lena',
  nach: 'Probst',
  geburtstag: '1998-03-14',
  email: 'lena@example.org',
  adresse: null,
};
const TOM_GEFUNDEN: Gefunden = { ...LENA, personId: 4, vor: 'Tom', nach: 'Klein' };

const seite = (liste: NachweisArtMitPersonen[] = [FZ], darfEinrichten = false) =>
  arten.nachweiseSeiteLaden.mockResolvedValue({
    grundlage: { typId: 11, rechtFehlt: false, darfEinrichten },
    arten: liste,
  });
const knopf = () => screen.queryByRole('button', { name: 'Führungszeugnis: Person eintragen' });

async function bisZurWahl(gemeldet = vi.fn(), wer: Gefunden = LENA) {
  suchen.mockResolvedValue([wer]);
  seite();
  render(<NachweisSeite onZurueck={() => {}} onGeaendert={gemeldet} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Führungszeugnis: Person eintragen' }));
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: `${wer.vor} ${wer.nach}` } });
  fireEvent.click(screen.getByRole('button', { name: 'Suchen' }));
  fireEvent.click(
    await screen.findByRole('button', { name: new RegExp(`${wer.vor} ${wer.nach}`) }),
  );
  return gemeldet;
}

beforeEach(() => {
  arten.nachweiseSeiteLaden.mockReset();
  eintragen.mockReset();
  suchen.mockReset();
});

describe('Knopf „Person eintragen“', () => {
  it('steht still im Kopf einer fertigen Art, deren Personen man sieht (Vertrauensperson der Art)', async () => {
    seite();
    render(<NachweisSeite onZurueck={() => {}} onGeaendert={() => {}} />);
    await screen.findByText('Führungszeugnis');
    expect(knopf()).toBeTruthy();
    expect(knopf()!.className).toMatch(/still/);
  });

  it('nicht, wenn man die Personen der Art nicht sieht', async () => {
    seite([{ ...FZ, personen: null }], true);
    render(<NachweisSeite onZurueck={() => {}} onGeaendert={() => {}} />);
    await screen.findByText('Führungszeugnis');
    expect(knopf()).toBeNull();
  });

  it('nicht bei einer Art, die nicht fertig eingerichtet ist', async () => {
    seite([{ ...FZ, einstellungen: null }], true);
    render(<NachweisSeite onZurueck={() => {}} onGeaendert={() => {}} />);
    await screen.findByText('Führungszeugnis');
    expect(knopf()).toBeNull();
  });
});

describe('Fenster „Person eintragen“', () => {
  it('Aufforderung schicken: der Mail-Satz steht VOR dem Absenden da, dann eingetragen ohne Einsicht', async () => {
    eintragen.mockResolvedValue({
      personId: 20,
      text: 'Lena Probst ist in „Nachweis: Führungszeugnis“ …',
    });
    const gemeldet = await bisZurWahl();
    fireEvent.click(screen.getByRole('button', { name: /Aufforderung schicken/ }));
    expect(screen.getByText(mailSatz('Lena'))).toBeTruthy();
    expect(eintragen).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Aufforderung schicken' }));
    await waitFor(() => expect(gemeldet).toHaveBeenCalled());
    expect(eintragen).toHaveBeenCalledWith(
      expect.objectContaining({
        art: expect.objectContaining({ id: 61 }),
        typId: 11,
        wer: { art: 'da', personId: 20, name: 'Lena Probst' },
        einsicht: null,
      }),
    );
    expect(gemeldet).toHaveBeenCalledWith({
      text: 'Lena Probst ist in „Nachweis: Führungszeugnis“ …',
      rueckgaengig: null,
    });
    // Kein „Rückgängig“ (Entscheidung nach M12): die Mail ist raus.
    expect(screen.queryByRole('button', { name: 'Rückgängig' })).toBeNull();
  });

  it('Einsicht gleich festhalten: der Mail-Satz steht im Kasten „Was passiert“, dann mit den Angaben eingetragen', async () => {
    eintragen.mockResolvedValue({ personId: 20, text: 'Einsicht bei Lena Probst festgehalten.' });
    await bisZurWahl();
    fireEvent.click(screen.getByRole('button', { name: /Einsicht gleich festhalten/ }));
    const aus = plusTage(HEUTE, -8);
    fireEvent.change(screen.getByLabelText(/Ausgestellt am/), { target: { value: aus } });
    fireEvent.click(screen.getByLabelText(/Keine Eintragung/));
    const kasten = screen.getByLabelText('Was passiert');
    expect(kasten.textContent).toContain(mailSatz('Lena'));
    // Dieselbe Folge-Regel wie „Einsicht festhalten“: „Einsicht nehmen“ wird erledigt, „Erneut einsehen“ auf Gültig bis.
    expect(kasten.textContent).toContain('„Einsicht nehmen“ wird erledigt');
    expect(kasten.textContent).toContain(plusJahre(aus, 3).split('-').reverse().join('.'));
    fireEvent.click(screen.getByRole('button', { name: 'Eintragen und festhalten' }));
    await waitFor(() => expect(eintragen).toHaveBeenCalled());
    expect(eintragen.mock.calls[0][0].einsicht).toEqual({
      eingesehenAm: HEUTE,
      ausgestelltAm: aus,
      ergebnis: 'ohne',
    });
  });

  it('ohne Ergebnis lässt sich nicht festhalten', async () => {
    await bisZurWahl();
    fireEvent.click(screen.getByRole('button', { name: /Einsicht gleich festhalten/ }));
    expect(screen.getByRole('button', { name: 'Eintragen und festhalten' })).toHaveProperty(
      'disabled',
      true,
    );
  });

  it('schon in der Gruppe: der Treffer ist markiert, ein Klick zeigt den Stand – nichts wird eingetragen', async () => {
    await bisZurWahl(vi.fn(), TOM_GEFUNDEN);
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/Tom Klein ist schon in der Gruppe/)).toBeTruthy();
    // Der Stand aus derselben Regel wie die Seite (`personenMitStand` → `standText`).
    const stand = personenMitStand(FZ, HEUTE)!.find((p) => p.personId === 4)!.stand;
    expect(within(dialog).getByText(standText(stand))).toBeTruthy();
    expect(eintragen).not.toHaveBeenCalled();
  });

  it('meldet ChurchTools „schon drin“ (z. B. als Vertrauensperson), steht der Hinweis da', async () => {
    eintragen.mockRejectedValue(new SchonInDerGruppe(20));
    await bisZurWahl();
    fireEvent.click(screen.getByRole('button', { name: /Aufforderung schicken/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Aufforderung schicken' }));
    expect(await screen.findByText(/Lena Probst ist schon in der Gruppe/)).toBeTruthy();
  });

  it('eingetragen, aber die Einsicht fehlt: Meldung im Fenster, beim Schließen lädt die Seite neu', async () => {
    eintragen.mockRejectedValue(new EingetragenOhneEinsicht('Lena Probst ist eingetragen …'));
    await bisZurWahl();
    fireEvent.click(screen.getByRole('button', { name: /Einsicht gleich festhalten/ }));
    fireEvent.change(screen.getByLabelText(/Ausgestellt am/), {
      target: { value: plusTage(HEUTE, -8) },
    });
    fireEvent.click(screen.getByLabelText(/Keine Eintragung/));
    fireEvent.click(screen.getByRole('button', { name: 'Eintragen und festhalten' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Lena Probst ist eingetragen …');
    const vorher = arten.nachweiseSeiteLaden.mock.calls.length;
    fireEvent.click(screen.getByRole('button', { name: 'Schließen' }));
    await waitFor(() =>
      expect(arten.nachweiseSeiteLaden.mock.calls.length).toBeGreaterThan(vorher),
    );
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('ein anderer Fehler bleibt im Fenster stehen, ohne neu zu laden', async () => {
    eintragen.mockRejectedValue(new Error('kaputt'));
    await bisZurWahl();
    fireEvent.click(screen.getByRole('button', { name: /Aufforderung schicken/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Aufforderung schicken' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('ohne E-Mail-Adresse in ChurchTools: beide Wege gesperrt, nur der Hinweis (E69, M14/M15)', async () => {
    await bisZurWahl(vi.fn(), { ...LENA, email: null });
    expect(screen.getByRole('note').textContent).toBe(
      'Lena Probst hat in ChurchTools keine E-Mail-Adresse. Ohne E-Mail kann ChurchTools keine Aufforderung schicken. E-Mail erst in ChurchTools ergänzen.',
    );
    expect(screen.queryByRole('button', { name: /Aufforderung schicken/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Einsicht gleich festhalten/ })).toBeNull();
    expect(eintragen).not.toHaveBeenCalled();
  });

  it('mit E-Mail-Adresse: beide Wege da, kein Hinweis', async () => {
    await bisZurWahl();
    expect(screen.queryByRole('note')).toBeNull();
    expect(screen.getByRole('button', { name: /Aufforderung schicken/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Einsicht gleich festhalten/ })).toBeTruthy();
  });

  it('neue Person: E-Mail ist Pflicht (dorthin geht die Aufforderung)', async () => {
    suchen.mockResolvedValue([]);
    seite();
    render(<NachweisSeite onZurueck={() => {}} onGeaendert={() => {}} />);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Führungszeugnis: Person eintragen' }),
    );
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Nele Nachtrag' } });
    fireEvent.click(screen.getByRole('button', { name: 'Suchen' }));
    fireEvent.click(await screen.findByRole('button', { name: /neue Person anlegen/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
    expect(screen.getByRole('alert').textContent).toBe('Bitte die E-Mail-Adresse eintragen.');
  });
});
