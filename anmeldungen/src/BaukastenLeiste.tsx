import { useState } from 'react';
import { Icon } from '@ui/icons/icons';
import { BAUSTEINE, FELDER_MAX, type Feld, type Formular } from '@shared/anmeldung/formular';
import {
  EMPFOHLEN,
  bausteinFeld,
  neueFeldKennung,
  type Bereich,
} from '@shared/anmeldung/baukasten';
import { kastenVon } from '@shared/anmeldung/teilnehmende';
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
import { KASTEN_TEXT } from './anzeige';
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
 * Eine schlanke Zeile: kleines Symbol, Name, „+“ rechts. Ein <div> statt <button>: In Firefox lassen sich Knöpfe nicht
 * ziehen. Bedienbar bleibt es per Tastatur. Das „+“ ist nur ein Zeichen – die ganze Zeile ist der Knopf. `grund`:
 * Die Zeile ist gesperrt (kein Klick, kein Ziehen) und nennt den Grund darunter.
 */
function Zeile({
  name,
  symbol,
  ziehbar,
  grund,
  onNeu,
  onZiehen,
}: {
  name: string;
  symbol: BausteinIcon;
  ziehbar: boolean;
  grund?: string | null;
  onNeu: () => void;
  onZiehen: () => void;
}) {
  return (
    <div
      role="button"
      tabIndex={grund ? -1 : 0}
      aria-disabled={grund ? true : undefined}
      className={`${k.zeile} ${grund ? k.zeileGesperrt : ''}`}
      draggable={ziehbar && !grund}
      title={grund ?? (ziehbar ? 'Ins Formular ziehen oder antippen' : 'Antippen')}
      onClick={grund ? undefined : onNeu}
      onKeyDown={(e) => {
        if (grund || (e.key !== 'Enter' && e.key !== ' ')) return;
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
      <span className={k.zeileName}>
        {name}
        {grund && <small>{grund}</small>}
      </span>
      {!grund && <Icon name="plus" size={14} stroke={2.2} />}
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
  kastenGrund,
  onKasten,
  onKastenZiehen,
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
  /** Warum „Weitere Personen“/„Kinder anmelden“ gerade nicht hinzugefügt oder getauscht werden kann (`kastenSperre`). */
  kastenGrund: string | null;
  /** Antippen: den Baustein ins Formular setzen – oder, steht der andere schon da, tauschen. */
  onKasten: (kasten: 'weitere' | 'kinder') => void;
  onKastenZiehen: (kasten: 'weitere' | 'kinder') => void;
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
  // Eine neue eigene Frage kommt oben zur Anmeldung, einmal je Anmeldung (E87) – nur bei „Kinder anmelden“ gibt es
  // den Kasten mit den Fragen je Kind, in den sie gehört.
  const eigenerBereich: Bereich = kastenVon(wer) === 'kinder' ? 'person' : 'anmeldung';
  // „Weitere Personen“ und „Kinder anmelden“ (A2-4): der Baustein, der gerade im Formular steht, ist hier nicht mehr zu
  // sehen; der andere tauscht ihn aus.
  const kastenZeilen = (['weitere', 'kinder'] as const).filter(
    (x) => x !== kastenVon(wer) && passt(KASTEN_TEXT[x][0]),
  );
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
    const kasten = g === 'personen' ? kastenZeilen : [];
    if (!zeilen.length && !kasten.length) return null;
    return (
      <div key={g} className={k.bausteinGruppe}>
        <h3 className={k.gruppe}>{GRUPPEN_NAME[g]}</h3>
        {kasten.map((x) => (
          <Zeile
            key={x}
            name={KASTEN_TEXT[x][0]}
            symbol="eltern"
            ziehbar={ziehbar}
            grund={kastenGrund}
            onNeu={() => onKasten(x)}
            onZiehen={() => onKastenZiehen(x)}
          />
        ))}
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
