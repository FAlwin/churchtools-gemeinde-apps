import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { FehlerKasten } from '@ui/erweiterung/ErweiterungsSeite';
import { fehlerMeldung, type Fehlermeldung } from '@ui/ct/fehlerMeldung';
import { FilterKnopf } from '@ui/bedienung/FilterKnopf';
import { gruppenAbschnitt } from '@ui/bedienung/filterAbschnitt';
import { HinzufuegenMenue, type Option } from '@ui/bedienung/OptionWaehlen';
import { HANDY_BREITE, useMedienAbfrage } from '@ui/bedienung/useMedienAbfrage';
import { TextKnopf } from '@ui/bedienung/TextKnopf';
import { gemeindeZeitzone } from '@shared/ct/zeit';
import type { ProtokollGruppe } from '@shared/protokolle/gruppen';
import { protokollSchluessel } from '@shared/protokolle/sitzungen';
import { darfSchreibenIn } from '@shared/protokolle/zugang';
import { ladeUebersicht, type GruppenUebersicht } from './lesen';
import { ProtokollNeu } from './ProtokollNeu';
import { SitzungZeile } from './SitzungZeile';
import { useToDoEinstellungen } from './useToDoEinstellungen';
import { VorschlagNeu } from './VorschlagFenster';
import { fensterGruppen } from './vorschlagGruppen';
import { Toast } from '@ui/fenster/Toast';
import { useToast } from '@ui/fenster/useToast';
import styles from './Sitzungen.module.scss';

/** Der Wert der Gruppenwahl für „Alle Gruppen“ – eine Gruppen-ID ist immer eine Zahl, kollidiert also nie. */
export const ALLE = 'alle';
/** So viele Protokolle zeigt „Alle Gruppen“ zuerst – der Rest hinter „Weitere Protokolle zeigen“. */
const ANFANG = 8;

type Zustand =
  | { art: 'laedt' }
  | { art: 'fehler'; fehler: Fehlermeldung }
  | { art: 'fertig'; uebersicht: GruppenUebersicht[] };

/**
 * **„Alle Gruppen“ im Reiter „Sitzungen“** (Alwin 27.11.2026, Entwurf `sitzungen-alle-gruppen-v1`): vorher öffnete der
 * Reiter immer die erste Gruppe – erst umschalten, dann suchen. Hier stehen die kommenden Sitzungen und die freigegebenen
 * Protokolle aller Gruppen in je einer Liste, jede Zeile mit dem Namen ihrer Gruppe. Ein Tipp wechselt in die Gruppe und
 * öffnet die Sitzung (`onOeffnen`, derselbe Weg wie der Sprung von Startseite und Suche). Der Filter blendet Gruppen
 * aus, die einen nicht betreffen – gemerkt je Person auf allen Geräten (`sitzungenAus`). Geladen wird wie auf der
 * Startseite (`ladeUebersicht`), „Kommend“ enthält wie in der Gruppe auch begonnene Protokolle aus der Vergangenheit.
 */
