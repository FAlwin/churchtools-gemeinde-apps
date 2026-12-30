/**
 * **Austragen nach § 72a Abs. 5 SGB VIII** (N5b, Entscheidungen E71/E74, Messung M16) – eine Person aus einer Nachweis-Art
 * nehmen und ihre Angaben löschen. Fester Ablauf je Person:
 *
 * 1. **Mitgliedschaft entfernen** (`mitgliedEntfernen`, `DELETE /groups/{g}/members/{p}`; ChurchTools löscht dabei die
 *    Folgeaufgaben und den Lauf des Ablaufs, keine Mail – M16) und **nachlesen**, dass sie weg ist (404). Braucht das Recht
 *    10118 „Gruppenmitglieder entfernen“ an der Leiter-Rolle (`NACHWEIS_LEITER_RECHTE`, E71). Scheitert das: nichts weiter.
 *    Lässt sich nicht nachlesen (Netz, 5xx), ist der Ausgang **unklar** – dann wird nichts gelöscht (vorübergehend ist nicht
 *    „ausgetragen“); das Aufräumen beim Öffnen der Seite erledigt den Rest, sobald klar ist, dass sie weg ist.
 * 2. **Angaben und Stand löschen:** alle Werte der Person in der Kategorie der Art (`nachweisAngabenEntfernen`, nachgelesen)
 *    und ihr Eintrag im Stand für die Leitungen (`nachweisStandOhne`, nachgelesen). Scheitert das, ist sie ausgetragen, aber
 *    die Angaben stehen noch – die Meldung sagt es, und beim nächsten Öffnen der Seite räumt die Erweiterung sie weg
 *    (`nachweisWaisenAufraeumen`).
 *
 * **Der Merkzettel** („schon eingetragen“ je laufender Veranstaltung, E34) bleibt bewusst stehen: Ohne ihn trüge der nächste
 * Lauf die Person für eine laufende Veranstaltung wieder ein (und der Ablauf mailte). Er fällt mit dem Ende der
 * Veranstaltung weg.
 *
 * Mehrere Personen: nacheinander mit Pause; bremst ChurchTools (429), hört es auf – der Rest wird nicht versucht.
 */
import { ApiError, NichtUebernommen } from '@ui/ct/fehler';
import { fehlerMeldung } from '@ui/ct/fehlerMeldung';
import { mitgliedEntfernen, mitgliedOderNichts } from '@ui/ct/mitglieder';
import { personenZahl } from '@shared/anmeldung/nachweisLoeschen';
import { nachweisAngabenEntfernen } from './nachweisAngaben';
import { nachweisStandOhne } from './nachweisStandAblage';

/** Die Meldung bei fehlendem Recht 10118 (E71). */
export const AUSTRAGEN_VERWEIGERT =
  'Dir fehlt in ChurchTools das Recht „Gruppenmitglieder entfernen“ in dieser Nachweis-Gruppe. Bitte jemanden mit „Berechtigungen verwalten“, in den Anmeldungen unter „Einstellungen“ die Einrichtung zu prüfen. Bis dahin kann ein Admin austragen.';

/** Pause zwischen zwei Personen (429-Lehre). */
export const AUSTRAGEN_PAUSE_MS = 500;

/** Wie es für eine Person ausging. */
export type AustragAusgang =
  /** Ausgetragen, Angaben und Stand gelöscht. */
  | { art: 'ausgetragen' }
  /** Ausgetragen, aber Angaben oder Stand stehen noch (Schritt 2 gescheitert). */
  | { art: 'ohneLoeschen'; fehler: unknown }
  /** Nicht ausgetragen (Schritt 1 gescheitert) – nichts gelöscht. */
  | { art: 'nicht'; fehler: unknown }
  /** Entfernen geschickt, aber ob sie weg ist, ließ sich nicht nachlesen – nichts gelöscht. */
  | { art: 'unklar'; fehler: unknown }
  /** Nicht versucht: ChurchTools bremste vorher. */
  | { art: 'ausgelassen' };

const warteEcht = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * Bremst ChurchTools (429)? Die Verbindung wirft dann `ChurchToolsBremst` (503) – erkannt am Namen, damit dieser Baustein
 * nicht an der Klasse (und über sie am Eintragen beim Öffnen) hängt.
 */
const gebremst = (e: unknown): boolean =>
  e instanceof ApiError && (e.status === 429 || e.name === 'ChurchToolsBremst');

/** **Eine Person austragen** – Schritte 1 und 2 (ohne Stand, den macht `personenAustragen` einmal für alle). */
async function einePerson(gruppe: number, person: number): Promise<AustragAusgang> {
  try {
    await mitgliedEntfernen(gruppe, person, { verweigert: AUSTRAGEN_VERWEIGERT });
  } catch (e) {
    // „Schon weg“ (404) ist kein Fehler – das Nachlesen entscheidet.
    if (!(e instanceof ApiError && e.status === 404)) return { art: 'nicht', fehler: e };
  }
  try {
    if ((await mitgliedOderNichts(gruppe, person)) !== null)
      return { art: 'nicht', fehler: new NichtUebernommen('das Austragen') };
  } catch (e) {
    return { art: 'unklar', fehler: e };
  }
  try {
    await nachweisAngabenEntfernen(gruppe, person);
  } catch (e) {
    return { art: 'ohneLoeschen', fehler: e };
  }
  return { art: 'ausgetragen' };
}

export interface AustragErgebnis {
  ausgang: Map<number, AustragAusgang>;
  /** Alles ganz erledigt? (Dann schließt das Fenster mit der Meldung.) */
  allesGut: boolean;
  /** Was nach dem Austragen gesagt wird – ehrlich je Person. */
  text: string;
}

