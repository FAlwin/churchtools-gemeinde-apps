import { useState } from 'react';
import { terminWann } from '@shared/anmeldung/termin';
import type { OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import s from './Startseite.module.scss';
import v from './VeranstaltungSeite.module.scss';

/** Merkt sich je Gerät, welchen Hinweis „verschoben“ man gesehen hat (K1, V5) – ohne Speicher eben jedes Mal. */
function gesehenLesen(id: number): string | null {
  try {
    return localStorage.getItem(`anmeldungen.verschoben.${id}`);
  } catch {
    return null;
  }
}

/**
 * **Hinweis „im Kalender verschoben“** (K1, V1/V5/V6, Alwin 05.11.2026) – wer nur in der Erweiterung arbeitet, soll nicht
 * überrascht sein: was vorher stand, was jetzt gilt, und dass die Angemeldeten es noch nicht wissen („Rundmail
 * schreiben“). Jede Person sieht ihn einmal („Verstanden“, je Gerät); eine neue Verschiebung zeigt ihn wieder.
 */
export function VerschobenHinweis({
  id,
  e,
  anmeldungen,
  onRundmail,
}: {
  id: number;
  e: OeffentlicheEinstellungen;
  anmeldungen: number;
  onRundmail?: () => void;
}) {
  const [gesehen, setGesehen] = useState(() => gesehenLesen(id));
  const vs = e.terminVerschoben;
  const t = e.termin;
  if (!vs || !t || gesehen === vs.am) return null;
  const tag = vs.vorher.beginn !== t.beginn || vs.vorher.ende !== t.ende;
  const ort = vs.vorher.ort !== t.ort;
  const ortText = (x: string) => (x ? `„${x}“` : 'kein Ort');
  const verstanden = () => {
    try {
      localStorage.setItem(`anmeldungen.verschoben.${id}`, vs.am);
    } catch {
      // Ohne Speicher (privates Fenster): nur für jetzt ausblenden.
    }
    setGesehen(vs.am);
  };
  return (
    <section className={`${s.karte} ${v.verschoben}`} aria-label="Termin verschoben">
      <p>
        {tag ? (
          <>
            <b>Der Termin wurde im Kalender verschoben:</b> vorher {terminWann(vs.vorher)} – jetzt{' '}
            {terminWann(t)}.
            {ort && ` Ort: jetzt ${ortText(t.ort)} (vorher ${ortText(vs.vorher.ort)}).`}
          </>
        ) : (
          <>
            <b>Der Ort wurde im Kalender geändert:</b> vorher {ortText(vs.vorher.ort)} – jetzt{' '}
            {ortText(t.ort)}.
          </>
        )}{' '}
        {tag
          ? 'Formular, Löschdatum und Erinnerungen sind angepasst.'
          : 'Das Formular ist angepasst.'}
        {anmeldungen > 0 &&
          (anmeldungen === 1
            ? ' Die eine angemeldete Person weiß davon noch nichts.'
            : ` Die ${anmeldungen} Angemeldeten wissen davon noch nichts.`)}
      </p>
      <div className={v.aktionen}>
        {anmeldungen > 0 && onRundmail && (
          <FensterKnopf art="zweit" onClick={onRundmail}>
            Rundmail schreiben
          </FensterKnopf>
        )}
        <FensterKnopf art="zweit" onClick={verstanden}>
          Verstanden
        </FensterKnopf>
      </div>
    </section>
  );
}
