// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BlockNoteEditor, type PartialBlock } from '@blocknote/core';
import { _bremseLoesen, _vergissCsrf } from '@ui/ct/verbindung';
import { textAus, type Block } from '@shared/protokolle/dokument';
import {
  punktInhalt,
  punktVertagen,
  punktZurueckholen,
  vertagId,
  vertagtBloecke,
  vertagtePunkte,
} from '@shared/protokolle/vertagen';
import { bloeckeEinfuegen } from './bloeckeEinfuegen';
import { demoStarten } from './demo';
import { schema, TABELLEN } from './editorSchema';
import { einhaengen } from './editorTest.testutil';
import { ladeMitarbeit } from './lesen';
import { protokollLesen } from './schreiben';
import { vertagtSchreiben, vorschlagSchreiben, vorschlagWerte } from './vorschlaegeSchreiben';

/** V1a in der Demo: Die vertagten Punkte sind lesbar, und ihre Blöcke kommen unverändert durch den echten Editor. */
const echtesFetch = window.fetch;
type Teil = PartialBlock<
  typeof schema.blockSchema,
  typeof schema.inlineContentSchema,
  typeof schema.styleSchema
>;

beforeEach(() => {
  _vergissCsrf();
  _bremseLoesen();
  (window as { settings?: { base_url?: string } }).settings = { base_url: 'https://ct.test/' };
  demoStarten('x');
});
afterEach(() => {
  window.fetch = echtesFetch;
  delete (window as { settings?: unknown }).settings;
  vi.restoreAllMocks();
});

const einfuegen = (bloecke: Block[]) => {
  const editor = einhaengen(
    BlockNoteEditor.create({ schema, tables: TABELLEN, initialContent: [{ id: 'L' }] as Teil[] }),
  );
  bloeckeEinfuegen(editor, bloecke, null);
  return editor.document as unknown as Block[];
};
const kurz = (bs: readonly Block[]) => bs.map((b) => [b.id, b.type, textAus(b.content)]);

describe('Demo: vertagte Punkte', () => {
  it('beide kommen mit ihren Notizen durch den Editor', async () => {
    const { vorschlaege } = await ladeMitarbeit(20, { mitarbeit: 61 });
    const vertagt = vertagtePunkte(vorschlaege, 'demo-sept');
    expect([...vertagt.keys()]).toEqual(['s-p2', 's-p5']);
    const alt = await protokollLesen({ modul: 20, kategorie: 60, sitzung: 'demo-sept' });
    for (const [punkt, v] of vertagt) {
      const bloecke = vertagtBloecke(v, punktInhalt(alt.dokument!, punkt), 'Europe/Berlin');
      expect(bloecke.length).toBeGreaterThan(3);
      expect(kurz(einfuegen(bloecke).slice(0, bloecke.length))).toEqual(kurz(bloecke));
    }
  });

  it('Anlegen und Ändern eines vertagten Vorschlags kommt an', async () => {
    const ort = { modul: 20, kategorie: 61 };
    const ich = { person: 1, name: 'Alwin Friesen' };
    const neu = await vertagtSchreiben(ort, vertagId('demo-entwurf', 'x'), (bisher) =>
      punktVertagen(bisher, {
        gruppe: 11,
        sitzung: 'demo-entwurf',
        beginn: '2026-10-21T17:00:00Z',
        punkt: 'x',
        titel: 'Neu',
        vorschlaege: [],
        ich,
        am: '2026-10-21T19:00:00Z',
      }),
    );
    expect(neu.stand).toBe('offen');
    await vorschlagSchreiben(ort, neu.id, (v) => punktZurueckholen(v, ich, '2026-10-21T19:01:00Z'));
    const da = (await vorschlagWerte(ort)).find((v) => v.id === neu.id);
    expect(da?.stand).toBe('zurueckgezogen');
  });

  it('Link, Tabelle, Haken und Unterpunkt bleiben erhalten', () => {
    const t = (text: string) => [{ type: 'text', text, styles: {} }];
    const quelle: Block[] = [
      { id: 'p', type: 'heading', props: { level: 1 }, content: t('Bau'), children: [] },
      {
        id: 'l',
        type: 'paragraph',
        content: [{ type: 'link', href: 'https://x.test/', content: t('Plan') }],
        children: [],
      },
      { id: 'u', type: 'heading', props: { level: 2 }, content: t('Dach'), children: [] },
      { id: 'c', type: 'checkListItem', props: { checked: true }, content: t('A'), children: [] },
      {
        id: 'tab',
        type: 'table',
        content: { type: 'tableContent', rows: [{ cells: [t('Was'), t('Wer')] }] },
        children: [],
      },
    ];
    const v = {
      id: 'vertagt-s-1',
      titel: 'Bau',
      verlauf: [],
      vertagt: { sitzung: 's', punkt: 'p', beginn: '2027-02-02T18:00:00Z', mal: 1 },
    } as unknown as Parameters<typeof vertagtBloecke>[0];
    const dok = einfuegen(vertagtBloecke(v, quelle, 'Europe/Berlin'));
    const json = JSON.stringify(dok);
    expect(json).toContain('https://x.test/');
    expect(json).toContain('"checked":true');
    expect(json).toContain('Wer');
    expect(dok.map((b) => b.type).slice(0, 6)).toEqual([
      'heading',
      'paragraph',
      'paragraph',
      'heading',
      'checkListItem',
      'table',
    ]);
  });
});
