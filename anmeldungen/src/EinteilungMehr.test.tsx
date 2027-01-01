// @vitest-environment jsdom
/** Einteilung, PR 4a: „Gehören zusammen“, „Suchen und eingrenzen“, Ziehen und die Zeile unter der Liste. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import * as V from '@ui/ct/verbindung';
import { EMPFOHLEN } from '@shared/anmeldung/baukasten';
import type { Mitgliederstand } from '@shared/anmeldung/mitgliederstand';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import { KAT, VERANSTALTUNG, mitglied, nachbau } from './einteilungCt.testutil';
import { EinteilungReiter } from './EinteilungReiter';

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
let handy = false;

beforeEach(() => {
  handy = false;
  sessionStorage.clear();
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: handy && q === '(max-width: 759px)',
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  n = nachbau();
  n.anschliessen(vi.mocked(V));
  n.ct.feld(FELD, 'Zimmer', 'select', ['Rot', 'Blau', 'Gelb']);
  n.ct.mitglieder = [
    mitglied(1, {}, { vor: 'Mia', nach: 'Berg' }),
    mitglied(2, {}, { vor: 'Ben', nach: 'Ernst' }),
    mitglied(3, {}, { vor: 'Leon', nach: 'Weber' }),
    mitglied(9, {}, { vor: 'David', nach: 'Lang', groupTypeRoleId: 35 }),
    mitglied(20, {}, { vor: 'Nele', nach: 'Ott', groupMemberStatus: 'requested' }),
    mitglied(21, {}, { vor: 'Finn', nach: 'Arnold', groupMemberStatus: 'waiting' }),
  ];
  n.ct.personen = [1, 2, 3].map((id) => ({ id, sexId: id === 1 ? 2 : 1 }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const basis = neueEinstellungen('einfach');
const anrede = EMPFOHLEN.find((x) => x.id === 'anrede')!.feld;
const E = {
  ...basis,
  formular: { ...basis.formular, person: [...basis.formular.person, anrede] },
};

async function zeigen(mitglieder?: Mitgliederstand, e = E) {
  render(
    <EinteilungReiter
      veranstaltung={VERANSTALTUNG}
      titel="Sommerlager"
      gemeinde={null}
      feld={FELD}
      einteilungen={[{ feld: FELD, name: 'Zimmer' }]}
      onWechsel={() => {}}
      e={e}
      stichtag="2027-07-01"
      mitglieder={mitglieder}
      onGespeichert={() => {}}
    />,
  );
  await screen.findByRole('heading', { name: 'Zimmer' });
}
const person = (name: RegExp) => screen.getByRole('button', { name });
const kachel = (name: string) =>
  screen
    .getAllByRole('button', { name: new RegExp(`^${name}`) })
    .find((b) => b.textContent?.startsWith(name))!;
const knopf = (name: string | RegExp) => screen.getByRole('button', { name });
const ohne = (name: string | RegExp) => screen.queryByRole('button', { name });
const tippe = (e: Element) => fireEvent.click(e);
const rahmen = () => screen.queryByRole('group', { name: 'gehören zusammen' });
const gedrueckt = () =>
  screen.getAllByRole('button').filter((b) => b.getAttribute('aria-pressed') === 'true');

describe('Gehören zusammen', () => {
  it('binden: Rahmen oben, alle bleiben gewählt; herausnehmen und lösen', async () => {
    await zeigen();
    for (const wer of [/Mia Berg/, /Ben Ernst/, /Leon Weber/]) tippe(person(wer));
    tippe(knopf('Gehören zusammen'));
    expect(within(rahmen()!).getAllByRole('button')).toHaveLength(3);
    expect(screen.getAllByRole('button', { name: /Mia Berg/ })).toHaveLength(1);
    expect(screen.getByText('Mia, Ben und Leon gehören zusammen')).toBeTruthy();
    expect(ohne('Gehören zusammen')).toBeNull();
    // Zuletzt angetippt war Leon.
    tippe(knopf('Nur Leon herausnehmen'));
    expect(within(rahmen()!).getAllByRole('button')).toHaveLength(2);
    expect(gedrueckt().map((b) => b.textContent)).toEqual([expect.stringContaining('Leon Weber')]);
    tippe(person(/Leon Weber/));
    tippe(person(/Mia Berg/));
    expect(ohne(/herausnehmen/)).toBeNull();
    tippe(knopf('Lösen'));
    expect(rahmen()).toBeNull();
    expect(gedrueckt()).toEqual([]);
  });

  /** Mia in Rot, Ben in Blau; in der Suche nach „b“ stehen beide beieinander zum Auswählen. */
  async function zweiGruppen() {
    await zeigen();
    tippe(person(/Mia Berg/));
    tippe(kachel('Rot'));
    tippe(person(/Ben Ernst/));
    tippe(kachel('Blau'));
    tippe(knopf('Mehr'));
    tippe(screen.getByRole('menuitem', { name: 'Suchen und eingrenzen' }));
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'b' } });
    tippe(person(/Mia Berg/));
    tippe(person(/Ben Ernst/));
    tippe(knopf('Gehören zusammen'));
    return screen.getByRole('dialog', { name: 'In welche Gruppe?' });
  }

  it('verschiedene Gruppen: Fenster; Schließen ändert nichts', async () => {
    const fenster = await zweiGruppen();
    expect(fenster.textContent).toContain('Mia und Ben gehören zusammen');
    // Nur die Gruppen, in denen sie stehen.
    expect(within(fenster).queryByRole('button', { name: 'Gelb' })).toBeNull();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(kachel('Rot').textContent).toContain('1 von');
    expect(knopf('Gehören zusammen')).toBeTruthy();
  });

  it('die Wahl im Fenster bringt alle dorthin, in einem Schritt', async () => {
    const fenster = await zweiGruppen();
    tippe(within(fenster).getByRole('button', { name: 'Blau' }));
    expect(kachel('Blau').textContent).toContain('2 von');
    tippe(knopf('Auswahl aufheben'));
    tippe(knopf('Rückgängig'));
    expect(kachel('Blau').textContent).toContain('1 von');
    expect(kachel('Rot').textContent).toContain('1 von');
  });

  /** So hat es jemand gespeichert: Mia, Ben, Leon und David gehören zusammen, nur Mia ist in Rot. */
  function gespeichertGetrennt() {
    const rot = n.ct.felder.get(FELD)!.options![0].id;
    n.ct.mitglieder[0] = mitglied(1, { [FELD]: rot }, { vor: 'Mia', nach: 'Berg' });
    n.ct.werte = [
      {
        id: 500,
        dataCategoryId: KAT,
        value: JSON.stringify({
          art: `anmeldungen-einteilung-${VERANSTALTUNG}`,
          fassung: 1,
          version: 1,
          zeit: 'x',
          von: { personId: 9, name: '' },
          inhalt: { einteilungen: [{ feld: FELD, gruppen: {}, zusammen: [[1, 2, 3, 9]] }] },
        }),
      },
    ];
  }

  it('nicht beisammen: „nicht bei …“ an der Zeile; Antippen wählt alle', async () => {
    gespeichertGetrennt();
    await zeigen();
    expect(person(/Ben Ernst/).textContent).toContain('nicht bei Mia');
    // Die Zahl im Kopf: alle Teilnehmer, auch im Rahmen, aber ohne die Leitung darin.
    expect(screen.getByRole('heading', { name: 'Ohne Gruppe' }).nextSibling!.textContent).toBe('2');
    tippe(person(/Ben Ernst/));
    // Ab vier Personen nennt die Leiste nur noch die Anzahl.
    expect(screen.getByText('4 gehören zusammen')).toBeTruthy();
    tippe(kachel('Rot'));
    tippe(kachel('Rot'));
    expect(within(rahmen()!).getAllByRole('button')).toHaveLength(4);
    expect(screen.queryByText(/nicht bei/)).toBeNull();
  });

  it('am Handy in einer Gruppe: neben „Aus der Gruppe nehmen“ liegt der Rest im ⋯', async () => {
    handy = true;
    gespeichertGetrennt();
    await zeigen();
    tippe(kachel('Rot'));
    tippe(person(/Mia Berg/));
    expect(knopf('Aus der Gruppe nehmen')).toBeTruthy();
    expect(ohne('Lösen')).toBeNull();
    tippe(knopf('Mehr zur Auswahl'));
    expect(knopf('Nur Mia herausnehmen')).toBeTruthy();
    tippe(knopf('Lösen'));
    expect(gedrueckt()).toEqual([]);
    tippe(person(/Mia Berg/));
    expect(gedrueckt()).toHaveLength(1);
  });

  it('hat jemand anderes sie anders zusammengelegt, fragt das Fenster', async () => {
    gespeichertGetrennt();
    await zeigen();
    tippe(person(/Ben Ernst/));
    tippe(knopf('Lösen'));
    const w = JSON.parse(n.ct.werte[0].value) as {
      inhalt: { einteilungen: { zusammen: number[][] }[] };
    };
    w.inhalt.einteilungen[0].zusammen = [[1, 2, 3]];
    n.ct.werte[0].value = JSON.stringify(w);
    tippe(knopf('Speichern'));
    const fenster = await screen.findByRole('dialog', { name: 'Inzwischen anders eingeteilt' });
    expect(
      within(fenster).getByRole('radio', { name: 'Meine (gehören nicht zusammen)' }),
    ).toBeTruthy();
  });

  it('am Handy: kurzer Text, der volle bleibt zum Vorlesen', async () => {
    handy = true;
    await zeigen();
    tippe(person(/Mia Berg/));
    tippe(person(/Ben Ernst/));
    tippe(knopf('Gehören zusammen'));
    expect(screen.getByText('2 gehören zusammen').getAttribute('aria-hidden')).toBe('true');
    expect(screen.getByText('Mia und Ben gehören zusammen')).toBeTruthy();
  });
});

