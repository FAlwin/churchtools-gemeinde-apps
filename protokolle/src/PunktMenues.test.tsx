// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, within } from '@testing-library/react';
import { BlockNoteEditor, type PartialBlock } from '@blocknote/core';
import type { Block } from '@shared/protokolle/dokument';
import { schema, TABELLEN, type ProtokollEditor } from './editorSchema';
import { einhaengen } from './editorTest.testutil';
import { PunktMenues, type PunktVertagen } from './PunktMenues';
import { KLASSE } from './punktMarken';

/** **„⋯“ und Vermerk am Punkt** (V1b) im echten Editor: an welchen Blöcken sie hängen und dass das Signal nichts ändert. */
afterEach(cleanup);

type Teil = PartialBlock<
  typeof schema.blockSchema,
  typeof schema.inlineContentSchema,
  typeof schema.styleSchema
>;

const h = (id: string, titel = id, level = 1): Block => ({
  id,
  type: 'heading',
  props: { level },
  content: titel ? [{ type: 'text', text: titel, styles: {} }] : [],
});
const p = (id: string): Block => ({
  id,
  type: 'paragraph',
  content: [{ type: 'text', text: id, styles: {} }],
});
const DOK: Block[] = [
  h('a', 'Bau'),
  p('at'),
  h('a1', 'Unterpunkt', 2),
  h('fest', 'Offene To-Dos'),
  { id: 'v', type: 'verweis', props: { art: 'offeneAufgaben' } },
  h('leer', ''),
  h('b', 'Neue Stühle'),
];

function aufbau(
  props: { bearbeitbar?: boolean; vertagt?: string[]; tun?: PunktVertagen['tun'] } = {},
) {
  const editor: ProtokollEditor = einhaengen(
    BlockNoteEditor.create({ schema, tables: TABELLEN, initialContent: DOK as Teil[] }),
  );
  const tun = vi.fn();
  const jsx = (x: typeof props) => (
    <PunktMenues
      editor={editor}
      bearbeitbar={x.bearbeitbar ?? true}
      vertagen={{ vertagt: new Set(x.vertagt), tun: x.tun === undefined ? tun : x.tun }}
    />
  );
  const r = render(jsx(props));
  const dom = editor._tiptapEditor.view.dom;
  /** Zu jedem „⋯“ sein Name und der Block, vor dem es steht. */
  const knoepfe = () =>
    [...dom.querySelectorAll(`.${KLASSE.platz}`)].map((el) => [
      (el.nextElementSibling as HTMLElement).dataset.id ??
        el.nextElementSibling?.querySelector<HTMLElement>('[data-id]')?.dataset.id,
      within(el as HTMLElement)
        .getByRole('button')
        .getAttribute('aria-label'),
    ]);
  const vermerkt = () => [...dom.querySelectorAll(`.${KLASSE.vertagt}`)].map((e) => e.textContent);
  return { editor, tun, dom, knoepfe, vermerkt, neu: (x: typeof props) => r.rerender(jsx(x)) };
}
const BEIDE = [
  ['a', 'Mehr zu „Bau“'],
  ['b', 'Mehr zu „Neue Stühle“'],
];

describe('„⋯“ am Punkt', () => {
  it('nur an vertagbaren Punkten: nicht am Unterpunkt, am festen Punkt oder ohne Titel', () => {
    expect(aufbau().knoepfe()).toEqual(BEIDE);
  });

  it('nicht beim Mitlesen und nicht ohne „Mitarbeit“ – der Vermerk bleibt', () => {
    const t = aufbau({ vertagt: ['a'] });
    expect(t.knoepfe()).toHaveLength(2);
    t.neu({ vertagt: ['a'], bearbeitbar: false });
    expect(t.knoepfe()).toEqual([]);
    expect(t.vermerkt()).toEqual(['Bau']);
    t.neu({ vertagt: ['a'], tun: null });
    expect(t.knoepfe()).toEqual([]);
    expect(t.vermerkt()).toEqual(['Bau']);
  });

  it('ein Eintrag je nach Stand – erst Menü zu, dann die Aktion', () => {
    const offen: boolean[] = [];
    const tun = vi.fn(() => void offen.push(false));
    const t = aufbau({ vertagt: ['b'], tun });
    const waehle = (i: number, eintrag: string) => {
      const el = t.dom.querySelectorAll<HTMLElement>(`.${KLASSE.platz}`)[i];
      fireEvent.click(within(el).getByRole('button'));
      expect(within(el).getAllByRole('menuitem')).toHaveLength(1);
      fireEvent.click(within(el).getByRole('menuitem', { name: eintrag }));
      expect(within(el).queryByRole('menuitem')).toBeNull();
    };
    waehle(0, 'Aufs nächste Mal');
    expect(tun).toHaveBeenLastCalledWith('vertagen', 'a', 'Bau');
    waehle(1, 'Doch heute besprechen');
    expect(tun).toHaveBeenLastCalledWith('zurueck', 'b', 'Neue Stühle');
    expect(tun).toHaveBeenCalledTimes(2);
  });

  it('das Signal ändert nichts am Dokument: kein `onChange`, kein Schritt in „Rückgängig“', () => {
    const t = aufbau();
    const geaendert = vi.fn();
    const transaktionen: boolean[] = [];
    t.editor.onChange(geaendert);
    t.editor._tiptapEditor.on('transaction', ({ transaction }) =>
      transaktionen.push(transaction.docChanged),
    );
    const vorher = JSON.stringify(t.editor.document);
    t.neu({ vertagt: ['a'] });
    t.neu({ vertagt: ['a', 'b'] });
    t.neu({ vertagt: ['a', 'b'] }); // derselbe Inhalt: gar kein Signal
    expect(transaktionen).toEqual([false, false]);
    expect(geaendert).not.toHaveBeenCalled();
    expect(JSON.stringify(t.editor.document)).toBe(vorher);
    // Rückgängig nimmt die Eingabe davor zurück, nicht den Vermerk.
    act(() => void t.editor.updateBlock('at', { content: 'geändert' }));
    t.neu({ vertagt: ['a'] });
    act(() => void t.editor.undo());
    expect(JSON.stringify(t.editor.document)).toBe(vorher);
    expect(t.vermerkt()).toEqual(['Bau']);
  });
});

