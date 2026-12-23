import { useMemo, useState } from 'react';
import { Sheet } from '@ui/fenster/Sheet';
import { leseImGeraet, merkeImGeraet } from '@ui/bedienung/geraet';
import { Segment } from '@ui/bedienung/Segment';
import { SchalterKnopf } from '@ui/bedienung/SchalterKnopf';
import type { Fehlermeldung } from '@ui/ct/fehlerMeldung';
import { FehlerKasten } from '@ui/erweiterung/ErweiterungsSeite';
import { PdfKnoepfe, PdfStandUndVorschau } from '@ui/teilen/pdfFenster';
import { useGebautesPdf, useStand } from '@ui/teilen/pdfFensterZustand';
import { planBlattPdf } from '@ui/teilen/planBlattPdf';
import type { PdfStand } from '@ui/teilen/pdfFensterZustand';
import styles from '@ui/teilen/TeilenFenster.module.scss';
import { gruppenName } from '@shared/dienstplan/plan';
import { gruppenDerDienste, gruppenLage } from '@shared/dienstplan/personenDaten';
import { rasterDienste } from '@shared/dienstplan/personenRaster';
import {
  PLAN_BLATT_STANDARD,
  personenDienste,
  planBlatt,
  planBlattWahlAus,
  spanneLang,
  type PlanBlatt,
  type PlanBlattAnsicht,
  type PlanBlattListe,
  type PlanBlattQuelle,
  type PlanBlattSeiten,
  type PlanBlattWahl,
} from '@shared/dienstplan/planBlatt';
import type { PersonenLader } from './ladePersonen';
import { usePersonenDaten } from './usePersonenDaten';

const SCHLUESSEL = 'teilen.planBlatt';

/** Ob die Personenlisten (Reihenfolge, Tags, Pause) schon da sind – ohne sie stünden Pausierte still auf dem Blatt. */
export type ListenStand =
  | { art: 'da' }
  | { art: 'laedt' }
  | { art: 'fehler'; fehler: Fehlermeldung; nochmal: () => void };

/** Solange nicht alles geladen ist, wird kein PDF gebaut – die Knöpfe bleiben zu. */
const bauen = (b: PlanBlatt | null) => (b ? planBlattPdf(b) : new Promise<never>(() => {}));

/** Schlüssel einer Gruppe für die Knöpfe (`null` = „Weitere Dienste“). */
const gruppenSchluessel = (id: number | null) => String(id ?? 'ohne');

/**
 * **„Plan teilen“** (Bauplan E8-2/E8-4, Entwurf `e8-4-ansichten.html`) – aus „Planen“: **was** geteilt wird (der ganze
 * Plan oder eine Gruppe, dann mit einer Zeile der eingeblendeten Gruppen), jeweils für die Termine und Gruppen, die
 * „Planen“ gerade zeigt, in der **Ansicht** „Termine“ (Termine × Dienste), „Personen“ (Personen × Termine, E8-4b) oder
 * „Je Person“ (E8-4c; dann eine Reihe **Seiten**: „Seite je Person“ oder „Untereinander“). Was, Ansicht und Seiten sind
 * unabhängig – der Wechsel der einen behält die anderen. Darunter die fertigen
 * Seiten und „Herunterladen“/„Teilen“ wie bei „Termin teilen“ (`ui/teilen/pdfFenster.tsx`). Das Gerät merkt sich die
 * Wahl (`planBlattWahlAus` liest auch die ältere Form); eine gemerkte Gruppe, die gerade ausgeblendet ist, wird zum ganzen
 * Plan.
 *
 * **„Personen“** (E8-5): ab zwei gezeigten Diensten die Reihe **Liste** („Alle zusammen“ | „Nach Dienst“). Sie braucht Mitglieder und Abwesenheiten – auch wenn „Planen“ gerade die Matrix zeigt, darum lädt das
 * Fenster selbst (`ladePersonen`). Bis alles da ist, steht „wird geladen“ bzw. der Fehler mit „Erneut versuchen“ da, und
 * es gibt kein PDF: Sonst fehlten still Personen oder Abwesenheiten.
 */
