/**
 * **Aus Befunden werden Sätze** (ER-7b) – je Gruppe, in den Worten des Fensters „Gruppe einrichten“, ohne
 * Fachwörter und Rechte-Nummern. Reine Regeln; gelesen wird in `./einrichtungPruefen`.
 */
import { istFremd, type Befund, type JedesRecht } from '@shared/ct/einrichtung';
import type { KachelAngabe } from '@shared/ct/einrichtungKacheln';
import { STUFEN, type Stufe } from '@shared/protokolle/einrichten';
import { KUERZEL_VORLAGEN, kuerzelLesen } from '@shared/protokolle/speicher';

export interface GruppenErgebnis {
  id: number;
  name: string;
  /** Was nicht stimmt, je ein Satz. */
  abweichungen: string[];
  /** Was sich nicht sagen ließ, je ein Satz mit dem Grund. */
  ungeprueft: string[];
}

export interface RolleMitStufe {
  name: string;
  stufe: Stufe;
}

const VERB = {
  kategorieSehen: 'ansehen',
  datenSehen: 'ansehen',
  datenAnlegen: 'anlegen',
  datenAendern: 'ändern',
  datenLoeschen: 'löschen',
} as const;

const ablageWort = (kuerzel: string): string => {
  if (kuerzel === KUERZEL_VORLAGEN) return 'Vorlagen';
  return kuerzelLesen(kuerzel)?.art === 'mitarbeit' ? 'To-Dos und Vorschläge' : 'Protokolle';
};

/** Rechte in Worten, je Ablage zusammengefasst: „Protokolle ansehen, ändern“. */
function rechteText(rechte: readonly JedesRecht[]): string {
  const ablagen = new Map<string, Set<string>>();
  const rest: string[] = [];
  for (const r of rechte) {
    if (istFremd(r)) rest.push(r.text);
    else if (r.recht === 'modulSehen' || r.kategorie === null) rest.push('die Erweiterung sehen');
    else {
      const wort = ablageWort(r.kategorie);
      ablagen.set(wort, (ablagen.get(wort) ?? new Set()).add(VERB[r.recht]));
    }
  }
  return [...[...ablagen].map(([wort, v]) => `${wort} ${[...v].join(', ')}`), ...rest].join(' · ');
}

const rolleIn = (b: Befund): number | null => (b.punkt.art === 'rechte' ? b.punkt.ziel.id : null);

const rolleText = (r: RolleMitStufe): string =>
  `Rolle „${r.name}“ (Stufe „${STUFEN.find((s) => s.wert === r.stufe)?.text ?? r.stufe}“)`;

/** Warum ein Punkt ohne Urteil blieb. */
function grund(b: Befund, ungelesen: string): string {
  const id = b.punkt.id;
  const versteckt = b.stand.art === 'nichtPruefbar' && b.stand.versteckt;
  if (id.endsWith(':lesen')) return ungelesen;
  if (b.punkt.art === 'ablage')
    return `Ob die Ablage „${b.punkt.kategorie.name}“ da ist, lässt sich nicht sagen: Du siehst nicht alle Ablagen.`;
  if (id.endsWith(':kalender'))
    return 'Der Kalender für die Sitzungstermine ist für dich nicht zu sehen – er ist gelöscht oder unsichtbar.';
  if (id.endsWith(':einstellung'))
    return 'Die Einstellung ließ sich nicht prüfen: Ihre Ablage ist für dich vielleicht unsichtbar.';
  return versteckt
    ? 'Nicht alle Rechte ließen sich prüfen: Du siehst nicht alle Ablagen.'
    : 'ChurchTools hat nicht geantwortet oder die Rolle nicht genannt.';
}

/**
 * Die Sätze einer Gruppe. Alle fehlenden Rechte einer Rolle stehen in **einem** Satz. `ungelesen`: der Grund, wenn
 * die Gruppe selbst sich nicht lesen ließ.
 */
export function saetzeAus(
  befunde: readonly Befund[],
  luecken: KachelAngabe['luecken'],
  rollen: ReadonlyMap<number, RolleMitStufe>,
  ungelesen: string,
): Pick<GruppenErgebnis, 'abweichungen' | 'ungeprueft'> {
  const abweichungen: string[] = [];
  const ungeprueft = new Set<string>();
  const fehlt = new Map<number, { fehlt: JedesRecht[]; entzogen: JedesRecht[] }>();
  for (const b of befunde) {
    const rolle = rolleIn(b);
    if (b.stand.art === 'nichtPruefbar') {
      const r = rolle === null ? undefined : rollen.get(rolle);
      ungeprueft.add(r ? `${rolleText(r)}: ${grund(b, ungelesen)}` : grund(b, ungelesen));
    } else if (b.stand.art === 'fehlt') {
      if (rolle === null) abweichungen.push(...luecken(b).map((l) => `${l}.`));
      else {
        const x = fehlt.get(rolle) ?? { fehlt: [], entzogen: [] };
        x.fehlt.push(...b.stand.rechte);
        x.entzogen.push(...(b.stand.entzogen ?? []));
        fehlt.set(rolle, x);
      }
    }
  }
  for (const [rolle, x] of fehlt) {
    const r = rollen.get(rolle);
    const wer = r ? rolleText(r) : 'Eine Rolle';
    if (x.fehlt.length) abweichungen.push(`${wer}: Es fehlt: ${rechteText(x.fehlt)}.`);
    if (x.entzogen.length)
      abweichungen.push(`${wer}: In ChurchTools entzogen ist ${rechteText(x.entzogen)}.`);
  }
  return { abweichungen, ungeprueft: [...ungeprueft] };
}
