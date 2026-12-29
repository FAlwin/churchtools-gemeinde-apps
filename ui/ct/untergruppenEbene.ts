/**
 * Der Anschluss für `@shared/ct/untergruppenEbene` über die alte Schnittstelle (`churchauth/ajax`, gemessen 29.12.2026):
 * `getMasterData` liest alle Gruppen auf einmal (rund 360 KB), `updateDeepNo` setzt eine.
 */
import { GruppenartFehler } from '@shared/ct/gruppenart';
import { ebenenAus, ebeneVon, type EbenenPort } from '@shared/ct/untergruppenEbene';
import { merkeVersprechen } from '@shared/ct/versprechenMerker';
import { ApiError } from './fehler';
import { AltFehler, ChurchToolsBremst, ctAltAnfrage } from './verbindung';

const VERWEIGERT = 'Dir fehlt in ChurchTools das Recht dafür („Berechtigungen verwalten“).';

const WAS = 'Die Ebenen der Untergruppen';
const satz = (grund: string) => `${WAS} ließen sich in ChurchTools nicht bearbeiten: ${grund}`;

/** ChurchTools hat geantwortet, aber nicht verständlich – ob etwas geschehen ist, weiß man nicht. */
class AntwortUnlesbar extends GruppenartFehler {
  constructor(grund: string) {
    super('unlesbar', satz(grund), WAS);
  }
}

/**
 * Eine Absage der alten Schnittstelle ist keine Störung: Warten hilft nicht, und der Rest der Einrichtung soll nicht darauf warten.
 * Bremse, Zeitüberschreitung, Netz und „abgemeldet“ gehen unverändert durch.
 */
async function alt(func: string, felder: Record<string, string>): Promise<unknown> {
  try {
    return await ctAltAnfrage(func, felder, { verweigert: VERWEIGERT }, { modul: 'churchauth' });
  } catch (e) {
    if (e instanceof ChurchToolsBremst) throw e;
    if (e instanceof AltFehler && e.art !== 'abgelehnt') throw new AntwortUnlesbar(e.message);
    if (e instanceof AltFehler || (e instanceof ApiError && (e.status === 502 || e.status === 403)))
      throw new GruppenartFehler('unlesbar', satz(e.message), WAS);
    throw e;
  }
}

/** Liest je Lauf nur einmal; gemerkt werden nur die Zahlen, nie die Antwort. */
export function ebenenAnschluss(): EbenenPort {
  const merker = merkeVersprechen<ReadonlyMap<number, number>>();
  return {
    lesen: async (gruppe) =>
      ebeneVon(
        await merker.hole('', async () => ebenenAus(await alt('getMasterData', {}))),
        gruppe,
      ),
    async aufEins(gruppe) {
      try {
        // `domain_type` heißt nur so: Gemeint ist die Nummer der Gruppe, nicht die einer Rolle.
        await alt('updateDeepNo', {
          domain_type: 'groupMemberstatus',
          domain_id: String(gruppe),
          deep_no: '1',
        });
      } catch (e) {
        // Gesetzt, aber die Antwort war nicht zu lesen: Das Nachlesen entscheidet.
        if (!(e instanceof AntwortUnlesbar)) throw e;
      } finally {
        merker.vergiss();
      }
    },
    vergiss: () => merker.vergiss(),
  };
}
