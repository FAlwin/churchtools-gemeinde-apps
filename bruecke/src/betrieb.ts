/**
 * **Der Betrieb der Brücke** (A17-2b/2c, seit A17-5 aus `start.ts` herausgelöst): anmelden, jede Minute abgleichen,
 * während der Pause alle 10 Sekunden nach einem Auftrag sehen, jede Meldung „live“ aus ProPresenter ans Mitschalten
 * geben, nach dem Aufwachen neu verbinden. Herausgelöst, damit die Einrichtungsseite ihn starten (nach dem Anmelden) und
 * anhalten (Abmelden) kann, ohne dass die Brücke neu startet.
 */
import { zeitzoneAusKonfig } from '@shared/ct/zeit';
import { ctVerbindung } from '@shared/ct/ctVerbindung';
import { PP_VERWEIGERT } from '@shared/propresenter/ablage';
import { ablageZugang } from './ablage';
import { aufwachen } from './aufwachen';
import { buehnenQuelle } from './buehne';
import type { Einstellungen } from './einstellungen';
import { mitschalten } from './mitschalten';
import { PLANER_SCHALTER_MS, planerSchalter } from './planerSchalter';
import { ppVerbindung } from './pp';
import { bruecke, type RundeStand } from './runde';
import { dateiSpiegel } from './spiegel';

/** Jede Minute ein Abgleich; während der Pause alle 10 Sekunden ein Blick nach einem Auftrag (Bauplan A17, „Takte“). */
export const RUNDE_MS = 60_000;
export const AUFTRAG_MS = 10_000;

export interface BetriebUmgebung {
  e: Einstellungen;
  /** Ordner der Brücke – dort liegt der Spiegel der Merkliste (A17-6a). */
  ordner: string;
  token: string;
  version: string;
  log: (text: string) => void;
  /** Die Zeitzone der Gemeinde: gelesen für Termine/Protokoll, gesetzt aus `/config`. */
  zone: { lesen(): string; setzen(z: string): void };
}

export interface BetriebStand {
  /** `abgelehnt`: ChurchTools hat den Schlüssel abgelehnt – die Seite bietet neu anmelden an (nichts wird gelöscht). */
  ct: { adresse: string; person: number | null; abgelehnt: boolean };
  pp: { adresse: string; verbunden: boolean };
  runde: RundeStand;
}

export function betriebStarten(u: BetriebUmgebung) {
  const { e, log } = u;
  const ct = ctVerbindung({ basis: e.churchtools, token: u.token, log });
  const pp = ppVerbindung({ basis: e.propresenter, log });
  log(
    `Brücke ${u.version} „${e.name ?? e.rechner}“ (${e.kennung}) startet – ChurchTools ${e.churchtools}, ProPresenter ${e.propresenter}`,
  );

  const alt = ct.altPort(PP_VERWEIGERT);
  const speicher = ct.modulPort(e.modul);
  const wer = `Die Erweiterung „${e.modul}“`;
  const b = bruecke({
    ct,
    alt,
    ablage: ablageZugang(speicher, wer),
    spiegel: dateiSpiegel(u.ordner, log),
    pp: pp.anfrage,
    kennung: e.kennung,
    name: e.name,
    rechner: e.rechner,
    version: u.version,
    zeitzone: () => u.zone.lesen(),
    log,
  });
  const buehne = buehnenQuelle({
    ct,
    alt,
    speicher,
    wer,
    // Erst nach dem Anmelden und der Zeitzone – sonst rechnete die erste Terminsuche mit der Uhr des Rechners.
    termin: async () => {
      await anlauf;
      return b.buehnenTermin();
    },
    zeitzone: () => u.zone.lesen(),
    log,
  });
  const planer = planerSchalter({ speicher, wer, log });
  const m = mitschalten({
    ct,
    alt,
    speicher,
    wer,
    eingeschaltet: () => e.mitschalten && planer.an(),
    lage: b.mitschaltLage,
    zeitzone: () => u.zone.lesen(),
    log,
  });
  if (!e.mitschalten) log('Mitschalten ist aus (einstellungen.json)');
  const strom = pp.strom({
    themen: ['playlist/active'],
    melde: (x) => {
      const y = x as {
        url?: string;
        data?: { presentation?: { item?: { name?: string } | null } };
      };
      if (y.url === 'playlist/active')
        log(`ProPresenter: live „${y.data?.presentation?.item?.name ?? '–'}“`);
      m.melde(x);
    },
    beiVerbindung: (verbunden) => {
      if (verbunden) m.verbunden();
    },
  });
  const aufwachenAus = aufwachen((pause) => {
    log(
      `Aufgewacht nach ${Math.round(pause / 1000)} s Pause (Ruhezustand?) – verbinde ProPresenter neu, gleiche ab`,
    );
    m.verbunden();
    strom.neuVerbinden();
    b.vergessen();
    void b.runde();
  });

  let planerTakt: ReturnType<typeof setInterval> | null = null;
  let takt: ReturnType<typeof setInterval> | null = null;
  let auftragTakt: ReturnType<typeof setInterval> | null = null;
  let gestoppt = false;

  const anlauf = (async () => {
    try {
      await ct.anmelden();
      const z = zeitzoneAusKonfig(await ct.daten<unknown>('/config'));
      if (z) u.zone.setzen(z);
    } catch (f) {
      log(`ChurchTools: ${(f as Error).message}`);
    }
    if (gestoppt) return;
    void planer.lesen();
    void b.runde();
    planerTakt = setInterval(() => void planer.lesen(), PLANER_SCHALTER_MS);
    takt = setInterval(() => {
      void b.runde();
      void m.nachtragen();
    }, RUNDE_MS);
    auftragTakt = setInterval(() => void b.auftragPruefen().catch(() => undefined), AUFTRAG_MS);
  })();

  return {
    stand: (): BetriebStand => ({
      ct: {
        adresse: e.churchtools,
        person: ct.person() || null,
        abgelehnt: ct.schluesselAbgelehnt(),
      },
      pp: { adresse: e.propresenter, verbunden: strom.verbunden() },
      runde: b.stand(),
    }),
    /** Die Rohdaten der Bühne (A17-6g). */
    buehne: () => buehne.stand(),
    async stoppen(): Promise<void> {
      gestoppt = true;
      buehne.stoppen();
      await anlauf;
      aufwachenAus();
      for (const t of [takt, planerTakt, auftragTakt]) if (t) clearInterval(t);
      await strom.stoppen();
    },
  };
}

export type Betrieb = ReturnType<typeof betriebStarten>;
