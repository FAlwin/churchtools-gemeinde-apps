import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { SpeicherLeiste } from '@ui/bedienung/SpeicherLeiste';
import { aenderungenText } from '@ui/bedienung/aenderungenText';
import { useVerlassenWarnung } from '@ui/bedienung/useVerlassenWarnung';
import { FehlerKasten } from '@ui/erweiterung/ErweiterungsSeite';
import { ConfirmDialog } from '@ui/fenster/ConfirmDialog';
import { offene, type Arbeit } from '@shared/anmeldung/einteilung';
import {
  bindeGruppen,
  binden,
  gruppenUebernehmen,
  kurznamen,
  listen,
} from '@shared/anmeldung/einteilungSicht';
import type { OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import type { Mitgliederstand } from '@shared/anmeldung/mitgliederstand';
import { BindeFenster } from './EinteilungAuswahl';
import { EinteilungFlaechen } from './EinteilungFlaechen';
import type { GeladeneEinteilung } from './einteilungLaden';
import type { EinteilungsFeld } from './einteilungsFeld';
import { fehlerText } from './einteilungTexte';
import { GruppenFenster } from './GruppenFenster';
import { useEinteilung, type Ergebnis } from './useEinteilung';
import { ZusammenstossFenster } from './ZusammenstossFenster';
import styles from './EinteilungReiter.module.scss';

/** Erst beim Drucken geladen: Die Vorschau bringt pdf.js mit. */
const EinteilungDruck = lazy(() =>
  import('./EinteilungDruck').then((m) => ({ default: m.EinteilungDruck })),
);

/** Damit die Ansicht vor dem Weggehen nachfragen kann. */
export interface Verlassen {
  /** Jemand will weg: fragen. */
  frage: boolean;
  onGeaendert(offen: boolean): void;
  onWeiter(): void;
  onBleiben(): void;
}

interface Props {
  veranstaltung: number;
  /** Name der Veranstaltung und der Gemeinde – oben auf den Blättern. */
  titel: string;
  gemeinde: string | null;
  feld: number;
  einteilungen: EinteilungsFeld[];
  onWechsel: (feld: number) => void;
  /** „Weitere Einteilung …“ – fehlt, wenn man keine anlegen darf. */
  onWeitere?: () => void;
  e: OeffentlicheEinstellungen;
  /** Tag, an dem das Alter gilt. */
  stichtag: string;
  /** Der Stand der Veranstaltung, wenn er geladen ist – für „abgesagt, Warteliste“. */
  mitglieder?: Mitgliederstand & { ohneVerlauf?: true };
  onGespeichert: () => void;
  verlassen?: Verlassen;
}

/** **Die Ansicht „Einteilung“** (H4): antippen, Gruppe antippen, speichern. */
export function EinteilungReiter({
  veranstaltung,
  titel,
  gemeinde,
  feld,
  einteilungen,
  onWechsel,
  onWeitere,
  e,
  stichtag,
  mitglieder,
  onGespeichert,
  verlassen,
}: Props) {
  const [fenster, setFenster] = useState<'gruppen' | 'neu' | null>(null);
  const [verwerfenFrage, setVerwerfenFrage] = useState(false);
  const [binde, setBinde] = useState<number[] | null>(null);
  const [druckt, setDruckt] = useState(false);
  /** Was erst geht, wenn nichts mehr offen ist: drucken, zu einer anderen Einteilung, eine weitere anlegen. */
  const [danach, setDanach] = useState<{ tun: () => void; hinweis?: string } | null>(null);
  const frage = !!verlassen?.frage || danach !== null;
  const einteilung = useEinteilung(veranstaltung, feld, {
    ruht: fenster !== null || binde !== null || verwerfenFrage || frage || druckt,
    onGespeichert,
  });
  const { zustand, speichert } = einteilung;
  const anzahl = zustand.art === 'fertig' ? offene(zustand.arbeit).anzahl : 0;
  const offen = anzahl > 0 || speichert;
  useVerlassenWarnung(offen);

  const v = useRef(verlassen);
  /** Wer gerade fragt: die Seite (weggehen) oder diese Ansicht (`danach`). */
  const gefragt = useRef<Pick<Verlassen, 'onWeiter' | 'onBleiben'> | null>(null);
  const offenRef = useRef(offen);
  useEffect(() => {
    v.current = verlassen;
    offenRef.current = offen;
    gefragt.current = verlassen?.frage
      ? verlassen
      : danach && {
          onWeiter: () => {
            setDanach(null);
            danach.tun();
          },
          onBleiben: () => setDanach(null),
        };
  });
  useEffect(() => {
    v.current?.onGeaendert(offen);
  }, [offen]);
  useEffect(
    () => () => {
      v.current?.onGeaendert(false);
    },
    [],
  );
  // Gefragt, obwohl nichts offen ist (oder noch geladen wird): gleich weiter, sonst hinge der Wechsel.
  useEffect(() => {
    if (frage && !offenRef.current) gefragt.current?.onWeiter();
  }, [frage]);
  // Gespeichert, während gefragt ist – auch, wenn das Speichern schon vor der Frage lief.
  const { ergebnis } = einteilung;
  const lief = useRef(false);
  useEffect(() => {
    const eben = lief.current && !speichert;
    lief.current = speichert;
    if (eben) gefragt.current?.[ergebnis?.alles ? 'onWeiter' : 'onBleiben']();
  }, [speichert, ergebnis]);
  /** Gleich tun – oder, wenn etwas offen ist, erst fragen. */
  const erst = (tun: () => void, hinweis?: string) => (offen ? setDanach({ tun, hinweis }) : tun());

  if (zustand.art === 'laedt') return <p role="status">Wird geladen …</p>;
  if (zustand.art === 'fehler')
    return <FehlerKasten fehler={zustand.fehler} onNochmal={einteilung.nochmal} />;

  const { daten, arbeit } = zustand;
  const meldung = !speichert && ergebnis && <Meldung ergebnis={ergebnis} />;
  return (
    <section className={styles.seite}>
      <EinteilungFlaechen
        daten={daten}
        arbeit={arbeit}
        e={e}
        stichtag={stichtag}
        mitglieder={mitglieder}
        gesperrt={speichert}
        onBindeFrage={setBinde}
        onStand={einteilung.aendern}
        onGruppen={setFenster}
        einteilungen={einteilungen}
        onWechsel={(f) => erst(() => onWechsel(f))}
        onDrucken={() => erst(() => setDruckt(true), 'Gedruckt wird nur, was gespeichert ist.')}
        onWeitere={onWeitere && (() => erst(onWeitere))}
      >
        {offen ? (
          <SpeicherLeiste
            anzahl={anzahl}
            speichert={speichert}
            meldung={meldung}
            onRueckgaengig={arbeit.verlauf.length ? einteilung.rueckgaengig : undefined}
            onVerwerfen={() => setVerwerfenFrage(true)}
            onSpeichern={() => void einteilung.speichern()}
            lauf={{ anzeige: einteilung.anzeige, onAnhalten: einteilung.anhalten }}
          />
        ) : (
          meldung
        )}
      </EinteilungFlaechen>

      {fenster && (
        <GruppenFenster
          arbeit={arbeit}
          anzahl={anzahlJeGruppe(daten, arbeit)}
          darf={daten.rechte.gruppen}
          mitNeuer={fenster === 'neu'}
          onClose={() => setFenster(null)}
          onUebernehmen={(gruppen) => {
            setFenster(null);
            einteilung.aendern(gruppenUebernehmen(arbeit.jetzt, gruppen));
          }}
        />
      )}
      {binde && (
        <BindeFenster
          namen={binde.map((id) => kurznamen(daten.personen).get(id) ?? 'Jemand')}
          gruppen={arbeit.jetzt.gruppen.filter((g) =>
            bindeGruppen(arbeit.jetzt, binde).includes(g.key),
          )}
          onClose={() => setBinde(null)}
          onWahl={(key) => {
            setBinde(null);
            einteilung.aendern(binden(arbeit.jetzt, binde, key));
          }}
        />
      )}
      {verwerfenFrage && (
        <ConfirmDialog
          title="Änderungen verwerfen?"
          message={`${aenderungenText(anzahl)}. Was du geändert hast, geht verloren.`}
          confirmLabel="Verwerfen"
          onCancel={() => setVerwerfenFrage(false)}
          onConfirm={() => {
            setVerwerfenFrage(false);
            einteilung.verwerfen();
          }}
        />
      )}
      {frage && offen && (
        <ConfirmDialog
          title="Änderungen speichern?"
          message={`${aenderungenText(anzahl)}.${danach?.hinweis ? ` ${danach.hinweis}` : ''}`}
          cancelLabel="Hier bleiben"
          confirmLabel={speichert ? 'Wird gespeichert …' : 'Speichern'}
          harmlos
          beschaeftigt={speichert}
          onCancel={() => gefragt.current?.onBleiben()}
          zweit={{
            label: 'Verwerfen',
            onClick: () => {
              einteilung.verwerfen();
              gefragt.current?.onWeiter();
            },
          }}
          // Weiter geht es, sobald gespeichert ist (oben) – sonst bleibt man hier.
          onConfirm={() => void einteilung.speichern()}
        />
      )}
      {druckt && (
        <Suspense fallback={null}>
          <EinteilungDruck
            name={daten.name}
            veranstaltung={titel}
            gemeinde={gemeinde}
            stand={arbeit.basis}
            personen={daten.personen}
            onClose={() => setDruckt(false)}
          />
        </Suspense>
      )}
      {!speichert && !!ergebnis && ergebnis.stoesse.length + ergebnis.blockStoesse.length > 0 && (
        <ZusammenstossFenster
          stoesse={ergebnis.stoesse}
          blockStoesse={ergebnis.blockStoesse}
          gruppen={arbeit.jetzt.gruppen}
          nameVon={einteilung.nameVon}
          onFertig={(meine) => void einteilung.entscheiden(meine)}
        />
      )}
    </section>
  );
}

function anzahlJeGruppe(daten: GeladeneEinteilung, arbeit: Arbeit): Map<string, number> {
  const { je } = listen(arbeit.jetzt, daten.personen);
  return new Map([...je].map(([key, l]) => [key, l.teilnehmer.length + l.leitung.length]));
}

function Meldung({ ergebnis }: { ergebnis: Ergebnis }) {
  const { alles, fehler, weg, nichtGeloescht } = ergebnis;
  if (!alles && fehler === null && !weg.length && !nichtGeloescht.length) return null;
  return (
    <div className={styles.meldung} role={fehler === null ? 'status' : 'alert'}>
      {fehler === null ? alles && <p>Gespeichert.</p> : <p>{fehlerText(fehler)}</p>}
      {weg.map((name, i) => (
        <p key={i}>{name} ist nicht mehr dabei.</p>
      ))}
      {nichtGeloescht.map((name) => (
        <p key={name}>Die Gruppe „{name}“ bleibt stehen, weil inzwischen jemand darin ist.</p>
      ))}
    </div>
  );
}
