// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Unklar } from '@ui/ct/fehler';
import { anmeldungenAus, mitgliederstandAus, type PersonDaten } from '@shared/anmeldung/liste';
import {
  EINLADEN_KONTAKT_FEHLT,
  EINLADEN_UNKLAR,
  einladenAlterUnbekannt,
} from '@shared/anmeldung/zugang';
import type { EinladungStatus } from '@shared/anmeldung/zugangStatus';
import { FELDER, HEUTE, STICHTAG, e, mitglieder } from '@shared/anmeldung/liste.testdaten';
import { AnmeldungAnsehen } from './AnmeldungAnsehen';
import * as Z from './zugangEinladen';

vi.mock('./zugangEinladen', () => ({ zugangEinladen: vi.fn() }));
const einladen = vi.mocked(Z.zugangEinladen);

/**
 * **„Zu ChurchTools einladen“ im Fenster einer Anmeldung** (L5): Etikett je Person, ⋯-Menü nur mit dem Recht, die
 * Rückfrage, der Kontakt statt des Kindes, der Hinweis ohne Kontakt, die Meldung nach dem Schicken und der Fehler.
 * Die Anmeldung entsteht aus dem, was das Formular schreibt (`liste.testdaten.ts`), nicht aus Handgeschriebenem.
 */
const person = (
  name: string,
  geburtstag: string | null,
  einladung: EinladungStatus,
): PersonDaten => ({
  name,
  email: `${name.toLowerCase()}@beispiel.test`,
  geburtstag,
  adresse: null,
  einladung,
});

function fenster(
  wer: 'einzeln' | 'familie' | 'kinder',
  personen: [PersonDaten, PersonDaten],
  moechte: Set<number>,
  mehr: { darfEinladen?: boolean; onGemeldet?: () => void } = {},
) {
  const x = { ...e(), wer, einladungGruppe: 899 };
  const stand = mitgliederstandAus(
    mitglieder('AAAAAA', [true, true], 10),
    [],
    FELDER,
    new Set([35]),
    new Map([
      [10, personen[0]],
      [11, personen[1]],
    ]),
    moechte,
  );
  const [a] = anmeldungenAus(x, stand, STICHTAG);
  const onGemeldet = mehr.onGemeldet ?? vi.fn();
  render(
    <AnmeldungAnsehen
      x={a}
      e={x}
      kostet={false}
      onClose={vi.fn()}
      id={7}
      veranstaltung="Lobpreisfreizeit"
      zahlarten={[]}
      heute={HEUTE}
      darf
      lage={{ belegt: 2, max: null, wartende: [] }}
      start={null}
      meldung={null}
      onGemeldet={onGemeldet}
      onRueckgaengig={vi.fn()}
      darfEinladen={mehr.darfEinladen ?? true}
    />,
  );
  return { onGemeldet };
}

const ERW = '1985-03-03';
const KIND = '2019-02-02';
const menueOeffnen = (name: RegExp) => fireEvent.click(screen.getByRole('button', { name }));

beforeEach(() => {
  einladen.mockReset();
});