export function PlanTeilenFenster({
  quelle,
  lader,
  listen = { art: 'da' },
  onClose,
}: {
  quelle: Omit<PlanBlattQuelle, 'stand' | 'personenDaten'>;
  lader?: PersonenLader;
  listen?: ListenStand;
  onClose: () => void;
}) {
  const stand = useStand();
  const [gemerkt, setGemerkt] = useState<PlanBlattWahl>(() =>
    leseImGeraet(SCHLUESSEL, PLAN_BLATT_STANDARD, planBlattWahlAus),
  );
  const wahl: PlanBlattWahl =
    gemerkt.was === 'gruppe' &&
    !quelle.gruppen.some((g) => (g.gruppe?.id ?? null) === gemerkt.gruppe)
      ? { ...gemerkt, was: 'plan' }
      : gemerkt;
  const waehle = (w: PlanBlattWahl) => {
    setGemerkt(w);
    merkeImGeraet(SCHLUESSEL, w);
  };

  // Neu nur, wenn sich Plan, Termine, Gruppen oder Wahl ändern – „Planen“ baut die Listen bei jedem Zeichnen neu.
  const spaltenText = quelle.spalten.join(',');
  const gruppenText = quelle.gruppen.map((g) => g.gruppe?.id ?? 'ohne').join(',');
  const wahlText = JSON.stringify(wahl);
  const tage = quelle.spalten.map((i) => quelle.plan.spalten[i].tag).sort();

  // Mitglieder und Abwesenheiten für alle gezeigten Gruppen auf einmal – ein Wechsel von „Was“ lädt nichts nach.
  const personen = wahl.ansicht === 'personen';
  const ctGruppen = gruppenDerDienste(
    rasterDienste(quelle.plan, quelle.spalten, quelle.gruppen).map((x) => x.zeile.dienst),
  );
  const pd = usePersonenDaten(
    personen ? lader : undefined,
    ctGruppen,
    tage.length > 0 ? { von: tage[0], bis: tage[tage.length - 1] } : null,
  );
  // Fertig ist nur, was für JEDE Gruppe da ist – eine fehlende Gruppe sähe sonst aus wie „niemand“.
  const personenDa = !lader || ctGruppen.every((id) => pd.daten.get(id)?.art === 'da');
  const lage = gruppenLage(pd.daten, ctGruppen);
  const fehler: { fehler: Fehlermeldung; nochmal: () => void } | null = !personen
    ? null
    : listen.art === 'fehler'
      ? listen
      : personenDa
        ? null
        : pd.fehler || pd.neuFehler
          ? { fehler: (pd.fehler ?? pd.neuFehler)!, nochmal: pd.neuLaden }
          : lage.fehler
            ? {
                fehler: lage.fehler,
                nochmal: () => void pd.nochmal(lage.fehler!.gruppenIds),
              }
            : null;
  const bereit = !personen || (personenDa && listen.art === 'da');

  const spaltenDienste = quelle.gruppen
    .map((g) => g.zeilen.map((z) => z.dienst.id).join('+'))
    .join(',');
  const farbenText = quelle.gruppen
    .flatMap((g) => g.zeilen.map((z) => quelle.farbe?.(z.dienst.id) ?? 0))
    .join(',');
  const blatt = useMemo(
    () => (bereit ? planBlatt({ ...quelle, personenDaten: pd.daten, stand }, wahl) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- die Listen stecken vollständig in den Texten
    [
      bereit,
      pd.daten,
      quelle.plan,
      quelle.personenlisten,
      spaltenText,
      gruppenText,
      spaltenDienste,
      farbenText,
      wahlText,
      stand,
    ],
  );
  const { stand: gebaut, geladen, setGeladen } = useGebautesPdf(blatt, bauen);
  const pdf: PdfStand = bereit ? gebaut : { art: fehler ? 'fehler' : 'baut' };
  // Auch wenn es nie nachgeladen werden kann (403), steht es da – sonst sähe die Lücke wie „niemand“ aus. Gefragt wird
  // das fertige Blatt: Bei „Abwesenheiten zeigen“ aus sagt es zu verborgenen Abwesenheiten nichts, dann auch hier nicht.
  const verborgen = blatt?.personen?.some((s) => s.bloecke.some((b) => b.hinweis !== null));

  const zeitraum = tage.length > 0 ? spanneLang(tage[0], tage[tage.length - 1]) : '';
  const waehleWas = (was: 'plan' | 'gruppe') => {
    if (was === wahl.was) return; // „Eine Gruppe“ noch einmal angetippt: die gewählte Gruppe bleibt
    const { ansicht, seiten, abwesenheiten, liste } = wahl;
    if (was === 'plan') return waehle({ was: 'plan', ansicht, seiten, abwesenheiten, liste });
    const erste = quelle.gruppen[0]; // „Eine Gruppe“: zuerst die erste eingeblendete
    if (erste)
      waehle({
        was: 'gruppe',
        gruppe: erste.gruppe?.id ?? null,
        ansicht,
        seiten,
        abwesenheiten,
        liste,
      });
  };

  return (
    <Sheet
      title="Plan teilen"
      onClose={onClose}
      knoepfe={
        <PdfKnoepfe
          pdf={pdf}
          dateiname={blatt?.dateiname ?? ''}
          onGeladen={() => setGeladen(true)}
          onClose={onClose}
        />
      }
    >
      <div className={styles.inhalt}>
        <div className={styles.ueber}>Was</div>
        <Segment<'plan' | 'gruppe'>
          verbunden
          ariaLabel="Was teilen"
          value={wahl.was}
          options={[
            { value: 'plan', label: 'Ganzer Plan' },
            { value: 'gruppe', label: 'Eine Gruppe' },
          ]}
          onChange={waehleWas}
        />
        {wahl.was === 'gruppe' && (
          <>
            <div className={styles.ueber}>Gruppe</div>
            <Segment
              verbunden
              ariaLabel="Welche Gruppe"
              value={gruppenSchluessel(wahl.gruppe)}
              options={quelle.gruppen.map((g) => ({
                value: gruppenSchluessel(g.gruppe?.id ?? null),
                label: gruppenName(g),
              }))}
              onChange={(k) => {
                const g = quelle.gruppen.find((x) => gruppenSchluessel(x.gruppe?.id ?? null) === k);
                if (g)
                  waehle({
                    was: 'gruppe',
                    gruppe: g.gruppe?.id ?? null,
                    ansicht: wahl.ansicht,
                    seiten: wahl.seiten,
                    abwesenheiten: wahl.abwesenheiten,
                    liste: wahl.liste,
                  });
              }}
            />
          </>
        )}
        <div className={styles.ueber}>Ansicht</div>
        <Segment<PlanBlattAnsicht>
          verbunden
          ariaLabel="Ansicht"
          value={wahl.ansicht}
          options={[
            { value: 'termine', label: 'Termine' },
            { value: 'personen', label: 'Personen' },
            { value: 'person', label: 'Je Person' },
          ]}
          onChange={(ansicht) => waehle({ ...wahl, ansicht })}
        />
        {wahl.ansicht === 'person' && (
          <>
            <div className={styles.ueber}>Seiten</div>
            <Segment<PlanBlattSeiten>
              verbunden
              ariaLabel="Seiten"
              value={wahl.seiten}
              options={[
                { value: 'seite', label: 'Seite je Person' },
                { value: 'alle', label: 'Untereinander' },
              ]}
              onChange={(seiten) => waehle({ ...wahl, seiten })}
            />
          </>
        )}
        {personen && personenDienste({ ...quelle, stand }, wahl) > 1 && (
          <>
            <div className={styles.ueber}>Liste</div>
            <Segment<PlanBlattListe>
              verbunden
              ariaLabel="Liste"
              value={wahl.liste}
              options={[
                { value: 'alle', label: 'Alle zusammen' },
                { value: 'dienst', label: 'Nach Dienst' },
              ]}
              onChange={(liste) => waehle({ ...wahl, liste })}
            />
          </>
        )}
        {personen && (
          <SchalterKnopf
            an={wahl.abwesenheiten}
            onClick={() => waehle({ ...wahl, abwesenheiten: !wahl.abwesenheiten })}
          >
            Abwesenheiten zeigen
          </SchalterKnopf>
        )}
        <p className={styles.hinweis}>
          {zeitraum} · {quelle.spalten.length} {quelle.spalten.length === 1 ? 'Termin' : 'Termine'}{' '}
          – wie gerade in „Planen“ eingestellt.
        </p>
        {verborgen && (
          <p className={styles.hinweis}>
            Nicht alle Mitglieder oder Abwesenheiten sind für dich sichtbar – das Blatt sagt, bei
            welchem Dienst.
          </p>
        )}
        {!bereit ? (
          fehler ? (
            <FehlerKasten fehler={fehler.fehler} onNochmal={fehler.nochmal} />
          ) : (
            <p className={styles.stand} role="status">
              Mitglieder und Abwesenheiten werden geladen …
            </p>
          )
        ) : (
          <PdfStandUndVorschau pdf={pdf} dateiname={blatt?.dateiname ?? ''} geladen={geladen} />
        )}
      </div>
    </Sheet>
  );
}