describe('Suchen und eingrenzen', () => {
  const oeffnen = () => {
    tippe(knopf('Mehr'));
    tippe(screen.getByRole('menuitem', { name: 'Suchen und eingrenzen' }));
    return screen.getByRole('searchbox', { name: 'Name suchen' });
  };
  const tippen = (feld: Element, text: string) =>
    fireEvent.change(feld, { target: { value: text } });

  it('Zahlknöpfe nur für Teilnehmer ohne Gruppe; antippen und wieder aufheben', async () => {
    await zeigen();
    oeffnen();
    expect(knopf('Jungen 2')).toBeTruthy();
    expect(screen.getByText(/Die Knöpfe zeigen, wer noch keine hat/)).toBeTruthy();
    expect(ohne(/Ben Ernst/)).toBeNull();
    tippe(knopf('Jungen 2'));
    expect(person(/Ben Ernst/)).toBeTruthy();
    expect(ohne(/Mia Berg/)).toBeNull();
    expect(knopf('Jungen 2').getAttribute('aria-pressed')).toBe('true');
    tippe(knopf('Jungen 2'));
    expect(ohne(/Ben Ernst/)).toBeNull();
  });

  it('fragt das Formular nicht nach der Anrede, gibt es die Knöpfe nicht', async () => {
    await zeigen(undefined, basis);
    oeffnen();
    expect(ohne(/^(Jungen|Mädchen)/)).toBeNull();
    expect(screen.queryByText(/Die Knöpfe zeigen/)).toBeNull();
  });

  it('findet auch Eingeteilte und Leitung; Gruppe an der Zeile; zuordnen lässt die Suche offen', async () => {
    await zeigen();
    const feld = oeffnen();
    tippen(feld, 'mia');
    expect(person(/Mia Berg/).textContent).toContain('ohne Gruppe');
    tippe(person(/Mia Berg/));
    tippe(kachel('Rot'));
    expect(person(/Mia Berg/).textContent).toContain('Rot');
    expect(gedrueckt()).toEqual([]);
    tippen(feld, 'lang');
    expect(person(/David Lang/)).toBeTruthy();
    tippen(feld, 'zzz');
    expect(screen.getByText('Niemand mit diesem Namen.')).toBeTruthy();
  });

  it('neuer Begriff leert die Auswahl; Esc schließt und hebt alles auf', async () => {
    await zeigen();
    const feld = oeffnen();
    tippen(feld, 'b');
    tippe(person(/Ben Ernst/));
    tippen(feld, 'be');
    expect(gedrueckt()).toEqual([]);
    tippe(person(/Ben Ernst/));
    fireEvent.keyDown(feld, { key: 'Escape' });
    expect(screen.queryByRole('searchbox')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Ohne Gruppe' })).toBeTruthy();
    expect(gedrueckt()).toEqual([]);
  });

  it('eine Kachel ohne Auswahl öffnet die Gruppe und schließt die Suche', async () => {
    await zeigen();
    oeffnen();
    tippe(kachel('Rot'));
    expect(screen.queryByRole('searchbox')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Rot' })).toBeTruthy();
  });

  it('am Handy sind die Gruppen erst mit einer Auswahl da', async () => {
    handy = true;
    await zeigen();
    tippe(knopf('Mehr'));
    tippe(knopf('Suchen und eingrenzen'));
    const feld = screen.getByRole('searchbox');
    expect(screen.queryByRole('button', { name: /^Rot/ })).toBeNull();
    tippen(feld, 'mia');
    tippe(person(/Mia Berg/));
    expect(kachel('Rot')).toBeTruthy();
  });
});

describe('Zeile „abgesagt, angefragt, Warteliste“', () => {
  const stand = (status: string[], absagen = 0) =>
    ({
      mitglieder: status.map((s, i) => ({
        personId: 100 + i,
        vor: `W${i}`,
        nach: 'X',
        status: s,
        warteplatz: i,
      })),
      absagen: Array.from({ length: absagen }, (_, i) => ({
        personId: 200 + i,
        name: 'Mara Modell',
        werte: { [FELD]: 'Rot' },
      })),
    }) as unknown as Mitgliederstand;

  it('aufklappbar mit Namen; Angefragte nur als Zahl', async () => {
    await zeigen(stand(['angefragt', 'wartet'], 1));
    const zeile = knopf('1 abgesagt, 1 angefragt, 1 auf der Warteliste');
    expect(screen.queryByText('W1 X')).toBeNull();
    tippe(zeile);
    expect(zeile.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText('Mara Modell').parentElement!.textContent).toBe(
      'Mara Modell, war in Rot',
    );
    expect(screen.getByText('W1 X')).toBeTruthy();
    expect(screen.queryByText('W0 X')).toBeNull();
    expect(screen.getByText(/sobald sie nachgerückt sind/)).toBeTruthy();
  });

  it('nur Angefragte: reiner Text', async () => {
    await zeigen(stand(['angefragt', 'angefragt']));
    expect(screen.getByText('2 angefragt')).toBeTruthy();
    expect(ohne('2 angefragt')).toBeNull();
  });

  it('nicht bei Auswahl, nicht in einer Gruppe, nicht bei der Suche; ohne Stand keine Zeile', async () => {
    await zeigen(stand(['wartet']));
    tippe(person(/Mia Berg/));
    expect(ohne(/Warteliste/)).toBeNull();
    tippe(knopf('Auswahl aufheben'));
    tippe(kachel('Rot'));
    expect(ohne(/Warteliste/)).toBeNull();
    cleanup();
    await zeigen();
    expect(ohne(/Warteliste|abgesagt/)).toBeNull();
  });

  it('Angefragte und Wartende stehen nicht in der Einteilung', async () => {
    await zeigen();
    expect(ohne(/Nele Ott/)).toBeNull();
    expect(ohne(/Finn Arnold/)).toBeNull();
    expect(screen.getByText('0 von 3 Teilnehmern eingeteilt')).toBeTruthy();
  });
});

describe('Ziehen mit der Maus', () => {
  // dnd-kit schluckt nach dem Ziehen 50 ms lang Klicks am Dokument – sonst träfe das den nächsten Test.
  afterEach(() => new Promise((fertig) => setTimeout(fertig, 60)));
  /** jsdom misst nichts: die Kachel „Blau“ bekommt eine Fläche, alles andere keine. */
  const flaechen = () =>
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      const blau = this.textContent?.startsWith('Blau') && this.querySelector(':scope > button');
      const [left, top, width, height] = blau ? [500, 500, 100, 100] : [0, 0, 10, 10];
      return { left, top, width, height, right: left + width, bottom: top + height } as DOMRect;
    });
  const ziehe = async (wer: Element, x: number, y: number) => {
    await act(async () => {
      fireEvent.mouseDown(wer, { button: 0, clientX: 5, clientY: 5 });
      fireEvent.mouseMove(document, { clientX: 20, clientY: 20 });
    });
    await act(async () => {
      fireEvent.mouseMove(document, { clientX: x, clientY: y });
    });
    await act(async () => {
      fireEvent.mouseUp(document, { clientX: x, clientY: y });
    });
    // Der Klick, den der Browser nach dem Loslassen schickt.
    fireEvent.click(wer);
  };

  it('auf eine Kachel: eingeteilt, ein Schritt, Auswahl leer, kein zusätzliches Auswählen', async () => {
    flaechen();
    await zeigen();
    await ziehe(person(/Mia Berg/), 550, 550);
    expect(screen.getByText('1 von 3 Teilnehmern eingeteilt')).toBeTruthy();
    expect(kachel('Blau').textContent).toContain('Mia');
    expect(gedrueckt()).toEqual([]);
  });

  it('gehört sie zur Auswahl, geht die ganze Auswahl mit', async () => {
    flaechen();
    await zeigen();
    tippe(person(/Mia Berg/));
    tippe(person(/Ben Ernst/));
    await ziehe(person(/Mia Berg/), 550, 550);
    expect(screen.getByText('2 von 3 Teilnehmern eingeteilt')).toBeTruthy();
    expect(ohne('Auswahl aufheben')).toBeNull();
  });

  it('mit der Tastatur wird ausgewählt, nicht gezogen', async () => {
    await zeigen();
    await act(async () => {
      fireEvent.keyDown(person(/Mia Berg/), { key: ' ', code: 'Space' });
    });
    expect(screen.getAllByText('Mia Berg')).toHaveLength(1);
  });

  it('ins Leere: nichts', async () => {
    flaechen();
    await zeigen();
    await ziehe(person(/Mia Berg/), 900, 900);
    expect(screen.getByText('0 von 3 Teilnehmern eingeteilt')).toBeTruthy();
    expect(screen.queryByRole('group', { name: 'Noch nicht gespeichert' })).toBeNull();
  });

  it('am Handy wird nicht gezogen', async () => {
    handy = true;
    flaechen();
    await zeigen();
    await ziehe(person(/Mia Berg/), 550, 550);
    expect(screen.getByText('0 von 3 Teilnehmern eingeteilt')).toBeTruthy();
  });
});
