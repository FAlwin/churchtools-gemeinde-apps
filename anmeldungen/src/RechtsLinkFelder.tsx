import {
  RECHTS_LINKS,
  RECHTS_LINK_MAX,
  linkAdresseAus,
  type RechtsLinks,
} from '@shared/anmeldung/rechtsLinks';
import f from './Formular.module.scss';

/**
 * **Die zwei Eingaben für Impressum und Datenschutzerklärung** – in den Einstellungen der Gemeinde und je Veranstaltung.
 * `sonst`: was gilt, wenn das Feld leer bleibt (steht als Platzhalter darin).
 */
export function RechtsLinkFelder({
  wert,
  sonst,
  onWert,
}: {
  wert: RechtsLinks;
  sonst?: RechtsLinks;
  onWert: (l: RechtsLinks) => void;
}) {
  return (
    <>
      {RECHTS_LINKS.map(([art, name]) => {
        const text = wert[art] ?? '';
        return (
          <label key={art} className={f.feld}>
            <span>{name} (Link)</span>
            <input
              className={f.eingabe}
              inputMode="url"
              autoComplete="off"
              value={text}
              maxLength={RECHTS_LINK_MAX}
              placeholder={sonst?.[art] ?? `eure-gemeinde.de/${art}`}
              onChange={(e) => onWert({ ...wert, [art]: e.target.value })}
            />
            {text.trim() && !linkAdresseAus(text) && (
              <small className={f.fehler}>
                Das ist keine Internet-Adresse, z. B. https://eure-gemeinde.de/{art}
              </small>
            )}
          </label>
        );
      })}
    </>
  );
}
