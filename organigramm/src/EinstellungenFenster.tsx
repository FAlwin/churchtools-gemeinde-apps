import { useMemo, useState, type ReactNode } from 'react';
import { KlickZeile } from '@ui/bedienung/KlickZeile';
import { Sheet } from '@ui/fenster/Sheet';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { fehlerMeldung } from '@ui/ct/fehlerMeldung';
import type { Versioniert } from '@shared/ct/versionierterWert';
import type { Knoten } from '@shared/organigramm/gruppen';
import { ALLES_SICHTBAR, type Sichtbarkeit } from '@shared/organigramm/sichtbarkeit';
import { speichereSichtbarkeit } from './sichtbarkeitSpeicher';
import { STUFE_WAHL } from './stufeTexte';
import { planFehlerText, type Gespeichertes } from './planTexte';
import type { Start } from './start';
import { VerborgeneGruppe } from './VerborgeneGruppe';
import { ZugangEinrichtung } from './ZugangEinrichtung';
import fenster from './GruppenFenster.module.scss';
import styles from './EinstellungenFenster.module.scss';

const SICHTBAR: Gespeichertes = {
  akk: 'die Einstellung',
  alt: 'die alte Einstellung',
  kategorie: 'Was das Organigramm zeigt',
};

const anzahl = (n: number, eins: string, mehr: string) => `${n} ${n === 1 ? eins : mehr}`;

interface Props {
  start: Start;
  /** Was jetzt gilt – `null`, wenn noch nie gespeichert. */
  stand: Versioniert<Sichtbarkeit> | null;
  /** Version eines gespeicherten Werts, dessen Inhalt nicht zu lesen ist – Speichern ersetzt ihn bewusst. */
  ersetzt?: number | null;
  /** Nach dem Speichern – oder bei einem Konflikt mit dem, was jetzt dasteht. */
  onStand: (stand: Versioniert<Sichtbarkeit> | null) => void;
  onSchliessen: () => void;
  /**
   * Zeigt oben „Einrichtung“ (ER-5b) – nur mit „Berechtigungen verwalten“. Läuft, wenn dort etwas geschrieben wurde. Die Häkchen
   * dieses Fensters bleiben dabei stehen.
   */
  onEinrichtungGeschrieben?: () => void;
}

/**
 * **Was das Organigramm zeigt** (Bauplan O7b-7, Entwurf `o7b-6-7-v1.html`, entschieden 29.10.2026) – nur für
 * Gruppen-Admins: Gruppentypen und einzelne Gruppen für **alle** ausblenden, im Reiter, in der Präsentation und in der
 * PDF. Eine ausgeblendete Gruppe nimmt ihre Untergruppen mit (die stehen dann ausgegraut da). Hat inzwischen ein anderer gespeichert, wird nichts
 * überschrieben: Das Fenster zeigt dann dessen Stand.
 */
