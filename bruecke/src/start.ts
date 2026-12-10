/**
 * **Start der ProPresenter-Brücke** (A17-2b Anschlüsse, A17-2c-1 Abgleich). Meldet sich bei ChurchTools an und gleicht jede
 * Minute den Ablauf als Playlist ab (`runde.ts`); während der Pause schaut sie alle 10 Sekunden nach einem Auftrag. Nach dem
 * Aufwachen aus dem Ruhezustand: ProPresenter neu verbinden, Termin neu bestimmen, gleich abgleichen. Mitschalten kommt
 * mit A17-2c-2 – bis dahin wird der Strom nur protokolliert.
 *
 * Start: `npm start -w bruecke -- [--ordner <pfad>]` – im Ordner (Standard `~/propresenter-bruecke`) liegen
 * `einstellungen.json` und `token`.
 */
import { readFileSync } from 'node:fs';
import { geraeteZeitzone, uhrText, zeitzoneAusKonfig } from '@shared/ct/zeit';
import { PP_VERWEIGERT } from '@shared/propresenter/ablage';
import { ablageZugang } from './ablage';
import { aufwachen } from './aufwachen';
import { ctVerbindung } from './ct';
import { einstellungenLaden, STANDARD_ORDNER, tokenLesen } from './einstellungen';
import { ppVerbindung } from './pp';
import { bruecke } from './runde';

/** Jede Minute ein Abgleich; während der Pause alle 10 Sekunden ein Blick nach einem Auftrag (Bauplan A17, „Takte“). */
export const RUNDE_MS = 60_000;
export const AUFTRAG_MS = 10_000;

const version = (
  JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
    version: string;
  }
).version;

const i = process.argv.indexOf('--ordner');
const ordner = i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : STANDARD_ORDNER;

let zone = geraeteZeitzone();
let geheim = '';
/** Eine Zeile ins Protokoll – mit Uhrzeit der Gemeinde, der Anmelde-Schlüssel nie im Klartext. */
const log = (t: string): void => {
  const text = geheim ? t.split(geheim).join('***') : t;
  console.log(`${uhrText(new Date(), zone)}  ${text}`);
};

async function main(): Promise<void> {
  const e = einstellungenLaden(ordner, log);
  geheim = tokenLesen(ordner);
  const ct = ctVerbindung({ basis: e.churchtools, token: geheim, log });
  const pp = ppVerbindung({ basis: e.propresenter, log });
  log(
    `Brücke ${version} „${e.name}“ (${e.kennung}) startet – ChurchTools ${e.churchtools}, ProPresenter ${e.propresenter}`,
  );

  const strom = pp.strom({
    themen: ['playlist/active'],
    melde: (m) => {
      const x = m as {
        url?: string;
        data?: { presentation?: { item?: { name?: string } | null } };
      };
      if (x.url === 'playlist/active')
        log(`ProPresenter: live „${x.data?.presentation?.item?.name ?? '–'}“`);
    },
  });
  const b = bruecke({
    ct,
    alt: ct.altPort(PP_VERWEIGERT),
    ablage: ablageZugang(ct.modulPort(e.modul), `Die Erweiterung „${e.modul}“`),
    pp: pp.anfrage,
    kennung: e.kennung,
    name: e.name,
    version,
    zeitzone: () => zone,
    log,
  });
  const aufwachenAus = aufwachen((pause) => {
    log(
      `Aufgewacht nach ${Math.round(pause / 1000)} s Pause (Ruhezustand?) – verbinde ProPresenter neu, gleiche ab`,
    );
    strom.neuVerbinden();
    b.vergessen();
    void b.runde();
  });

  try {
    await ct.anmelden();
    zone = zeitzoneAusKonfig(await ct.daten<unknown>('/config')) ?? zone;
  } catch (f) {
    log(`ChurchTools: ${(f as Error).message}`);
  }
  void b.runde();
  const takt = setInterval(() => void b.runde(), RUNDE_MS);
  const auftragTakt = setInterval(() => void b.auftragPruefen().catch(() => undefined), AUFTRAG_MS);

  const ende = (): void => {
    log('Brücke beendet');
    aufwachenAus();
    clearInterval(takt);
    clearInterval(auftragTakt);
    void strom.stoppen().then(() => process.exit(0));
  };
  process.on('SIGINT', ende);
  process.on('SIGTERM', ende);
}

main().catch((f: unknown) => {
  log((f as Error).message);
  process.exit(1);
});
