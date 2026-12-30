/** **Was nach dem Nachrücken im Fenster steht** – auch wenn es bei einer Familie mittendrin nicht weiterging. */
import type { NachrueckPlan } from '@shared/anmeldung/bewegung';
import { aufzaehlung } from '@shared/anmeldung/fuerWen';
import type { Nachgerueckt } from './bewegung';
import { fehlerMeldung } from './zustand';

const mitVerb = (namen: string[], eins: string, viele: string) =>
  `${aufzaehlung(namen)} ${namen.length === 1 ? eins : viele}`;

/** „Miriam Weber ist nachgerückt.“ – beim Abbruch genau, wer einen Platz hat, wer noch wartet und warum. */
export function nachgeruecktText(
  plan: NachrueckPlan,
  r: Nachgerueckt,
  /** Schickt ChurchTools die Bestätigung mit Betrag selbst? */
  mitBestaetigung: boolean,
): { text: string; hinweis: string | null } {
  const fertig = r.fertig.map((s) => s.name);
  if (!r.abbruch) return { text: `${mitVerb(fertig, 'ist', 'sind')} nachgerückt.`, hinweis: null };
  const warten = [plan, ...plan.weitere].map((s) => s.name).slice(fertig.length);
  // Der Betrag für alle steht schon da, wenn die erste ihren Platz bekommt – und damit in ihrer Bestätigung. Kleiner wird
  // er erst nach dem Abbruch.
  const teil = plan.zahlungTeilweise[fertig.length - 1];
  const mailMitAllem =
    mitBestaetigung && !!teil && !!plan.zahlung && teil.betragCent !== plan.zahlung.betragCent;
  return {
    text: `${mitVerb(fertig, 'hat', 'haben')} einen Platz. ${mitVerb(warten, 'wartet', 'warten')} noch.`,
    hinweis: [
      `Danach ging es nicht weiter: ${fehlerMeldung(r.abbruch.fehler).text}`,
      ...(plan.anheben ? ['Die Grenze ist schon für alle angehoben.'] : []),
      ...(r.abbruch.betragPruefen
        ? [
            `Der Betrag bei ${fertig[0]} gilt noch für alle zusammen und ließ sich nicht anpassen – bitte prüfen.`,
          ]
        : []),
      ...(mailMitAllem
        ? [`In der Bestätigung an ${fertig[0]} steht womöglich noch der Betrag für alle.`]
        : []),
    ].join(' '),
  };
}

/** Was die Nachgerückten zusammen zahlen – für die eine fertige Mail. */
export function nachgeruecktCent(plan: NachrueckPlan, r: Nachgerueckt): number {
  const teil = r.abbruch ? plan.zahlungTeilweise[r.fertig.length - 1] : undefined;
  return teil
    ? teil.betragCent
    : r.fertig.reduce((summe, s) => summe + (s.zahlung?.betragCent ?? 0), 0);
}
