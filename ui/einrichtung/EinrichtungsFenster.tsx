import { useRef, useState, type ReactNode } from 'react';
import type { Befund, Punkt } from '@shared/ct/einrichtung';
import {
  bleibtFuerMenschen,
  entzogenBei,
  entzogenSatz,
  inReihenfolge,
  istBehebbar,
  istVonHand,
} from '@shared/ct/einrichtung';
import {
  kachelUebersicht,
  kachelZahl,
  laufTitel,
  nachLauf,
  type KachelAngabe,
} from '@shared/ct/einrichtungKacheln';
import { Angehalten, type Lauf } from '@shared/ct/lauf';
import type { KategorieAngabe } from '@shared/ct/modulDaten';
import { TextKnopf } from '../bedienung/TextKnopf';
import { useLaden } from '../ct/useLaden';
import type { Fehlermeldung } from '../ct/fehlerMeldung';
import { FensterKnopf } from '../fenster/FensterKnopf';
import { Sheet } from '../fenster/Sheet';
import { Details } from './Details';
import { AngehaltenHinweis, LaufStand, PauseHinweis } from './LaufStand';
import { StandZeichen } from './StandZeichen';
import { useLauf } from './useLauf';
import { KachelKopf } from './KachelUrteil';
import { KachelLauf } from './KachelLauf';
import { KachelVorschau } from './KachelVorschau';
import { VorschauZeile } from './VorschauZeile';
import styles from './Einrichtung.module.scss';

/** Eine Frage im Assistenten. */
export interface AssistentSchritt {
  titel: string;
  text: string;
  inhalt: ReactNode;
  /** Sperrt „Weiter“, solange die Antwort fehlt. */
  bereit: boolean;
}

interface Props {
  titel: string;
  /** Überschrift am Ende, z. B. „Gemeinde-Stream ist startklar“. */
  fertigTitel: string;
  /** Wo die Prüfliste später steht. */
  fertigWeg?: string;
  /** Steht am Ende darunter, z. B. was die App nicht einrichtet. */
  fertigZusatz?: ReactNode;
  /** Steht am Ende, wenn nichts einzurichten war – für Apps, die keine Auswahl speichern. */
  ohneAenderung?: string;
  /** Beschriftung des letzten Knopfs, z. B. „Übertragung öffnen“. */
  fertigKnopf: string;
  /** Leer = nur die Vorschau (Beheben). */
  schritte: readonly AssistentSchritt[];
  /** Bei welcher Frage es losgeht („Ändern …“). */
  startSchritt?: number;
  /** Aus der aktuellen Auswahl. */
  punkte: readonly Punkt[];
  ablagen: readonly KategorieAngabe[];
  /** Zeigt Vorschau, Durchlauf und Ende nach den Einheiten der App (Dienstgruppen). Ohne: Punkt für Punkt. */
  kacheln?: KachelAngabe;
  pruefen: (punkte: readonly Punkt[], lauf: Lauf) => Promise<Befund[]>;
  /** `vollstaendig: false`: Etwas ließ sich nicht prüfen und blieb liegen – dann ist die Einrichtung danach nicht fertig. */
  ausfuehren: (
    punkte: readonly Punkt[],
    abgewaehlt: string[],
    onFertig: (id: string) => void,
    vollstaendig: boolean,
    lauf: Lauf,
  ) => Promise<void>;
  meldung: (e: unknown) => Fehlermeldung;
  /** `gelaufen`: Es wurde (vielleicht) etwas geschrieben. */
  onSchliessen: (gelaufen: boolean) => void;
  onFertig: () => void;
}

interface Auftrag {
  punkte: Punkt[];
  abgewaehlt: string[];
  /** Titel der Punkte, die sich nicht prüfen ließen und darum liegen bleiben. */
  unklar: string[];
  /** Bleibt für Menschen: was die App nur prüfen kann. */
  vonHand: Befund[];
  /** Alles, was die Vorschau geprüft hat – daraus wird das Urteil am Ende. */
  befunde: Befund[];
}

