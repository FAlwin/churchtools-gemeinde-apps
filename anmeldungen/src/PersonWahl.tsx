import { useState, type ReactNode } from 'react';
import { Segment } from '@ui/bedienung/Segment';
import { PersonenSuche } from '@ui/bedienung/PersonenSuche';
import { Sheet } from '@ui/fenster/Sheet';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { tagPunkt } from '@shared/ct/datum';
import { mailGueltig } from '@shared/anmeldung/formular';
import { gleichNamige, type Gefunden, type NeuePerson } from './vonHand';
import type { PersonWahlZustand } from './usePersonWahl';
import { fehlerMeldung } from './zustand';
import f from './Formular.module.scss';
import a from './AnmeldungenReiter.module.scss';

/**
 * **Wen trägst du ein?** – erst in ChurchTools suchen, sonst neu anlegen (mit Rückfrage bei gleichem Namen). Die eine Stelle
 * für „Anmeldung von Hand“ (A7-4a) und „Person eintragen“ bei den Nachweisen (N4): Suche (`PersonenSuche`), „Nicht dabei –
 * neue Person anlegen“, „Gibt es schon“. Angelegt wird hier nichts – das macht der Aufrufer mit der gewählten Person
 * (`personAnlegen` in `vonHand.ts`).
 *
 * Der Zustand liegt beim Aufrufer (`usePersonWahl`): Wer aus einem späteren Schritt zurückkommt, findet Suchtext, Treffer
 * und die angefangene neue Person wieder.
 */

const ganz = (p: { vor: string; nach: string }) => `${p.vor} ${p.nach}`.trim();

/** Name, darunter Geburtstag und E-Mail – in der Suche und bei „Gibt es schon“ gleich. */
export function PersonText({ p }: { p: Gefunden }) {
  return (
    <span>
      <b>{ganz(p)}</b>
      <small>
        {[p.geburtstag && `geb. ${tagPunkt(p.geburtstag)}`, p.email].filter(Boolean).join(' · ') ||
          'ohne Geburtsdatum und E-Mail'}
      </small>
    </span>
  );
}

