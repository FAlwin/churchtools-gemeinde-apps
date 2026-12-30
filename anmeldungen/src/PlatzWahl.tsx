import type { ReactNode } from 'react';
import { Etikett } from '@ui/bedienung/Etikett';
import { Schalter } from '@ui/bedienung/Schalter';
import { Segment } from '@ui/bedienung/Segment';
import { anhebungFrage, lageNach, vollText } from '@shared/anmeldung/begrenzung';
import type { HandLage, HandPlatz } from '@shared/anmeldung/vonHand';
import { anzahlText } from './anzeige';
import { NUR_LEITUNG_HEBT_AN } from './anmeldungText';
import a from './AnmeldungenReiter.module.scss';
import k from './Baukasten.module.scss';

/**
 * **Platz und Betrag** beim Anmelden von Hand (A7-4a/b) und Zurückholen (A7-4c) – EINE Darstellung: Plätze, wohin die
 * Person kommt (`usePlatz`), die Frage nach der Grenze, wenn kein Platz frei ist (Alwin, 30.12.2026), sonst „Trotzdem
 * einen Platz geben“, und die Zeile mit dem Betrag. Hinweise des Aufrufers stehen darunter (`children`).
 */
export function PlatzWahl({
  lage,
  platz,
  onJa,
  vor,
  betrag,
  children,
}: {
  lage: HandLage;
  platz: HandPlatz;
  onJa: (ja: boolean) => void;
  vor: string;
  /** Beschriftung und Wert der Betragszeile – `null`, wenn nichts kostet. */
  betrag: { titel: string; wert: string } | null;
  children?: ReactNode;
}) {
  // G3: Bei „höchstens … Anmeldungen“ zählt die Grenze des Teams; die Zahl in ChurchTools ist nur die Sperre.
  const g = lage.grenze?.nach === 'anmeldungen' ? lage.grenze : null;
  const l = lageNach({ ...lage, wartend: lage.wartende });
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
      {platz.nurLeitung ? (
        <div className={a.hinweisBlau}>
          <p className={a.platzFrage}>
            {platz.nurLeitung === 'grenze' && platz.anheben
              ? `${vollText(l, platz.anheben)} ${NUR_LEITUNG_HEBT_AN}`
              : 'ChurchTools nimmt hier gerade niemanden direkt auf, obwohl ein Platz frei ist.'}
          </p>
          <p className={a.platzOhne}>
            {platz.gesperrt
              ? `Es gibt keine Warteliste. Darum kann ${vor} jetzt nicht dazukommen.${platz.nurLeitung === 'sperre' ? ' Bitte die Leitung der Veranstaltung darum.' : ''}`
              : platz.nurLeitung === 'sperre'
                ? `${vor} kommt zuerst auf die Warteliste. Von dort kannst du ${vor} gleich nachrücken lassen.`
                : `${vor} kommt auf die Warteliste.`}
          </p>
        </div>
      ) : platz.anheben ? (
        <div className={a.hinweisBlau}>
          <p className={a.platzFrage}>
            {vollText(l, platz.anheben)} <b>{anhebungFrage(l, platz.anheben)}</b>
          </p>
          <Segment
            ariaLabel="Grenze anheben?"
            value={platz.ja ? 'ja' : 'nein'}
            options={[
              { value: 'nein', label: platz.wuerdeWarten ? 'Nein, Warteliste' : 'Nein' },
              { value: 'ja', label: 'Ja, anheben' },
            ]}
            onChange={(v) => onJa(v === 'ja')}
          />
          {platz.gesperrt && (
            <p className={a.platzOhne}>
              Es gibt keine Warteliste. Ohne eine höhere Grenze kann {vor} nicht dazukommen.
            </p>
          )}
        </div>
      ) : (
        platz.wuerdeWarten && (
          <button
            type="button"
            className={k.schalterZeile}
            aria-pressed={platz.ja}
            onClick={() => onJa(!platz.ja)}
          >
            <Schalter an={platz.ja} />
            Trotzdem einen Platz geben
          </button>
        )
      )}
      {!platz.gesperrt && (
        <p className={a.summe}>
          <span>{vor} kommt auf</span>
          {platz.status === 'active' ? (
            <Etikett ton="gruen">einen Platz</Etikett>
          ) : (
            <Etikett ton="blau">Warteliste {platz.warteplatz}</Etikett>
          )}
        </p>
      )}
      {betrag && !platz.gesperrt && (
        <p className={a.summe}>
          <span>{betrag.titel}</span>
          <b>{betrag.wert}</b>
        </p>
      )}
      {children}
    </section>
  );
}
