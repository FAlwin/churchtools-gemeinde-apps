import type { AnfrageStand } from '@shared/anmeldung/oeffentlich';
import { nurGrenze } from './anfrageTexte';
import { Symbol } from './FormularRahmen';
import s from './AnmeldeFormular.module.scss';

/**
 * **Was das Formular anders sagt, wenn die Leitung jede Anmeldung bestätigt** (H3, Entwurf `entwurf-h3`) – Plätze und „So geht es
 * weiter“; Knopf und Bezahlung stehen in `anfrageTexte`. Ohne `anfrage` bleibt jeder Text, wie er war.
 */

/** Die Angabe zu den Plätzen im Kopf. */
export function PlatzAngabe({
  frei,
  warteliste,
  anfrage,
}: {
  frei: number;
  warteliste: boolean;
  anfrage?: AnfrageStand;
}) {
  const grenze = nurGrenze(anfrage);
  return (
    <span className={`${s.fact} ${s.hot}`}>
      <Symbol name="leute" />
      {frei === 0 ? (
        <>
          <b>ausgebucht</b>
          {warteliste ? ' – Warteliste' : ''}
        </>
      ) : grenze !== null ? (
        <span>
          <b>{grenze === 1 ? '1 Platz' : `${grenze} Plätze`}</b>. Die Leitung entscheidet, wer dabei
          ist.
        </span>
      ) : (
        <>
          noch <b>{frei === 1 ? '1 Platz' : `${frei} Plätze`}</b> frei
        </>
      )}
    </span>
  );
}

/** Über dem Knopf: Abgeschickt wird erst eine Anfrage. */
export function SoGehtEsWeiter() {
  return (
    <div className={s.platzHinweis} role="note">
      <b>So geht es weiter</b>
      <br />
      Die Leitung bestätigt jede Anmeldung. Bis dahin ist es eine <b>Anfrage</b>, und der Platz ist
      noch nicht fest.
    </div>
  );
}