export function PersonWahlFenster({
  w,
  titel,
  unterTitel,
  neuUnterTitel,
  marke,
  gesperrt,
  mitGeburt = false,
  mailPflicht = false,
  mailHinweis,
  onNehmen,
  onNeu,
  onClose,
  zurueck,
  onAbbrechen = onClose,
}: {
  w: PersonWahlZustand;
  /** Titel des ersten Schritts. */
  titel: string;
  /** Satz über der Suche. */
  unterTitel: ReactNode;
  /** Satz über „Neue Person anlegen“. */
  neuUnterTitel: string;
  /** Etikett an einem Treffer („schon dabei“, „hat abgesagt“) – `null`: keins (bei „Gibt es schon“ dann „Diese nehmen“). */
  marke?: (p: Gefunden) => ReactNode;
  /** Treffer, die sich nicht wählen lassen. */
  gesperrt?: (p: Gefunden) => boolean;
  /** Geburtsdatum ist Pflicht. */
  mitGeburt?: boolean;
  /** E-Mail ist Pflicht (Nachweise: dorthin geht die Aufforderung). */
  mailPflicht?: boolean;
  /** Hinweis unter dem Feld „E-Mail“. */
  mailHinweis?: string;
  onNehmen: (p: Gefunden) => void;
  /** Weiter mit der neuen Person; `trotzdem`: es gibt jemanden mit gleichem Namen, und es soll trotzdem neu angelegt werden. */
  onNeu: (neu: NeuePerson, trotzdem: boolean) => void;
  onClose: () => void;
  /** „‹“ im ersten Schritt. Sonst kein Pfeil. */
  zurueck?: () => void;
  onAbbrechen?: () => void;
}) {
  const { schritt, setSchritt, suche, neu, setNeu, gleiche, setGleiche } = w;
  const [arbeitet, setArbeitet] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const zeigeMarke = (p: Gefunden) => marke?.(p) ?? null;

  const neuWeiter = () => {
    if (!neu.vor.trim() || !neu.nach.trim()) return setFehler('Bitte Vor- und Nachname eintragen.');
    if (mitGeburt && !neu.geburtstag) return setFehler('Bitte das Geburtsdatum eintragen.');
    if (mailPflicht && !neu.email?.trim()) return setFehler('Bitte die E-Mail-Adresse eintragen.');
    if (neu.email?.trim() && !mailGueltig(neu.email))
      return setFehler('Die E-Mail-Adresse sieht nicht richtig aus.');
    setArbeitet(true);
    setFehler(null);
    void (async () => {
      try {
        const da = await gleichNamige(neu.vor, neu.nach);
        if (da.length) {
          setGleiche(da);
          setSchritt('doppelt');
        } else onNeu(neu, false);
      } catch (x) {
        setFehler(fehlerMeldung(x).text);
      } finally {
        setArbeitet(false);
      }
    })();
  };

  const fehlerZeile = fehler && (
    <p className={f.fehler} role="alert">
      {fehler}
    </p>
  );

  // ── 1 Suchen ──
  if (schritt === 'suchen')
    return (
      <Sheet title={titel} onClose={onClose} zurueck={zurueck} knoepfe={null}>
        <p className={a.unterTitel}>{unterTitel}</p>
        <PersonenSuche
          klassen={{
            form: a.handSuche,
            feld: f.eingabe,
            liste: f.optionen,
            zeile: f.aktion,
            leer: a.leise,
            fehler: f.fehler,
          }}
          zustand={suche}
          autoFocus
          gesperrt={gesperrt}
          onWahl={onNehmen}
          zeile={(p) => (
            <>
              <PersonText p={p} />
              {zeigeMarke(p)}
            </>
          )}
          danach={(text) => (
            <li>
              <button
                type="button"
                className={f.aktion}
                onClick={() => {
                  const [vor = '', ...rest] = text.trim().split(/\s+/);
                  setNeu((x) => ({ ...x, vor, nach: rest.join(' ') }));
                  setFehler(null);
                  setSchritt('neu');
                }}
              >
                <span>
                  <b>＋ Nicht dabei – neue Person anlegen</b>
                </span>
              </button>
            </li>
          )}
        />
        {fehlerZeile}
      </Sheet>
    );

  // ── 1c Neu anlegen ──
  if (schritt === 'neu')
    return (
      <Sheet
        title="Neue Person anlegen"
        onClose={onClose}
        // Schritte: „‹“ oben einen Schritt zurück, unten „Abbrechen · Weiter“ (Entwurf „Fenster mit Zurück“, 02.11.2026).
        zurueck={() => setSchritt('suchen')}
        onAbbrechen={onAbbrechen}
        beschaeftigt={arbeitet}
        knoepfe={
          <FensterKnopf disabled={arbeitet} onClick={neuWeiter}>
            {arbeitet ? 'Einen Moment …' : 'Weiter'}
          </FensterKnopf>
        }
      >
        <p className={a.unterTitel}>{neuUnterTitel}</p>
        <div className={f.zeile}>
          <label className={f.feld}>
            <span>Vorname</span>
            <input
              className={f.eingabe}
              value={neu.vor}
              autoFocus
              onChange={(ev) => setNeu({ ...neu, vor: ev.target.value })}
            />
          </label>
          <label className={f.feld}>
            <span>Nachname</span>
            <input
              className={f.eingabe}
              value={neu.nach}
              onChange={(ev) => setNeu({ ...neu, nach: ev.target.value })}
            />
          </label>
        </div>
        <div className={f.zeile}>
          <label className={f.feld}>
            <span>Geburtsdatum{mitGeburt ? '' : ' (freiwillig)'}</span>
            <input
              type="date"
              className={f.eingabe}
              value={neu.geburtstag ?? ''}
              onChange={(ev) => setNeu({ ...neu, geburtstag: ev.target.value || null })}
            />
          </label>
          <label className={f.feld}>
            <span>E-Mail{mailPflicht ? '' : ' (freiwillig)'}</span>
            <input
              type="email"
              className={f.eingabe}
              value={neu.email ?? ''}
              onChange={(ev) => setNeu({ ...neu, email: ev.target.value || null })}
            />
            {mailHinweis && <small className={a.leise}>{mailHinweis}</small>}
          </label>
        </div>
        <div className={f.feld}>
          <span>Dem Datenschutz zugestimmt hat</span>
          <Segment
            value={neu.zugestimmt}
            options={[
              { value: 'selbst', label: 'die Person selbst' },
              { value: 'eltern', label: 'ein Elternteil' },
            ]}
            onChange={(zugestimmt) => setNeu({ ...neu, zugestimmt })}
            ariaLabel="Dem Datenschutz zugestimmt hat"
          />
          <small className={a.leise}>
            Wird in ChurchTools mit dem heutigen Tag vermerkt („außerhalb von ChurchTools“).
          </small>
        </div>
        {fehlerZeile}
      </Sheet>
    );

  // ── 1b Gibt es schon ──
  return (
    <Sheet
      title="Neue Person anlegen"
      onClose={onClose}
      zurueck={() => setSchritt('neu')}
      onAbbrechen={onAbbrechen}
      knoepfe={
        <>
          {/* Der sichere Weg ist „Diese nehmen“ – „trotzdem“ legt ein Doppel an, deshalb nur hellblau. */}
          <FensterKnopf art="hell" onClick={() => onNeu(neu, true)}>
            Trotzdem neu anlegen
          </FensterKnopf>
        </>
      }
    >
      <p className={a.hinweisBlau}>
        <b>In ChurchTools gibt es schon {ganz(neu)}.</b> Ist es dieselbe Person? Dann bitte sie
        nehmen – sonst entsteht ein Doppel.
        {gleiche.length === 0 &&
          ' (ChurchTools kennt den Namen, du kannst die Person aber nicht sehen.)'}
      </p>
      <ul className={f.optionen}>
        {gleiche.map((p) => (
          <li key={p.personId}>
            <button
              type="button"
              className={f.aktion}
              disabled={gesperrt?.(p) ?? false}
              onClick={() => onNehmen(p)}
            >
              <PersonText p={p} />
              {zeigeMarke(p) ?? (
                <em className={`${a.nachKnopf} ${a.trefferMarke}`}>Diese nehmen</em>
              )}
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