describe('Zugang im Fenster einer Anmeldung (L5)', () => {
  it('Etikett je Person in den vier Zuständen – „kein Zugang“ nur, wo die Gemeinde eine Einladungsgruppe hat', () => {
    fenster(
      'einzeln',
      [person('Jonas', ERW, 'accepted'), person('Lena', ERW, 'not_invited')],
      new Set([11]),
    );
    expect(screen.getByText('hat Zugang')).toBeTruthy();
    expect(screen.getByText('möchte Zugang')).toBeTruthy();
  });

  it('ohne das Recht gibt es keinen Menüpunkt – am Etikett ändert das nichts', () => {
    fenster(
      'einzeln',
      [person('Jonas', ERW, 'not_invited'), person('Lena', ERW, 'pending')],
      new Set(),
      { darfEinladen: false },
    );
    expect(screen.queryByRole('button', { name: /Mehr/ })).toBeNull();
    expect(screen.getByText('eingeladen')).toBeTruthy();
    expect(screen.getByText('kein Zugang')).toBeTruthy();
  });

  it('mit dem Recht: ⋯ an der Person, Rückfrage mit Name und Adresse, „Einladung schicken“, Meldung', async () => {
    einladen.mockResolvedValue({ status: 'pending', nochmal: false, email: 'jonas@beispiel.test' });
    const { onGemeldet } = fenster(
      'einzeln',
      [person('Jonas', ERW, 'not_invited'), person('Lena', ERW, 'accepted')],
      new Set(),
    );
    // Lena hat schon einen Zugang → nur EIN Menü (Jonas).
    expect(screen.getAllByRole('button', { name: /Mehr/ })).toHaveLength(1);
    menueOeffnen(/Mehr/);
    fireEvent.click(screen.getByRole('menuitem', { name: /Zu ChurchTools einladen/ }));
    expect(screen.getByText(/jonas@beispiel\.test/)).toBeTruthy();
    expect(screen.getByText(/nicht zurückholen/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Einladung schicken' }));
    await waitFor(() => expect(onGemeldet).toHaveBeenCalledTimes(1));
    expect(einladen).toHaveBeenCalledWith(10, 'Jonas Beispiel');
    expect(vi.mocked(onGemeldet).mock.calls[0][0]).toMatchObject({
      aenderung: { text: 'Einladung an Jonas Beispiel geschickt.', rueckgaengig: null },
    });
  });

  it('Alter unbekannt (L6, F3): die Rückfrage warnt – nur dann, mit dem Vornamen der Person', () => {
    fenster(
      'einzeln',
      [person('Jonas', null, 'not_invited'), person('Lena', ERW, 'not_invited')],
      new Set(),
    );
    const menues = screen.getAllByRole('button', { name: /Mehr/ });
    fireEvent.click(menues[0]);
    fireEvent.click(screen.getByRole('menuitem', { name: /Zu ChurchTools einladen/ }));
    expect(screen.getByText(einladenAlterUnbekannt('Jonas'))).toBeTruthy();
    // Der Knopf zum Schicken bleibt – die Leitung entscheidet.
    expect(screen.getByRole('button', { name: 'Einladung schicken' })).toBeTruthy();
  });

  it('Alter bekannt: kein Hinweis zum Alter', () => {
    fenster(
      'einzeln',
      [person('Jonas', ERW, 'not_invited'), person('Lena', ERW, 'accepted')],
      new Set(),
    );
    menueOeffnen(/Mehr/);
    fireEvent.click(screen.getByRole('menuitem', { name: /Zu ChurchTools einladen/ }));
    expect(screen.queryByText(/Alter von .* nicht bekannt/)).toBeNull();
  });

  it('schon eingeladen: „Noch einmal …“, die Rückfrage sagt es, die Meldung auch', async () => {
    einladen.mockResolvedValue({ status: 'pending', nochmal: true, email: 'x' });
    const { onGemeldet } = fenster(
      'einzeln',
      [person('Jonas', ERW, 'pending'), person('Lena', ERW, 'accepted')],
      new Set(),
    );
    menueOeffnen(/Mehr/);
    fireEvent.click(screen.getByRole('menuitem', { name: /Noch einmal zu ChurchTools einladen/ }));
    expect(screen.getByText(/schon eine Einladung bekommen/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Einladung schicken' }));
    await waitFor(() => expect(onGemeldet).toHaveBeenCalled());
    expect(vi.mocked(onGemeldet).mock.calls[0][0]).toMatchObject({
      aenderung: { text: 'Einladung an Jonas Beispiel noch einmal geschickt.' },
    });
  });

  it('ein Kind bei „Weitere Personen“: der Menüpunkt nennt den Kontakt, eingeladen wird der Kontakt', async () => {
    einladen.mockResolvedValue({ status: 'pending', nochmal: false, email: 'x' });
    fenster(
      'familie',
      [person('Jonas', ERW, 'not_invited'), person('Lena', KIND, 'not_invited')],
      new Set(),
    );
    // Zwei Menüs (Kontakt und Kind); das des Kindes ist das zweite.
    menueOeffnen(/Mehr – Lena/);
    fireEvent.click(screen.getByRole('menuitem', { name: /\(Kontakt\) einladen/ }));
    expect(screen.getByText(/ist ein Kind/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Einladung schicken' }));
    await waitFor(() => expect(einladen).toHaveBeenCalledWith(10, 'Jonas Beispiel'));
    // Nie das Kind selbst.
    expect(einladen).not.toHaveBeenCalledWith(11, expect.anything());
  });

  it('„Kinder anmelden“: nur der Hinweis, KEIN Knopf zum Schicken', () => {
    fenster(
      'kinder',
      [person('Jonas', KIND, 'not_invited'), person('Lena', KIND, 'not_invited')],
      new Set(),
    );
    menueOeffnen(/Mehr – Jonas/);
    fireEvent.click(screen.getByRole('menuitem', { name: /Zu ChurchTools einladen/ }));
    expect(screen.getByText(new RegExp(EINLADEN_KONTAKT_FEHLT.slice(0, 40)))).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Einladung schicken' })).toBeNull();
    expect(einladen).not.toHaveBeenCalled();
  });

  it('hat das Ziel schon einen Zugang (Kontakt hat angenommen), gibt es für das Kind nichts anzubieten', () => {
    fenster(
      'familie',
      [person('Jonas', ERW, 'accepted'), person('Lena', KIND, 'not_invited')],
      new Set(),
    );
    expect(screen.queryByRole('button', { name: /Mehr – Lena/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Mehr – Jonas/ })).toBeNull();
  });

  it('unklar (Netz/Server): die Meldung steht im Fenster, nichts wird als eingeladen gemeldet', async () => {
    einladen.mockRejectedValue(new Unklar(EINLADEN_UNKLAR));
    const { onGemeldet } = fenster(
      'einzeln',
      [person('Jonas', ERW, 'not_invited'), person('Lena', ERW, 'accepted')],
      new Set(),
    );
    menueOeffnen(/Mehr/);
    fireEvent.click(screen.getByRole('menuitem', { name: /Zu ChurchTools einladen/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Einladung schicken' }));
    const hinweis = await screen.findByRole('alert');
    expect(within(hinweis).getByText(EINLADEN_UNKLAR)).toBeTruthy();
    expect(onGemeldet).not.toHaveBeenCalled();
  });
});
