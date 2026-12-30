import type { ReactNode } from 'react';
import { Etikett } from '@ui/bedienung/Etikett';
import { Schalter } from '@ui/bedienung/Schalter';
import type { HandLage, HandPlatz } from '@shared/anmeldung/vonHand';
import { anzahlText } from './anzeige';
import a from './AnmeldungenReiter.module.scss';
import k from './Baukasten.module.scss';

/**
 * **Platz und Betrag** beim Anmelden von Hand (A7-4a/b) und Zurückholen (A7-4c) – EINE Darstellung: Plätze, wohin die
 * Person kommt (`handPlatz`), „Trotzdem einen Platz geben“ und die Zeile mit dem Betrag. Hinweise des Aufrufers stehen
 * darunter (`children`).
 */
export function PlatzWahl({
  lage,
  platz,
  trotzdem,
  onTrotzdem,
  vor,
  betrag,
  children,
}: {
  lage: HandLage;
  platz: HandPlatz;
  trotzdem: boolean;
  onTrotzdem: (an: boolean) => void;
  vor: string;
  /** Beschriftung und Wert der Betragszeile – `null`, wenn nichts kostet. */
  betrag: { titel: string; wert: string } | null;
  children?: ReactNode;
}) {
  // G3: Bei „höchstens … Anmeldungen“ zählt die Grenze des Teams; die Zahl in ChurchTools ist nur die Sperre.
  const g = lage.grenze?.nach === 'anmeldungen' ? lage.grenze : null;
  return (
    <section className={a.teil}>
      <h3>Platz und Betrag</h3>
      <p className={a.summe}>
        <span>{g ? 'Anmeldungen' : 'Plätze'}</span>
        <span>
          {g
            ? `${g.anmeldungen} von ${g.grenze} · ${anzahlText(g.belegt, 'Person', 'Personen')}${g.personen === null ? '' : ` von ${g.personen}`}`
            : lage.max === null
              ? lage.belegt
              : `${lage.belegt} von ${lage.max}`}
          {lage.wartende > 0 && ` · ${lage.wartende} ${lage.wartende === 1 ? 'wartet' : 'warten'}`}
        </span>
      </p>
      <p className={a.summe}>
        <span>{vor} kommt auf</span>
        {platz.status === 'active' ? (
          <Etikett ton="gruen">
            einen Platz{!g && platz.neuesMax !== null ? ` (Plätze → ${platz.neuesMax})` : ''}
          </Etikett>
        ) : (
          <Etikett ton="blau">Warteliste {platz.warteplatz}</Etikett>
        )}
      </p>
      {platz.wuerdeWarten && !platz.nurMitPlatz && (
        <button
          type="button"
          className={k.schalterZeile}
          aria-pressed={trotzdem}
          onClick={() => onTrotzdem(!trotzdem)}
        >
          <Schalter an={trotzdem} />
          Trotzdem einen Platz geben
          {g
            ? platz.ueber
              ? ` (dann ${platz.ueber})`
              : ''
            : lage.max !== null && lage.belegt >= lage.max
              ? ` (Plätze auf ${lage.belegt + 1} erhöhen)`
              : ''}
        </button>
      )}
      {platz.nurMitPlatz && (
        <p className={a.leise}>
          Kein Platz frei und keine Warteliste – {vor} bekommt einen Platz
          {g
            ? platz.ueber
              ? `, dann sind es ${platz.ueber}`
              : ''
            : platz.neuesMax !== null
              ? `, die Plätze werden auf ${platz.neuesMax} erhöht`
              : ''}
          .
        </p>
      )}
      {betrag && (
        <p className={a.summe}>
          <span>{betrag.titel}</span>
          <b>{betrag.wert}</b>
        </p>
      )}
      {children}
    </section>
  );
}