export function SitzungenAlle({
  modul,
  gruppen,
  ich,
  vollerName = ich.name,
  schreibbar,
  titelWahl,
  onOeffnen,
}: {
  modul: number;
  gruppen: readonly ProtokollGruppe[];
  /** Wer angemeldet ist – der Filter gilt je Person (`ich.person`), `ich.name` trägt „Neues Protokoll“ ein. */
  ich: { person: number; name: string };
  /** Vor- und Nachname – so steht man unter einem Vorschlag (W17). */
  vollerName?: string;
  schreibbar: readonly number[];
  /** Die Überschrift mit der Gruppenwahl – gehört dem Reiter. */
  titelWahl: ReactNode;
  /** In diese Gruppe wechseln und die Sitzung (Schlüssel) öffnen. */
  onOeffnen: (gruppe: number, schluessel: string) => void;
}) {
  const [zustand, setZustand] = useState<Zustand>({ art: 'laedt' });
  const [alleProtokolle, setAlleProtokolle] = useState(false);
  const [neu, setNeu] = useState(false);
  // „Punkt vorschlagen“ (W17): erst die Gruppe, dann die Sitzung – im Fenster.
  const [vorschlagen, setVorschlagen] = useState(false);
  const { toast, showToast } = useToast();
  const [einst, setzen] = useToDoEinstellungen(ich.person);
  const aus = einst.sitzungenAus;
  const handy = useMedienAbfrage(HANDY_BREITE);

  const laden = useCallback(() => {
    setZustand({ art: 'laedt' });
    ladeUebersicht(modul, gruppen, gemeindeZeitzone()).then(
      (uebersicht) => setZustand({ art: 'fertig', uebersicht }),
      (e: unknown) => setZustand({ art: 'fehler', fehler: fehlerMeldung(e) }),
    );
  }, [modul, gruppen]);
  useEffect(laden, [laden]);

  const schreibGruppen = gruppen.filter((g) => darfSchreibenIn(g, schreibbar));
  const ue = zustand.art === 'fertig' ? zustand.uebersicht : [];
  const imBlick = ue.filter((u) => !aus.includes(String(u.gruppe.id)));
  const zone = gemeindeZeitzone();
  // Vorschlagen darf jedes Mitglied – in jeder Gruppe mit „Mitarbeit“ (W17); vorgewählt die erste, die der Filter zeigt.
  const vorschlagGruppen = fensterGruppen(ue, zone);
  const neuOptionen: Option[] = [
    ...(schreibGruppen.length > 0
      ? [{ label: 'Neues Protokoll', onClick: () => setNeu(true) } satisfies Option]
      : []),
    ...(vorschlagGruppen.length > 0
      ? [{ label: 'Punkt vorschlagen', onClick: () => setVorschlagen(true) } satisfies Option]
      : []),
  ];
  // „Kommend“ wie in der Gruppe (`sitzungenOrdnen`), nur gemischt: auch begonnene Protokolle von gestern – NICHT
  // `naechsteSitzungen` der Startseite, das schneidet ab heute ab und ließe einen offenen Entwurf hier verschwinden.
  const kommend = imBlick
    .flatMap((u) => u.sitzungen.kommend.map((sitzung) => ({ gruppe: u.gruppe, sitzung })))
    .sort((a, b) => Date.parse(a.sitzung.beginn) - Date.parse(b.sitzung.beginn));
  const protokolle = imBlick
    .flatMap((u) => u.sitzungen.protokolle.map((sitzung) => ({ gruppe: u.gruppe, sitzung })))
    .sort((a, b) => Date.parse(b.sitzung.beginn) - Date.parse(a.sitzung.beginn));
  const gezeigt = alleProtokolle ? protokolle : protokolle.slice(0, ANFANG);
  const allesAus = ue.length > 0 && imBlick.length === 0;

  return (
    <div className={styles.seite}>
      {toast && <Toast message={toast} />}
      <div className={styles.kopf}>
        <div className={styles.links}>
          {titelWahl}
          <FilterKnopf
            still
            abschnitte={[
              gruppenAbschnitt(
                gruppen.map((g) => ({ wert: String(g.id), text: g.name })),
                aus,
                (x) => setzen({ sitzungenAus: x }),
              ),
            ]}
          />
        </div>
        <HinzufuegenMenue label="Neu" titel="Neu" pfeil handy={handy} optionen={neuOptionen} />
      </div>
      {zustand.art === 'laedt' && <p className={styles.ruhig}>Wird geladen …</p>}
      {zustand.art === 'fehler' && <FehlerKasten fehler={zustand.fehler} onNochmal={laden} />}
      {zustand.art === 'fertig' && (
        <>
          <section className={styles.karte} aria-labelledby="kommend">
            <div className={styles.kartenkopf}>
              <h3 id="kommend">Kommend</h3>
              <span className={styles.anzahl}>{kommend.length}</span>
            </div>
            {kommend.length ? (
              <ul className={styles.liste}>
                {kommend.map((k) => (
                  <SitzungZeile
                    key={`${k.gruppe.id}:${k.sitzung.schluessel}`}
                    s={k.sitzung}
                    gruppe={k.gruppe.name}
                    onOeffnen={() => onOeffnen(k.gruppe.id, k.sitzung.schluessel)}
                  />
                ))}
              </ul>
            ) : (
              <p className={styles.innen}>
                {allesAus ? 'Der Filter blendet alle Gruppen aus.' : 'Keine kommenden Sitzungen.'}
              </p>
            )}
          </section>
          <section className={styles.karte} aria-labelledby="protokolle">
            <div className={styles.kartenkopf}>
              <h3 id="protokolle">Protokolle</h3>
              <span className={styles.anzahl}>{protokolle.length}</span>
            </div>
            {gezeigt.length ? (
              <ul className={styles.liste}>
                {gezeigt.map((p) => (
                  <SitzungZeile
                    key={`${p.gruppe.id}:${p.sitzung.schluessel}`}
                    s={p.sitzung}
                    gruppe={p.gruppe.name}
                    onOeffnen={() => onOeffnen(p.gruppe.id, p.sitzung.schluessel)}
                  />
                ))}
              </ul>
            ) : (
              <p className={styles.innen}>
                {allesAus
                  ? 'Der Filter blendet alle Gruppen aus.'
                  : 'Noch keine freigegebenen Protokolle.'}
              </p>
            )}
            {gezeigt.length < protokolle.length && (
              <div className={styles.mehr}>
                <TextKnopf onClick={() => setAlleProtokolle(true)}>
                  Weitere Protokolle zeigen
                </TextKnopf>
              </div>
            )}
          </section>
        </>
      )}
      {vorschlagen && (
        <VorschlagNeu
          modul={modul}
          gruppen={vorschlagGruppen}
          start={vorschlagGruppen.find((g) => imBlick.some((u) => u.gruppe.id === g.id))?.id}
          ich={{ person: ich.person, name: vollerName }}
          zeitzone={zone}
          onFertig={(g) => {
            setVorschlagen(false);
            showToast(`Punkt vorgeschlagen in „${g.name}“`);
          }}
          onClose={() => setVorschlagen(false)}
        />
      )}
      {neu && (
        <ProtokollNeu
          modul={modul}
          gruppen={schreibGruppen}
          start={schreibGruppen[0]?.id ?? null}
          ich={ich}
          zeitzone={gemeindeZeitzone()}
          onAngelegt={(g, id) => {
            // Die neue Sitzung gleich im Editor öffnen – in der Gruppe, die im Fenster gewählt wurde.
            setNeu(false);
            onOeffnen(g, protokollSchluessel(id));
          }}
          onClose={() => setNeu(false)}
        />
      )}
    </div>
  );
}
