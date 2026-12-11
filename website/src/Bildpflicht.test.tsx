// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { gibFrei, nurWebsite, type OnlineKategorie } from '@shared/website/freigabe';
import { ENTWUERFE, ONLINE, fakeFreigabeSpeicher } from '@shared/website/freigabe.testutil';
import { seiteSpeichern, websiteAusWerten, type WebsiteStand } from '@shared/website/speicher';
import { statusSetzen, type SeitenStatus } from '@shared/website/status';
import { WEBSITE_LEITUNG, WEBSITE_REDAKTEUR, type Zugang } from '@shared/website/zugang';
import { PLATZHALTER_BILD } from '@shared/website/vorlagen';
import { baustein, menue, seite, seiteMit } from '@shared/website/website.testdaten';
import * as D from './daten';
import * as M from './mailVersand';
import type { FreigabeDaten } from './daten';
import { Freigaben } from './Freigaben';
import { Seiten } from './Seiten';

vi.mock('./daten', () => ({
  ladeWebsite: vi.fn(),
  ladeOnline: vi.fn(),
  speichereSeite: vi.fn(),
  loescheSeite: vi.fn(),
  speichereMenue: vi.fn(),
  beginneBearbeiten: vi.fn(),
  beendeBearbeiten: vi.fn(),
  setzeStatus: vi.fn(),
  gebeFrei: vi.fn(),
  gebeAllesFrei: vi.fn(),
  entferneStatus: vi.fn(),
  entferneSeiteUndOnline: vi.fn(),
}));
vi.mock('./mailVersand', () => ({
  mailAnLeitung: vi.fn(),
  mailZurueck: vi.fn(),
  mailFreigaben: vi.fn(),
}));
const d = vi.mocked(D);
const m = vi.mocked(M);

const GUT = { id: '101/aaaaaaaaaaaaaaaaaaaaaaaa' };
const ORT = { modul: 7, kategorie: 20 };
const GRUPPE = 344;
const ICH = { person: 5, name: 'Rita Redakteurin', fenster: 'f1' };
const T = '2026-12-11T10:00:00.000Z';
const HINWEIS =
  /Vor dem (Einreichen|Veröffentlichen) fehlt noch: Bildbeschreibung bei „Bild“ in Abschnitt 1/;

const OHNE = seiteMit([baustein('bild', { id: 'b', bild: GUT, alt: '' })], {
  id: 'g',
  titel: 'Unsere Gruppen',
  pfad: 'unsere-gruppen',
});
const MIT = seiteMit([baustein('bild', { id: 'b', bild: GUT, alt: 'Die Gruppe beim Grillen' })], {
  id: 'g',
  titel: 'Unsere Gruppen',
  pfad: 'unsere-gruppen',
});
const START = seite({ id: 's', titel: 'Willkommen', pfad: 'start', startseite: true });

const stand = (seiten = [START, OHNE], o: Partial<WebsiteStand> = {}): WebsiteStand => ({
  seiten,
  menue: menue([]),
  einstellungen: null,
  probleme: [],
  verwaist: 0,
  sperren: {},
  einstellungenSperre: null,
  status: {},
  staende: [],
  ...o,
});
const st = (zustand: SeitenStatus['zustand']): SeitenStatus => ({
  zustand,
  von: 5,
  name: 'Rita Redakteurin',
  zeit: T,
});
const online = (): OnlineKategorie[] => [{ bereich: null, kategorie: 21, stand: stand([]) }];

const zeigenSeiten = (zugang: Zugang) =>
  render(
    <Seiten
      ort={ORT}
      gemeinde="ECG"
      ich={ICH}
      rechte={{ html: zugang !== WEBSITE_REDAKTEUR, menue: zugang !== WEBSITE_REDAKTEUR }}
      freigabe={{ zugang, veroeffentlicht: 21, gruppe: GRUPPE, onGeaendert: vi.fn() }}
    />,
  );
