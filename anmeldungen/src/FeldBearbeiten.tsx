import { useState, type ReactNode } from 'react';
import { Icon } from '@ui/icons/icons';
import { Schalter } from '@ui/bedienung/Schalter';
import { Segment } from '@ui/bedienung/Segment';
import { TextKnopf } from '@ui/bedienung/TextKnopf';
import { PROFIL_HINWEIS } from '@shared/anmeldung/adresse';
import { anredenVon, mitWorten } from '@shared/anmeldung/anrede';
import type { Bereich, Lage } from '@shared/anmeldung/baukasten';
import {
  BAUSTEINE,
  nurText,
  type Feld,
  type Feldtyp,
  type Formular,
} from '@shared/anmeldung/formular';
import {
  ANTWORT_MAX,
  JA_NEIN,
  KURZ_MAX,
  kurznameVorschlag,
  bedingungSatz,
  kurzname,
  type AntwortBedingung,
  type Bedingung,
} from '@shared/anmeldung/bedingungen';
import { FREI_STANDARD } from '@shared/anmeldung/freieAntwort';
import { quellenFuer } from '@shared/anmeldung/sortieren';
import { BedingungChips, BedingungFenster, BedingungZeichen } from './Bedingungen';
import { HinweisEingabe } from './HinweisEingabe';
import {
  entwurfFehler,
  mitAntworten,
  type AntwortEntwurf,
  type FeldEntwurf,
} from './baukastenEntwurf';
import { geburtsdatumNoetigText } from './anzeige';
import { ListeBearbeiten } from './ListeBearbeiten';
import k from './Baukasten.module.scss';

const KURZNAME_LABEL = 'Kurzname · Spalte, Druckliste, Team-Mail';

/**
 * **Ein Feld direkt im Formular bearbeiten** (A5, wie bei Google Forms): Frage, Hilfetext, Antworten und „Pflicht“
 * stehen genau dort, wo das Feld im Formular steht. Gespeichert wird vom Baukasten (beim Verlassen des Felds oder
 * nach einer Pause) – diese Komponente meldet nur Änderungen.
 */

/** Die Fragetypen zur Wahl. */
const fragetypen = () => BAUSTEINE.filter((x) => x.gruppe === 'frage');

/** Wie die Eingabe aussieht – damit man beim Bearbeiten sieht, was Gäste ausfüllen (Google Forms: „Kurzantwort“). */
function Muster({ f }: { f: Feld }) {
  switch (f.typ) {
    case 'text':
    case 'tel':
      return <div className={k.muster}>Kurze Antwort</div>;
    case 'textarea':
      return <div className={`${k.muster} ${k.musterLang}`}>Längere Antwort</div>;
    case 'date':
      return <div className={`${k.muster} ${k.musterKurz}`}>TT.MM.JJJJ</div>;
    case 'number':
      return <div className={`${k.muster} ${k.musterKurz}`}>Zahl</div>;
    case 'janein':
      return (
        <div className={k.musterReihe}>
          <span className={k.muster}>Ja</span>
          <span className={k.muster}>Nein</span>
        </div>
      );
    case 'trenner':
      return <hr className={k.musterLinie} />;
    // A6-2b: Was Gäste dort ausfüllen, steht in der Vorschau des Felds – hier nur ein Satz dazu.
    case 'erziehungsberechtigte':
      return (
        <div className={k.muster}>
          Name und Telefon (eine zweite Person freiwillig), Häkchen „erziehungsberechtigt und
          einverstanden“
        </div>
      );
    case 'unterschrift':
      return (
        <div className={`${k.muster} ${k.musterLang}`}>
          Unterschrift mit Finger oder Maus – am Handy im Vollbild
        </div>
      );
    // F4: drei Felder und der feste Hinweis (`adresse.ts`).
    case 'adresse':
      return <div className={k.muster}>Straße und Hausnummer · PLZ · Ort – „{PROFIL_HINWEIS}“</div>;
    // E77: zwei feste Antworten und derselbe Hinweis (`anrede.ts`).
    case 'anrede':
      return (
        <div className={k.muster}>
          {anredenVon(f)
            .map((x) => x.name)
            .join(' · ')}{' '}
          – „{PROFIL_HINWEIS}“
        </div>
      );
    default:
      return null;
  }
}

