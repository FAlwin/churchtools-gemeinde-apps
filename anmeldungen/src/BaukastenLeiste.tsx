import { useState } from 'react';
import { Icon } from '@ui/icons/icons';
import { Segment } from '@ui/bedienung/Segment';
import { BAUSTEINE, FELDER_MAX, type Feld, type Formular } from '@shared/anmeldung/formular';
import {
  EMPFOHLEN,
  bausteinFeld,
  neueFeldKennung,
  type Bereich,
} from '@shared/anmeldung/baukasten';
import { BausteinSymbol, type BausteinIcon } from './bausteinIcons';
import {
  EMPFOHLEN_GRUPPE,
  GRUPPEN_NAME,
  SYMBOL_EMPFOHLEN,
  SYMBOL_TYP,
  empfohlenBaustein,
  schonImFormular,
  type NeuerBaustein,
  type LeistenGruppe,
} from './bausteinGruppen';
import { WER_TEXT } from './anzeige';
import k from './Baukasten.module.scss';

/**
 * **Die Leiste rechts im Baukasten** (A5, aufgeräumt in A1/E85): „Bausteine“ als schlanke Zeilen in Gruppen (Personen ·
 * Häufig · Eigene Frage · Gestaltung) zum Ziehen oder Antippen, mit Suche; darunter „Schon im Formular“ – zugeklappt,
 * ein Tipp springt zur Frage. „Design“ steht in `DesignTafel.tsx`. Sie ändert nichts selbst – sie meldet dem Baukasten,
 * was gezogen oder angetippt wurde.
 */

export type { NeuerBaustein };

type Wer = 'familie' | 'einzeln' | 'kinder';

/**
 * **„Wer meldet sich an?“ oben in der Leiste** (Alwin, 14.10.2026: „ja, auch im Baukasten“) – dieselbe Einstellung wie
 * im Reiter Veranstaltung; bestimmt den Bereich „Wer nimmt teil?“ und „+ Weitere Person“. In A1 in einer Zeile; A2
 * ersetzt sie durch Bausteine (E85). Das Geburtsdatum hängt nicht mehr daran (A1, Fund 11).
 */
function WerWahl({ wer, onWer }: { wer: Wer; onWer: (wer: Wer) => void }) {
  return (
    <div className={k.werWahl}>
      <h3 className={k.gruppe}>Wer meldet sich an?</h3>
      <Segment
        verbunden
        ariaLabel="Wer meldet sich an?"
        value={wer}
        onChange={(x) => x !== wer && onWer(x)}
        options={(Object.keys(WER_TEXT) as Wer[]).map((x) => ({
          value: x,
          label: WER_TEXT[x][0],
          name: `${WER_TEXT[x][0]} – ${WER_TEXT[x][1]}`,
        }))}
      />
    </div>
  );
}

/**
 * Eine schlanke Zeile: kleines Symbol, Name, „+“ rechts. Ein <div> statt <button>: In Firefox lassen sich Knöpfe nicht
 * ziehen. Bedienbar bleibt es per Tastatur. Das „+“ ist nur ein Zeichen – die ganze Zeile ist der Knopf.
 */
function Zeile({
  name,
  symbol,
  ziehbar,
  onNeu,
  onZiehen,
}: {
  name: string;
  symbol: BausteinIcon;
  ziehbar: boolean;
  onNeu: () => void;
  onZiehen: () => void;
}) {
  return (
    <div
      role="button"
      tabIndex={0}
      className={k.zeile}
      draggable={ziehbar}
      title={ziehbar ? 'Ins Formular ziehen oder antippen' : 'Antippen'}
      onClick={onNeu}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        onNeu();
      }}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'copy';
        e.dataTransfer.setData('text/plain', name);
        onZiehen();
      }}
    >
      <BausteinSymbol name={symbol} size={16} />
      <span className={k.zeileName}>{name}</span>
      <Icon name="plus" size={14} stroke={2.2} />
    </div>
  );
}

/** Eine Zeile unter „Schon im Formular“: gleiche Form, ein Tipp springt zur Frage (kein Ziehen, kein „+“). */
function ZeileImFormular({
  name,
  symbol,
  onSpringen,
}: {
  name: string;
  symbol: BausteinIcon;
  onSpringen: () => void;
}) {
  return (
    <div
      role="button"
      tabIndex={0}
      className={`${k.zeile} ${k.zeileSprung}`}
      title="Zur Frage springen"
      onClick={onSpringen}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        onSpringen();
      }}
    >
      <BausteinSymbol name={symbol} size={16} />
      <span className={k.zeileName}>{name}</span>
    </div>
  );
}

/** Kopf einer Gruppe zum Ein- und Ausklappen. */
function GruppenKopf({
  name,
  offen,
  onKlick,
}: {
  name: string;
  offen: boolean;
  onKlick: () => void;
}) {
  return (
    <button type="button" className={k.gruppenKopf} aria-expanded={offen} onClick={onKlick}>
      <Icon name="chev-down" size={14} stroke={2.4} />
      {name}
    </button>
  );
}