type Phase =
  | { art: 'fragen'; n: number }
  | { art: 'vorschau' }
  | { art: 'laeuft'; auftrag: Auftrag }
  /** `meldung: null`: Der Mensch hat angehalten – kein Fehler. */
  | { art: 'angehalten'; auftrag: Auftrag; meldung: Fehlermeldung | null }
  | { art: 'fertig'; auftrag: Auftrag };

/** „3 Dienstgruppen einrichten“; betrifft das Gewählte keine einzelne, nur „Einrichten“. */
const kachelKnopf = (k: KachelAngabe, gewaehlt: readonly Befund[]) => {
  const n = kachelZahl(k, gewaehlt);
  return n === 0 ? 'Einrichten' : `${n} ${n === 1 ? k.einheit.eine : k.einheit.viele} einrichten`;
};

const punkteText = (n: number) => `${n} ${n === 1 ? 'Punkt' : 'Punkte'}`;

/**
 * **Der Einrichtungsassistent** (ER-2, Entwurf „Einrichtung“ Variante A) – für alle Erweiterungen: Fragen → Vorschau „Das
 * ändert sich in ChurchTools“ (frisch geprüft, nur was fehlt, abwählbar) → läuft → fertig. Geschrieben wird erst nach dem
 * Knopf in der Vorschau; was sich nicht prüfen ließ, wird nie geschrieben.
 */