export function FeldBearbeiten({
  entwurf: d,
  formular,
  lage,
  onAendern,
  onSofortSichern,
  speicherFehler,
  beantwortet,
  entferntGewaehlt,
  wozuGeburtsdatum: wozu,
  werkzeug,
  onTyp,
  schrittNr,
  bereich,
  onBereich,
}: {
  entwurf: FeldEntwurf;
  /** Das Formular, wie es gerade im Baukasten steht (mit diesem Entwurf) – für Bedingungen und Kurzname (F1c). */
  formular: Formular;
  /** Wer sich anmeldet und was schon beantwortet ist – davon hängt ab, worauf eine Bedingung schauen darf (G2). */
  lage: Omit<Lage, 'formular'>;
  onAendern: (d: FeldEntwurf) => void;
  /** Gleich speichern – nach „Speichern“ im Fenster einer Bedingung (sonst erst nach der Pause). */
  onSofortSichern: () => void;
  /** E82: Das Speichern dieser Frage ist gescheitert – die Meldung steht hier, wo gearbeitet wird, nicht nur oben. */
  speicherFehler?: { text: string; nochmal: () => void };
  /** Wie viele Anmeldungen das Feld schon beantwortet haben (`null` = nicht bekannt). */
  beantwortet: number | null;
  /** Entfernte Antworten, die schon jemand gewählt hat – bleiben in ChurchTools, im Formular ausgeblendet. */
  entferntGewaehlt: string[];
  /** Wozu die Preise das Geburtsdatum brauchen (`wozuGeburtsdatum`) – dann ist es unverzichtbar. */
  wozuGeburtsdatum: 'alter' | 'geschwister' | null;
  /** Verschieben, kopieren, entfernen – unten im Feld wie bei Google Forms, nicht über dem Text. */
  werkzeug?: ReactNode;
  /** Fragetyp ändern (nur eigene Fragen, solange niemand geantwortet hat – ChurchTools ändert den Typ nicht). */
  onTyp?: (typ: Feldtyp) => void;
  /** F2c: Bei einem Schritt seine Nummer im Formular (`schrittImBaukasten`). */
  schrittNr?: number;
  /** F4: Wo das Feld steht – und der Wechsel „einmal je Anmeldung“ / „je Person“ (nur die Adresse). */
  bereich?: Bereich;
  onBereich?: (b: Bereich) => void;
}) {
  const f = d.feld;
  const setFeld = (neu: Partial<Feld>) => onAendern({ ...d, feld: { ...f, ...neu } });
  const setAntworten = (antworten: AntwortEntwurf[]) => onAendern({ ...d, antworten });
  const eigen = f.art === 'eigen';
  const text = nurText(f.typ);
  // Nur, solange das Feld leer ist – gespeichert wird, was im Feld steht (Paket D).
  const vorschlag = f.kurz?.trim() ? null : kurznameVorschlag(f.frage);
  /** F2c: Ein Schritt hat nur seinen Namen (Pflicht) und – wie jedes Feld – „Nur zeigen, wenn …“. */
  const schritt = f.typ === 'schritt';
  const fehler = entwurfFehler(d);
  const zeichen = f.typ === 'radio' ? k.punkt : f.typ === 'multi' ? k.kaestchen : null;

  // ── Bedingungen (F1c): Fenster an der Frage und an jeder Antwort ──
  /** Offenes Fenster: `{}` = an der Frage, `{ antwort }` = an dieser Antwort. */
  const [fenster, setFenster] = useState<{ antwort?: string } | null>(null);
  const kannBedingung = quellenFuer({ ...lage, formular }, [f]).length > 0;
  /** Der Schlüssel der Bedingung einer Antwort: ihr Name beim letzten Speichern (Umbenennen zieht dann mit). */
  const schluessel = (a: AntwortEntwurf) => a.von ?? a.text;
  function bedingungSetzen(antwort: string | undefined, b: Bedingung | AntwortBedingung | null) {
    const neu: Feld = { ...f };
    if (antwort === undefined) {
      if (b) neu.bed = { modus: b.modus, regeln: b.regeln };
      else delete neu.bed;
    } else {
      const ab = { ...f.antwortBed };
      if (b) ab[antwort] = b as AntwortBedingung;
      else delete ab[antwort];
      if (Object.keys(ab).length) neu.antwortBed = ab;
      else delete neu.antwortBed;
    }
    onAendern({ ...d, feld: neu });
    onSofortSichern();
    setFenster(null);
  }
  // ── Freie Antwort (F3c, Entwurf f3-freie-antwort-v1, Ansicht Baukasten) ──
  /** Eben hinzugefügt – dann gleich die Beschriftung markieren, zum Überschreiben von „Sonstiges“. */
  const [freiNeu, setFreiNeu] = useState(false);
  // Nur eigene Fragen. Welche Typen, entscheidet die Stelle des Links: Er steht nur in den Antwortlisten von Auswahl-
  // und Ja-/Nein-Fragen – genau die, die eine freie Antwort kennen (`kannFrei`).
  const freiMoeglich = eigen;
  const freiOhne = () => {
    const neu: Feld = { ...f };
    delete neu.frei;
    onAendern({ ...d, feld: neu });
  };
  const freiZeile = f.frei ? (
    <div className={k.freiZeile}>
      <div className={k.antwort}>
        <span className={f.typ === 'multi' ? k.kaestchen : k.punkt} aria-hidden="true" />
        <input
          value={f.frei.name}
          maxLength={ANTWORT_MAX}
          aria-label="Beschriftung der freien Antwort"
          autoFocus={freiNeu}
          onFocus={(e) => freiNeu && e.target.select()}
          onChange={(e) => setFeld({ frei: { ...f.frei!, name: e.target.value } })}
        />
        <button type="button" aria-label="Freie Antwort entfernen" onClick={freiOhne}>
          <Icon name="x" size={16} />
        </button>
      </div>
      <div className={k.freiArt}>
        <select
          aria-label="Textfeld der freien Antwort"
          value={f.frei.textfeld}
          onChange={(e) =>
            setFeld({
              frei: { ...f.frei!, textfeld: e.target.value as 'auf' | 'immer' | 'ohne' },
            })
          }
        >
          <option value="auf">Textfeld klappt auf</option>
          <option value="immer">Textfeld steht immer da</option>
          <option value="ohne">kein Textfeld</option>
        </select>
        <span>
          {f.frei.textfeld === 'ohne'
            ? 'Nur eine Antwort am Ende, ohne Eingabe.'
            : f.zustand === 'pflicht'
              ? 'Gewählt → der Text ist Pflicht (die Frage ist Pflicht).'
              : 'Der Text ist freiwillig (die Frage ist freiwillig).'}
        </span>
      </div>
    </div>
  ) : null;
  const freiKnopf =
    freiMoeglich && !f.frei ? (
      <button
        type="button"
        className={k.antwortNeu}
        onClick={() => {
          setFreiNeu(true);
          setFeld({ frei: { name: FREI_STANDARD, textfeld: 'auf' } });
        }}
      >
        + Freie Antwort
      </button>
    ) : null;

  const pfeil = (antwort: string, nr: number) =>
    kannBedingung ? (
      <button
        type="button"
        className={k.bedPfeil}
        aria-pressed={!!f.antwortBed?.[antwort]}
        aria-label={`„${antwort}“ nur wählbar, wenn …`}
        title="Nur wählbar, wenn …"
        data-antwort={nr}
        onClick={() => setFenster({ antwort })}
      >
        <BedingungZeichen />
      </button>
    ) : null;
  const antwortChip = (antwort: string) => {
    const b = f.antwortBed?.[antwort];
    return b ? (
      <span className={`${k.bedChip} ${k.bedAntwortChip}`}>
        <BedingungZeichen />
        <span>nur wenn {bedingungSatz(formular, b)}</span>
      </span>
    ) : null;
  };

  return (
    <div className={k.bearbeiten}>
      {beantwortet !== null && beantwortet > 0 && (
        <p className={k.notiz} role="note">
          {beantwortet === 1 ? 'Eine Anmeldung hat' : `${beantwortet} Anmeldungen haben`} hier schon
          geantwortet. Umbenennen lässt die Antworten stehen.
        </p>
      )}
      {f.typ !== 'trenner' && (
        <input
          className={k.frage}
          value={f.frage}
          disabled={!eigen}
          aria-label={
            schritt
              ? 'Name des Schritts'
              : text
                ? 'Text'
                : f.typ === 'check'
                  ? 'Text neben dem Kästchen'
                  : 'Frage'
          }
          placeholder={schritt ? 'Name des Schritts' : text ? 'Text' : 'Frage'}
          maxLength={schritt ? 60 : 200}
          // Neu aus dem Baukasten: gleich lostippen.
          autoFocus={eigen}
          onFocus={(e) => e.target.select()}
          onChange={(e) => setFeld({ frage: e.target.value })}
        />
      )}
      {/* F5b: Der Hinweistext kann Links haben (Knopf „Link“) – der Hilfetext unter Fragen nicht. */}
      {f.typ === 'info' ? (
        <HinweisEingabe wert={f.hilfe} maxLength={400} onWert={(hilfe) => setFeld({ hilfe })} />
      ) : (
        f.typ !== 'trenner' &&
        !schritt && (
          <input
            className={k.hilfe}
            value={f.hilfe}
            maxLength={400}
            aria-label="Hilfetext"
            placeholder="Hilfetext darunter (freiwillig)"
            onChange={(e) => setFeld({ hilfe: e.target.value })}
          />
        )
      )}
      {/* Paket D (Fund 23): Der Kurzname ist die Überschrift der Frage – Spalte, Druckliste, Team-Mail, Bedingungen. */}
      {!text && (
        <>
          <input
            className={k.hilfe}
            value={f.kurz ?? ''}
            maxLength={KURZ_MAX}
            aria-label={KURZNAME_LABEL}
            placeholder={`${KURZNAME_LABEL} (freiwillig): ${kurzname({ ...f, kurz: undefined })}`}
            onChange={(e) => {
              const neu: Feld = { ...f, kurz: e.target.value };
              if (!e.target.value) delete neu.kurz;
              onAendern({ ...d, feld: neu });
            }}
          />
          {vorschlag && (
            <p className={k.kurzVorschlag}>
              Vorschlag: <b>{vorschlag}</b>{' '}
              <TextKnopf onClick={() => onAendern({ ...d, feld: { ...f, kurz: vorschlag } })}>
                Übernehmen
              </TextKnopf>
            </p>
          )}
        </>
      )}
      {f.typ === 'janein' && kannBedingung ? (
        <div className={k.antworten}>
          {JA_NEIN.map((a, i) => (
            <div key={a}>
              <div className={k.antwort}>
                <span className={k.punkt} aria-hidden="true" />
                <span className={k.antwortFest}>{a}</span>
                {pfeil(a, i)}
              </div>
              {antwortChip(a)}
            </div>
          ))}
        </div>
      ) : f.typ === 'liste' ? (
        <ListeBearbeiten feld={f} onListe={(liste) => setFeld({ liste })} />
      ) : (
        <Muster f={f} />
      )}
      {f.typ === 'janein' && (freiZeile || freiKnopf) && (
        <div className={k.antworten}>
          {freiZeile}
          {freiKnopf}
        </div>
      )}
      {mitAntworten(f) && (
        <div className={k.antworten}>
          {d.antworten.map((a, i) => (
            <div key={i}>
              <div className={k.antwort}>
                {zeichen ? (
                  <span className={zeichen} aria-hidden="true" />
                ) : (
                  <span className={k.nummer}>{i + 1}.</span>
                )}
                <input
                  value={a.text}
                  maxLength={ANTWORT_MAX}
                  aria-label={`Antwort ${i + 1}`}
                  onChange={(e) =>
                    setAntworten(
                      d.antworten.map((x, j) => (i === j ? { ...x, text: e.target.value } : x)),
                    )
                  }
                />
                {pfeil(schluessel(a), i)}
                <button
                  type="button"
                  aria-label={`Antwort ${i + 1} entfernen`}
                  disabled={d.antworten.length <= 2}
                  onClick={() => setAntworten(d.antworten.filter((_, j) => j !== i))}
                >
                  <Icon name="x" size={16} />
                </button>
              </div>
              {antwortChip(schluessel(a))}
            </div>
          ))}
          {freiZeile}
          <div className={k.neuReihe}>
            <button
              type="button"
              className={k.antwortNeu}
              onClick={() =>
                setAntworten([...d.antworten, { text: `Antwort ${d.antworten.length + 1}` }])
              }
            >
              + Antwort hinzufügen
            </button>
            {freiKnopf}
          </div>
          {entferntGewaehlt.length > 0 && (
            <p className={k.notiz} role="note">
              {entferntGewaehlt.map((t) => `„${t}“`).join(', ')}{' '}
              {entferntGewaehlt.length === 1 ? 'hat' : 'haben'} schon jemand gewählt – bleibt in
              ChurchTools stehen und wird im Formular nur ausgeblendet.
            </p>
          )}
        </div>
      )}
      <div className={k.fuss}>
        {eigen && !text && onTyp ? (
          <select
            className={k.typ}
            value={f.typ}
            aria-label="Fragetyp"
            disabled={!!beantwortet}
            title={
              beantwortet
                ? 'Hier wurde schon geantwortet – der Fragetyp lässt sich nicht mehr ändern.'
                : 'Fragetyp ändern'
            }
            onChange={(e) => onTyp(e.target.value as Feldtyp)}
          >
            {fragetypen().map((x) => (
              <option key={x.typ} value={x.typ}>
                {x.name}
              </option>
            ))}
          </select>
        ) : (
          <span>
            {schritt
              ? `Schritt ${schrittNr ?? ''} · neue Seite im Formular`
              : text
                ? 'Nur Text, keine Frage'
                : 'Empfohlener Baustein'}
          </span>
        )}
        {werkzeug && <span className={k.werkzeugUnten}>{werkzeug}</span>}
        {kannBedingung && (
          <button
            type="button"
            className={k.bedKnopf}
            aria-pressed={!!f.bed}
            onClick={() => setFenster({})}
          >
            <BedingungZeichen />
            {f.bed ? 'Bedingung ändern' : 'Nur zeigen, wenn …'}
          </button>
        )}
        {!text && (
          <button
            type="button"
            className={k.pflicht}
            aria-pressed={f.zustand === 'pflicht'}
            // Das Geburtsdatum gibt es nur als Pflicht (Preise nach Alter, Check-in).
            disabled={f.id === 'birth'}
            onClick={() => setFeld({ zustand: f.zustand === 'pflicht' ? 'freiwillig' : 'pflicht' })}
          >
            {f.typ === 'check' ? 'Muss angekreuzt werden' : 'Pflicht'}
            <Schalter an={f.zustand === 'pflicht'} />
          </button>
        )}
      </div>
      {f.typ === 'anrede' && (
        <div className={k.bereichWahl}>
          <span>Antworten</span>
          <Segment
            verbunden
            ariaLabel="Antworten"
            value={f.worte ?? 'anrede'}
            options={[
              { value: 'anrede', label: 'Frau / Herr' },
              { value: 'geschlecht', label: 'weiblich / männlich' },
            ]}
            onChange={(w) => setFeld(mitWorten(f, w))}
          />
          <p className={k.notiz}>In ChurchTools steht beides im Feld „Geschlecht“.</p>
        </div>
      )}
      {onBereich && bereich && (
        <div className={k.bereichWahl}>
          <span>Gefragt</span>
          <Segment
            verbunden
            ariaLabel="Wo gefragt"
            value={bereich}
            options={[
              { value: 'anmeldung', label: 'einmal je Anmeldung' },
              { value: 'person', label: 'je Person' },
            ]}
            onChange={(b) => b !== bereich && onBereich(b)}
          />
          <p className={k.notiz}>
            {bereich === 'anmeldung'
              ? 'Steht bei den Kontaktdaten und gilt für alle angemeldeten Personen.'
              : 'Steht bei jeder Person – z. B. wenn Kinder an verschiedenen Adressen wohnen.'}
          </p>
        </div>
      )}
      {f.id === 'birth' && wozu && (
        <p className={k.notiz} role="note">
          {geburtsdatumNoetigText(wozu)}
        </p>
      )}
      <BedingungChips formular={formular} feld={f} ohneAntworten />
      {fehler && (
        <p className={k.fehler} role="alert">
          {fehler}
        </p>
      )}
      {speicherFehler && (
        <p className={`${k.fehler} ${k.speicherFehler}`} role="alert">
          {speicherFehler.text}{' '}
          <TextKnopf kompakt onClick={speicherFehler.nochmal}>
            Nochmal
          </TextKnopf>
        </p>
      )}
      {fenster && (
        <BedingungFenster
          formular={formular}
          lage={lage}
          ziel={f}
          antwort={fenster.antwort}
          onSpeichern={(b) => bedingungSetzen(fenster.antwort, b)}
          onClose={() => setFenster(null)}
        />
      )}
    </div>
  );
}
