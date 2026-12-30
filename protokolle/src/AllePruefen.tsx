import { useRef, useState } from 'react';
import { Angehalten } from '@shared/ct/lauf';
import { Etikett } from '@ui/bedienung/Etikett';
import { KopfZurueck } from '@ui/bedienung/KopfKnopf';
import { KlickZeile } from '@ui/bedienung/KlickZeile';
import { TextKnopf } from '@ui/bedienung/TextKnopf';
import type { Fehlermeldung } from '@ui/ct/fehlerMeldung';
import { useLaden } from '@ui/ct/useLaden';
import { AngehaltenHinweis, LaufStand } from '@ui/einrichtung/LaufStand';
import { einrichtungsMeldung } from '@ui/einrichtung/meldung';
import { StandZeichen } from '@ui/einrichtung/StandZeichen';
import { useLauf } from '@ui/einrichtung/useLauf';
import { FehlerKasten } from '@ui/erweiterung/ErweiterungsSeite';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import type { Kalender, VerwaltungsGruppe } from './einrichten';
import { gruppenPruefen, type Hinweis, type Pruefung } from './einrichtungPruefen';
import { GruppeEinrichten } from './GruppeEinrichten';
import type { GruppenErgebnis } from './pruefSaetze';
import styles from './AllePruefen.module.scss';

/** Wie es mit dem Nachprüfen einer einzelnen Gruppe steht. */
type Nach = 'laeuft' | 'offen';

/** Die eine nachgeprüfte Gruppe in den bisherigen Stand einsetzen – die anderen bleiben, wie sie waren. */
function eingesetzt(alt: Pruefung, neu: Pruefung, gruppe: number): Pruefung {
  const g = neu.gruppen.find((x) => x.id === gruppe);
  if (!g) return alt;
  return {
    ...alt,
    gruppen: alt.gruppen.map((x) => (x.id === gruppe ? g : x)),
    alle: neu.alle,
    hinweise: [...alt.hinweise.filter((h) => h.gruppe !== gruppe), ...neu.hinweise],
    unbekannt: [...new Set([...alt.unbekannt, ...neu.unbekannt])],
    versteckte: neu.versteckte,
  };
}

const mitAbweichung = (g: GruppenErgebnis) => g.abweichungen.length > 0;
const unklar = (g: GruppenErgebnis) => !mitAbweichung(g) && g.ungeprueft.length > 0;

function urteil(g: GruppenErgebnis): string {
  const n = g.abweichungen.length;
  if (n === 0) return g.ungeprueft.length ? 'nicht prüfbar' : 'stimmt';
  const zahl = `${n} ${n === 1 ? 'Abweichung' : 'Abweichungen'}`;
  return g.ungeprueft.length ? `${zahl}, nicht alles prüfbar` : zahl;
}

/**
 * „7 Gruppen geprüft · 2 mit Abweichung · 1 nicht prüfbar“. „alle stimmen“ nur, wenn wirklich alles geprüft wurde –
 * sonst wäre es eine falsche Entwarnung.
 */