export function EinrichtungsFenster({
  titel,
  fertigTitel,
  fertigWeg = 'Einstellungen, Einrichtung',
  fertigZusatz,
  ohneAenderung = 'Deine Auswahl ist gespeichert.',
  fertigKnopf,
  schritte,
  startSchritt = 0,
  punkte,
  ablagen,
  kacheln,
  pruefen,
  ausfuehren,
  meldung,
  onSchliessen,
  onFertig,
}: Props) {
  const [phase, setPhase] = useState<Phase>(
    schritte.length ? { art: 'fragen', n: startSchritt } : { art: 'vorschau' },
  );
  /** Zählt bei jedem Betreten der Vorschau – dort wird frisch geprüft. 0 = noch nie. */
  const [nr, setNr] = useState(schritte.length ? 0 : 1);
  const [wahl, setWahl] = useState<Record<string, boolean>>({});
  const [fertigIds, setFertigIds] = useState<ReadonlySet<string>>(new Set());
  const laeuft = useRef(false);
  const gelaufen = useRef(false);
  const { anzeige, starten, anhalten } = useLauf();
  /** „Anhalten“ ist gedrückt, der laufende Aufruf geht noch zu Ende. */
  const [haelt, setHaelt] = useState(false);

  const { stand } = useLaden(
    () =>
      nr === 0
        ? null
        : pruefen(punkte, starten()).then(
            (befunde) => ({ nr, befunde, fehler: null, angehalten: false }),
            (e: unknown) => {
              const angehalten = e instanceof Angehalten;
              return {
                nr,
                befunde: [] as Befund[],
                fehler: angehalten ? null : meldung(e),
                angehalten,
              };
            },
          ),
    // Geprüft wird bei jedem Betreten der Vorschau – nicht, sobald sich `punkte` als Objekt ändert (jedes Zeichnen).
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [nr],
  );
  // Eine Antwort von vorher zählt nicht (Zurück und wieder Weiter).
  const ergebnis = stand.art === 'fertig' && stand.daten.nr === nr ? stand.daten : null;
  const geprueft = ergebnis?.angehalten ? null : ergebnis;
  const befunde = geprueft?.befunde ?? [];
  // Was die App nur prüfen kann: ohne Häkchen, nicht mitgezählt – sonst käme man nie bei „fertig“ an.
  const vonHand = befunde.filter(bleibtFuerMenschen);
  const machbar = befunde.filter((b) => !istVonHand(b.punkt) && !bleibtFuerMenschen(b));
  const zeigen = machbar.filter((b) => istBehebbar(b) || b.stand.art === 'weggelassen');
  const entzogen = machbar.filter((b) => entzogenBei(b).length > 0);
  const unklar = machbar.filter((b) => b.stand.art === 'nichtPruefbar');
  /** Nichts zu tun, aber auch nicht alles geprüft – dann ist „Fertig“ falsch, nur „Erneut prüfen“ führt weiter. */
  const nurUnklar = zeigen.length === 0 && unklar.length > 0;
  /** Vielleicht nur ein Aussetzer – dann lohnt ein zweiter Blick. */
  const nochmal = unklar.length > 0 || vonHand.some((b) => !istVonHand(b.punkt));
  const versteckt = unklar.some((b) => b.stand.art === 'nichtPruefbar' && b.stand.versteckt);
  const an = (b: Befund) =>
    b.punkt.art === 'ablage' || (wahl[b.punkt.id] ?? b.stand.art !== 'weggelassen');
  const gewaehlt = zeigen.filter(an);

  const vorschauBetreten = () => {
    setPhase({ art: 'vorschau' });
    setNr((n) => n + 1);
  };

  const los = async (auftrag: Auftrag) => {
    if (laeuft.current) return;
    laeuft.current = true;
    gelaufen.current = true;
    setHaelt(false);
    setPhase({ art: 'laeuft', auftrag });
    try {
      await ausfuehren(
        auftrag.punkte,
        auftrag.abgewaehlt,
        (id) => setFertigIds((alt) => new Set(alt).add(id)),
        auftrag.unklar.length === 0,
        starten(),
      );
      setPhase({ art: 'fertig', auftrag });
    } catch (e) {
      setPhase({
        art: 'angehalten',
        auftrag,
        meldung: e instanceof Angehalten ? null : meldung(e),
      });
    } finally {
      laeuft.current = false;
    }
  };

  /** Was im Lauf liegen blieb, weil ChurchTools es auf diesem Weg nicht annimmt – als „fehlt“ für Menschen. */
  const liegenGeblieben = (auftrag: Auftrag): Befund[] =>
    auftrag.punkte
      .filter((p) => p.art === 'eigen' && p.unklarVonHand === true && !fertigIds.has(p.id))
      .map((punkt) => ({ punkt, stand: { art: 'fehlt', rechte: [] } }));

  const waehlen = (ids: readonly string[], neu: boolean) =>
    setWahl((w) => ({ ...w, ...Object.fromEntries(ids.map((id) => [id, neu])) }));

  const weg = (n: number) => (
    <p className={styles.leise}>
      Schritt {n + 1} von {schritte.length + 1}
    </p>
  );

  let inhalt: ReactNode;
  let knoepfe: ReactNode = null;
  let abbrechen: string | null = null;

  if (phase.art === 'fragen') {
    const s = schritte[phase.n];
    inhalt = (
      <>
        {weg(phase.n)}
        <h3 className={styles.kopf}>{s.titel}</h3>
        <p>{s.text}</p>
        {s.inhalt}
      </>
    );
    knoepfe = (
      <>
        <FensterKnopf
          disabled={!s.bereit}
          onClick={() =>
            phase.n + 1 < schritte.length
              ? setPhase({ art: 'fragen', n: phase.n + 1 })
              : vorschauBetreten()
          }
        >
          Weiter
        </FensterKnopf>
      </>
    );
  } else if (phase.art === 'vorschau') {
    inhalt = (
      <>
        {schritte.length > 0 && weg(schritte.length)}
        <h3 className={styles.kopf}>
          {!geprueft || geprueft.fehler || zeigen.length > 0
            ? 'Das ändert sich in ChurchTools'
            : nurUnklar
              ? 'Das ließ sich nicht prüfen'
              : 'Nichts zu ändern'}
        </h3>
        {!ergebnis && <LaufStand anzeige={anzeige} text="Wird geprüft …" onAnhalten={anhalten} />}
        {ergebnis?.angehalten && <AngehaltenHinweis onWeiter={() => setNr((n) => n + 1)} />}
        {geprueft?.fehler && (
          <>
            <p role="alert" className={styles.fehler}>
              {geprueft.fehler.text}
            </p>
            {geprueft.fehler.nochmal && (
              <TextKnopf onClick={() => setNr((n) => n + 1)}>Erneut versuchen</TextKnopf>
            )}
          </>
        )}
        {geprueft && !geprueft.fehler && (
          <>
            {zeigen.length > 0 && (
              <>
                <p>
                  Noch ist nichts gespeichert. Was du nicht möchtest, wählst du ab. Bestehende
                  Rechte bleiben, wie sie sind.
                </p>
                {kacheln ? (
                  <KachelVorschau
                    kacheln={kacheln}
                    befunde={befunde}
                    zeigen={zeigen}
                    ablagen={ablagen}
                    an={an}
                    onWahl={waehlen}
                  />
                ) : (
                  <ul className={styles.liste}>
                    {zeigen.map((b) => (
                      <VorschauZeile
                        key={b.punkt.id}
                        befund={b}
                        ablagen={ablagen}
                        an={an(b)}
                        onWechsel={(neu) => waehlen([b.punkt.id], neu)}
                      />
                    ))}
                  </ul>
                )}
              </>
            )}
            {versteckt && (
              <p>
                In ChurchTools gibt es schon Ablagen dieser Erweiterung, die du nicht sehen darfst.
                Damit nichts doppelt entsteht, legt die App keine neuen an. Gib dir in ChurchTools
                bei der Erweiterung die Rechte „Kategorien sehen“, „Daten in Kategorie sehen“ und
                „Daten in Kategorie bearbeiten“ und prüfe dann erneut.
              </p>
            )}
            {unklar.map((b) => (
              <p key={b.punkt.id} className={styles.hinweis}>
                <b>{b.punkt.titel}:</b> Ließ sich nicht prüfen, daran wird nichts geändert.
              </p>
            ))}
            <Entzogen befunde={entzogen} ablagen={ablagen} />
            {nochmal && !nurUnklar && (
              <TextKnopf onClick={() => setNr((n) => n + 1)}>Erneut prüfen</TextKnopf>
            )}
            {zeigen.length === 0 && !nurUnklar && (
              <p>
                {vonHand.length + entzogen.length > 0
                  ? 'Was die App einrichten kann, ist schon eingerichtet.'
                  : 'Alles ist schon eingerichtet.'}
              </p>
            )}
            <VonHand befunde={vonHand} ablagen={ablagen} />
          </>
        )}
      </>
    );
    abbrechen = schritte.length > 0 ? null : 'Abbrechen';
    knoepfe = (
      <>
        {nurUnklar && (
          <FensterKnopf onClick={() => setNr((n) => n + 1)}>Erneut prüfen</FensterKnopf>
        )}
        {geprueft && !geprueft.fehler && !nurUnklar && (
          <FensterKnopf
            onClick={() =>
              void los({
                punkte: gewaehlt.map((b) => b.punkt),
                abgewaehlt: zeigen.filter((b) => !an(b)).map((b) => b.punkt.id),
                unklar: unklar.map((b) => b.punkt.titel),
                vonHand,
                befunde,
              })
            }
          >
            {gewaehlt.length === 0
              ? 'Fertig'
              : kacheln
                ? kachelKnopf(kacheln, gewaehlt)
                : `${punkteText(gewaehlt.length)} einrichten`}
          </FensterKnopf>
        )}
      </>
    );
  } else if (phase.art === 'laeuft' || phase.art === 'angehalten') {
    const halt = phase.art === 'angehalten' ? phase : null;
    const erledigt = phase.auftrag.punkte.filter((p) => fertigIds.has(p.id)).length;
    inhalt = (
      <>
        <h3 className={styles.kopf}>
          {halt
            ? 'Angehalten'
            : kacheln
              ? laufTitel(kacheln, phase.auftrag.punkte, fertigIds)
              : 'Wird eingerichtet …'}
        </h3>
        {halt ? (
          <>
            {halt.meldung && (
              <p role="alert" className={styles.fehler}>
                {halt.meldung.text}
              </p>
            )}
            <p>Was einen Haken hat, ist gespeichert.</p>
          </>
        ) : (
          <p>Nach jedem Schritt prüft die App, ob er in ChurchTools angekommen ist.</p>
        )}
        {!halt && anzeige.pause && <PauseHinweis pause={anzeige.pause} />}
        <p>
          <b>
            {erledigt} von {phase.auftrag.punkte.length}
            {kacheln && ' Schritten'}
          </b>{' '}
          erledigt
        </p>
        {kacheln ? (
          <KachelLauf
            kacheln={kacheln}
            folge={inReihenfolge(phase.auftrag.punkte)}
            fertig={fertigIds}
            steht={halt !== null || anzeige.pause !== null}
          />
        ) : (
          <ul className={styles.liste}>
            {phase.auftrag.punkte.map((p) => (
              <li key={p.id} className={styles.zeile}>
                <StandZeichen
                  stand={fertigIds.has(p.id) ? 'ok' : 'offen'}
                  label={fertigIds.has(p.id) ? 'erledigt' : 'noch offen'}
                />
                <span>{p.titel}</span>
              </li>
            ))}
          </ul>
        )}
      </>
    );
    if (!halt)
      knoepfe = (
        <FensterKnopf
          art="zweit"
          disabled={haelt}
          onClick={() => {
            setHaelt(true);
            anhalten();
          }}
        >
          {haelt ? 'Hält an …' : 'Anhalten'}
        </FensterKnopf>
      );
    else if (!halt.meldung || halt.meldung.nochmal)
      knoepfe = (
        <FensterKnopf onClick={() => void los(halt.auftrag)}>
          {halt.meldung ? 'Erneut versuchen' : 'Weiter einrichten'}
        </FensterKnopf>
      );
  } else if (phase.auftrag.unklar.length > 0) {
    const liegen = liegenGeblieben(phase.auftrag);
    // Nie „startklar“, solange etwas ungeprüft liegen blieb.
    inhalt = (
      <>
        <h3 className={styles.kopf}>Noch nicht fertig</h3>
        <p>
          Das ließ sich in ChurchTools nicht prüfen und ist darum noch offen. Alles andere ist
          gespeichert.
        </p>
        <ul className={styles.liste}>
          {phase.auftrag.unklar.map((t) => (
            <li key={t} className={styles.zeile}>
              <StandZeichen stand="unklar" />
              <span>{t}</span>
            </li>
          ))}
        </ul>
        {kacheln && (
          <>
            <Weggelassen
              befunde={nachLauf(phase.auftrag.befunde, new Set(), phase.auftrag.abgewaehlt)}
            />
            <VonHand befunde={phase.auftrag.vonHand} ablagen={ablagen} />
          </>
        )}
        <VonHand befunde={liegen} ablagen={ablagen} />
      </>
    );
    knoepfe = <FensterKnopf onClick={vorschauBetreten}>Erneut prüfen</FensterKnopf>;
  } else {
    const liegen = liegenGeblieben(phase.auftrag);
    const getan = phase.auftrag.punkte.filter((p) => !liegen.some((b) => b.punkt === p));
    const { abgewaehlt } = phase.auftrag;
    const bleibt = [...phase.auftrag.vonHand, ...liegen];
    const jetzt = nachLauf(phase.auftrag.befunde, new Set(getan.map((p) => p.id)), abgewaehlt);
    inhalt = kacheln ? (
      <>
        <KachelKopf uebersicht={kachelUebersicht(kacheln, jetzt)} />
        <p>
          {getan.length > 0 && 'Alles Eingerichtete ist in ChurchTools nachgeprüft. '}
          Den Stand findest du später unter {fertigWeg}.
        </p>
        <Weggelassen befunde={jetzt} />
        <Entzogen befunde={jetzt} ablagen={ablagen} />
        <VonHand befunde={bleibt} ablagen={ablagen} />
      </>
    ) : (
      <>
        <StandZeichen stand="ok" />
        <h3 className={styles.kopf}>{fertigTitel}</h3>
        <p>
          {getan.length === 0
            ? ohneAenderung
            : `${punkteText(getan.length)} ${getan.length === 1 ? 'ist' : 'sind'} eingerichtet und in ChurchTools nachgeprüft.`}{' '}
          Den Stand findest du später unter {fertigWeg}.
        </p>
        <Entzogen befunde={jetzt} ablagen={ablagen} />
        <VonHand befunde={bleibt} ablagen={ablagen} />
        {fertigZusatz}
      </>
    );
    knoepfe = <FensterKnopf onClick={onFertig}>{fertigKnopf}</FensterKnopf>;
  }

  // Zurück geht es mit „‹“ oben (Fenster wie ChurchTools), nie mit einem Knopf unten.
  const zurueck =
    phase.art === 'fragen' && phase.n > 0
      ? () => setPhase({ art: 'fragen', n: phase.n - 1 })
      : phase.art === 'vorschau' && schritte.length > 0
        ? () => setPhase({ art: 'fragen', n: schritte.length - 1 })
        : undefined;

  return (
    <Sheet
      title={titel}
      zurueck={zurueck}
      mittel
      // Beim Warten darf man schließen (das beendet den Lauf) – aber nur mit dem X, nicht mit einem Klick daneben.
      beschaeftigt={phase.art === 'laeuft' && !anzeige.pause}
      onHintergrund={phase.art === 'laeuft' ? () => {} : undefined}
      cancelLabel={abbrechen}
      knoepfe={knoepfe}
      onClose={() => onSchliessen(gelaufen.current)}
    >
      <div className={styles.inhalt}>{inhalt}</div>
    </Sheet>
  );
}

