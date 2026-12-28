import { useRef, useState, type ReactNode } from 'react';
import type { Befund, Punkt } from '@shared/ct/einrichtung';
import { istVonHand, punktZeilen, rechtText } from '@shared/ct/einrichtung';
import type { KategorieAngabe } from '@shared/ct/modulDaten';
import { TextKnopf } from '../bedienung/TextKnopf';
import { useLaden } from '../ct/useLaden';
import type { Fehlermeldung } from '../ct/fehlerMeldung';
import { FensterKnopf } from '../fenster/FensterKnopf';
import { Sheet } from '../fenster/Sheet';
import { Details } from './Details';
import { StandZeichen } from './StandZeichen';
import { WahlZeile } from './WahlZeile';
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
  /** Beschriftung des letzten Knopfs, z. B. „Übertragung öffnen“. */
  fertigKnopf: string;
  /** Leer = nur die Vorschau (Beheben). */
  schritte: readonly AssistentSchritt[];
  /** Bei welcher Frage es losgeht („Ändern …“). */
  startSchritt?: number;
  /** Aus der aktuellen Auswahl. */
  punkte: readonly Punkt[];
  ablagen: readonly KategorieAngabe[];
  pruefen: (punkte: readonly Punkt[]) => Promise<Befund[]>;
  /** `vollstaendig: false`: Etwas ließ sich nicht prüfen und blieb liegen – dann ist die Einrichtung danach nicht fertig. */
  ausfuehren: (
    punkte: readonly Punkt[],
    abgewaehlt: string[],
    onFertig: (id: string) => void,
    vollstaendig: boolean,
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
}

type Phase =
  | { art: 'fragen'; n: number }
  | { art: 'vorschau' }
  | { art: 'laeuft'; auftrag: Auftrag }
  | { art: 'angehalten'; auftrag: Auftrag; meldung: Fehlermeldung }
  | { art: 'fertig'; zahl: number; unklar: string[]; vonHand: Befund[] };

const punkteText = (n: number) => `${n} ${n === 1 ? 'Punkt' : 'Punkte'}`;

/**
 * **Der Einrichtungsassistent** (ER-2, Entwurf „Einrichtung“ Variante A) – für alle Erweiterungen: Fragen → Vorschau „Das
 * ändert sich in ChurchTools“ (frisch geprüft, nur was fehlt, abwählbar) → läuft → fertig. Geschrieben wird erst nach dem
 * Knopf in der Vorschau; was sich nicht prüfen ließ, wird nie geschrieben.
 */
