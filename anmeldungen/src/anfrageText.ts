/** **Texte rund ums Bestätigen und Ablehnen** (H3) – ohne Oberfläche, damit Fenster und Meldung dasselbe sagen. */
import type { BestaetigenPlan } from '@shared/anmeldung/bestaetigen';
import { aufzaehlung } from '@shared/anmeldung/fuerWen';
import { euroText } from '@shared/anmeldung/preis';
import type { Bestaetigt } from './bestaetigen';
import type { Abgelehnt } from './bewegung';
import { fehlerMeldung } from './zustand';

const verb = (n: number, eins: string, viele: string) => (n === 1 ? eins : viele);

/** Was die Mail sagt, die ChurchTools gleich schickt. */
export function bestaetigenMailText(
  plan: BestaetigenPlan,
  a: { mitBestaetigung: boolean; kostet: boolean; schonJemand: boolean },
): string {
  const n = plan.schritte.length;
  if (!a.mitBestaetigung)
    return 'Eure Bestätigungsmail ist nicht eingerichtet. Danach gibt es hier „Mail schreiben“ mit allem, was wichtig ist.';
  const teile = [
    n === 1
      ? 'ChurchTools schickt die Bestätigung.'
      : 'ChurchTools schickt je Person eine Bestätigung.',
  ];
  if (a.kostet) {
    const eigene = plan.schritte.filter((s) => s.zahlung);
    const traeger = plan.schritte.find((s) => s.personId === plan.haupt?.personId);
    const fuerAlle = plan.hauptFuer.length > 0;
    if (!plan.betragCent) teile.push('Zu bezahlen ist nichts mehr.');
    else if (fuerAlle && a.schonJemand && !traeger)
      teile.push('Der Betrag steht nicht darin. Danach bieten wir dir dafür eine fertige Mail an.');
    else if (n === 1) teile.push('Betrag und Bankverbindung stehen mit drin.');
    else if (fuerAlle)
      teile.push(
        `Betrag und Bankverbindung stehen nur in der Mail für ${plan.schritte[n - 1].name}.`,
      );
    else if (eigene.length === n) teile.push('In jeder steht der eigene Betrag.');
    else teile.push(`Einen Betrag gibt es nur für ${aufzaehlung(eigene.map((s) => s.name))}.`);
    if (plan.offen.length && plan.betragCent && fuerAlle && traeger)
      teile.push(
        'Für wen der Betrag gilt, kann diese Mail nicht sagen. Danach bieten wir dir dafür eine fertige Mail an.',
      );
  }
  return teile.join(' ');
}

/** „3 Personen sind bestätigt. Lotte bleibt angefragt.“ – beim Abbruch genau, wer bestätigt ist und wer nicht. */
export function bestaetigtText(
  plan: BestaetigenPlan,
  r: Bestaetigt,
): { text: string; hinweis: string | null } {
  const fertig = r.fertig.map((s) => s.name);
  const wer =
    fertig.length <= 2
      ? `${aufzaehlung(fertig)} ${verb(fertig.length, 'ist', 'sind')} bestätigt.`
      : `${fertig.length} Personen sind bestätigt.`;
  if (!r.abbruch) {
    const offen = plan.offen.map((p) => p.vor);
    const h = plan.haupt;
    return {
      text: `${wer}${offen.length ? ` ${aufzaehlung(offen)} ${verb(offen.length, 'bleibt', 'bleiben')} angefragt.` : ''}`,
      hinweis:
        h && h.gezahltCent > h.betragCent
          ? `Schon bezahlt sind ${euroText(h.gezahltCent)}, ${euroText(h.gezahltCent - h.betragCent)} zahlt ihr zurück (von Hand).`
          : null,
    };
  }
  const offen = plan.schritte.slice(fertig.length).map((s) => s.name);
  return {
    text: `${aufzaehlung(fertig)} ${verb(fertig.length, 'ist', 'sind')} bestätigt. ${aufzaehlung(offen)} ${verb(offen.length, 'ist', 'sind')} noch angefragt.`,
    hinweis: [
      `Danach ging es nicht weiter: ${fehlerMeldung(r.abbruch.fehler).text}`,
      ...(plan.anheben ? ['Die Grenze ist schon für alle angehoben.'] : []),
      `Bestätige ${aufzaehlung(offen)} einfach noch einmal, der Betrag wird dann neu gerechnet.`,
    ].join(' '),
  };
}

export function abgelehntText(
  r: Abgelehnt,
  alle: readonly { name: string }[],
  kostet: boolean,
  anfrageMail = false,
): { text: string; hinweis: string | null } {
  const fertig = r.fertig.map((p) => p.name);
  const text = `${aufzaehlung(fertig)} ${verb(fertig.length, 'ist', 'sind')} abgelehnt.`;
  // H3, gemessen 30.12.2026: „Rückgängig“ stellt die Anfrage wieder her – für ChurchTools ist sie neu, die Mail geht noch einmal.
  const nochmal = anfrageMail
    ? `„Rückgängig“ stellt die ${verb(fertig.length, 'Anfrage', 'Anfragen')} wieder her – ChurchTools schickt dabei die Mail „Anfrage eingegangen“ noch einmal.`
    : null;
  if (!r.abbruch) return { text, hinweis: nochmal };
  const offen = alle.slice(fertig.length).map((p) => p.name);
  return {
    text: `${text} ${aufzaehlung(offen)} ${verb(offen.length, 'ist', 'sind')} noch angefragt.`,
    hinweis: `Danach ging es nicht weiter: ${fehlerMeldung(r.abbruch.fehler).text}${
      kostet ? ' Der Betrag ist noch nicht angepasst – bitte prüfen.' : ''
    }${nochmal ? ` ${nochmal}` : ''}`,
  };
}
