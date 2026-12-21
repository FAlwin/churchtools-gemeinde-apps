/**
 * **Weiter** (W5-4b-1): löscht die Angehalten-Marke `.angehalten` auf dem Webspace – danach lädt der Dienst wieder hoch (beim
 * nächsten Takt). Das Gegenstück zum Zurückschalten (`zurueck.ts`), das die Marke anlegt.
 *
 * Es wird nur diese eine Datei gelöscht, und nur, wenn auf dem Webspace sonst nichts Fremdes liegt (wie überall). Nach dem Löschen
 * wird nachgesehen, dass die Marke weg ist – ein Erfolgssignal des `sftp` ist kein Beleg.
 */
import type { SftpPort } from './sftp';
import { ANGEHALTEN, FREMD_MELDUNG, fremdeEintraege } from './webspace';

export interface WeiterUmgebung {
  sftp: SftpPort;
  log?: (text: string) => void;
  /** `BAUDIENST_FREIE_ORDNER`: geduldete fremde Ordner in der Wurzel (nie angefasst). */
  freieOrdner?: readonly string[];
}

export interface WeiterErgebnis {
  ergebnis: 'fortgesetzt' | 'nicht-angehalten' | 'abgebrochen';
  meldung: string;
  /** Nur bei `abgebrochen` (W5-4b-2): `true` = endgültig (fremde Dateien auf dem Webspace); sonst vorübergehend – wiederholen. */
  endgueltig?: boolean;
}

export async function weiterMachen(u: WeiterUmgebung): Promise<WeiterErgebnis> {
  const abbruch = (meldung: string, endgueltig = false): WeiterErgebnis => ({
    ergebnis: 'abgebrochen',
    meldung,
    endgueltig,
  });
  try {
    const wurzel = await u.sftp.liste('.');
    const fremd = fremdeEintraege(wurzel, u.freieOrdner);
    if (fremd.length > 0)
      return abbruch(
        `${FREMD_MELDUNG}: ${fremd.slice(0, 5).join(', ')}${fremd.length > 5 ? ' …' : ''}.`,
        true,
      );
    if (!wurzel.some((e) => e.name === ANGEHALTEN))
      return {
        ergebnis: 'nicht-angehalten',
        meldung: 'Der Dienst war nicht angehalten – nichts geändert.',
      };
    await u.sftp.ausfuehren([`rm ${ANGEHALTEN}`]);
    u.log?.(`${ANGEHALTEN} gelöscht`);
    if ((await u.sftp.liste('.')).some((e) => e.name === ANGEHALTEN))
      return abbruch(`Die Marke ${ANGEHALTEN} ist nach dem Löschen noch da – bitte nachsehen.`);
    return {
      ergebnis: 'fortgesetzt',
      meldung: 'Fortgesetzt: Der Dienst lädt beim nächsten Lauf wieder hoch.',
    };
  } catch (e) {
    return abbruch(`${e instanceof Error ? e.message : 'Unerwarteter Fehler'} – nichts geändert.`);
  }
}
