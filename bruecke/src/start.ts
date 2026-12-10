/**
 * **Start der ProPresenter-Brücke** (A17-2b: nur die Anschlüsse). Meldet sich bei ChurchTools an, sucht die Erweiterung
 * (nur lesend) und hört auf den Strom von ProPresenter. Abgleich, Merkliste, Mitschalten, Lebenszeichen und Auftrag
 * kommen mit A17-2c.
 *
 * Start: `npm start -w bruecke -- [--ordner <pfad>]` – im Ordner (Standard `~/propresenter-bruecke`) liegen
 * `einstellungen.json` und `token`.
 */
import { modulSuchen } from '@shared/ct/modulDaten';
import { geraeteZeitzone, uhrText, zeitzoneAusKonfig } from '@shared/ct/zeit';
import { aufwachen } from './aufwachen';
import { ctVerbindung } from './ct';
import { einstellungenLaden, STANDARD_ORDNER, tokenLesen } from './einstellungen';
import { ppVerbindung } from './pp';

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
    `Brücke „${e.name}“ (${e.kennung}) startet – ChurchTools ${e.churchtools}, ProPresenter ${e.propresenter}`,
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
  const aufwachenAus = aufwachen((pause) => {
    log(
      `Aufgewacht nach ${Math.round(pause / 1000)} s Pause (Ruhezustand?) – verbinde ProPresenter neu`,
    );
    strom.neuVerbinden();
  });

  try {
    await ct.anmelden();
    zone = zeitzoneAusKonfig(await ct.daten<unknown>('/config')) ?? zone;
    const modul = await modulSuchen(ct.modulPort(e.modul), `Die Erweiterung „${e.modul}“`);
    log(`ChurchTools: Erweiterung „${e.modul}“ gefunden (Modul ${modul})`);
  } catch (f) {
    log(`ChurchTools: ${(f as Error).message}`);
  }

  const ende = (): void => {
    log('Brücke beendet');
    aufwachenAus();
    void strom.stoppen().then(() => process.exit(0));
  };
  process.on('SIGINT', ende);
  process.on('SIGTERM', ende);
}

main().catch((f: unknown) => {
  log((f as Error).message);
  process.exit(1);
});
