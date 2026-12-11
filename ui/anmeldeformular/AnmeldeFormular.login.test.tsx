// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import { mitKasten } from '@shared/anmeldung/teilnehmende';
import { personenNamen, kontaktVon, type Abgeschickt } from '@shared/anmeldung/senden';
import { setzeGeburtsdatum, type OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import { AnmeldeFormular } from './AnmeldeFormular';
import { loginAntworten, loginVersteckt, type LoginModus } from './daten';
import type { Abschicken } from './useAbsenden';

/**
 * Das Formular im Login-Modus (Paket L, L2): Die Personen stehen fest, der Kontakt kommt aus dem Profil. Geprüft gegen
 * die Erzeuger (`personenNamen`, `kontaktVon`), nicht gegen Literale. Das öffentliche Formular ohne `login` bleibt
 * unberührt – das beweisen die unveränderten Tests in `AnmeldeFormular.test.tsx`.
 */
afterEach(cleanup);

const HEUTE = '2026-12-11';

function einstellungen(wer: 'familie' | 'einzeln' = 'familie'): OeffentlicheEinstellungen {
  const e = mitKasten(neueEinstellungen('einfach'), wer === 'familie' ? 'weitere' : null);
  e.termin = { beginn: '2027-01-20T10:00', ende: null, ort: 'Saal', terminId: null };
  return e;
}

const LOGIN = (o: Partial<LoginModus> = {}): LoginModus => ({
  personen: [
    { vor: 'Anna', nach: 'Muster' },
    { vor: 'Ben', nach: 'Muster' },
  ],
  kontakt: { vor: 'Anna', nach: 'Muster', mail: 'anna@beispiel.test' },
  weitereLink: 'https://anmeldung.example/#test.church.tools/12',
  ...o,
});

function zeigen(
  e: OeffentlicheEinstellungen,
  login: LoginModus | undefined,
  onAbsenden?: Abschicken,
) {
  return render(
    <AnmeldeFormular
      ansicht={{
        basis: 'https://test.church.tools',
        name: 'Kindertag',
        gemeinde: 'ECG',
        einstellungen: e,
      }}
      heute={HEUTE}
      login={login}
      onAbsenden={onAbsenden}
    />,
  );
}

const feld = (id: string) => document.getElementById(id);

describe('Anmeldeformular im Login', () => {
  it('keine Namensfelder, kein Kontakt-Name und keine Kontakt-Mail, kein „Person hinzufügen“ oder „Entfernen“', () => {
    zeigen(einstellungen(), LOGIN());
    expect(feld('af-anmeldung.name-vor')).toBeNull();
    expect(feld('af-anmeldung.mail')).toBeNull();
    expect(feld('af-personen.0.pname-vor')).toBeNull();
    expect(feld('af-personen.1.pname-vor')).toBeNull();
    expect(screen.queryByRole('button', { name: /Weitere Person|Weiteres Kind/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Entfernen' })).toBeNull();
    // Die Personen heißen wie in ChurchTools.
    expect(screen.getByText('Anna Muster')).toBeTruthy();
    expect(screen.getByText('Ben Muster')).toBeTruthy();
  });

  it('statt „Weitere Person“ der Hinweis mit dem Anmelde-Link der Veranstaltung', () => {
    zeigen(einstellungen(), LOGIN());
    const link = screen.getByRole('link', { name: 'Anmelde-Link' });
    expect(link.getAttribute('href')).toBe('https://anmeldung.example/#test.church.tools/12');
    expect(screen.getByText(/Jemand fehlt\?/).textContent).toContain(
      'lassen sich weitere Personen anmelden',
    );
  });

  it('ohne bekannte Adresse: derselbe Hinweis, aber kein Link', () => {
    zeigen(einstellungen(), LOGIN({ weitereLink: null }));
    expect(screen.queryByRole('link', { name: 'Anmelde-Link' })).toBeNull();
    expect(screen.getByText(/Jemand fehlt\?/)).toBeTruthy();
  });

  it('ohne Login ist es das alte Formular: Namensfelder, Kontaktfelder, „Weitere Person“', () => {
    zeigen(einstellungen(), undefined);
    expect(feld('af-anmeldung.name-vor')).not.toBeNull();
    expect(feld('af-anmeldung.mail')).not.toBeNull();
    expect(screen.getByRole('button', { name: /Weitere Person/ })).toBeTruthy();
    expect(screen.queryByText(/Jemand fehlt\?/)).toBeNull();
  });

  it('das Profil hat keine Mail: das Feld bleibt stehen (sonst eine Sackgasse mit unsichtbarem Pflichtfeld)', () => {
    zeigen(einstellungen(), LOGIN({ kontakt: { vor: 'Anna', nach: 'Muster', mail: '' } }));
    expect(feld('af-anmeldung.mail')).not.toBeNull();
    expect(feld('af-anmeldung.name-vor')).toBeNull();
  });

  it('nur Ben angehakt: das Ergebnis nennt Ben (nicht den Kontakt „Anna“), Kontakt aus dem Profil, sofort abschicken geht', async () => {
    const e = einstellungen();
    const login = LOGIN({ personen: [{ vor: 'Ben', nach: 'Muster' }] });
    const onAbsenden = vi.fn(
      (): Promise<Abgeschickt> =>
        Promise.resolve({
          personen: [{ index: 0, name: 'Ben Muster', ergebnis: 'angemeldet' }],
          mail: 'anna@beispiel.test',
        }),
    );
    zeigen(e, login, onAbsenden);
    fireEvent.click(screen.getByRole('checkbox', { name: /einverstanden/ }));
    // Ohne Wartezeit: Der Spam-Schutz (Mindest-Ausfüllzeit) gilt im Login nicht.
    fireEvent.click(screen.getByRole('button', { name: 'Verbindlich anmelden' }));
    await waitFor(() => expect(onAbsenden).toHaveBeenCalledTimes(1));
    const a = (
      onAbsenden.mock.calls[0] as unknown as [{ antworten: ReturnType<typeof loginAntworten> }]
    )[0].antworten;
    expect(personenNamen(e, a)).toEqual(['Ben Muster']);
    expect(kontaktVon(e, a)).toEqual({ vor: 'Anna', nach: 'Muster', mail: 'anna@beispiel.test' });
    // Die Antworten sind genau die, die `loginAntworten` aus den Angaben baut.
    expect(a.personen).toEqual(loginAntworten(e, login).personen);
    expect(await screen.findByText('Danke für die Anmeldung!')).toBeTruthy();
  });

  it('„einzeln“: dieselbe Regel – eine Person, ohne Namensfeld', () => {
    zeigen(einstellungen('einzeln'), LOGIN({ personen: [{ vor: 'Ben', nach: 'Muster' }] }));
    expect(feld('af-personen.0.pname-vor')).toBeNull();
    expect(feld('af-anmeldung.name-vor')).toBeNull();
    expect(screen.getByText('Ben Muster')).toBeTruthy();
  });
});

describe('Geburtsdatum vorbelegen (L2b)', () => {
  const mitGeburt = () => {
    const e = einstellungen();
    e.formular = setzeGeburtsdatum(e.formular, true);
    return e;
  };

  it('loginAntworten: wer ein Datum hat, bekommt es als Antwort `birth`; wer keins hat, bleibt leer', () => {
    const a = loginAntworten(
      mitGeburt(),
      LOGIN({
        personen: [
          { vor: 'Anna', nach: 'Muster', geburt: '1985-03-14' },
          { vor: 'Ben', nach: 'Muster' },
        ],
      }),
    );
    expect(a.personen[0].birth).toBe('1985-03-14');
    expect('birth' in a.personen[1]).toBe(false);
  });

  it('ohne Geburtsdatum-Feld im Formular wird nichts vorbelegt', () => {
    const e = einstellungen();
    e.formular = setzeGeburtsdatum(e.formular, false);
    const a = loginAntworten(
      e,
      LOGIN({ personen: [{ vor: 'Anna', nach: 'Muster', geburt: '1985-03-14' }] }),
    );
    expect('birth' in a.personen[0]).toBe(false);
  });

  it('im Formular steht das Datum im Feld und bleibt änderbar', () => {
    zeigen(
      mitGeburt(),
      LOGIN({
        personen: [
          { vor: 'Anna', nach: 'Muster', geburt: '1985-03-14' },
          { vor: 'Ben', nach: 'Muster' },
        ],
      }),
    );
    const anna = feld('af-personen.0.birth') as HTMLInputElement;
    const ben = feld('af-personen.1.birth') as HTMLInputElement;
    expect(anna.value).toBe('1985-03-14');
    expect(ben.value).toBe('');
    fireEvent.change(anna, { target: { value: '1985-03-15' } });
    expect(anna.value).toBe('1985-03-15');
  });
});

describe('loginVersteckt', () => {
  it('ohne Login nie; im Login Personenname immer, Kontaktname und -mail nur, wenn das Profil sie hat', () => {
    const e = einstellungen();
    const f = (liste: 'anmeldung' | 'person', typ: string) =>
      e.formular[liste].find((x) => x.typ === typ)!;
    expect(loginVersteckt(undefined, f('person', 'name'), 'person')).toBe(false);
    expect(loginVersteckt(LOGIN(), f('person', 'name'), 'person')).toBe(true);
    expect(loginVersteckt(LOGIN(), f('anmeldung', 'name'), 'anmeldung')).toBe(true);
    expect(loginVersteckt(LOGIN(), f('anmeldung', 'email'), 'anmeldung')).toBe(true);
    const ohneMail = LOGIN({ kontakt: { vor: 'A', nach: 'M', mail: '' } });
    expect(loginVersteckt(ohneMail, f('anmeldung', 'email'), 'anmeldung')).toBe(false);
    // Telefon bleibt immer.
    expect(loginVersteckt(LOGIN(), f('anmeldung', 'tel'), 'anmeldung')).toBe(false);
  });
});