export function EinrichtungsFenster({
  titel,
  fertigTitel,
  fertigKnopf,
  schritte,
  startSchritt = 0,
  punkte,
  ablagen,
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
  const [offen, setOffen] = useState<ReadonlySet<string>>(new Set());
  const [fertigIds, setFertigIds] = useState<ReadonlySet<string>>(new Set());
  const laeuft = useRef(false);
  const gelaufen = useRef(false);

  const { stand } = useLaden(
    () =>
      nr === 0
        ? null
        : pruefen(punkte).then(
            (befunde) => ({ nr, befunde, fehler: null }),
            (e: unknown) => ({ nr, befunde: [] as Befund[], fehler: meldung(e) }),
          ),
    // Geprüft wird bei jedem Betreten der Vorschau – nicht, sobald sich `punkte` als Objekt ändert (jedes Zeichnen).
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [nr],
  );
  // Eine Antwort von vorher zählt nicht (Zurück und wieder Weiter).
  const geprueft = stand.art === 'fertig' && stand.daten.nr === nr ? stand.daten : null;
  const befunde = geprueft?.befunde ?? [];
  // Was die App nur prüfen kann: ohne Häkchen, nicht mitgezählt – sonst käme man nie bei „fertig“ an.
  const vonHand = befunde.filter((b) => istVonHand(b.punkt) && b.stand.art !== 'ok');
  const machbar = befunde.filter((b) => !istVonHand(b.punkt));
  const zeigen = machbar.filter((b) => b.stand.art === 'fehlt' || b.stand.art === 'weggelassen');
  const unklar = machbar.filter((b) => b.stand.art === 'nichtPruefbar');
  /** Nichts zu tun, aber auch nicht alles geprüft – dann ist „Fertig“ falsch, nur „Erneut prüfen“ führt weiter. */
  const nurUnklar = zeigen.length === 0 && unklar.length > 0;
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
    setPhase({ art: 'laeuft', auftrag });
    try {
      await ausfuehren(
        auftrag.punkte,
        auftrag.abgewaehlt,
        (id) => setFertigIds((alt) => new Set(alt).add(id)),
        auftrag.unklar.length === 0,
      );
      setPhase({
        art: 'fertig',
        zahl: auftrag.punkte.length,
        unklar: auftrag.unklar,
        vonHand: auftrag.vonHand,
      });
    } catch (e) {
      setPhase({ art: 'angehalten', auftrag, meldung: meldung(e) });
    } finally {
      laeuft.current = false;
    }
  };

  const umschalten = (id: string) =>
    setOffen((alt) => {
      const neu = new Set(alt);
      if (!neu.delete(id)) neu.add(id);
      return neu;
    });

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
        {!geprueft && <p className={styles.leise}>Wird geprüft …</p>}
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
                <ul className={styles.liste}>
                  {zeigen.map((b) => {
                    const p = b.punkt;
                    const rechte = b.stand.art === 'fehlt' ? b.stand.rechte : [];
                    const zeilen =
                      p.art === 'rechte' && rechte.length
                        ? rechte.map((r) => rechtText(r, ablagen))
                        : punktZeilen(p, ablagen);
                    const tut =
                      p.art === 'ablage'
                        ? 'wird angelegt, nötig'
                        : !an(b)
                          ? 'nicht gewählt'
                          : p.art === 'eigen'
                            ? 'wird gespeichert'
                            : rechte.length === 1
                              ? '1 Recht kommt dazu'
                              : 'Rechte kommen dazu';
                    return (
                      <li key={p.id}>
                        <div className={styles.zeile}>
                          <WahlZeile
                            an={an(b)}
                            gesperrt={p.art === 'ablage'}
                            onWechsel={(neu) => setWahl((w) => ({ ...w, [p.id]: neu }))}
                          >
                            <b>{p.titel}</b>
                            <small>{tut}</small>
                          </WahlZeile>
                          <TextKnopf
                            onClick={() => umschalten(p.id)}
                            ariaLabel={`${offen.has(p.id) ? 'Weniger' : 'Mehr'} zu ${p.titel}`}
                            ariaExpanded={offen.has(p.id)}
                          >
                            {offen.has(p.id) ? 'Weniger' : 'Mehr'}
                          </TextKnopf>
                        </div>
                        {offen.has(p.id) && (
                          <ul className={styles.details}>
                            {zeilen.map((z) => (
                              <li key={z}>{z}</li>
                            ))}
                          </ul>
                        )}
                      </li>
                    );
                  })}
                </ul>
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
            {unklar.length > 0 && !nurUnklar && (
              <TextKnopf onClick={() => setNr((n) => n + 1)}>Erneut prüfen</TextKnopf>
            )}
            {zeigen.length === 0 && !nurUnklar && (
              <p>
                {vonHand.length > 0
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
              })
            }
          >
            {gewaehlt.length ? `${punkteText(gewaehlt.length)} einrichten` : 'Fertig'}
          </FensterKnopf>
        )}
      </>
    );
  } else if (phase.art === 'laeuft' || phase.art === 'angehalten') {
    const halt = phase.art === 'angehalten' ? phase : null;
    inhalt = (
      <>
        <h3 className={styles.kopf}>{halt ? 'Angehalten' : 'Wird eingerichtet …'}</h3>
        {halt ? (
          <>
            <p role="alert" className={styles.fehler}>
              {halt.meldung.text}
            </p>
            <p>Was einen Haken hat, ist gespeichert.</p>
          </>
        ) : (
          <p>Nach jedem Schritt prüft die App, ob er in ChurchTools angekommen ist.</p>
        )}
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
      </>
    );
    if (!halt) knoepfe = <FensterKnopf disabled>Bitte warten</FensterKnopf>;
    else if (halt.meldung.nochmal)
      knoepfe = (
        <FensterKnopf onClick={() => void los(halt.auftrag)}>Erneut versuchen</FensterKnopf>
      );
  } else if (phase.unklar.length > 0) {
    // Nie „startklar“, solange etwas ungeprüft liegen blieb.
    inhalt = (
      <>
        <h3 className={styles.kopf}>Noch nicht fertig</h3>
        <p>
          Das ließ sich in ChurchTools nicht prüfen und ist darum noch offen. Alles andere ist
          gespeichert.
        </p>
        <ul className={styles.liste}>
          {phase.unklar.map((t) => (
            <li key={t} className={styles.zeile}>
              <StandZeichen stand="unklar" />
              <span>{t}</span>
            </li>
          ))}
        </ul>
      </>
    );
    knoepfe = <FensterKnopf onClick={vorschauBetreten}>Erneut prüfen</FensterKnopf>;
  } else {
    inhalt = (
      <>
        <StandZeichen stand="ok" />
        <h3 className={styles.kopf}>{fertigTitel}</h3>
        <p>
          {phase.zahl === 0
            ? 'Deine Auswahl ist gespeichert.'
            : `${punkteText(phase.zahl)} ${phase.zahl === 1 ? 'ist' : 'sind'} eingerichtet und in ChurchTools nachgeprüft.`}{' '}
          Den Stand findest du später unter Einstellungen, Einrichtung.
        </p>
        <VonHand befunde={phase.vonHand} ablagen={ablagen} />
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
      beschaeftigt={phase.art === 'laeuft'}
      cancelLabel={abbrechen}
      knoepfe={knoepfe}
      onClose={() => onSchliessen(gelaufen.current)}
    >
      <div className={styles.inhalt}>{inhalt}</div>
    </Sheet>
  );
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
      <p className={styles.leise}>Das kann die App nur prüfen, nicht ändern.</p>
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
