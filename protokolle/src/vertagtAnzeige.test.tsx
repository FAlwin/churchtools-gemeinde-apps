// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { Block } from '@shared/protokolle/dokument';
import { protokollBlatt, type ProtokollQuelle } from '@shared/protokolle/protokollBlatt';
import { punktVertagen } from '@shared/protokolle/vertagen';
import { neuerVorschlag, NAECHSTE } from '@shared/protokolle/vorschlaege';
import { ProtokollAnsicht } from './ProtokollAnsicht';
import { VorschlaegeKasten } from './Vorschlaege';
import { VorschlagAblehnen } from './VorschlagFenster';

/** Wie ein vertagter Punkt aussieht (V1a): Vermerk, Zeile im Kasten, Fenster „Punkt streichen“, PDF. */
afterEach(cleanup);

const AM = '2027-02-02T20:00:00Z';
const ICH = { person: 7, name: 'Johann Becker' };
const DOK: Block[] = ['Bau', 'Technik'].map((titel, i) => ({
  id: `p${i}`,
  type: 'heading',
  props: { level: 1 },
  content: [{ type: 'text', text: titel, styles: {} }],
  children: [],
}));
const VERTAGT = punktVertagen(undefined, {
  gruppe: 1,
  sitzung: 'alt',
  beginn: '2027-02-02T18:00:00Z',
  punkt: 'p0',
  titel: 'Bau',
  vorschlaege: [],
  ich: ICH,
  am: AM,
});
const NORMAL = neuerVorschlag({
  id: 'n',
  gruppe: 1,
  titel: 'Kaffee',
  text: '',
  ziel: NAECHSTE,
  ich: ICH,
  am: AM,
});

describe('vertagt – Anzeige', () => {
  it('der Vermerk steht nur hinter dem vertagten Punkt', () => {
    render(<ProtokollAnsicht dokument={DOK} vertagt={new Set(['p0'])} />);
    const [bau, technik] = screen.getAllByRole('heading', { level: 3 });
    expect(bau.textContent).toBe('1.Bau vertagt');
    expect(technik.textContent).toBe('2.Technik');
  });

  it('im Kasten: vertagte zuerst, mit Herkunft, „Streichen“ und dem Satz zu den Notizen', () => {
    render(
      <VorschlaegeKasten
        liste={[NORMAL, VERTAGT]}
        ich={1}
        fehler={null}
        aktionen={{ ablehnen: vi.fn() }}
      />,
    );
    const zeilen = screen.getAllByRole('listitem');
    expect(zeilen[0].textContent).toContain(
      'vertagt aus der Sitzung vom 2. Februar · von Johann Becker',
    );
    fireEvent.click(screen.getByRole('button', { name: /Bau/ }));
    expect(screen.getByText(/Die Notizen aus der letzten Sitzung/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Streichen' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Zurückziehen' })).toBeNull();
  });

  it('das Fenster heißt „Punkt streichen“', () => {
    render(<VorschlagAblehnen vorschlag={VERTAGT} onAblehnen={vi.fn()} onClose={vi.fn()} />);
    expect(screen.getByText('Punkt streichen')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Streichen' })).toBeTruthy();
  });

  it('im PDF-Blatt steht „(vertagt)“ grau hinter dem Titel', () => {
    const blatt = protokollBlatt({
      gruppe: 'x',
      gruppeId: 1,
      sitzung: 'alt',
      titel: 'T',
      beginn: AM,
      zeitzone: 'Europe/Berlin',
      kopf: null,
      dokument: DOK,
      aufgaben: [],
      vertagt: new Set(['p0']),
      name: null,
      heute: '2027-02-03',
      protokolle: [],
      letztes: null,
      anwesenheit: null,
      naechste: null,
      gemeinde: null,
      stand: '',
      farbe: () => null,
    } satisfies ProtokollQuelle);
    const json = JSON.stringify(blatt);
    expect(json.match(/\(vertagt\)/g)).toHaveLength(1);
    expect(json).toContain('{"text":" (vertagt)","stil":"grau"}');
  });
});