describe('Knopf und Vermerk hängen am richtigen Block', () => {
  it('Tippen in der Überschrift: Name folgt, die Plätze im Editor bleiben dieselben Elemente', () => {
    const t = aufbau({ vertagt: ['a'] });
    const vorher = [...t.dom.querySelectorAll(`.${KLASSE.platz}`)];
    act(() => {
      t.editor.setTextCursorPosition('a', 'end');
      t.editor.insertInlineContent('stelle');
    });
    expect(t.knoepfe()[0]).toEqual(['a', 'Mehr zu „Baustelle“']);
    expect(t.vermerkt()).toEqual(['Baustelle']);
    expect([...t.dom.querySelectorAll(`.${KLASSE.platz}`)]).toEqual(vorher);
  });

  it('Umordnen', () => {
    const t = aufbau({ vertagt: ['b'] });
    const dok = t.editor.document;
    act(() => void t.editor.replaceBlocks(dok, [dok[6], ...dok.slice(0, 6)] as Teil[]));
    expect(t.knoepfe()).toEqual([BEIDE[1], BEIDE[0]]);
    expect(t.vermerkt()).toEqual(['Neue Stühle']);
  });

  it('Umordnen beim Mitlesen (kein „⋯“, also kein neues Signal): der Vermerk wandert mit', () => {
    const t = aufbau({ vertagt: ['b'], bearbeitbar: false });
    const dok = t.editor.document;
    act(() => void t.editor.replaceBlocks(dok, [dok[6], ...dok.slice(0, 6)] as Teil[]));
    expect(t.vermerkt()).toEqual(['Neue Stühle']);
  });

  it('Ersetzen durch gleich benannte Blöcke (Mitlesen): nichts geht verloren', () => {
    const t = aufbau({ vertagt: ['b'] });
    act(() => void t.editor.replaceBlocks(t.editor.document, DOK as Teil[]));
    expect(t.knoepfe()).toEqual(BEIDE);
    expect(t.vermerkt()).toEqual(['Neue Stühle']);
  });

  it('neue Überschrift, Löschen, Rückgängig', () => {
    const t = aufbau({ vertagt: ['b'] });
    act(() => void t.editor.insertBlocks([h('neu', 'Neu') as Teil], 'a', 'before'));
    expect(t.knoepfe().map((k) => k[0])).toEqual(['neu', 'a', 'b']);
    act(() => void t.editor.removeBlocks(['b']));
    expect(t.knoepfe().map((k) => k[0])).toEqual(['neu', 'a']);
    expect(t.vermerkt()).toEqual([]);
    act(() => void t.editor.undo());
    expect(t.knoepfe().map((k) => k[0])).toContain('b');
    expect(t.vermerkt()).toEqual(['Neue Stühle']);
  });

  it('ein Punkt wird fest (Verweis eingefügt) oder verliert den Titel: kein „⋯“ mehr', () => {
    const t = aufbau();
    act(
      () =>
        void t.editor.insertBlocks(
          [{ type: 'verweis', props: { art: 'anwesenheit' } }],
          'at',
          'after',
        ),
    );
    expect(t.knoepfe()).toEqual([BEIDE[1]]);
    act(() => void t.editor.updateBlock('b', { content: [] }));
    expect(t.knoepfe()).toEqual([]);
  });
});