export function EinstellungenFenster({
  start,
  stand,
  ersetzt = null,
  onStand,
  onSchliessen,
  onEinrichtungGeschrieben,
}: Props) {
  const [einrichtung, setEinrichtung] = useState(false);
  const anfang = stand?.inhalt ?? ALLES_SICHTBAR;
  const [typen, setTypen] = useState(() => new Set(anfang.typen));
  const [gruppen, setGruppen] = useState(() => new Set(anfang.gruppen));
  const [personen, setPersonen] = useState(anfang.personen);
  const [basis, setBasis] = useState(stand);
  const [suche, setSuche] = useState('');
  const [arbeitet, setArbeitet] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  // Gruppentypen, die es gibt – mit Zahl, die größten zuerst.
  const typZahlen = useMemo(() => {
    const zahl = new Map<number, number>();
    for (const g of start.gruppen)
      if (g.typId !== null) zahl.set(g.typId, (zahl.get(g.typId) ?? 0) + 1);
    return [...zahl].sort((a, b) => b[1] - a[1]);
  }, [start.gruppen]);

  const umschalten = (menge: Set<number>, id: number) => {
    const neu = new Set(menge);
    if (!neu.delete(id)) neu.add(id);
    return neu;
  };

  const such = suche.trim().toLocaleLowerCase('de');
  // Ein Platzhalter (O10-4) passt nie selbst auf die Suche – nur über seine Untergruppen.
  const passt = (k: Knoten): boolean =>
    !such ||
    (!k.verborgen && k.gruppe.name.toLocaleLowerCase('de').includes(such)) ||
    k.kinder.some(passt);

  const zweig = (k: Knoten, pfad: string, obenAus: boolean): ReactNode => {
    if (!passt(k)) return null;
    // Eine Obergruppe, die man nicht sehen darf: nichts zum Ausblenden, nur der Hinweis – die Untergruppen darunter schon.
    if (k.verborgen)
      return (
        <li key={pfad}>
          <VerborgeneGruppe />
          {k.kinder.length > 0 && (
            <ul>{k.kinder.map((c) => zweig(c, `${pfad}/${c.gruppe.id}`, obenAus))}</ul>
          )}
        </li>
      );
    const typAus = k.gruppe.typId !== null && typen.has(k.gruppe.typId);
    const selbstAus = gruppen.has(k.gruppe.id);
    const aus = obenAus || typAus || selbstAus;
    const typName = k.gruppe.typId === null ? null : start.typNamen.get(k.gruppe.typId);
    const warum = typAus ? 'Typ ausgeblendet' : obenAus ? 'mit der Obergruppe' : null;
    return (
      <li key={pfad} className={aus ? styles.aus : undefined}>
        <label>
          <input
            type="checkbox"
            checked={!aus}
            disabled={obenAus || typAus}
            onChange={() => setGruppen((g) => umschalten(g, k.gruppe.id))}
          />
          {k.gruppe.name}
          <small>{[typName, warum].filter(Boolean).join(' – ')}</small>
        </label>
        {k.kinder.length > 0 && (
          <ul>{k.kinder.map((c) => zweig(c, `${pfad}/${c.gruppe.id}`, aus))}</ul>
        )}
      </li>
    );
  };

  const n = typen.size + gruppen.size;
  const stufe = STUFE_WAHL.find((w) => w.value === personen);
  const zusammenfassung = [
    n
      ? [
          typen.size ? anzahl(typen.size, 'Gruppentyp', 'Gruppentypen') : '',
          gruppen.size ? anzahl(gruppen.size, 'Gruppe', 'Gruppen') : '',
        ]
          .filter(Boolean)
          .join(' und ') + ' ausgeblendet'
      : 'Alle Gruppen sichtbar',
    personen === 'alle' ? '' : `Personen: ${stufe?.label ?? ''}`,
  ]
    .filter(Boolean)
    .join(' · ');

  const speichern = async () => {
    setArbeitet(true);
    setProblem(null);
    try {
      const neu: Sichtbarkeit = {
        typen: [...typen].sort((a, b) => a - b),
        gruppen: [...gruppen].sort((a, b) => a - b),
        personen,
      };
      const r = await speichereSichtbarkeit(
        neu,
        { personId: start.ichId, name: start.vorname },
        basis?.version ?? ersetzt,
      );
      if (r.ok) {
        onStand(r.daten);
        onSchliessen();
        return;
      }
      if (r.grund === 'konflikt' && r.jetzt !== undefined) {
        // Nichts überschreiben: Was jetzt dasteht, gilt – und steht im Fenster.
        const jetzt = r.jetzt;
        onStand(jetzt);
        setBasis(jetzt);
        setTypen(new Set(jetzt?.inhalt.typen ?? []));
        setGruppen(new Set(jetzt?.inhalt.gruppen ?? []));
        setPersonen(jetzt?.inhalt.personen ?? 'alle');
        setProblem(
          `${jetzt?.von.name ?? 'Ein anderer'} hat das inzwischen geändert – nichts überschrieben. Hier steht jetzt der neue Stand.`,
        );
        return;
      }
      if (r.jetzt !== undefined) {
        onStand(r.jetzt);
        setBasis(r.jetzt);
      }
      setProblem(planFehlerText(r.grund, SICHTBAR));
    } catch (e) {
      // Modul oder Kategorie nicht erreichbar – nichts geschrieben, die Auswahl bleibt.
      setProblem(fehlerMeldung(e).text);
    } finally {
      setArbeitet(false);
    }
  };

  if (einrichtung && onEinrichtungGeschrieben)
    return (
      <ZugangEinrichtung
        zurueck={() => setEinrichtung(false)}
        onGeschrieben={onEinrichtungGeschrieben}
        onSchliessen={onSchliessen}
      />
    );

  return (
    <Sheet
      title="Was das Organigramm zeigt"
      onClose={onSchliessen}
      mittel
      beschaeftigt={arbeitet}
      links={<span className={fenster.leise}>{zusammenfassung}</span>}
      knoepfe={
        <FensterKnopf disabled={arbeitet} onClick={() => void speichern()}>
          {arbeitet ? 'Wird gespeichert …' : 'Speichern'}
        </FensterKnopf>
      }
    >
      {ersetzt !== null && !basis && (
        <p className={fenster.leise} role="note">
          <b>Was bisher gespeichert ist, lässt sich nicht lesen.</b> „Speichern“ ersetzt es durch
          die Auswahl hier.
        </p>
      )}
      <p className={fenster.leise}>
        Gilt für <b>alle</b>, die das Organigramm öffnen – im Reiter, in der Präsentation und in der
        PDF. Ausgeblendet heißt nur: hier nicht zu sehen; in ChurchTools bleibt alles, wie es ist.
        Damit es bei allen gilt, brauchen sie in ChurchTools an der Kategorie „Was das Organigramm
        zeigt“ zwei Rechte: „Kategorien sehen“ und „Daten sehen“.{' '}
        {onEinrichtungGeschrieben
          ? 'Ob sie da sind, steht unter „Einrichtung“.'
          : 'Setzen kann sie, wer „Berechtigungen verwalten“ darf, hier unter „Einrichtung“.'}
      </p>
      {onEinrichtungGeschrieben && (
        <KlickZeile
          className={styles.zurEinrichtung}
          pfeil="weiter"
          onClick={() => setEinrichtung(true)}
        >
          <span>
            Einrichtung
            <small>Wer das Organigramm öffnen darf, Ablage und Rechte prüfen</small>
          </span>
        </KlickZeile>
      )}
      <div className={fenster.abschnitt}>
        <h3>Gruppentypen</h3>
        <p className={fenster.leise}>
          Ein ausgeblendeter Typ verschwindet samt allem, was darunter hängt.
        </p>
        <div className={styles.typen}>
          {typZahlen.map(([typ, zahl]) => (
            <label key={typ}>
              <input
                type="checkbox"
                checked={!typen.has(typ)}
                onChange={() => setTypen((t) => umschalten(t, typ))}
              />
              {start.typNamen.get(typ) ?? `Typ ${typ}`}
              <small>{anzahl(zahl, 'Gruppe', 'Gruppen')}</small>
            </label>
          ))}
        </div>
      </div>
      <div className={fenster.abschnitt}>
        <h3>Einzelne Gruppen</h3>
        <p className={fenster.leise}>Eine ausgeblendete Gruppe nimmt ihre Untergruppen mit.</p>
        <input
          className={fenster.feld}
          type="search"
          placeholder="Gruppe suchen"
          aria-label="Gruppe suchen"
          value={suche}
          onChange={(e) => setSuche(e.target.value)}
        />
        <ul className={styles.baum}>
          {start.baum.map((k) => zweig(k, String(k.gruppe.id), false))}
        </ul>
      </div>
      <div className={fenster.abschnitt}>
        <h3>Personen für alle ohne Leitung</h3>
        <p className={fenster.leise}>
          Was Personen, die nichts leiten, höchstens von den Personen sehen – in Kästchen, Liste,
          Karten, Präsentation, PDF und im Gruppenfenster. Wer eine Gruppe leitet, sieht deren
          Personen samt Untergruppen voll; Gruppen-Admins sehen alles.
        </p>
        <div
          className={styles.stufen}
          role="radiogroup"
          aria-label="Personen für alle ohne Leitung"
        >
          {STUFE_WAHL.map((w) => (
            <label key={w.value}>
              <input
                type="radio"
                name="personen-stufe"
                checked={personen === w.value}
                onChange={() => setPersonen(w.value)}
              />
              <span>
                {w.label}
                <small>{w.erklaerung}</small>
              </span>
            </label>
          ))}
        </div>
        <p className={fenster.leise}>
          <b>Das ist nur eine Anzeige-Regel.</b> In ChurchTools selbst sieht jede Person weiter, was
          ihre Rechte erlauben – das Organigramm kann nur weniger zeigen, nie mehr.
        </p>
        {personen !== 'alle' && (
          <p className={styles.warnung} role="note">
            Die Regel greift nur bei Personen, die die Kategorie „Was das Organigramm zeigt“ lesen
            dürfen. Wem in ChurchTools dieses Recht fehlt, sieht weiter alle Namen. Also brauchen
            alle, die das Organigramm öffnen, dort „Kategorien sehen“ und „Daten sehen“ (Anleitung:
            „Rechte an der Erweiterung“).
          </p>
        )}
      </div>
      {problem && (
        <p className={fenster.fehler} role="alert">
          {problem}
        </p>
      )}
    </Sheet>
  );
}
