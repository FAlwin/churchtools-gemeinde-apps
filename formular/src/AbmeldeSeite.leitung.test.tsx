// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { AbmeldeDaten } from '@shared/anmeldung/oeffentlich';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import { AbmeldeSeite } from './AbmeldeSeite';
import { absagen } from './senden';

vi.mock('./senden', () => ({ absagen: vi.fn() }));
vi.mock('./laden', async (original) => ({
  ...(await original<typeof import('./laden')>()),
  ladeAbmeldung: vi.fn(async () => ({
    abmeldung: {
      veranstaltung: 'Kinderbibeltag',
      anmelder: 'Erna Muster',
      nachname: 'Muster',
      mail: 'erna@beispiel.test',
      personen: [
        { id: 84, name: 'Kalle Muster' },
        { id: 90, name: 'Leo Leitung' },
      ],
    } satisfies AbmeldeDaten,
    veranstaltung: {
      name: 'Kinderbibeltag',
      einstellungen: { ...neueEinstellungen('einfach'), leitung: [90] },
    } as never,
    gemeinde: 'Gemeinde Test',
  })),
}));

afterEach(cleanup);

describe('„Deine Anmeldung“ reicht die Leitung an die Absage weiter (R2-1)', () => {
  it('absagen bekommt die Einstellungen der Veranstaltung – nur so greift die zweite Sicherung', async () => {
    vi.mocked(absagen).mockResolvedValue({
      veranstaltung: '',
      anmelder: '',
      nachname: '',
      mail: '',
      personen: [],
    });
    const ort = { instanz: 'test.church.tools', gruppeId: 66, token: 'abc' };
    render(<AbmeldeSeite ort={ort} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Absagen' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ja, absagen' }));
    await screen.findByText(/– abgesagt/);
    expect(vi.mocked(absagen)).toHaveBeenCalledWith(
      ort,
      84,
      expect.objectContaining({ leitung: [90] }),
    );
  });
});
