/**
 * **Der Wunsch der Leitung wird ausgeführt** (Bauplan Website W5-4b-2, E-W43): Die Leitung klickt in der Erweiterung „Zurückschalten
 * und anhalten“ oder „Fortsetzen“; der Knopf schreibt nur einen Wunsch-Wert (`website-bauwunsch`, `shared/website/bauWunsch.ts`).
 * Hier führt der Dienst ihn aus – **bei jedem Lauf, vor dem Bauen und Hochladen** (`ablauf.ts`): Auch ein Lauf, dessen lokaler Bau
 * abbricht, würde sonst den Notstopp übergehen – und „nach einer Freigabe sieht die Website kaputt aus“ ist genau der Fall, in dem
 * der Bau abbrechen kann.
 *
 * - **Neu?** Der Wunsch ist neu, wenn seine `zeit` jünger ist als die zuletzt quittierte (`wunschNeu`, `status.wunschZeit`). Ein
 *   quittierter Wunsch wird nie ein zweites Mal ausgeführt (der Dienst schreibt ihn auch nie um – siehe `statusPort`).
 * - **Zurückschalten** = der Weg von `npm run zurueck` (`zurueckschalten`: erst die Marke, dann umschalten) – **aber nur, wenn noch
 *   nicht angehalten ist.** Entschieden wird an der Marke auf dem Webspace, nicht am Status: Ein Doppelklick oder ein zweiter Wunsch
 *   schaltete sonst jedes Mal eine Version weiter zurück. Ist schon angehalten, wird nur quittiert.
 * - **Fortsetzen** = der Weg von `npm run weiter` (`weiterMachen`); „war nicht angehalten“ ist auch erledigt. Der Lauf lädt danach
 *   in demselben Durchgang ganz normal hoch.
 * - **Vorübergehend oder endgültig** (die Zweige einzeln): Scheitert die Ausführung an etwas, das sich wieder erledigt (Netz, SFTP,
 *   Zeitüberschreitung, ChurchTools nicht lesbar), wird **nicht quittiert** (`spaeter`) – der nächste Lauf versucht es wieder, und
 *   dieser Lauf lädt nichts hoch (der Wunsch bleibt offen, Neues soll nicht online gehen). Scheitert sie endgültig (`endgueltig` an
 *   `ZurueckErgebnis`/`WeiterErgebnis`: z. B. „keine ältere Version“), wird **quittiert – mit der Meldung** (`wunschMeldung`), damit
 *   nicht alle drei Minuten dasselbe noch einmal versucht wird; die Leitung sieht sie unter „Freigaben“.
 *
 * Reine Logik: `lesen`, `zurueck` und `weiter` kommen von außen (`start.ts`), damit sie sich ohne ChurchTools und Webspace testen
 * lässt. Wirft nie.
 */
import { wunschNeu } from '@shared/website/bauWunsch';
import type { StatusMeldung, WunschStand } from './status';
import type { SftpPort } from './sftp';
import { ANGEHALTEN } from './webspace';
import type { WeiterErgebnis } from './weiter';
import type { ZurueckErgebnis } from './zurueck';

/** Was aus dem Wunsch eines Laufs geworden ist. */
export type WunschAusgang =
  /** Kein neuer Wunsch – der Lauf geht normal weiter. */
  | { art: 'keiner' }
  /** Ausgeführt (oder endgültig nicht ausführbar): quittieren; der Lauf geht weiter. */
  | { art: 'erledigt'; quittung: Pick<StatusMeldung, 'wunschZeit' | 'wunschMeldung'>; text: string }
  /** Vorübergehend gescheitert: nicht quittieren, den Lauf abbrechen – der nächste versucht es wieder. */
  | { art: 'spaeter'; meldung: string };

export interface WunschUmgebung {
  sftp: SftpPort;
  /** Der Wunsch und die zuletzt quittierte Zeit (`status.ts`, `wunschLesen`). Wirft bei einem vorübergehenden Lesefehler. */
  lesen: () => Promise<WunschStand>;
  zurueck: () => Promise<ZurueckErgebnis>;
  weiter: () => Promise<WeiterErgebnis>;
}

const meldungVon = (e: unknown): string => (e instanceof Error ? e.message : 'unbekannter Fehler');

export async function wunschAusfuehren(u: WunschUmgebung): Promise<WunschAusgang> {
  let stand: WunschStand;
  try {
    stand = await u.lesen();
  } catch (e) {
    return {
      art: 'spaeter',
      meldung: `Der Wunsch der Leitung ließ sich nicht lesen (${meldungVon(e)}) – nichts hochgeladen, der nächste Lauf versucht es wieder.`,
    };
  }
  const { wunsch } = stand;
  if (!wunsch || !wunschNeu(wunsch, stand.quittiert)) return { art: 'keiner' };
  const quittung = (
    wunschMeldung?: string,
  ): Pick<StatusMeldung, 'wunschZeit' | 'wunschMeldung'> => ({
    wunschZeit: wunsch.zeit,
    ...(wunschMeldung ? { wunschMeldung } : {}),
  });
  const spaeter = (grund: string): WunschAusgang => ({
    art: 'spaeter',
    meldung: `Der Wunsch der Leitung konnte noch nicht ausgeführt werden (${grund}) – nichts hochgeladen, der nächste Lauf versucht es wieder.`,
  });

  try {
    if (wunsch.aktion === 'zurueckschalten') {
      // An der Marke auf dem Webspace entscheiden, nicht am Status: schon angehalten → nur quittieren (kein zweites Zurückschalten).
      const schonAngehalten = (await u.sftp.liste('.')).some((e) => e.name === ANGEHALTEN);
      if (schonAngehalten)
        return {
          art: 'erledigt',
          quittung: quittung(),
          text: 'Zurückschalten und anhalten: Der Dienst war schon angehalten – nichts weiter geändert.',
        };
      const r = await u.zurueck();
      if (r.ergebnis === 'zurueckgeschaltet')
        return {
          art: 'erledigt',
          quittung: quittung(),
          text: `Zurückschalten und anhalten: ${r.meldung}`,
        };
      if (r.endgueltig)
        return {
          art: 'erledigt',
          quittung: quittung(r.meldung),
          text: `Zurückschalten und anhalten – nicht möglich: ${r.meldung}`,
        };
      return spaeter(r.meldung);
    }
    const r = await u.weiter();
    if (r.ergebnis !== 'abgebrochen')
      return { art: 'erledigt', quittung: quittung(), text: `Fortsetzen: ${r.meldung}` };
    if (r.endgueltig)
      return {
        art: 'erledigt',
        quittung: quittung(r.meldung),
        text: `Fortsetzen – nicht möglich: ${r.meldung}`,
      };
    return spaeter(r.meldung);
  } catch (e) {
    return spaeter(meldungVon(e));
  }
}
