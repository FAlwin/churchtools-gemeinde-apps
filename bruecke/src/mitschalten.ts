/**
 * **ProPresenter schaltet die Live-Ansicht mit** (A17-2c-2): Geht in ProPresenter ein Eintrag unserer Playlist live, stellt
 * die Brücke die Live-Agenda in ChurchTools auf seinen Ablaufpunkt – **genau wie ein Klick in der Live-Ansicht**
 * (`wechselSchreiben` mit `wechselLageAus` aus `shared/ct/liveKlick.ts`, danach `verlaufSchreiben`), sonst stimmen Zeitkonto
 * und ± nicht. Ob und wohin geschaltet wird, entscheidet allein `mitschaltZiel` (`shared/propresenter/mitschalten.ts`).
 *
 * - **Was beim Eintreffen gilt, zählt:** Meldung, vorige Meldung, Sperre und Uhrzeit werden festgehalten, wenn die Meldung
 *   kommt – die vorige Meldung rückt bei JEDER Meldung weiter (auch während der Sperre). Nach jedem Verbinden ist die erste
 *   Meldung der Startwert und schaltet nie (§11).
 * - **Vorprüfung ohne Ablauf:** Alles, was sich ohne den Ablauf entscheidet (aus, Startwert, unverändert, nichts live,
 *   Sperre, fremde Playlist, anderer Termin, kein Ablaufpunkt), kostet keine Anfrage an ChurchTools. Erst danach werden Ablauf,
 *   Live-Stand und Live-Verlauf frisch gelesen und noch einmal entschieden.
 * - **Eins nach dem anderen:** Wechsel und das Nachtragen des Verlaufs laufen in einer Schlange – nie zwei zugleich.
 * - **Der Live-Verlauf geht nicht verloren:** Scheitert das Festhalten, bleiben die Wechsel in der Hand und werden bei jedem
 *   Mitschalten und jede Minute wieder versucht (`verlaufSchreiben` führt zusammen, Wiederholen schadet nicht). Die Kategorie
 *   „Live-Verlauf“ legt die Brücke **nie** an (`anlegen: false`) – sieht ihr Konto sie nicht, entstünde sonst eine zweite.
 */
import type { AltAnfragePort } from '@shared/ct/altSchnittstelle';
import { liveLesen, liveListe, liveSchreiben } from '@shared/ct/liveAgenda';
import { wechselLageAus, wechselSchreiben } from '@shared/ct/liveKlick';
import {
  enthaelt,
  gelesenUebernehmen,
  termintagBeginn,
  zusammenfuehren,
  type Wechsel,
} from '@shared/ct/liveVerlauf';
import { modulSuchen } from '@shared/ct/modulDaten';
import type { CtAgenda, CtEvent } from '@shared/ct/typen';
import type { VersionPort } from '@shared/ct/versionierterWert';
import { tagAusIso } from '@shared/ct/zeit';
import {
  verlaufLesen,
  verlaufSchreiben,
  type VerlaufGrund,
} from '@shared/dienstplan/liveVerlaufSpeicher';
import {
  mitschaltZiel,
  type MitschaltGrund,
  type MitschaltLage,
  type PpLive,
} from '@shared/propresenter/mitschalten';
import { ppLiveAus } from './ppPlaylist';
import type { MitschaltBasis } from './runde';
import { stoerungen } from './stoerungen';

export interface MitschaltUmgebung {
  ct: {
    daten<T>(pfad: string): Promise<T>;
    /** Jetzt nach der Uhr von ChurchTools (ms) – dieselbe Uhr wie die Sperre der Runde. */
    ctJetzt(): number;
  };
  alt: AltAnfragePort;
  /** Der Speicher der Erweiterung (Kategorie „Live-Verlauf“). */
  speicher: VersionPort;
  /** Wer die Erweiterung sucht – für die Meldung, wenn es sie nicht gibt. */
  wer: string;
  /**
   * Schalter „ProPresenter schaltet die Live-Ansicht mit“ – je Meldung neu gefragt: `mitschalten` aus `einstellungen.json`
   * UND der Planer-Schalter im Dienstplaner (`planerSchalter.ts`).
   */
  eingeschaltet: () => boolean;
  /** Termin, Merkliste und Sperre aus der Runde. */
  lage: () => MitschaltBasis;
  zeitzone: () => string;
  log: (text: string) => void;
}

/** Diese Gründe sind Alltag und kommen nicht ins Protokoll. */
const LEISE = new Set<MitschaltGrund>(['aus', 'unveraendert', 'nichts-live', 'fremde-playlist']);