function zusammenfassung({ gruppen, unbekannt, alle, versteckte }: Pruefung): string {
  const luecke = unbekannt.length > 0 || versteckte || alle.ungeprueft.length > 0;
  const gut = luecke
    ? 'keine Abweichung gefunden'
    : gruppen.length === 1
      ? 'sie stimmt'
      : 'alle stimmen';
  const [n, ab, offen] = [
    gruppen.length,
    gruppen.filter(mitAbweichung).length,
    gruppen.filter(unklar).length,
  ];
  return [
    `${n} ${n === 1 ? 'Gruppe' : 'Gruppen'} geprüft`,
    ab ? `${ab} mit Abweichung` : '',
    offen ? `${offen} nicht prüfbar` : '',
    !ab && !offen && !alle.abweichungen.length ? gut : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

const hinweisSatz = (h: Hinweis): string =>
  h.rechte === null
    ? `„${h.gruppenName}“: Ob die Rolle „${h.rollenName}“ („Kein Zugriff“) noch Rechte hat, ließ sich nicht lesen.`
    : `„${h.gruppenName}“: Die Rolle „${h.rollenName}“ steht auf „Kein Zugriff“, hat aber noch Rechte.`;

/**
 * **„Alle prüfen“** (Bauplan ER-7b, Variante A): eine eigene Seite unter „Gruppen“. Sie **liest nur** – geändert wird
 * allein im Fenster „Gruppe einrichten“. Geprüft wird beim Öffnen einmal und auf Knopfdruck, eine Gruppe nach der
 * anderen; nach dem Fenster nur diese eine Gruppe.
 */
export function AllePruefen({
  modul,
  gruppen,
  kalender,
  onZurueck,
  onGespeichert,
}: {
  modul: number;
  /** Die Gruppen der Liste – für das Fenster „Gruppe einrichten“. */
  gruppen: readonly VerwaltungsGruppe[];
  kalender: readonly Kalender[];
  /** `geaendert`: im Fenster wurde gespeichert (oder es versucht) – die Liste ist dann neu zu laden. */
  onZurueck: (geaendert: boolean) => void;
  onGespeichert: () => void;
}) {
  const { anzeige, starten, anhalten } = useLauf();
  const einzeln = useLauf();
  /** Stand nach dem Nachprüfen einzelner Gruppen. */
  const [ersetzt, setErsetzt] = useState<Pruefung | null>(null);
  const [nach, setNach] = useState<Record<number, Nach>>({});
  const [einzelFehler, setEinzelFehler] = useState<Fehlermeldung | null>(null);
  const [offen, setOffen] = useState<VerwaltungsGruppe | null>(null);
  // Ein Ref, kein State: Das Fenster ruft `onFertig` mit dem Stand von vor dem Speichern.
  const versucht = useRef(false);
  const [geaendert, setGeaendert] = useState(false);

  const { stand, neu } = useLaden(() => {
    // Selbst gefangen, damit die Meldung nach langem Warten die Restzeit nennt.
    return gruppenPruefen(modul, starten()).then(
      (p) => ({ art: 'da' as const, p }),
      (e: unknown) =>
        e instanceof Angehalten
          ? { art: 'angehalten' as const }
          : { art: 'fehler' as const, fehler: einrichtungsMeldung(e) },
    );
  }, [modul, starten]);

  const nochmal = () => {
    einzeln.anhalten();
    setErsetzt(null);
    setNach({});
    setEinzelFehler(null);
    neu();
  };

  const ergebnis = stand.art === 'fertig' ? stand.daten : null;
  const pruefung = ergebnis?.art === 'da' ? (ersetzt ?? ergebnis.p) : null;

  const nachpruefen = (gruppe: number) => {
    if (!pruefung) return;
    setNach((alt) => ({
      // Ein neuer Lauf beendet den vorigen: dessen Gruppe bleibt ungeprüft.
      ...Object.fromEntries(Object.keys(alt).map((id) => [id, 'offen' as const])),
      [gruppe]: 'laeuft',
    }));
    setEinzelFehler(null);
    gruppenPruefen(modul, einzeln.starten(), gruppe).then(
      (p) => {
        setErsetzt((alt) => eingesetzt(alt ?? pruefung, p, gruppe));
        setNach((alt) => {
          const rest = { ...alt };
          delete rest[gruppe];
          return rest;
        });
      },
      (e: unknown) => {
        setNach((alt) => ({ ...alt, [gruppe]: 'offen' }));
        if (!(e instanceof Angehalten)) setEinzelFehler(einrichtungsMeldung(e));
      },
    );
  };

  const fensterZu = () => {
    const g = offen;
    setOffen(null);
    // Auch ein gescheitertes Speichern kann schon etwas geschrieben haben.
    if (g && versucht.current) nachpruefen(g.id);
  };

  return (
    <div className={styles.seite}>
      <div className={styles.zurueck}>
        <KopfZurueck onClick={() => onZurueck(geaendert)} ziel="Gruppen" />
      </div>
      {!ergebnis && <LaufStand anzeige={anzeige} text="Wird geprüft …" onAnhalten={anhalten} />}
      {ergebnis?.art === 'angehalten' && <AngehaltenHinweis onWeiter={nochmal} />}
      {ergebnis?.art === 'fehler' && <FehlerKasten fehler={ergebnis.fehler} onNochmal={nochmal} />}
      {pruefung && (
        <Ergebnis
          pruefung={pruefung}
          nach={nach}
          oeffnen={(id) => {
            const g = gruppen.find((x) => x.id === id);
            return g
              ? () => {
                  versucht.current = false;
                  setOffen(g);
                }
              : null;
          }}
          onNochmal={nochmal}
        />
      )}
      {einzelFehler && <FehlerKasten fehler={einzelFehler} onNochmal={nochmal} />}
      {offen && (
        <GruppeEinrichten
          modul={modul}
          gruppe={offen}
          kalender={kalender}
          onVersuch={() => {
            versucht.current = true;
            setGeaendert(true);
          }}
          onClose={fensterZu}
          onFertig={() => {
            onGespeichert();
            fensterZu();
          }}
        />
      )}
    </div>
  );
}

function Ergebnis({
  pruefung: p,
  nach,
  oeffnen,
  onNochmal,
}: {
  pruefung: Pruefung;
  nach: Readonly<Record<number, Nach>>;
  /** `null`: ChurchTools nennt die Gruppe nicht – dann gibt es kein Fenster dafür. */
  oeffnen: (gruppe: number) => (() => void) | null;
  onNochmal: () => void;
}) {
  const [auf, setAuf] = useState<number | null>(null);
  const [gutAuf, setGutAuf] = useState(false);
  const n = p.unbekannt.length;
  // Nachzuprüfende bleiben oben, bis ihr Urteil steht.
  const stimmt = (g: GruppenErgebnis) => !mitAbweichung(g) && !unklar(g) && !nach[g.id];
  const oben = [
    ...p.gruppen.filter(mitAbweichung),
    ...p.gruppen.filter((g) => !mitAbweichung(g) && !stimmt(g)),
  ];
  const gut = p.gruppen.filter(stimmt);

  const zeile = (g: GruppenErgebnis) => {
    const laeuft = nach[g.id];
    const fenster = mitAbweichung(g) || laeuft ? oeffnen(g.id) : null;
    return (
      <li key={g.id} className={styles.punkt}>
        <KlickZeile
          className={styles.pruefZeile}
          pfeil={auf === g.id ? 'auf' : 'zu'}
          ariaExpanded={auf === g.id}
          onClick={() => setAuf(auf === g.id ? null : g.id)}
        >
          <StandZeichen stand={laeuft ? 'offen' : mitAbweichung(g) ? 'warn' : 'unklar'} />
          <span className={styles.name}>{g.name}</span>
          <Etikett ton={laeuft || !mitAbweichung(g) ? 'neutral' : 'rot'}>
            {laeuft === 'laeuft' ? 'wird geprüft …' : laeuft ? 'nicht neu geprüft' : urteil(g)}
          </Etikett>
        </KlickZeile>
        {auf === g.id && (
          <div className={styles.details}>
            <ul>
              {[...g.abweichungen, ...g.ungeprueft].map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
            {fenster && (
              <FensterKnopf art="zweit" onClick={fenster}>
                Gruppe öffnen …
              </FensterKnopf>
            )}
          </div>
        )}
      </li>
    );
  };

  return (
    <>
      <div className={styles.urteil}>
        <h2 role="status">
          {p.gruppen.length ? zusammenfassung(p) : 'Noch keine Gruppe ist eingerichtet'}
        </h2>
        <TextKnopf onClick={onNochmal}>Noch einmal prüfen</TextKnopf>
        <p>Die Prüfung liest nur und ändert nichts.</p>
      </div>
      {n > 0 && (
        <p className={styles.hinweis}>
          {n === 1 ? 'Ein Recht' : `${n} Rechte`} kann ChurchTools hier nicht nennen, bitte dort
          selbst nachsehen: {p.unbekannt.join(', ')}.
        </p>
      )}
      {p.versteckte && (
        <p className={styles.hinweis}>
          Es gibt Ablagen, die du nicht siehst. Darum können hier Gruppen fehlen.
        </p>
      )}
      {(p.alle.abweichungen.length > 0 || p.alle.ungeprueft.length > 0) && (
        <section className={styles.karte} aria-label="Gilt für alle Gruppen">
          <h3>Gilt für alle Gruppen</h3>
          {[...p.alle.abweichungen, ...p.alle.ungeprueft].map((s) => (
            <p key={s}>{s}</p>
          ))}
        </section>
      )}
      {p.gruppen.length > 0 && (
        <ul className={styles.liste}>
          {oben.map(zeile)}
          {gut.length > 0 && (
            <li className={styles.punkt}>
              <KlickZeile
                className={styles.pruefZeile}
                pfeil={gutAuf ? 'auf' : 'zu'}
                ariaExpanded={gutAuf}
                onClick={() => setGutAuf(!gutAuf)}
              >
                <StandZeichen stand="ok" />
                <span className={styles.name}>
                  {gut.length} {gut.length === 1 ? 'Gruppe stimmt' : 'Gruppen stimmen'}
                </span>
              </KlickZeile>
              {gutAuf && (
                <ul className={styles.gut}>
                  {gut.map((g) => (
                    <li key={g.id}>{g.name}</li>
                  ))}
                </ul>
              )}
            </li>
          )}
        </ul>
      )}
      {p.hinweise.length > 0 && (
        <section className={styles.karte} aria-label="Hinweise">
          <h3>Zur Kenntnis</h3>
          {p.hinweise.map((h) => (
            <p key={`${h.gruppe}:${h.rolle}`}>{hinweisSatz(h)}</p>
          ))}
        </section>
      )}
    </>
  );
}
