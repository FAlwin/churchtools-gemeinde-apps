/**
 * **Die Dienstgruppen als Kacheln der Einrichtung** (Variante B, Alwin 28.12.2026) – welcher Punkt zu welcher Dienstgruppe
 * gehört und wie eine Lücke in einfachen Worten heißt. Die Regeln der Kacheln stehen in `@shared/ct/einrichtungKacheln`.
 */
import type { Befund, JedesRecht } from '../ct/einrichtung';
import type { KachelAngabe } from '../ct/einrichtungKacheln';
import { MEHR_ARTEN, MEHR_LUECKEN } from './einrichtungMehr';
import {
  EVENTS_PUNKT,
  KALENDER_PUNKT,
  leitungPunktId,
  rollenLagen,
  type Auswahl,
  type Namen,
} from './einrichtungSoll';
import { schublade } from './entwuerfe';
import { EINSTELLUNGEN_KATEGORIE } from './liveEinstellungen';
import { VERLAUF_KATEGORIE } from './liveVerlaufSpeicher';
import { antwortenSchublade } from './verfuegbarkeit';

const LIVE = 'In der Live-Ansicht fehlen Zeitkonto und Rückblick';

export function dienstgruppenKacheln(a: Auswahl, namen: Namen): KachelAngabe {
  /** Punkt → Dienstgruppen. */
  const zu = new Map<string, string[]>();
  /** Kürzel einer Ablage → ihre Dienstgruppe und wie sie heißt, wenn etwas fehlt. */
  const ablagen = new Map<string, { gruppe: string | null; satz: string }>([
    [
      EINSTELLUNGEN_KATEGORIE.kuerzel,
      { gruppe: null, satz: 'Die Einstellungen der Gemeinde sind noch nicht ganz eingerichtet' },
    ],
    [VERLAUF_KATEGORIE.kuerzel, { gruppe: null, satz: LIVE }],
  ]);
  for (const d of a.dienstgruppen) {
    const id = String(d.id);
    const g = { id: d.id, name: namen.dienstgruppe(d.id) };
    zu.set(leitungPunktId(d.id), [id]);
    for (const [k, satz] of [
      [schublade(g), 'Entwürfe und Personenliste sind noch nicht ganz eingerichtet'],
      [antwortenSchublade(g), '„Verfügbarkeit“ ist noch nicht ganz eingerichtet'],
    ] as const) {
      zu.set(`ablage:${k.kuerzel}`, [id]);
      ablagen.set(k.kuerzel, { gruppe: id, satz });
    }
  }
  const rollen = new Map(rollenLagen(a, namen).map((l) => [l.rolle, l]));
  for (const l of rollen.values()) {
    const ids = (x: readonly { id: number }[]) => x.map((d) => String(d.id));
    for (const art of ['mitmachen', 'frei']) zu.set(`${art}:${l.rolle}`, ids(l.mitarbeit));
    for (const art of ['planen', 'planungsrecht', ...MEHR_ARTEN])
      zu.set(`${art}:${l.rolle}`, ids(l.planer));
  }

  const lueckeVon = (r: JedesRecht, punktId: string): { gruppe: string | null; satz: string } => {
    if ('recht' in r) {
      if (r.kategorie === null)
        return { gruppe: null, satz: 'Der Dienstplaner ist nicht zu sehen' };
      const da = ablagen.get(r.kategorie);
      // Wer den Verlauf sieht, hat Zeitkonto und Rückblick – es fehlt dann nur das Mitschreiben.
      if (da?.satz === LIVE && r.recht !== 'kategorieSehen' && r.recht !== 'datenSehen')
        return { gruppe: null, satz: 'Die Live-Ansicht kann nicht mitschreiben' };
      return da ?? { gruppe: null, satz: 'Es fehlen Rechte an einer Ablage' };
    }
    if (punktId.startsWith('planungsrecht:'))
      return { gruppe: String(r.dataId), satz: 'Das Planungsrecht fehlt' };
    if (punktId.startsWith('frei:'))
      return { gruppe: null, satz: 'Selbst in freie Dienste eintragen geht nicht' };
    const mehr = MEHR_ARTEN.find((art) => punktId.startsWith(`${art}:`));
    if (mehr) return { gruppe: null, satz: MEHR_LUECKEN[mehr] };
    return { gruppe: null, satz: 'Angaben zum eigenen Team sind nicht zu sehen' };
  };

  const luecken = ({ punkt, stand }: Befund, kachel?: string): string[] => {
    if (stand.art !== 'fehlt') return [];
    if (punkt.id === EVENTS_PUNKT || punkt.id === KALENDER_PUNKT)
      return ['Einige Personen sehen keine Termine'];
    if (punkt.id.startsWith('leitung:')) return ['Niemand kann planen'];
    if (punkt.art === 'ablage')
      return [ablagen.get(punkt.kategorie.kuerzel)?.satz ?? 'Eine Ablage fehlt'];
    // Entzogenes fehlt genauso – nur ergänzt die App es nicht (das sagt der Satz am Punkt).
    const alle = [...stand.rechte, ...(stand.entzogen ?? [])]
      .map((r) => lueckeVon(r, punkt.id))
      .filter((l) => kachel === undefined || l.gruppe === null || l.gruppe === kachel);
    const saetze = [...new Set(alle.map((l) => l.satz))];
    // Fehlt schon das Sehen, sagt „kann nicht mitschreiben“ nichts Neues.
    return saetze.includes(LIVE)
      ? saetze.filter((s) => s !== 'Die Live-Ansicht kann nicht mitschreiben')
      : saetze;
  };

  return {
    einheit: { eine: 'Dienstgruppe', viele: 'Dienstgruppen' },
    danach:
      'Danach sehen alle, die mitmachen, ihre Dienste und können antworten. Wer plant, kann Entwürfe speichern.',
    liste: a.dienstgruppen.map((d) => ({
      id: String(d.id),
      titel: namen.dienstgruppe(d.id),
      unter: d.gruppen.length === 1 ? '1 Gruppe' : `${d.gruppen.length} Gruppen`,
    })),
    zu: (id) => zu.get(id) ?? [],
    luecken,
    wer: (p) => {
      const [art, rolle] = p.id.split(':');
      const l = p.art === 'rechte' ? rollen.get(Number(rolle)) : undefined;
      if (!l) return null;
      return {
        kreis: art,
        alle:
          art === 'mitmachen'
            ? 'bei allen, die mitmachen'
            : art === 'planen'
              ? 'bei allen, die planen'
              : 'bei allen, die es haben sollen',
        einer: `„${namen.rolle(l.gruppe, l.rolle)?.name ?? `Rolle ${l.rolle}`}“ in „${namen.gruppe(l.gruppe)}“`,
      };
    },
  };
}
