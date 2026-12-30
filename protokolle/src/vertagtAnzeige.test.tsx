// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { Block } from '@shared/protokolle/dokument';
import { protokollBlatt, type ProtokollQuelle } from '@shared/protokolle/protokollBlatt';
import { punktVertagen } from '@shared/protokolle/vertagen';
import { ablehnen, neuerVorschlag, NAECHSTE } from '@shared/protokolle/vorschlaege';
import { ProtokollAnsicht } from './ProtokollAnsicht';
import { VorschlaegeKasten, VorschlagZeile } from './Vorschlaege';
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
    expect(zeilen[1].textContent).toContain('Kaffee');
    fireEvent.click(screen.getByRole('button', { name: /Bau/ }));
    expect(screen.getByText(/Die Notizen aus der letzten Sitzung/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Streichen' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Zurückziehen' })).toBeNull();
  });

  it('mehrmals vertagt: „2‑mal“ mit geschütztem Bindestrich', () => {
    const zweimal = { ...VERTAGT, vertagt: { ...VERTAGT.vertagt!, mal: 2 } };
    render(<VorschlaegeKasten liste={[zweimal]} ich={1} fehler={null} aktionen={{}} />);
    expect(screen.getByRole('listitem').textContent).toContain('2. Februar · 2\u2011mal · von');
  });

  describe('in der Zeile der Karte', () => {
    const zeile = (v: typeof VERTAGT, direkt: boolean) => {
      const alle = {
        uebernehmen: () => Promise.resolve(),
        naechstesMal: () => Promise.resolve(),
        ablehnen: vi.fn(),
      };
      render(
        <VorschlagZeile v={v} ich={1} direkt={direkt} aktionen={alle} auf onKlick={vi.fn()} />,
      );
      return screen.getAllByRole('button').map((b) => b.textContent);
    };

    it('„Direkt eintragen“: ein vertagter Punkt kommt nie von selbst – er wird wie sonst entschieden', () => {
      expect(zeile(VERTAGT, true).slice(1)).toEqual(['Übernehmen', 'Nächstes Mal', 'Streichen']);
      expect(screen.queryByText('kommt ins Protokoll')).toBeNull();
    });

    it('„Direkt eintragen“: ein normaler Vorschlag hat weiter keine Knöpfe', () => {
      expect(zeile(NORMAL, true)).toHaveLength(1);
    });

    it('gestrichen heißt „gestrichen“, abgelehnt „abgelehnt“', () => {
      zeile(ablehnen(VERTAGT, '', ICH, AM), false);
      expect(screen.getByText('gestrichen')).toBeTruthy();
      expect(screen.queryByText('abgelehnt')).toBeNull();
      cleanup();
      zeile(ablehnen(NORMAL, '', ICH, AM), false);
      expect(screen.getByText('abgelehnt')).toBeTruthy();
    });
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