/** Was in der Vorschau (jetzt oder früher) abgewählt wurde. */
function Weggelassen({ befunde }: { befunde: readonly Befund[] }) {
  const weg = befunde.filter((b) => b.stand.art === 'weggelassen');
  if (weg.length === 0) return null;
  return (
    <section aria-label="Das hast du weggelassen">
      <h4 className={styles.unterkopf}>Das hast du weggelassen</h4>
      <ul className={styles.liste}>
        {weg.map((b) => (
          <li key={b.punkt.id} className={styles.zeile}>
            <StandZeichen stand="weggelassen" />
            <span>{b.punkt.titel}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Was in ChurchTools bewusst entzogen ist: Die App lässt es so, sagt es aber. */
function Entzogen({
  befunde,
  ablagen,
}: {
  befunde: readonly Befund[];
  ablagen: readonly KategorieAngabe[];
}) {
  return befunde
    .filter((b) => entzogenBei(b).length > 0)
    .map((b) => (
      <p key={b.punkt.id} className={styles.hinweis}>
        <b>{b.punkt.titel}:</b> {entzogenSatz(b, ablagen)}
      </p>
    ));
}

/** Was die App nur prüfen kann: gehört gesagt, hält die Einrichtung aber nicht auf. */
function VonHand({
  befunde,
  ablagen,
}: {
  befunde: readonly Befund[];
  ablagen: readonly KategorieAngabe[];
}) {
  if (befunde.length === 0) return null;
  return (
    <section aria-label="Das bleibt für dich">
      <h4 className={styles.unterkopf}>Das bleibt für dich</h4>
      <p className={styles.leise}>
        {befunde.every((b) => istVonHand(b.punkt))
          ? 'Das kann die App nur prüfen, nicht ändern.'
          : 'Das kann die App gerade nicht selbst einrichten.'}
      </p>
      <ul className={styles.liste}>
        {befunde.map((b) => (
          <li key={b.punkt.id}>
            <div className={styles.zeile}>
              <StandZeichen stand={b.stand.art === 'fehlt' ? 'warn' : 'unklar'} />
              <span className={styles.wahlText}>
                <b>{b.punkt.titel}</b>
                <small>{b.stand.art === 'fehlt' ? 'fehlt' : 'nicht prüfbar'}</small>
              </span>
            </div>
            <Details punkt={b.punkt} ablagen={ablagen} />
          </li>
        ))}
      </ul>
    </section>
  );
}