const GRUND_TEXT: Record<MitschaltGrund, string> = {
  aus: 'Mitschalten ist aus',
  startwert: 'Startwert nach dem Verbinden – nur gemerkt',
  unveraendert: 'unverändert',
  'nichts-live': 'nichts live',
  'eigenes-schreiben': 'Wechsel nach eigenem Schreiben – nicht mitgeschaltet',
  'fremde-playlist': 'nicht aus unserer Playlist',
  'anderer-termin': 'die Playlist gehört nicht zum aktuellen Termin',
  'kein-punkt': 'kein Ablaufpunkt (eigener Eintrag oder Überschrift)',
  'nicht-im-ablauf': 'der Punkt steht nicht (mehr) im Ablauf',
  'vor-termintag': 'vor dem Termintag startet die Brücke Live nicht',
  'schon-dort': 'ChurchTools steht schon dort',
};

const VERLAUF_TEXT: Record<VerlaufGrund, string> = {
  abgemeldet: 'nicht angemeldet',
  'kein-recht': 'kein Recht an der Ablage „Dienstplaner: Live-Verlauf“',
  voruebergehend: 'ChurchTools antwortet gerade nicht',
  'nicht-angekommen': 'nachgelesen fehlt der Wechsel',
  'zu-gross': 'der Verlauf ist zu groß für einen Wert',
  'keine-kategorie':
    'die Ablage „Dienstplaner: Live-Verlauf“ fehlt oder ist für das Konto nicht sichtbar',
};

/** Was beim Eintreffen einer Meldung festgehalten wird – alles außer Ablauf, Live-Stand und Termintag. */
type Festgehalten = Omit<MitschaltLage, 'items' | 'ctStelle' | 'termintagAb'>;

const meldung = (f: unknown): string => (f instanceof Error ? f.message : String(f));

