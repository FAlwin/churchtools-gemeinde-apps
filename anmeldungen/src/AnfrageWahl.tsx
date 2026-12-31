import { SchalterKnopf } from '@ui/bedienung/SchalterKnopf';
import { Segment } from '@ui/bedienung/Segment';
import { useLaden } from '@ui/ct/useLaden';
import type { AnfrageRegel } from '@shared/anmeldung/anfragen';
import { umstellHinweise, zaehlungZumUmstellen, type Umstellung } from './anfrageSchalter';
import f from './Formular.module.scss';

/**
 * **„Leitung bestätigt jede Anmeldung“** im Fenster „Anmeldung“ (H3): der Schalter, darunter „Hält eine Anfrage schon einen
 * Platz frei?“ und – sobald etwas umgestellt ist – was das auslöst. Gezählt wird erst dann.
 */
export function AnfrageWahl({
  id,
  entwurf,
  alt,
  neu,
  onAendern,
  nach,
  grenze,
  warteliste,
}: {
  id: number;
  entwurf: boolean;
  /** Wie es in ChurchTools steht. */
  alt: AnfrageRegel;
  neu: AnfrageRegel;
  onAendern: (r: AnfrageRegel) => void;
} & Pick<Umstellung, 'nach' | 'grenze' | 'warteliste'>) {
  // Im Entwurf hat sich noch niemand angemeldet.
  const zaehlen = !entwurf && (alt.an !== neu.an || alt.haelt !== neu.haelt);
  const { stand } = useLaden(() => (zaehlen ? zaehlungZumUmstellen(id) : null), [id, zaehlen]);
  return (
    <>
      <div className={f.feld}>
        <SchalterKnopf
          an={neu.an}
          // Beim Einschalten ist „Ja“ gewählt. Beim Ausschalten bleibt, wie offene Anfragen zählen.
          onClick={() =>
            onAendern(
              neu.an
                ? { an: false, haelt: alt.haelt }
                : { an: true, haelt: alt.an ? alt.haelt : true },
            )
          }
        >
          <span>Leitung bestätigt jede Anmeldung</span>
        </SchalterKnopf>
        <p className={f.hinweis}>
          Wer sich anmeldet, ist zuerst nur angefragt. Fest wird der Platz, wenn ihr ihn bestätigt.
        </p>
      </div>
      {neu.an && (
        <div className={f.feld}>
          <span>Hält eine Anfrage schon einen Platz frei?</span>
          <Segment
            ariaLabel="Hält eine Anfrage schon einen Platz frei?"
            value={neu.haelt ? 'ja' : 'nein'}
            onChange={(v) => onAendern({ an: true, haelt: v === 'ja' })}
            options={[
              { value: 'ja', label: 'Ja' },
              { value: 'nein', label: 'Nein' },
            ]}
          />
          <p className={f.hinweis}>
            {neu.haelt
              ? 'Eine Zusage passt dann immer noch hinein. Lehnt ihr ab, wird der Platz wieder frei.'
              : 'Es dürfen sich beliebig viele bewerben, und ihr wählt aus. Belegt ist ein Platz erst, wenn ihr bestätigt.'}
          </p>
        </div>
      )}
      {neu.an && !alt.an && (
        <>
          <p className={f.achtung}>
            <b>Vorher neu hochladen:</b> das Anmeldeformular auf eurem Webspace und die Seite
            „Anmelden“. Ein älterer Stand sagt weiter „angemeldet“ und bittet gleich ums Überweisen.
            Prüfen kann die Erweiterung das nicht.
          </p>
          {!entwurf && (
            <p className={f.hinweis}>
              Gilt für neue Anmeldungen. Wer schon einen Platz hat, behält ihn.
            </p>
          )}
        </>
      )}
      {zaehlen && stand.art === 'fertig' && stand.daten && (
        <div role="status">
          {umstellHinweise({ alt, neu, zaehlung: stand.daten, nach, grenze, warteliste }).map(
            (h) => (
              <p key={h} className={f.achtung}>
                {h}
              </p>
            ),
          )}
        </div>
      )}
      {zaehlen && stand.art === 'fehler' && (
        <p className={f.hinweis}>Wie viele Anfragen offen sind, ließ sich gerade nicht zählen.</p>
      )}
    </>
  );
}