async function seiteWaehlen(titel: string) {
  const liste = await screen.findByRole('complementary', { name: 'Seiten' });
  fireEvent.click(within(liste).getByText(titel));
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  d.ladeWebsite.mockResolvedValue(stand());
  d.ladeOnline.mockResolvedValue(online());
  d.speichereSeite.mockResolvedValue(undefined);
  d.beginneBearbeiten.mockImplementation(async (_o, id) => ({
    art: 'ok',
    seite: [START, OHNE].find((x) => x.id === id) ?? null,
    menue: null,
  }));
  d.beendeBearbeiten.mockResolvedValue(undefined);
  d.setzeStatus.mockImplementation(async (_k, _id, e) => st(e.zustand));
  d.gebeFrei.mockResolvedValue({ stand: 'x', statusEntfernt: true });
  d.gebeAllesFrei.mockResolvedValue({ geschafft: [], fehler: null, offen: 0 });
  m.mailAnLeitung.mockResolvedValue({ art: 'aus' });
  m.mailFreigaben.mockResolvedValue({ art: 'aus' });
});

describe('Im Editor: ohne Bildbeschreibung kein Einreichen, kein Veröffentlichen (E-W35)', () => {
  it('Redakteur: „Zur Prüfung einreichen“ ist gesperrt, der Hinweis nennt die Stelle – es wird nichts geschrieben', async () => {
    zeigenSeiten(WEBSITE_REDAKTEUR);
    await seiteWaehlen('Unsere Gruppen');
    const knopf = await screen.findByRole('button', { name: 'Zur Prüfung einreichen' });
    expect(knopf).toHaveProperty('disabled', true);
    expect(screen.getByText(HINWEIS).textContent).toContain('Vor dem Einreichen fehlt noch');
    expect(screen.getByText(HINWEIS).textContent).toContain(
      'Ist ein Bild nur Deko, hake „Keine Beschreibung“ an.',
    );
    fireEvent.click(knopf);
    expect(d.setzeStatus).not.toHaveBeenCalled();
  });

  it('mit Beschreibung geht das Einreichen – und es gibt keinen Hinweis', async () => {
    d.ladeWebsite.mockResolvedValue(stand([START, MIT]));
    d.beginneBearbeiten.mockResolvedValue({ art: 'ok', seite: MIT, menue: null });
    zeigenSeiten(WEBSITE_REDAKTEUR);
    await seiteWaehlen('Unsere Gruppen');
    const knopf = await screen.findByRole('button', { name: 'Zur Prüfung einreichen' });
    expect(knopf).toHaveProperty('disabled', false);
    expect(screen.queryByText(/fehlt noch/)).toBeNull();
    fireEvent.click(knopf);
    await waitFor(() => expect(d.setzeStatus).toHaveBeenCalledTimes(1));
  });

  it('der Haken „Keine Beschreibung“ und ein Platzhalter-Bild: das Platzhalter-Bild sperrt trotzdem', async () => {
    const platz = seiteMit(
      [baustein('bild', { id: 'b', bild: PLATZHALTER_BILD, alt: '', ohneBeschreibung: true })],
      { id: 'g', titel: 'Unsere Gruppen', pfad: 'unsere-gruppen' },
    );
    d.ladeWebsite.mockResolvedValue(stand([START, platz]));
    d.beginneBearbeiten.mockResolvedValue({ art: 'ok', seite: platz, menue: null });
    zeigenSeiten(WEBSITE_REDAKTEUR);
    await seiteWaehlen('Unsere Gruppen');
    expect(await screen.findByRole('button', { name: 'Zur Prüfung einreichen' })).toHaveProperty(
      'disabled',
      true,
    );
    expect(
      screen.getByText(/ein Bild bei „Bild“ in Abschnitt 1 \(noch nicht gewählt\)/),
    ).toBeTruthy();
  });

  it('Leitung: „Veröffentlichen“ im Mehr-Menü ist gesperrt, mit Hinweis „Vor dem Veröffentlichen …“', async () => {
    zeigenSeiten(WEBSITE_LEITUNG);
    await seiteWaehlen('Unsere Gruppen');
    fireEvent.click(await screen.findByRole('button', { name: 'Mehr' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Veröffentlichen' }));
    expect(d.gebeFrei).not.toHaveBeenCalled();
    expect(screen.getByText(HINWEIS).textContent).toContain('Vor dem Veröffentlichen fehlt noch');
  });

  it('eine Seite, die schon so online steht, bekommt keinen Hinweis (nichts wird zurückgenommen)', async () => {
    const { seitenStand } = await import('@shared/website/freigabe');
    d.ladeOnline.mockResolvedValue([
      {
        bereich: null,
        kategorie: 21,
        stand: stand([], {
          staende: [{ einheit: 'seite', id: 'g', stand: seitenStand(OHNE), zeit: T, lesbar: true }],
        }),
      },
    ]);
    zeigenSeiten(WEBSITE_REDAKTEUR);
    await seiteWaehlen('Unsere Gruppen');
    await screen.findByText('Online');
    expect(screen.queryByText(/fehlt noch/)).toBeNull();
  });
});

describe('Im Reiter „Freigaben“: Freigeben ist gesperrt, „Alles freigeben“ lässt solche Seiten draußen', () => {
  const RITA = { person: 5, name: 'Rita Redakteurin', fenster: 'f2' };
  const HELENE = { person: 1, name: 'Helene Wiebe', fenster: 'f1' };
  const FRUEH = new Date('2026-12-11T08:00:00Z');
  const sei = (id: string, titel: string, alt: string) =>
    seiteMit([baustein('bild', { id: `b-${id}`, bild: GUT, alt })], { id, pfad: id, titel });

  /** A: eingereicht, danach im Entwurf um die Beschreibung ärmer (E-W24: nach dem Einreichen darf man weiterarbeiten). B: vollständig eingereicht. */
  async function daten(): Promise<FreigabeDaten> {
    const s = fakeFreigabeSpeicher();
    for (const x of [sei('a', 'A', 'x'), sei('b', 'B', 'Etwas Schönes')])
      await seiteSpeichern(s.entwurfsOrt, x, FRUEH);
    await statusSetzen(s.entwurfsOrt, 'a', { zustand: 'eingereicht' }, RITA, FRUEH);
    await statusSetzen(s.entwurfsOrt, 'b', { zustand: 'eingereicht' }, RITA, FRUEH);
    await seiteSpeichern(s.entwurfsOrt, sei('a', 'A', ''), new Date('2026-12-11T09:00:00Z'));
    const entwurf = websiteAusWerten(s.werte[ENTWUERFE]);
    return { entwurf, online: nurWebsite(entwurf, websiteAusWerten(s.werte[ONLINE])) };
  }
  async function zeigen() {
    render(
      <Freigaben
        kategorien={{ modul: 7, entwuerfe: ENTWUERFE, veroeffentlicht: ONLINE }}
        daten={await daten()}
        zugang={WEBSITE_LEITUNG}
        ich={HELENE}
        gemeinde="ECG"
        gruppe={GRUPPE}
        onGeaendert={vi.fn()}
      />,
    );
  }
  const liste = () => screen.getByRole('complementary', { name: 'Freigaben' });

  it('die Leitung sieht bei A den Hinweis, „Freigeben“ ist gesperrt – bei B geht es', async () => {
    await zeigen();
    fireEvent.click(within(liste()).getByText('A'));
    expect(
      screen.getByText(
        /Vor dem Veröffentlichen fehlt noch: Bildbeschreibung bei „Bild“ in Abschnitt 1/,
      ),
    ).toBeTruthy();
    const freigeben = screen.getByRole('button', { name: 'Freigeben' });
    expect(freigeben).toHaveProperty('disabled', true);
    fireEvent.click(freigeben);
    expect(d.gebeFrei).not.toHaveBeenCalled();

    fireEvent.click(within(liste()).getByText('B'));
    expect(screen.queryByText(/fehlt noch/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Freigeben' })).toHaveProperty('disabled', false);
  });

  it('„Alles freigeben“ nimmt nur B mit und sagt, dass A noch eine Bildbeschreibung braucht', async () => {
    await zeigen();
    fireEvent.click(screen.getByRole('button', { name: 'Alles freigeben' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Alles freigeben?' });
    expect(dialog.textContent).toContain('Nacheinander gehen online: „B“.');
    expect(dialog.textContent).toContain(
      'Nicht dabei, weil noch eine Bildbeschreibung fehlt: „A“.',
    );
    fireEvent.click(within(dialog).getByRole('button', { name: 'Alles freigeben' }));
    await waitFor(() => expect(d.gebeAllesFrei).toHaveBeenCalledTimes(1));
    expect(d.gebeAllesFrei.mock.calls[0][1]).toEqual([{ einheit: 'seite', id: 'b' }]);
  });

  it('Gegenstück: gibFrei selbst sperrt A auch dann, wenn die Oberfläche es nicht tut (Netz für alle Wege)', async () => {
    const s = fakeFreigabeSpeicher();
    await seiteSpeichern(s.entwurfsOrt, sei('a', 'A', ''), FRUEH);
    await expect(gibFrei(s.freigabeOrt, 'seite', 'a')).rejects.toThrow(/fehlt noch/);
  });
});
