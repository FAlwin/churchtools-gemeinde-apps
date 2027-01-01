// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import * as V from '@ui/ct/verbindung';
import { ApiError } from '@ui/ct/fehler';
import { setzeGeburtsdatum } from '@shared/anmeldung/formular';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import { KEINE_GRUPPEN } from './einteilungAnschluss';
import { VERANSTALTUNG, mitglied, nachbau } from './einteilungCt.testutil';
import { EinteilungReiter, type Verlassen } from './EinteilungReiter';

vi.mock('@ui/ct/verbindung', async (original) => ({
  ...(await original<typeof V>()),
  ctAnfrage: vi.fn(),
  ctDaten: vi.fn(),
  ctAlleSeiten: vi.fn(),
}));
vi.mock('@ui/ct/modulPort', async () =>
  (await import('./nachweisArten.testutil')).modulPortImTest(),
);

const FELD = 50;
let n: ReturnType<typeof nachbau>;

beforeEach(() => {
  sessionStorage.clear();
  n = nachbau();
  n.anschliessen(vi.mocked(V));
  n.ct.feld(FELD, 'Zimmer', 'select', ['Rot', 'Blau']);
  n.ct.mitglieder = [
    mitglied(1, {}, { vor: 'Mia', nach: 'Berg' }),
    mitglied(2, {}, { vor: 'Leon', nach: 'Ernst' }),
    mitglied(3, {}, { vor: 'Leon', nach: 'Weber' }),
    mitglied(9, {}, { vor: 'David', nach: 'Lang', groupTypeRoleId: 35 }),
  ];
  n.ct.personen = [{ id: 1, birthday: '2018-03-01' }];
});

const basis = neueEinstellungen('einfach');
const E = { ...basis, formular: setzeGeburtsdatum(basis.formular, true) };

async function zeigen(verlassen?: Verlassen) {
  const onGespeichert = vi.fn();
  const r = render(
    <EinteilungReiter
      veranstaltung={VERANSTALTUNG}
      titel="Sommerlager"
      gemeinde={null}
      feld={FELD}
      einteilungen={[{ feld: FELD, name: 'Zimmer' }]}
      onWechsel={() => {}}
      e={E}
      stichtag="2027-07-01"
      onGespeichert={onGespeichert}
      verlassen={verlassen}
    />,
  );
  await screen.findByRole('heading', { name: 'Zimmer' });
  return {
    ...r,
    onGespeichert,
    neu: (v: Verlassen) =>
      r.rerender(
        <EinteilungReiter
          veranstaltung={VERANSTALTUNG}
          titel="Sommerlager"
          gemeinde={null}
          feld={FELD}
          einteilungen={[{ feld: FELD, name: 'Zimmer' }]}
          onWechsel={() => {}}
          e={E}
          stichtag="2027-07-01"
          onGespeichert={onGespeichert}
          verlassen={v}
        />,
      ),
  };
}
const person = (name: RegExp) => screen.getByRole('button', { name });
/** Die Kachel trägt Name, Zahl und Namen – gesucht wird nach dem Anfang. */
const kachel = (name: string) =>
  screen
    .getAllByRole('button', { name: new RegExp(`^${name}`) })
    .find((b) => b.textContent?.startsWith(name))!;
const leiste = () => screen.queryByRole('group', { name: 'Noch nicht gespeichert' });
const tippe = (e: Element) => fireEvent.click(e);

