import type { LivePunkt, LiveStand } from '@shared/ct/liveAgenda';
import { gemeindeZeitzone, tagAusIso } from '@shared/ct/zeit';
import type { LiveAngaben } from '../hooks/useLiveBlatt';
import type { BlattAblauf } from '../utils/blattAblauf';
import { punktName } from '../utils/liveBlatt';

/**
 * NUR Entwicklung (`?demo=chart&live=1`): ein ausgedachter Termin für „Live mitschalten“ (LK2) – der „Dienst“ lebt nur in dieser
 * Seite. `live=1`: Lied 1 läuft; `live=start`: noch nicht gestartet; `live=frueh`: Termin erst in einer Woche.
 *
 * `window.liveDemo` für Tests: `geschaltet` (Stellen in Reihenfolge), `stelle`, `fremd(n)` (jemand anderes schaltet),
 * `kaputt` (nichts geht mehr durch).
 */
const LIEDER = [21, 23, 24];
const punkt = (id: number, title: string, lied = false): LivePunkt => ({
  id,
  title: lied ? 'Lied' : title,
  dauerSek: 240,
  liedOhneDauer: false,
  lied,
  ...(lied ? { liedId: id, liedName: title } : {}),
  weggelassen: false,
  planBeginn: null,
  vorBeginn: false,
});
const LISTE = [
  punkt(20, 'Begrüßung'),
  punkt(21, 'Großer Gott wir loben dich', true),
  punkt(22, 'Gebet'),
  punkt(23, 'Welch ein Freund ist unser Jesus', true),
  punkt(24, 'Treu', true),
  punkt(25, 'Segen'),
];

interface DemoStand {
  geschaltet: number[];
  stelle: number;
  kaputt: boolean;
  fremd: (stelle: number) => void;
}
declare global {
  interface Window {
    liveDemo?: DemoStand;
  }
}

let angaben: LiveAngaben | null = null;

export function liveDemo(art: string): LiveAngaben {
  if (angaben) return angaben;
  let seit = Date.now() - 60_000;
  const d: DemoStand = {
    geschaltet: [],
    stelle: art === '1' ? 2 : 0,
    kaputt: false,
    fremd(stelle) {
      d.stelle = stelle;
      seit = Date.now();
    },
  };
  window.liveDemo = d;
  const stand = (): LiveStand => ({ stelle: d.stelle, seit, zusatzSek: 0, serverZeit: Date.now() });
  const warten = () => new Promise((r) => setTimeout(r, 250));
  const tag = new Date(Date.now() + (art === 'frueh' ? 7 * 86_400_000 : 0));
  angaben = {
    eventId: 1,
    punkte: LIEDER,
    ablauf: 'demo',
    dienst: {
      liveTermin: async () => {
        await warten();
        return {
          darf: true,
          agendaId: 1,
          tag: tagAusIso(tag.toISOString(), gemeindeZeitzone()),
          zeitzone: gemeindeZeitzone(),
          betriebsart: 'klicken',
          liste: LISTE,
        };
      },
      liveStand: async () => {
        await warten();
        return d.kaputt ? { ok: false, grund: 'voruebergehend' } : { ok: true, stand: stand() };
      },
      liveSchalten: async (_e, { ziel, erwartet, offen }) => {
        await warten();
        if (d.kaputt) return { art: 'fehler', grund: 'voruebergehend' };
        const stelle = LISTE.findIndex((p) => p.id === ziel) + 1;
        if (stelle === d.stelle) return { art: 'schon-dort', stand: stand() };
        if (erwartet.stelle !== d.stelle || erwartet.seit !== seit)
          return { art: 'inzwischen', stand: stand() };
        d.fremd(stelle);
        d.geschaltet.push(stelle);
        return { art: 'geschaltet', stand: stand(), offen, verlauf: null, fortgesetzt: false };
      },
    },
  };
  return angaben;
}

/** Der Ablauf desselben Termins für „Ablauf im Liedblatt“ (`?demo=chart&ablauf=1`). */
export function demoAblauf(): BlattAblauf {
  return { punkte: LISTE.map((p) => ({ id: p.id, name: punktName(p) })), lieder: LIEDER };
}
