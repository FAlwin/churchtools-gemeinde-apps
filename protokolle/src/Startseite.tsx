import { useCallback, useEffect, useState } from 'react';
import { FehlerKasten } from '@ui/erweiterung/ErweiterungsSeite';
import { fehlerMeldung, type Fehlermeldung } from '@ui/ct/fehlerMeldung';
import { DatumKachel } from '@ui/bedienung/DatumKachel';
import { Icon } from '@ui/icons/icons';
import { datumText } from '@shared/ct/datum';
import { gemeindeZeitzone, heuteImKalender, tagAusIso } from '@shared/ct/zeit';
import type { ProtokollGruppe } from '@shared/protokolle/gruppen';
import {
  meineOffenen,
  nurMeinTeil,
  sichtFuer,
  teilText,
  offene,
  type Aufgabe,
  statusText,
} from '@shared/protokolle/aufgaben';
import {
  meineAntwort,
  naechsteSitzungen,
  type Antwort,
  type Sitzung,
} from '@shared/protokolle/sitzungen';
import { ladeUebersicht, type GruppenUebersicht } from './lesen';
import { FaelligBand } from './FaelligBand';
import { FristKaestchen } from './FristKaestchen';
import { Haken } from './Haken';
import type { AufgabenStand } from './useFaellige';
import type { Faellige, Vorlauf } from '@shared/protokolle/hinweis';
import { kachelVon, uhrzeit } from './anzeige';
import { Etikett } from '@ui/bedienung/Etikett';
import { KopfKnopf } from '@ui/bedienung/KopfKnopf';
import { HinzufuegenMenue } from '@ui/bedienung/OptionWaehlen';
import { HANDY_BREITE, useMedienAbfrage } from '@ui/bedienung/useMedienAbfrage';
import { Toast } from '@ui/fenster/Toast';
import { useToast } from '@ui/fenster/useToast';
import { istLeitungIn } from '@shared/protokolle/zugang';
import { useStartNeu } from './StartNeu';
import styles from './Startseite.module.scss';

const LAGE: Record<ProtokollGruppe['lage'], { text: string; ton: 'gruen' | 'rot' }> = {
  eingerichtet: { text: 'eingerichtet', ton: 'gruen' },
  unvollstaendig: { text: 'unvollständig eingerichtet', ton: 'rot' },
};

const ANTWORT_TEXT: Record<Antwort, string> = {
  zugesagt: 'du hast zugesagt',
  abgesagt: 'du hast abgesagt',
  vielleicht: 'du hast „vielleicht“ gesagt',
  offen: 'noch nicht beantwortet',
};

type Zustand =
  | { art: 'laedt' }
  | { art: 'fehler'; fehler: Fehlermeldung }
  | { art: 'fertig'; uebersicht: GruppenUebersicht[] };

export interface StartseiteProps {
  modul: number;
  /** Personen-ID – für „meine“ To-Dos und „du hast zugesagt“. */
  ich: { person: number; name: string };
  /** Vor- und Nachname – so steht man unter einem Vorschlag (W17, „Neu ⌄“). */
  vollerName?: string;
  gruppen: ProtokollGruppe[];
  /** Kategorien, in denen man schreiben darf (`Start.schreibbar`) – danach richtet sich, was „Neu ⌄“ anbietet (W18). */
  schreibbar?: readonly number[];
  /** Eine Sitzung im Reiter „Sitzungen“ öffnen. */
  onSitzung: (gruppe: number, sitzung: string) => void;
  /** Den Reiter „Sitzungen“ mit dieser Gruppe öffnen. */
  onGruppe: (gruppe: number) => void;
  /** Den Reiter „To-Dos“ öffnen (S7-1) – „Alle anzeigen“ an „Meine offenen To-Dos“. */
  onAlleToDos?: () => void;
  /** Hinweis auf fällige To-Dos (Band oben) – meine fälligen To-Dos und der eingestellte Vorlauf aus `App`. */
  faellige?: Faellige | null;
  vorlauf?: Vorlauf | null;
  /** Gelesene To-Dos je Gruppe nach oben geben – speist den Zähler am Reiter, ohne dass jemand neu liest. */
  onAufgaben?: (stand: readonly AufgabenStand[]) => void;
}