describe('Ansicht „Einteilung“', () => {
  it('Kopf, Liste mit Alter und Mitarbeitern', async () => {
    await zeigen();
    expect(screen.getByText('0 von 3 Teilnehmern eingeteilt')).toBeTruthy();
    expect(person(/Mia Berg/).textContent).toContain('9 J.');
    expect(screen.getByRole('heading', { name: 'Mitarbeiter' })).toBeTruthy();
    expect(leiste()).toBeNull();
  });

  it('antippen, Gruppe antippen: zugeordnet, Auswahl leer, Punkt, Leiste; dann speichern', async () => {
    const { onGespeichert } = await zeigen();
    tippe(person(/Leon Ernst/));
    tippe(person(/David Lang/));
    expect(person(/Leon Ernst/).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('2 gewählt – jetzt eine Gruppe antippen')).toBeTruthy();
    tippe(kachel('Rot'));
    expect(screen.queryByText(/^2 gewählt/)).toBeNull();
    expect(screen.getByText('1 von 3 Teilnehmern eingeteilt')).toBeTruthy();
    // Planzahl 2 (3 Teilnehmer, 2 Gruppen); gleiche Vornamen mit Nachname-Anfang, Mitarbeiter extra.
    expect(kachel('Rot').textContent).toContain('1 von 2');
    expect(kachel('Rot').querySelector('b')!.className).toBe('');
    expect(kachel('Rot').textContent).toContain('Leon E.');
    expect(kachel('Rot').textContent).toContain('Mitarbeiter: David');
    expect(leiste()!.textContent).toContain('2 Änderungen nicht gespeichert');
    tippe(screen.getByRole('button', { name: 'Speichern' }));
    await screen.findByText('Gespeichert.');
    expect(n.ct.value(2, FELD)).toBe('800');
    expect(leiste()).toBeNull();
    expect(onGespeichert).toHaveBeenCalledTimes(1);
  });

  it('ohne Auswahl öffnet ein Tipp die Gruppe; daraus herausnehmen', async () => {
    await zeigen();
    tippe(person(/Mia Berg/));
    tippe(kachel('Rot'));
    tippe(kachel('Rot'));
    expect(screen.getByRole('heading', { name: 'Rot' })).toBeTruthy();
    expect(kachel('Rot').getAttribute('aria-current')).toBe('true');
    expect(person(/Mia Berg/).textContent).toContain('noch nicht gespeichert');
    tippe(person(/Mia Berg/));
    tippe(screen.getByRole('button', { name: 'Aus der Gruppe nehmen' }));
    expect(screen.getByText('Noch niemand in dieser Gruppe.')).toBeTruthy();
    tippe(screen.getByRole('button', { name: 'Zurück zu „Ohne Gruppe“' }));
    expect(screen.getByRole('heading', { name: 'Ohne Gruppe' })).toBeTruthy();
  });

  it('mehr als vorgesehen: die Zahl fällt auf', async () => {
    await zeigen();
    for (const wer of [/Mia Berg/, /Leon Ernst/, /Leon Weber/]) tippe(person(wer));
    tippe(kachel('Rot'));
    expect(kachel('Rot').textContent).toContain('3 von 2');
    expect(kachel('Rot').querySelector('b')!.className).toContain('zuViel');
  });

  it('„Auswahl aufheben“; „Rückgängig“ geht einen Schritt; „Verwerfen“ fragt', async () => {
    await zeigen();
    tippe(person(/Mia Berg/));
    tippe(screen.getByRole('button', { name: 'Auswahl aufheben' }));
    expect(screen.queryByText(/^1 gewählt/)).toBeNull();
    tippe(person(/Mia Berg/));
    tippe(kachel('Rot'));
    tippe(person(/Leon Ernst/));
    tippe(kachel('Blau'));
    tippe(screen.getByRole('button', { name: 'Rückgängig' }));
    expect(leiste()!.textContent).toContain('1 Änderung nicht gespeichert');
    tippe(screen.getByRole('button', { name: 'Verwerfen' }));
    const frage = screen.getByRole('alertdialog');
    tippe(within(frage).getByRole('button', { name: 'Verwerfen' }));
    expect(leiste()).toBeNull();
    expect(n.ct.geschrieben).toEqual([]);
  });

  it('meldet, was nicht ging, und lässt den Rest offen', async () => {
    await zeigen();
    tippe(person(/Mia Berg/));
    tippe(kachel('Rot'));
    n.ct.vor = (a) => {
      if (a.startsWith('PATCH /groups/165/members/')) throw new ApiError(403, 'Kein Recht dafür.');
    };
    tippe(screen.getByRole('button', { name: 'Speichern' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Kein Recht dafür.');
    expect(leiste()).not.toBeNull();
  });

  it('meldet, wer nicht mehr dabei ist', async () => {
    await zeigen();
    tippe(person(/Mia Berg/));
    tippe(kachel('Rot'));
    n.ct.mitglieder = n.ct.mitglieder.slice(1);
    tippe(screen.getByRole('button', { name: 'Speichern' }));
    await screen.findByText('Mia Berg ist nicht mehr dabei.');
  });

  it('Zusammenstoß: Fenster, „Meine“ setzt sich durch', async () => {
    await zeigen();
    tippe(person(/Mia Berg/));
    tippe(kachel('Rot'));
    n.ct.mitglieder[0].fields = [{ id: FELD, value: '801' }];
    tippe(screen.getByRole('button', { name: 'Speichern' }));
    await screen.findByRole('dialog', { name: 'Inzwischen anders eingeteilt' });
    tippe(screen.getByRole('radio', { name: 'Meine (Rot)' }));
    tippe(screen.getByRole('button', { name: 'Fertig' }));
    await waitFor(() => expect(n.ct.value(1, FELD)).toBe('800'));
  });

  it('ohne Recht an den Gruppen: Hinweis statt „+ Gruppe“', async () => {
    n.ct.rechte['+admin group member fields'] = false;
    n.ct.felder.get(FELD)!.options = [];
    await zeigen();
    expect(screen.getByText(KEINE_GRUPPEN)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Gruppe' })).toBeNull();
  });

  it('„+ Gruppe“ öffnet das Fenster mit leerer Zeile; „Übernehmen“ ist ein Schritt', async () => {
    await zeigen();
    tippe(screen.getByRole('button', { name: 'Gruppe' }));
    const feld = screen.getByRole('textbox', { name: 'Name der Gruppe 3' });
    expect(document.activeElement).toBe(feld);
    fireEvent.change(feld, { target: { value: 'Gelb' } });
    tippe(screen.getByRole('button', { name: 'Übernehmen' }));
    expect(kachel('Gelb')).toBeTruthy();
    expect(leiste()!.textContent).toContain('1 Änderung nicht gespeichert');
  });

  describe('unten: am Handy nur eine Leiste', () => {
    const breite = (handy: boolean) =>
      vi.stubGlobal('matchMedia', (q: string) => ({
        matches: handy && q === '(max-width: 759px)',
        addEventListener: () => {},
        removeEventListener: () => {},
      }));
    afterEach(() => vi.unstubAllGlobals());

    const einteilenUndWaehlen = () => {
      tippe(person(/Mia Berg/));
      tippe(kachel('Rot'));
      expect(leiste()!.textContent).toContain('1 Änderung nicht gespeichert');
      tippe(person(/Leon Ernst/));
      expect(screen.getByText(/^1 gewählt/)).toBeTruthy();
    };
    const warnt = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));

    it('gewählt: nur „n gewählt“, die Warnung gilt weiter; Auswahl weg: Speichern-Leiste mit allem wieder da', async () => {
      breite(true);
      await zeigen();
      einteilenUndWaehlen();
      expect(leiste()).toBeNull();
      expect(warnt()).toBe(true);
      tippe(screen.getByRole('button', { name: 'Auswahl aufheben' }));
      expect(leiste()!.textContent).toContain('1 Änderung nicht gespeichert');
      tippe(person(/Leon Ernst/));
      expect(leiste()).toBeNull();
      tippe(kachel('Blau'));
      expect(leiste()!.textContent).toContain('2 Änderungen nicht gespeichert');
      tippe(screen.getByRole('button', { name: 'Speichern' }));
      await screen.findByText('Gespeichert.');
      expect(n.ct.geschrieben).toHaveLength(2);
    });

    it('Speichern aus der Rückfrage: Auswahl weg, ein Fehler ist zu sehen', async () => {
      breite(true);
      const v = { frage: false, onGeaendert: vi.fn(), onWeiter: vi.fn(), onBleiben: vi.fn() };
      const { neu } = await zeigen(v);
      einteilenUndWaehlen();
      n.ct.vor = (x) => {
        if (x.startsWith('PATCH /groups/165/members/')) throw new ApiError(403, 'Nein.');
      };
      neu({ ...v, frage: true });
      const frage = screen.getByRole('alertdialog');
      tippe(within(frage).getByRole('button', { name: 'Speichern' }));
      await waitFor(() => expect(v.onBleiben).toHaveBeenCalled());
      expect(screen.queryByText(/^1 gewählt/)).toBeNull();
      expect(within(leiste()!).getByRole('alert')).toBeTruthy();
    });

    it('Rechner und iPad: beide', async () => {
      breite(false);
      await zeigen();
      einteilenUndWaehlen();
      expect(leiste()).toBeTruthy();
    });
  });

  describe('verlassen', () => {
    const v = (frage = false) => ({
      frage,
      onGeaendert: vi.fn(),
      onWeiter: vi.fn(),
      onBleiben: vi.fn(),
    });
    const aendern = () => {
      tippe(person(/Mia Berg/));
      tippe(kachel('Rot'));
    };

    it('meldet offen/nicht offen, warnt den Browser, und beim Verschwinden „nicht offen“', async () => {
      const a = v();
      const { unmount } = await zeigen(a);
      aendern();
      expect(a.onGeaendert).toHaveBeenLastCalledWith(true);
      const e = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(e);
      expect(e.defaultPrevented).toBe(true);
      unmount();
      expect(a.onGeaendert).toHaveBeenLastCalledWith(false);
    });

    it('nichts offen: gleich weiter', async () => {
      const a = v();
      const { neu } = await zeigen(a);
      neu({ ...a, frage: true });
      expect(a.onWeiter).toHaveBeenCalledTimes(1);
    });

    it('„Speichern“: weiter nur, wenn alles gespeichert ist', async () => {
      const a = v();
      const { neu } = await zeigen(a);
      aendern();
      n.ct.vor = (x) => {
        if (x.startsWith('PATCH /groups/165/members/')) throw new ApiError(403, 'Nein.');
      };
      neu({ ...a, frage: true });
      const speichern = () =>
        tippe(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Speichern' }));
      speichern();
      await waitFor(() => expect(a.onBleiben).toHaveBeenCalled());
      expect(a.onWeiter).not.toHaveBeenCalled();
      n.ct.vor = null;
      speichern();
      await waitFor(() => expect(a.onWeiter).toHaveBeenCalled());
    });

    it('„Verwerfen“ löscht den Merker im Tab; „Hier bleiben“ lässt alles', async () => {
      const a = v();
      const { neu } = await zeigen(a);
      aendern();
      neu({ ...a, frage: true });
      tippe(screen.getByRole('button', { name: 'Hier bleiben' }));
      expect(a.onBleiben).toHaveBeenCalled();
      expect(sessionStorage.length).toBe(1);
      tippe(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Verwerfen' }));
      expect(a.onWeiter).toHaveBeenCalled();
      expect(sessionStorage.length).toBe(0);
    });
  });
});