export function BausteineTafel({
  formular,
  wer,
  onWer,
  ziehbar,
  onNeu,
  onZiehen,
  onSpringen,
  ausgeblendet,
  onWiederZeigen,
  platz,
}: {
  formular: Formular;
  wer: Wer;
  onWer: (wer: Wer) => void;
  /** Mit Maus: Zeilen lassen sich ziehen; am Handy nur antippen (landet unter dem gewählten Feld). */
  ziehbar: boolean;
  onNeu: (b: NeuerBaustein) => void;
  onZiehen: (b: NeuerBaustein) => void;
  /** Ein Tipp auf eine Zeile unter „Schon im Formular“: zur Frage springen. */
  onSpringen: (feldId: string) => void;
  /** Eigene Felder, die ausgeblendet sind (Antworten bleiben) – lassen sich zurückholen. */
  ausgeblendet: Feld[];
  onWiederZeigen: (f: Feld) => void;
  /** Wie voll die Beschreibung in ChurchTools ist (0–1). */
  platz: number;
}) {
  const [suche, setSuche] = useState('');
  // Beim Öffnen immer zugeklappt (A1, E85).
  const [imFormularOffen, setImFormularOffen] = useState(false);
  const passt = (name: string) => name.toLowerCase().includes(suche.trim().toLowerCase());
  const da = new Map([...formular.anmeldung, ...formular.person].map((f) => [f.id, f]));

  // Empfohlene Bausteine, die noch nicht im Formular sind (die anderen stehen unter „Schon im Formular“).
  const empfohlen = EMPFOHLEN.filter((x) => {
    const vorhanden = da.get(x.id);
    return passt(x.name) && !(vorhanden && vorhanden.zustand !== 'aus');
  }).map((x) => ({
    b: empfohlenBaustein(x, da.get(x.id)),
    gruppe: EMPFOHLEN_GRUPPE[x.id],
    symbol: SYMBOL_EMPFOHLEN[x.id],
    id: x.id,
  }));
  // Eigene Fragen gelten meist pro Person; bei „einzeln“ gibt es ohnehin nur eine.
  const eigenerBereich: Bereich = wer === 'einzeln' ? 'anmeldung' : 'person';
  const eigene = (gruppe: 'frage' | 'gestaltung') =>
    BAUSTEINE.filter((x) => x.gruppe === gruppe && passt(x.name)).map((x) => ({
      typ: x.typ,
      b: {
        name: x.name,
        feld: bausteinFeld(x.typ, neueFeldKennung(formular)),
        bereich: eigenerBereich,
      },
    }));
  const imFormular = schonImFormular(formular).filter((z) => passt(z.name));
  const prozent = Math.min(100, Math.round(platz * 100));

  const gruppe = (g: LeistenGruppe) => {
    const zeilen =
      g === 'personen' || g === 'haeufig'
        ? empfohlen
            .filter((x) => x.gruppe === g)
            .map((x) => ({ key: x.id, b: x.b, symbol: x.symbol }))
        : eigene(g).map((x) => ({ key: x.typ, b: x.b, symbol: SYMBOL_TYP[x.typ] ?? 'text' }));
    if (!zeilen.length) return null;
    return (
      <div key={g} className={k.bausteinGruppe}>
        <h3 className={k.gruppe}>{GRUPPEN_NAME[g]}</h3>
        {zeilen.map(({ key, b, symbol }) => (
          <Zeile
            key={key}
            name={b.name}
            symbol={symbol}
            ziehbar={ziehbar}
            onNeu={() => onNeu(b)}
            onZiehen={() => onZiehen(b)}
          />
        ))}
      </div>
    );
  };

  return (
    <div className={k.tafel}>
      <input
        className={k.suche}
        type="search"
        value={suche}
        placeholder="Bausteine durchsuchen"
        aria-label="Bausteine durchsuchen"
        onChange={(e) => setSuche(e.target.value)}
      />
      {!suche.trim() && <WerWahl wer={wer} onWer={onWer} />}
      {(['personen', 'haeufig', 'frage', 'gestaltung'] as const).map(gruppe)}
      {imFormular.length > 0 && (
        <div className={k.bausteinGruppe}>
          <GruppenKopf
            name={`Schon im Formular (${imFormular.length})`}
            offen={imFormularOffen}
            onKlick={() => setImFormularOffen(!imFormularOffen)}
          />
          {imFormularOffen &&
            imFormular.map((z) => (
              <ZeileImFormular
                key={z.feldId}
                name={z.name}
                symbol={z.symbol}
                onSpringen={() => onSpringen(z.feldId)}
              />
            ))}
        </div>
      )}
      {ausgeblendet.length > 0 && (
        <>
          <h3 className={k.gruppe}>Ausgeblendet</h3>
          <ul className={k.ausgeblendet}>
            {ausgeblendet.map((f) => (
              <li key={f.id}>
                <span>{f.frage}</span>
                <button type="button" onClick={() => onWiederZeigen(f)}>
                  Wieder zeigen
                </button>
              </li>
            ))}
          </ul>
          <p className={k.klein}>Hier haben schon Leute geantwortet – die Antworten bleiben.</p>
        </>
      )}
      <div className={k.platz}>
        <div>
          <span>Platz in ChurchTools</span>
          <b>{prozent} % belegt</b>
        </div>
        <div className={`${k.balken} ${prozent >= 85 ? k.knapp : ''}`}>
          <i style={{ width: `${prozent}%` }} />
        </div>
        {prozent >= 85 && (
          <small>Es wird knapp – lange Hilfetexte oder der Begrüßungstext kürzen hilft.</small>
        )}
        {/* Die Grenze je Teil (F1c) – ausgeblendete Felder zählen mit, sie stehen weiter in den Einstellungen. */}
        <div className={k.feldZahl}>
          <span>Felder</span>
          <b>
            Kontakt {formular.anmeldung.length} von {FELDER_MAX} · je Person{' '}
            {formular.person.length} von {FELDER_MAX}
          </b>
        </div>
      </div>
    </div>
  );
}