/**
 * **Personen einer Art austragen** – nacheinander, danach einmal der Stand für die Leitungen ohne die Ausgetragenen. Wirft
 * nie; das Ergebnis sagt je Person, wie es ausging.
 */
export async function personenAustragen(
  gruppe: number,
  personen: readonly { personId: number; name: string }[],
  zeit: { warte?: (ms: number) => Promise<void>; pauseMs?: number } = {},
): Promise<AustragErgebnis> {
  const { warte = warteEcht, pauseMs = AUSTRAGEN_PAUSE_MS } = zeit;
  const ausgang = new Map<number, AustragAusgang>();
  let bremse = false;
  for (const [i, p] of personen.entries()) {
    if (bremse) {
      ausgang.set(p.personId, { art: 'ausgelassen' });
      continue;
    }
    if (i > 0) await warte(pauseMs);
    const a = await einePerson(gruppe, p.personId);
    ausgang.set(p.personId, a);
    if ('fehler' in a && gebremst(a.fehler)) bremse = true;
  }
  // Der Stand (was die Leitungen als Ampel sehen) – einmal für alle, die nicht mehr in der Gruppe sind.
  const weg = personen.filter((p) => {
    const a = ausgang.get(p.personId)?.art;
    return a === 'ausgetragen' || a === 'ohneLoeschen';
  });
  if (weg.length > 0) {
    try {
      await nachweisStandOhne(
        gruppe,
        weg.map((p) => p.personId),
      );
    } catch (e) {
      for (const p of weg)
        if (ausgang.get(p.personId)?.art === 'ausgetragen')
          ausgang.set(p.personId, { art: 'ohneLoeschen', fehler: e });
    }
  }
  return {
    ausgang,
    allesGut: [...ausgang.values()].every((a) => a.art === 'ausgetragen'),
    text: austragText(personen, ausgang),
  };
}

const UNKLAR =
  'ließ sich nicht prüfen, ob ChurchTools ausgetragen hat. Die Angaben bleiben, bis das klar ist – bitte die Seite neu laden.';
const NOCH_DA = 'Angaben noch nicht gelöscht – beim nächsten Öffnen erneut.';

/** **Die Meldung nach dem Austragen** – die Zweige je Person einzeln, nie „ausgetragen“ für jemanden, der es nicht ist. */
export function austragText(
  personen: readonly { personId: number; name: string }[],
  ausgang: ReadonlyMap<number, AustragAusgang>,
): string {
  const von = (art: AustragAusgang['art']) =>
    personen.filter((p) => ausgang.get(p.personId)?.art === art);
  const fehler = (p: { personId: number }) => {
    const a = ausgang.get(p.personId);
    return a && 'fehler' in a ? fehlerMeldung(a.fehler).text : '';
  };
  if (personen.length === 1) {
    const p = personen[0];
    switch (ausgang.get(p.personId)?.art) {
      case 'ausgetragen':
        return `${p.name} ausgetragen.`;
      case 'ohneLoeschen':
        return `${p.name} ausgetragen, ${NOCH_DA}`;
      case 'unklar':
        return `Bei ${p.name} ${UNKLAR}`;
      default:
        return `${p.name} wurde nicht ausgetragen. ${fehler(p)}`.trim();
    }
  }
  const ganz = von('ausgetragen');
  const halb = von('ohneLoeschen');
  const zahl = ganz.length + halb.length;
  if (zahl === personen.length && halb.length === 0) return `${personenZahl(zahl)} ausgetragen.`;
  const saetze = [`${zahl} von ${personen.length} ausgetragen.`];
  const namen = (l: { name: string }[]) => l.map((p) => p.name).join(', ');
  if (halb.length) saetze.push(`Bei ${namen(halb)}: ${NOCH_DA}`);
  for (const p of von('nicht')) saetze.push(`${p.name} nicht: ${fehler(p)}`);
  for (const p of von('unklar')) saetze.push(`Bei ${p.name} ${UNKLAR}`);
  if (von('ausgelassen').length)
    saetze.push(
      `${namen(von('ausgelassen'))}: nicht versucht – ChurchTools bremst gerade. Bitte später noch einmal.`,
    );
  return saetze.join(' ');
}

/**
 * **Verwaiste Angaben aufräumen** (N5b) – beim Öffnen der Seite „Nachweise“: Personen, deren Angaben noch stehen, obwohl
 * sie in der gelesenen Mitgliederliste fehlten (`waisen`, Kandidaten aus `nachweisArtLesen`). **Gelöscht wird nur, wenn ein
 * frisches Nachlesen der einzelnen Mitgliedschaft „nicht in der Gruppe“ (404) sagt** – nach dem Lesen der Angaben, sodass
 * ein gleichzeitiges „Person eintragen“ (erst Mitgliedschaft, dann Angaben) nie als Waise gilt. Jeder andere Fehler (Netz,
 * 429, 5xx, 403) lässt die Angaben stehen. Fehler stören die Seite nicht und kommen nicht ins Log (keine Personendaten).
 * Liefert, wie viele Personen aufgeräumt wurden.
 */
export async function nachweisWaisenAufraeumen(
  gruppe: number,
  waisen: readonly number[],
): Promise<number> {
  let geschafft = 0;
  let gescheitert = false;
  for (const person of waisen) {
    try {
      if ((await mitgliedOderNichts(gruppe, person)) !== null) continue;
      await nachweisAngabenEntfernen(gruppe, person);
      geschafft++;
    } catch (e) {
      gescheitert = true;
      if (gebremst(e)) break;
      // Still: nächstes Öffnen, nächster Versuch.
    }
  }
  if (gescheitert)
    console.warn('Nachweise: verwaiste Angaben nicht ganz aufgeräumt (Art', gruppe, ')');
  return geschafft;
}
