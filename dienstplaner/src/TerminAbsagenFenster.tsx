import { useEffect, useRef, useState } from 'react';
import { Sheet } from '@ui/fenster/Sheet';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { fehlerMeldung } from '@ui/ct/fehlerMeldung';
import {
  ABSAGE_LOESCHEN_SATZ,
  absageKnopf,
  absageMailSatz,
  absageMeldung,
  absageTitel,
  mailGeht,
  type AbsageStand,
} from '@shared/dienstplan/terminAbsagen';
import { ladeAbsageStand, terminAbsagen, terminLoeschen } from './terminAbsagen';
import styles from './TerminAbsagenFenster.module.scss';

/**
 * **„Termin am 14.02. absagen“** (Scheibe T3b, Entwurf `termin-bearbeiten-t3.html` „Absagen“, Alwin 02.12.2026): das Fenster
 * hinter „Absagen …“ links unten im Fenster „Termin bearbeiten“ – wie das Absagen-Fenster in ChurchTools. Zwei Haken:
 * „Eingeteilte informieren“ (vorausgewählt, mit der Zahl der Mails) und „Event endgültig löschen“ (aus).
 *
 * Geschrieben wird in zwei getrennten Schritten (`terminAbsagen`, dann `terminLoeschen`): Klappt das Absagen und das Löschen
 * nicht, sagt das Fenster es ausdrücklich – ein zweiter Klick löst **keine zweite Mail** aus (das Absagen ist erledigt und
 * wird nicht noch einmal gesendet; `terminAbsagen` liest zudem frisch nach).
 */
export function TerminAbsagenFenster({
  eventId,
  titel,
  tag,
  onFertig,
  onClose,
  ladeStand = ladeAbsageStand,
  absagen = terminAbsagen,
  loeschenSchritt = terminLoeschen,
}: {
  eventId: number;
  /** Titel des Termins – steht im Satz über die Mail. */
  titel: string;
  /** Tag des Termins (`JJJJ-MM-TT`, Ortszeit). */
  tag: string;
  /** Abgesagt (und ggf. gelöscht): die Meldung für danach. */
  onFertig: (meldung: string) => void;
  onClose: () => void;
  /** Nur für Tests. */
  ladeStand?: typeof ladeAbsageStand;
  absagen?: typeof terminAbsagen;
  loeschenSchritt?: typeof terminLoeschen;
}) {
  const [stand, setStand] = useState<AbsageStand | null>(null);
  const [standFehler, setStandFehler] = useState<string | null>(null);
  const [informieren, setInformieren] = useState(true);
  const [loeschen, setLoeschen] = useState(false);
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  // Das Absagen ist erledigt (und wie viele Mails dabei rausgingen) – ein zweiter Klick macht nur noch den Rest.
  const abgesagt = useRef<{ mails: number } | null>(null);

  // Zahl der Eingeteilten und „schon abgesagt?“ frisch lesen – scheitert das, bleibt „Absagen“ gesperrt.
  useEffect(() => {
    let weg = false;
    ladeStand(eventId).then(
      (s) => !weg && setStand(s),
      (e: unknown) => !weg && setStandFehler(fehlerMeldung(e).text),
    );
    return () => {
      weg = true;
    };
  }, [eventId, ladeStand]);

  const mailMoeglich = stand !== null && !stand.abgesagt && stand.empfaenger > 0;

  async function ausfuehren(): Promise<void> {
    if (!stand) return;
    setLaeuft(true);
    setFehler(null);
    try {
      if (!abgesagt.current) {
        const r = await absagen(eventId, mailGeht(stand, informieren));
        abgesagt.current = { mails: r.mailGesendet ? stand.empfaenger : 0 };
      }
      if (loeschen) await loeschenSchritt(eventId);
      onFertig(absageMeldung(tag, abgesagt.current.mails, loeschen));
    } catch (e) {
      const text = fehlerMeldung(e).text;
      setFehler(
        abgesagt.current ? `Der Termin ist abgesagt – das Löschen nicht geklappt. ${text}` : text,
      );
    } finally {
      setLaeuft(false);
    }
  }

  return (
    <Sheet
      title={absageTitel(tag)}
      onClose={onClose}
      mittel
      beschaeftigt={laeuft}
      knoepfe={
        <FensterKnopf
          art="gefahr"
          disabled={laeuft || stand === null}
          onClick={() => void ausfuehren()}
        >
          {laeuft ? 'Sagt ab …' : absageKnopf(loeschen)}
        </FensterKnopf>
      }
    >
      {mailMoeglich && (
        <label className={styles.haken}>
          <input
            type="checkbox"
            checked={informieren}
            disabled={laeuft || abgesagt.current !== null}
            onChange={(ev) => setInformieren(ev.target.checked)}
          />
          <span>Eingeteilte informieren</span>
        </label>
      )}
      <p
        className={`${styles.satz}${mailMoeglich ? '' : ` ${styles.ohneHaken}`}`}
        aria-live="polite"
      >
        {stand
          ? absageMailSatz({ stand, informieren, titel, tag })
          : standFehler === null
            ? 'Die Eingeteilten werden gezählt …'
            : ''}
      </p>
      <label className={styles.haken}>
        <input
          type="checkbox"
          checked={loeschen}
          disabled={laeuft}
          onChange={(ev) => setLoeschen(ev.target.checked)}
        />
        <span>Event endgültig löschen</span>
      </label>
      <p className={styles.satz}>{ABSAGE_LOESCHEN_SATZ}</p>
      {standFehler !== null && (
        <p className={styles.fehler} role="alert">
          {standFehler} Bitte das Fenster schließen und neu öffnen.
        </p>
      )}
      {fehler && (
        <p className={styles.fehler} role="alert">
          {fehler}
        </p>
      )}
    </Sheet>
  );
}