export function mitschalten(u: MitschaltUmgebung) {
  /** Die vorige Meldung; `null` = die nächste ist der Startwert. */
  let letzte: PpLive | null = null;
  let schlange: Promise<void> = Promise.resolve();
  let modulId: Promise<number> | null = null;
  /** Der Verlauf je Termin, wie zuletzt gelesen, samt eigener Wechsel. */
  const bekannt = new Map<number, Wechsel[]>();
  /** Eigene Wechsel, die (noch) nicht nachgelesen im Verlauf stehen. */
  const ausstehend = new Map<number, Wechsel[]>();
  const stoerung = stoerungen(u.log);

  const modul = (): Promise<number> =>
    (modulId ??= modulSuchen(u.speicher, u.wer).catch((f: unknown) => {
      modulId = null;
      throw f;
    }));

  const inSchlange = (arbeit: () => Promise<void>): Promise<void> =>
    (schlange = schlange.then(arbeit).catch((f: unknown) => u.log(`Mitschalten: ${meldung(f)}`)));

  /**
   * Den Verlauf frisch lesen – scheitert das, gilt der bekannte (vorübergehend ist nicht ungültig). Was die Brücke kennt und
   * im Gelesenen fehlt (von einem anderen Gerät überschrieben), steht wieder aus (`gelesenUebernehmen`, wie die Live-Ansicht).
   */
  async function verlaufHolen(terminId: number): Promise<Wechsel[]> {
    const r = await verlaufLesen(u.speicher, modul, terminId);
    if (r.ok) {
      const { alle, ausstehend: offen } = gelesenUebernehmen(
        bekannt.get(terminId) ?? [],
        r.wechsel,
      );
      bekannt.set(terminId, alle);
      if (offen.length) ausstehend.set(terminId, offen);
      else ausstehend.delete(terminId);
    } else u.log(`Live-Verlauf nicht lesbar (${VERLAUF_TEXT[r.grund]}) – mit dem bekannten weiter`);
    return bekannt.get(terminId) ?? [];
  }

  function notieren(terminId: number, neue: readonly Wechsel[]): void {
    ausstehend.set(terminId, zusammenfuehren(ausstehend.get(terminId) ?? [], neue));
    bekannt.set(terminId, zusammenfuehren(bekannt.get(terminId) ?? [], neue));
  }

  /** Ausstehende Wechsel festhalten (in der Schlange aufrufen). Was nachgelesen dasteht, ist erledigt. */
  async function nachtragenJetzt(): Promise<void> {
    for (const [terminId, neue] of [...ausstehend]) {
      const r = await verlaufSchreiben(u.speicher, modul, terminId, neue, [], { anlegen: false });
      if (!r.ok) {
        stoerung.melden(
          `verlauf:${terminId}`,
          `Live-Verlauf nicht gespeichert (${VERLAUF_TEXT[r.grund]}) – nächster Versuch in einer Minute`,
        );
        continue;
      }
      stoerung.behoben(`verlauf:${terminId}`, 'Live-Verlauf wieder gespeichert');
      bekannt.set(terminId, zusammenfuehren(bekannt.get(terminId) ?? [], r.wechsel));
      const rest = (ausstehend.get(terminId) ?? []).filter((w) => !enthaelt(r.wechsel, [w]));
      if (rest.length) ausstehend.set(terminId, rest);
      else ausstehend.delete(terminId);
    }
  }

  async function schalten(f: Festgehalten, termin: CtEvent, name: string): Promise<void> {
    const a = await u.ct.daten<CtAgenda>(`/events/${termin.id}/agenda`);
    const agendaId = a?.id;
    if (!a?.items?.length || agendaId === undefined) {
      u.log(`Mitschalten „${name}“: der Ablauf ist nicht zu lesen`);
      return;
    }
    const live = await liveLesen(u.alt, termin.id, agendaId);
    if (!live.ok) {
      u.log(`Mitschalten „${name}“: Live-Stand nicht lesbar (${live.grund})`);
      return;
    }
    const zone = u.zeitzone();
    const termintag = termintagBeginn(tagAusIso(termin.startDate, zone), zone);
    const z = mitschaltZiel({
      ...f,
      items: a.items,
      ctStelle: live.stand.stelle,
      termintagAb: termintag,
    });
    if ('nichts' in z) {
      if (!LEISE.has(z.nichts)) u.log(`ProPresenter „${name}“: ${GRUND_TEXT[z.nichts]}`);
      return;
    }
    const verlauf = await verlaufHolen(termin.id);
    const w = await wechselSchreiben(
      (ziel) => liveSchreiben(u.alt, termin.id, agendaId, ziel),
      { stelle: z.stelle, zusatzSek: 0 },
      wechselLageAus({
        verlauf,
        punkte: liveListe(a.items, termin.id),
        vorher: live.stand,
        termintag,
      }),
    );
    if (!w.ok) {
      u.log(`Mitschalten „${name}“: nicht geschaltet (${w.grund})`);
      return;
    }
    u.log(
      `ProPresenter → ChurchTools: „${name}“ → Stelle ${z.stelle}` +
        (w.fehlklick ? ' (kurz daneben – der Punkt läuft weiter)' : ''),
    );
    notieren(termin.id, w.neue);
    await nachtragenJetzt();
  }

  return {
    /** Eine Meldung aus dem Strom von ProPresenter. */
    melde(m: unknown): void {
      const x = m as { url?: unknown; data?: unknown } | null;
      if (x?.url !== 'playlist/active') return;
      const neu = ppLiveAus(x.data);
      const vorher = letzte;
      letzte = neu;
      const roh = (x.data as { presentation?: { item?: { name?: unknown } | null } } | undefined)
        ?.presentation?.item?.name;
      const name = typeof roh === 'string' && roh ? roh : '–';
      const b = u.lage();
      const f: Festgehalten = {
        eingeschaltet: u.eingeschaltet(),
        meldung: neu,
        vorher,
        sperreBis: b.sperreBis,
        jetzt: u.ct.ctJetzt(),
        terminId: b.termin?.id ?? -1,
        playlist: b.merk && {
          uuid: b.merk.playlist,
          terminId: b.merk.terminId,
          merkliste: b.merk.eintraege,
        },
      };
      // Ohne Ablauf kann es keine Stelle geben – alles außer „nicht im Ablauf“ ist damit schon entschieden.
      const vor = mitschaltZiel({ ...f, items: [], ctStelle: null, termintagAb: 0 });
      if ('nichts' in vor && vor.nichts !== 'nicht-im-ablauf') {
        if (!LEISE.has(vor.nichts)) u.log(`ProPresenter „${name}“: ${GRUND_TEXT[vor.nichts]}`);
        return;
      }
      const termin = b.termin;
      if (!termin) return;
      void inSchlange(() => schalten(f, termin, name));
    },
    /** Nach jedem (Neu-)Verbinden: Die nächste Meldung ist der Startwert. */
    verbunden(): void {
      letzte = null;
    },
    /** Ausstehende Wechsel festhalten – jede Minute aus dem Takt der Brücke. */
    nachtragen: (): Promise<void> => inSchlange(nachtragenJetzt),
    /** Wartet, bis die Schlange leer ist (Tests). */
    fertig: (): Promise<void> => schlange,
  };
}

export type Mitschalten = ReturnType<typeof mitschalten>;