/** „2 von 5 zugesagt“ – gezählt über die Besprechungsanfragen des Termins; ohne Anfragen nichts. */
function zusagen(s: Sitzung): string {
  if (!s.anfragen.length) return '';
  const ja = s.anfragen.filter((a) => a.antwort === 'zugesagt').length;
  return ` · ${ja} von ${s.anfragen.length} zugesagt`;
}

/** Aus welcher Sitzung ein To-Do stammt – nur, wenn sie in der geladenen Übersicht steht. */
function herkunft(a: Aufgabe, u: GruppenUebersicht): Sitzung | null {
  return (
    [...u.sitzungen.kommend, ...u.sitzungen.protokolle].find(
      (s) => s.kopf?.sitzung === a.sitzung,
    ) ?? null
  );
}

/**
 * **Startseite der Protokolle** (Bauplan S1/S3-3, Entwurf 7): links „Heute“ (wenn heute eine Sitzung ansteht) und
 * „Meine offenen To-Dos“, rechts „Nächste Sitzungen“ und „Deine Gruppen“ (nur Gruppen mit Zugriff, S2-4). Was über
 * die Gruppen hinweg gelesen wird, lädt nach dem Gruß; scheitert es, gibt es „Erneut versuchen“ statt leerer Listen.
 */
export function Startseite({
  modul,
  ich,
  vollerName = ich.name,
  gruppen,
  schreibbar = [],
  onSitzung,
  onGruppe,
  onAlleToDos,
  faellige = null,
  vorlauf = null,
  onAufgaben,
}: StartseiteProps) {
  const [zustand, setZustand] = useState<Zustand>({ art: 'laedt' });
  const { toast, showToast } = useToast();
  const handy = useMedienAbfrage(HANDY_BREITE);
  const heute = heuteImKalender();

  const laden = useCallback(() => {
    if (!gruppen.length) return setZustand({ art: 'fertig', uebersicht: [] });
    setZustand({ art: 'laedt' });
    ladeUebersicht(modul, gruppen, gemeindeZeitzone()).then(
      (uebersicht) => setZustand({ art: 'fertig', uebersicht }),
      (e: unknown) => setZustand({ art: 'fehler', fehler: fehlerMeldung(e) }),
    );
  }, [modul, gruppen]);

  useEffect(laden, [laden]);

  // Still nachladen nach „Neu ⌄“ (W18), ohne „Wird geladen …“: Scheitert es, bleibt die alte Liste – das nächste Laden holt es nach.
  const nachladen = useCallback(() => {
    if (!gruppen.length) return;
    ladeUebersicht(modul, gruppen, gemeindeZeitzone()).then(
      (uebersicht) => setZustand({ art: 'fertig', uebersicht }),
      () => {},
    );
  }, [modul, gruppen]);

  useEffect(() => {
    if (zustand.art === 'fertig')
      onAufgaben?.(zustand.uebersicht.map((u) => ({ gruppe: u.gruppe.id, aufgaben: u.aufgaben })));
  }, [zustand, onAufgaben]);

  const ue = zustand.art === 'fertig' ? zustand.uebersicht : [];
  // Bin ich in dieser Gruppe Leitung? Danach richtet sich, wie ein To-Do für mich steht (W10, `sichtFuer`). Seit W16 nicht
  // mehr „darf schreiben“: „Schreibt mit“ sieht To-Dos wie ein Mitarbeiter (`istLeitungIn`, Stufen aus der Einstellung).
  const leitungIn = (g: ProtokollGruppe) =>
    istLeitungIn(g, schreibbar, ue.find((u) => u.gruppe.id === g.id)?.sitzungen.stufen);
  const anstehend = naechsteSitzungen(
    ue.map((u) => ({ gruppe: u.gruppe, kommend: u.sitzungen.kommend })),
    heute,
    gemeindeZeitzone(),
  );
  const jetzt =
    anstehend.find((n) => tagAusIso(n.sitzung.beginn, gemeindeZeitzone()) === heute) ?? null;
  const naechste = anstehend.filter((n) => n !== jetzt);
  const meine = ue.flatMap((u) =>
    meineOffenen(u.aufgaben, ich.person, heute).map((a) => ({ a, u })),
  );

  const ladeTeil =
    zustand.art === 'laedt' ? (
      <p className={styles.innen}>Wird geladen …</p>
    ) : zustand.art === 'fehler' ? (
      <div className={styles.innen}>
        <FehlerKasten fehler={zustand.fehler} onNochmal={laden} />
      </div>
    ) : null;

  // „Neu ⌄“ (W18, R3): alles, was man anlegen kann, in EINEM grünen Knopf – am Handy das schwebende Plus.
  const neu = useStartNeu({
    modul,
    ich,
    vollerName,
    gruppen,
    schreibbar,
    ue: zustand.art === 'fertig' ? ue : null,
    zeitzone: gemeindeZeitzone(),
    onSitzung,
    onGeaendert: nachladen,
    melden: showToast,
  });
  return (
    <>
      {toast && <Toast message={toast} />}
      <FaelligBand faellige={faellige} vorlauf={vorlauf} heute={heute} onZuToDos={onAlleToDos} />
      <div className={styles.raster}>
        <div className={styles.spalte}>
          {jetzt && (
            <section className={`${styles.karte} ${styles.heute}`} aria-label="Heute">
              <div className={styles.heuteKopf}>
                <DatumKachel {...kachelVon(jetzt.sitzung.beginn, gemeindeZeitzone())} />
                <div>
                  <span className={styles.heuteMarke}>Heute</span>
                  <h2>
                    {jetzt.sitzung.titel} · {jetzt.gruppe.name}
                  </h2>
                  <p>
                    {uhrzeit(jetzt.sitzung.beginn, gemeindeZeitzone())}
                    {zusagen(jetzt.sitzung)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className={styles.hauptknopf}
                onClick={() => onSitzung(jetzt.gruppe.id, jetzt.sitzung.schluessel)}
              >
                Sitzung öffnen
              </button>
            </section>
          )}

          <section className={styles.karte} aria-labelledby="meine-todos">
            <div className={styles.kopf}>
              <h2 id="meine-todos">Meine offenen To-Dos</h2>
              {zustand.art === 'fertig' && <span className={styles.anzahl}>{meine.length}</span>}
              {onAlleToDos && (
                <KopfKnopf
                  label="Alle anzeigen"
                  title="Alle To-Dos im Reiter „To-Dos“"
                  symbol={<Icon name="todo-liste" size={16} />}
                  onClick={onAlleToDos}
                />
              )}
            </div>
            {ladeTeil}
            {zustand.art === 'fertig' &&
              (meine.length ? (
                <ul className={styles.liste}>
                  {meine.map(({ a, u }) => {
                    const s = herkunft(a, u);
                    const q = { ich: ich.person, leitung: leitungIn(u.gruppe) };
                    // Wie das To-Do für mich steht (W10): als Mitarbeiter bei „Jeder für sich“ nur mein Teil.
                    const sicht = sichtFuer(a, q);
                    // „Jeder für sich“: statt „in Arbeit“ der Fortschritt – mein Teil fehlt noch, sonst stünde es nicht hier.
                    // Ein Mitarbeiter sieht ihn nicht (`sicht` hat kein „Jeder für sich“ mehr).
                    const teil = teilText(sicht);
                    const inhalt = (
                      <>
                        {/* Derselbe Haken wie in der Übersicht, hier nur Anzeige: die Zeile ist selbst ein Knopf. */}
                        <span className={styles.haken}>
                          <Haken a={a} ich={ich.person} teile={!nurMeinTeil(a, q)} art="karte" />
                        </span>
                        <span className={styles.text}>
                          <b>{a.text}</b>
                          <small>
                            {u.gruppe.name}
                            {teil
                              ? ` · ${teil}`
                              : sicht.status === 'arbeit'
                                ? ` · ${statusText(sicht.status)}`
                                : ''}
                            {s ? ` · aus „${s.titel}“` : ''}
                          </small>
                        </span>
                        <FristKaestchen a={sicht} heute={heute} />
                      </>
                    );
                    return (
                      <li key={`${u.gruppe.id}:${a.id}`}>
                        {s ? (
                          <button
                            type="button"
                            className={styles.zeile}
                            onClick={() => onSitzung(u.gruppe.id, s.schluessel)}
                          >
                            {inhalt}
                          </button>
                        ) : (
                          <div className={`${styles.zeile} ${styles.still}`}>{inhalt}</div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className={styles.innen}>Nichts offen. Schön!</p>
              ))}
          </section>
        </div>

        <div className={styles.spalte}>
          <section className={`${styles.karte} ${styles.mitMenue}`} aria-labelledby="naechste">
            <div className={styles.kopf}>
              <h2 id="naechste">Nächste Sitzungen</h2>
              <HinzufuegenMenue
                label="Neu"
                titel="Neu"
                pfeil
                handy={handy}
                optionen={neu.optionen}
              />
            </div>
            {ladeTeil}
            {zustand.art === 'fertig' &&
              (naechste.length ? (
                <ul className={styles.liste}>
                  {naechste.map((n) => {
                    const antwort = meineAntwort(n.sitzung, ich.person);
                    return (
                      <li key={`${n.gruppe.id}:${n.sitzung.schluessel}`}>
                        <button
                          type="button"
                          className={styles.zeile}
                          onClick={() => onSitzung(n.gruppe.id, n.sitzung.schluessel)}
                        >
                          <DatumKachel {...kachelVon(n.sitzung.beginn, gemeindeZeitzone())} />
                          <span className={styles.text}>
                            <b>{n.gruppe.name}</b>
                            <small>
                              {n.sitzung.titel} ·{' '}
                              {datumText(tagAusIso(n.sitzung.beginn, gemeindeZeitzone()))} ·{' '}
                              {uhrzeit(n.sitzung.beginn, gemeindeZeitzone())}
                              {antwort ? ` · ${ANTWORT_TEXT[antwort]}` : ''}
                            </small>
                          </span>
                          <Icon name="chev-right" size={18} />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className={styles.innen}>Keine geplant.</p>
              ))}
          </section>

          <section className={styles.karte} aria-labelledby="deine-gruppen">
            <div className={styles.kopf}>
              <h2 id="deine-gruppen">Deine Gruppen</h2>
              <span className={styles.anzahl}>{gruppen.length}</span>
            </div>
            {gruppen.length === 0 ? (
              <p className={styles.innen}>
                Du bist in keiner Gruppe, die hier Protokolle führen kann.
              </p>
            ) : (
              <ul className={styles.liste}>
                {gruppen.map((g) => {
                  const u = ue.find((x) => x.gruppe.id === g.id);
                  // Die ganze Gruppe wird gezählt – aber jedes To-Do so, wie es für mich steht (W10, `sichtFuer`): Bei „Jeder für
                  // sich“ zählt als Mitarbeiter nur mein Teil.
                  const zahl = u
                    ? offene(
                        u.aufgaben.map((a) =>
                          sichtFuer(a, { ich: ich.person, leitung: leitungIn(g) }),
                        ),
                        heute,
                      ).length
                    : null;
                  return (
                    <li key={g.id}>
                      <button type="button" className={styles.zeile} onClick={() => onGruppe(g.id)}>
                        <span className={styles.text}>
                          <b>{g.name}</b>
                          {/* Schild unter dem Namen: in der schmalen Spalte bleibt so der Name ganz. */}
                          <span className={styles.unter}>
                            {zahl !== null && (
                              <small>
                                {zahl === 1 ? '1 offenes To-Do' : `${zahl} offene To-Dos`}
                              </small>
                            )}
                            <Etikett ton={LAGE[g.lage].ton}>{LAGE[g.lage].text}</Etikett>
                          </span>
                        </span>
                        <Icon name="chev-right" size={18} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {/* Gruppen ohne Zugriff stehen nicht in der Liste (S2-4) – deshalb immer dieser Hinweis. */}
            <p className={styles.fuss}>
              Fehlt eine Gruppe? Ein Admin richtet sie ein oder gibt dir Zugriff.
            </p>
          </section>
        </div>
        {neu.fenster}
      </div>
    </>
  );
}
