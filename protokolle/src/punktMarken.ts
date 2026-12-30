import { createExtension } from '@blocknote/core';
import { Plugin, PluginKey, type EditorState } from 'prosemirror-state';
import { Decoration, DecorationSet } from 'prosemirror-view';
import type { ProtokollEditor } from './editorSchema';

/**
 * **„⋯“ und Vermerk „vertagt“ am Tagesordnungspunkt** (V1b) – gezeichnet als Dekoration, nie als Text im Dokument.
 *
 * - Der **Platz für „⋯“** ist ein leeres Element VOR der Blockhülle, nicht in der Überschrift: Ein Knopf im Textfluss stört
 *   den Cursor (Safari). Es ist 0 hoch; React zeichnet das Menü hinein (`PunktMenues.tsx`).
 * - Der **Vermerk** ist eine Klasse am Blockinhalt; das Etikett zeichnet `DokumentEditor.scss`.
 *
 * Welche Punkte das sind, sagt React (`punktMarkenSetzen`) – die Regel `istVertagbar` steht nur in `shared/`. Dieses Signal
 * ändert das Dokument nicht: kein `onChange`, kein Speichern, keine Sperre, kein Schritt in „Rückgängig“.
 */

type Doc = EditorState['doc'];

/** Die Elemente im Editor, in die das Menü gezeichnet wird: Block-ID → Element. */
export class MenuePlaetze {
  private stand: ReadonlyMap<string, HTMLElement> = new Map();
  private hoerer = new Set<() => void>();

  lesen = (): ReadonlyMap<string, HTMLElement> => this.stand;
  abonnieren = (h: () => void): (() => void) => {
    this.hoerer.add(h);
    return () => void this.hoerer.delete(h);
  };
  da(id: string, el: HTMLElement) {
    this.setzen(new Map(this.stand).set(id, el));
  }
  /** Nur, wenn es noch dieses Element ist – beim Umordnen kommt das neue, bevor das alte geht. */
  weg(id: string, el: Node) {
    if (this.stand.get(id) !== el) return;
    const neu = new Map(this.stand);
    neu.delete(id);
    this.setzen(neu);
  }
  private setzen(neu: ReadonlyMap<string, HTMLElement>) {
    this.stand = neu;
    this.hoerer.forEach((h) => h());
  }
}

export interface PunktMarken {
  /** Punkte mit „⋯“. */
  menue: readonly string[];
  /** Punkte mit dem Vermerk „vertagt“. */
  vertagt: ReadonlySet<string>;
  plaetze: MenuePlaetze;
}

interface Zustand {
  marken: PunktMarken | null;
  /** Reihenfolge, Art und Stufe der Blöcke der obersten Ebene – ändert sie sich nicht, werden die Marken nur verschoben. */
  aufbau: string;
  deko: DecorationSet;
}

export const KLASSE = {
  platz: 'protokoll-punkt-menue',
  mitMenue: 'protokoll-punkt-mit-menue',
  vertagt: 'protokoll-punkt-vertagt',
} as const;

const SCHLUESSEL = new PluginKey<Zustand>('protokoll-punkt-marken');

function aufbauVon(doc: Doc): string {
  const teile: string[] = [];
  doc.firstChild?.forEach((huelle) => {
    const b = huelle.firstChild;
    teile.push(`${huelle.attrs.id}:${b?.type.name}:${b?.attrs.level ?? ''}`);
  });
  return teile.join('|');
}

function platz(id: string, pos: number, plaetze: MenuePlaetze): Decoration {
  return Decoration.widget(
    pos,
    () => {
      const el = document.createElement('div');
      el.className = KLASSE.platz;
      plaetze.da(id, el);
      return el;
    },
    {
      side: -1,
      key: `punkt-menue-${id}`,
      ignoreSelection: true,
      stopEvent: () => true,
      destroy: (el) => plaetze.weg(id, el),
    },
  );
}

function bauen(doc: Doc, marken: PunktMarken | null): DecorationSet {
  if (!marken) return DecorationSet.empty;
  const menue = new Set(marken.menue);
  const deko: Decoration[] = [];
  // Dokument → Blockgruppe (Inhalt ab 1) → Blockhülle (`offset`) → Blockinhalt (eine Stelle weiter).
  doc.firstChild?.forEach((huelle, offset) => {
    const inhalt = huelle.firstChild;
    const id: unknown = huelle.attrs.id;
    if (typeof id !== 'string' || inhalt?.type.name !== 'heading') return;
    if (Number(inhalt.attrs.level ?? 1) !== 1) return;
    const mitMenue = menue.has(id);
    const klassen = [
      ...(mitMenue ? [KLASSE.mitMenue] : []),
      ...(marken.vertagt.has(id) ? [KLASSE.vertagt] : []),
    ];
    if (!klassen.length) return;
    if (mitMenue) deko.push(platz(id, 1 + offset, marken.plaetze));
    const von = 1 + offset + 1;
    deko.push(Decoration.node(von, von + inhalt.nodeSize, { class: klassen.join(' ') }));
  });
  return DecorationSet.create(doc, deko);
}

/** Hängt am Überschrift-Block (`editorSchema.ts`). */
export const punktMarken = createExtension({
  key: 'protokoll-punkt-marken',
  prosemirrorPlugins: [
    new Plugin<Zustand>({
      key: SCHLUESSEL,
      state: {
        init: (_, s) => ({ marken: null, aufbau: aufbauVon(s.doc), deko: DecorationSet.empty }),
        apply: (tr, alt) => {
          const neu = tr.getMeta(SCHLUESSEL) as PunktMarken | undefined;
          if (!neu && !tr.docChanged) return alt;
          const marken = neu ?? alt.marken;
          const aufbau = tr.docChanged ? aufbauVon(tr.doc) : alt.aufbau;
          // Tippen: nur verschieben. Ersetzt jemand Blöcke durch gleich benannte, gehen Marken dabei verloren – dann neu.
          if (!neu && aufbau === alt.aufbau) {
            const deko = alt.deko.map(tr.mapping, tr.doc);
            if (deko.find().length === alt.deko.find().length) return { marken, aufbau, deko };
          }
          return { marken, aufbau, deko: bauen(tr.doc, marken) };
        },
      },
      props: { decorations: (s) => SCHLUESSEL.getState(s)?.deko },
    }),
  ],
});

/** **Welche Punkte „⋯“ und Vermerk tragen** – ein reines Signal an die Anzeige, keine Änderung am Dokument. */
export function punktMarkenSetzen(editor: ProtokollEditor, marken: PunktMarken): void {
  editor.transact((tr) => {
    tr.setMeta(SCHLUESSEL, marken);
    tr.setMeta('addToHistory', false);
  });
}
