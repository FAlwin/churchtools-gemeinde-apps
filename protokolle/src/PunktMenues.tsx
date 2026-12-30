import { useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { MehrMenue } from '@ui/bedienung/MehrMenue';
import { HANDY_BREITE, useMedienAbfrage } from '@ui/bedienung/useMedienAbfrage';
import { Icon } from '@ui/icons/icons';
import { textAus, type Block } from '@shared/protokolle/dokument';
import { istVertagbar } from '@shared/protokolle/vertagen';
import type { ProtokollEditor } from './editorSchema';
import { MenuePlaetze, punktMarkenSetzen } from './punktMarken';

/** Vertagen am Punkt – was der Editor dafür vom Bildschirm bekommt. */
export interface PunktVertagen {
  /** Die vertagten Punkte dieses Protokolls (Block-IDs der Überschriften). */
  vertagt: ReadonlySet<string>;
  /** Aufs nächste Mal bzw. zurück; `null`: hier nicht möglich (kein „⋯“, der Vermerk bleibt). */
  tun: ((art: 'vertagen' | 'zurueck', blockId: string, titel: string) => void) | null;
}

interface MenuePunkt {
  id: string;
  titel: string;
}

const vertagbare = (dokument: readonly Block[]): MenuePunkt[] =>
  dokument
    .filter((b) => b.type === 'heading' && istVertagbar(dokument, b.id))
    .map((b) => ({ id: b.id, titel: textAus(b.content).trim() }));

const gleich = (a: readonly MenuePunkt[], b: readonly MenuePunkt[]) =>
  a.length === b.length && a.every((p, i) => p.id === b[i].id && p.titel === b[i].titel);

const TRENNER = '\n';

/**
 * **Das stille „⋯“ rechts in der Zeile jedes vertagbaren Punkts** (V1b, Variante C) – je Punkt ein Eintrag: „Aufs nächste
 * Mal“ oder „Doch heute besprechen“. Steht NEBEN `BlockNoteView` im React-Baum: So erreichen Tasten und Klicks im Menü den
 * Editor nicht. Den Platz im Dokument hält `punktMarken.ts` frei.
 */
export function PunktMenues({
  editor,
  bearbeitbar,
  vertagen: { vertagt, tun },
}: {
  editor: ProtokollEditor;
  bearbeitbar: boolean;
  vertagen: PunktVertagen;
}) {
  const [plaetze] = useState(() => new MenuePlaetze());
  const [punkte, setPunkte] = useState<readonly MenuePunkt[]>([]);
  const elemente = useSyncExternalStore(plaetze.abonnieren, plaetze.lesen);
  const handy = useMedienAbfrage(HANDY_BREITE);

  // Eigener Zuhörer: Er sieht auch, was `ersetzen` (Mitlesen) ändert – `onAenderung` meldet das bewusst nicht.
  useEffect(() => {
    const lesen = () => {
      const neu = vertagbare(editor.document);
      setPunkte((alt) => (gleich(alt, neu) ? alt : neu));
    };
    lesen();
    return editor.onChange(lesen);
  }, [editor]);

  // Als Text, damit nur ein anderer Inhalt den Editor anfasst – nicht jedes neue Array oder jeder getippte Buchstabe.
  const menue = bearbeitbar && tun ? punkte.map((p) => p.id).join(TRENNER) : '';
  const marken = [...vertagt].sort().join(TRENNER);
  useEffect(() => {
    punktMarkenSetzen(editor, {
      menue: menue ? menue.split(TRENNER) : [],
      vertagt: new Set(marken ? marken.split(TRENNER) : []),
      plaetze,
    });
  }, [editor, menue, marken, plaetze]);

  if (!tun) return null;
  return punkte.map((p) => {
    const el = elemente.get(p.id);
    if (!el) return null;
    const art = vertagt.has(p.id) ? 'zurueck' : 'vertagen';
    return createPortal(
      <MehrMenue
        titel={`Mehr zu „${p.titel}“`}
        handy={handy}
        optionen={[
          {
            label: art === 'zurueck' ? 'Doch heute besprechen' : 'Aufs nächste Mal',
            symbol: <Icon name={art === 'zurueck' ? 'undo' : 'calendar'} size={18} />,
            onClick: () => tun(art, p.id, p.titel),
          },
        ]}
      />,
      el,
      p.id,
    );
  });
}
