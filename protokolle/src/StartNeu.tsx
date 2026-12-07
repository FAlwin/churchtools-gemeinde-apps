import { useCallback, useContext, useState, type ReactNode } from 'react';
import { useLaden } from '@ui/ct/useLaden';
import type { Option } from '@ui/bedienung/OptionWaehlen';
import type { Person } from '@shared/organigramm/mitglieder';
import type { ProtokollGruppe } from '@shared/protokolle/gruppen';
import { protokollSchluessel } from '@shared/protokolle/sitzungen';
import {
  darfReiheAnlegen,
  darfSchreibenIn,
  darfSitzungFestlegen,
  darfToDoAnlegen,
  istLeitungIn,
} from '@shared/protokolle/zugang';
import type { GruppenUebersicht } from './lesen';
import { ladeMitgliederJeGruppe } from './mitgliederJeGruppe';
import { ProtokollNachtragen } from './ProtokollNachtragen';
import { ProtokollNeu } from './ProtokollNeu';
import { SitzungFestlegen } from './SitzungFestlegen';
import { ReiheBasis } from './themenreiheKontext';
import { ToDoFenster } from './ToDoFenster';
import { useReiheFenster } from './useReiheFenster';
import { VorschlagNeu } from './VorschlagFenster';
import { fensterGruppen } from './vorschlagGruppen';

type Offen =
  | { art: 'sitzung' }
  | { art: 'protokoll' }
  | { art: 'nachtragen' }
  | { art: 'vorschlag'; id: string }
  | { art: 'todo' };

/**
 * Die Abschnitte des Menüs, je mit der Überschrift des Reiters, zu dem sie gehören (Alwin 07.12.2026: „darüber schreiben,
 * von welcher Seite die einzelnen neuen Dinge kommen“). Leere Abschnitte fallen samt Überschrift weg.
 */
export function inAbschnitten(
  abschnitte: readonly { reiter: string; optionen: readonly Option[] }[],
): Option[] {
  return abschnitte.flatMap(({ reiter, optionen }) =>
    optionen.map((o, j) => (j === 0 ? { ...o, ueberschrift: reiter } : o)),
  );
}

/** Die zuletzt gewählte Gruppe, wenn sie hier wählbar ist – sonst die erste. */
function startGruppe<T extends { id: number }>(liste: readonly T[], letzte: number | null) {
  return liste.find((g) => g.id === letzte) ?? liste[0];
}

/** Solange die Mitglieder noch laden (oder ein Fehler kam): „Zuständig“ ohne Vorschläge – wie vorher. */
const KEINE_MITGLIEDER: ReadonlyMap<number, Person[] | 'verborgen'> = new Map();

/**
 * **„Neu ⌄“ auf dem Start** (W18, Alwin 07.12.2026): EIN grüner Knopf (am Handy das schwebende Plus) mit allem, was man
 * anlegen kann – je unter dem Reiter, zu dem es gehört: Sitzungen (Neue Sitzung · Neues Protokoll · Protokoll nachtragen · Punkt
 * vorschlagen), To-Dos (Neues To-Do), Reihen (Neue Reihe). Es stehen nur Aktionen da, die man in mindestens einer Gruppe darf; die Gruppe wählt man im Fenster (Feld
 * „Gruppe“, vorbelegt mit der zuletzt gewählten). Die anderen Reiter behalten ihre eigenen Knöpfe.
 *
 * Die Fenster sind dieselben wie in den Reitern – hier bekommen sie ihre Daten aus der Übersicht des Starts (`ue`). Was davon
 * abhängt (Neue Sitzung, Nachtragen, Vorschlagen, To-Do: Leitung oder nicht), erscheint erst, wenn sie geladen ist.
 *
 * Rechte aus denselben Regeln wie die Reiter (`@shared/protokolle/zugang`): Neue Sitzung `darfSitzungFestlegen`, Protokoll und
 * Nachtragen `darfSchreibenIn`, Vorschlagen `fensterGruppen` (jedes Mitglied einer Gruppe mit „Mitarbeit“), To-Do
 * `darfToDoAnlegen` (das Fenster entscheidet wie im Reiter „To-Dos“, ob ein Mitglied ein eigenes To-Do anlegt oder vorschlägt),
 * Reihe `darfReiheAnlegen`. Das Feld „Gruppe“ gibt es nur bei mehr als einer wählbaren Gruppe.
 */
export function useStartNeu({
  modul,
  ich,
  vollerName,
  gruppen,
  schreibbar,
  ue,
  zeitzone,
  onSitzung,
  onGeaendert,
  melden,
}: {
  modul: number;
  ich: { person: number; name: string };
  /** Vor- und Nachname – so steht man unter einem Vorschlag (W17). */
  vollerName: string;
  gruppen: readonly ProtokollGruppe[];
  schreibbar: readonly number[];
  /** Die geladene Übersicht des Starts – `null`, solange sie lädt oder fehlt. */
  ue: readonly GruppenUebersicht[] | null;
  zeitzone: string;
  /** Eine Sitzung im Reiter „Sitzungen“ öffnen (neue Sitzung, neues oder nachgetragenes Protokoll). */
  onSitzung: (gruppe: number, sitzung: string) => void;
  /** Etwas wurde angelegt, das der Start zeigt – still neu laden (ohne „Wird geladen …“). */
  onGeaendert: () => void;
  /** Kurze Meldung (Toast). */
  melden: (text: string) => void;
}): { optionen: Option[]; fenster: ReactNode } {
  const [offen, setOffen] = useState<Offen | null>(null);
  const [letzte, setLetzte] = useState<number | null>(null);
  const [mitgliederNoetig, setMitgliederNoetig] = useState(false);
  const zu = () => setOffen(null);

  const leitungIn = useCallback(
    (g: ProtokollGruppe) =>
      istLeitungIn(g, schreibbar, ue?.find((u) => u.gruppe.id === g.id)?.sitzungen.stufen),
    [schreibbar, ue],
  );
  const schreibtIn = (g: ProtokollGruppe) => darfSchreibenIn(g, schreibbar);

  const geladen = ue ?? [];
  const sitzungGruppen = geladen.filter((u) =>
    darfSitzungFestlegen(u.gruppe, schreibbar, u.sitzungen),
  );
  const protokollGruppen = gruppen.filter(schreibtIn);
  const nachtragGruppen = geladen.filter((u) => schreibtIn(u.gruppe));
  const vorschlagGruppen = fensterGruppen(geladen, zeitzone);
  // Das Fenster „To-Do“ braucht `leitungIn` – und das kennt erst die geladene Übersicht.
  const todoGruppen = ue ? gruppen.filter(darfToDoAnlegen) : [];
  const reiheGruppen = gruppen.filter((g) => darfReiheAnlegen(g, schreibbar));

  // Die Mitglieder für „Zuständig“ – erst, wenn das Fenster „To-Do“ aufgeht, und nur einmal.
  if (offen?.art === 'todo' && !mitgliederNoetig) setMitgliederNoetig(true);
  const mitgliederStand = useLaden(
    () =>
      mitgliederNoetig
        ? ladeMitgliederJeGruppe(gruppen.filter((g) => g.mitarbeit !== null).map((g) => g.id))
        : null,
    [mitgliederNoetig, gruppen],
  ).stand;
  const mitglieder = mitgliederStand.art === 'fertig' ? mitgliederStand.daten : KEINE_MITGLIEDER;

  // „Neue Reihe“: dieselben Fenster wie im Reiter „Reihen“ (`useReiheFenster`), Rechte und Kalender aus der App.
  const basis = useContext(ReiheBasis);
  const ortVon = useCallback(
    (id: number) => {
      const g = gruppen.find((x) => x.id === id);
      return g?.mitarbeit != null ? { modul, kategorie: g.mitarbeit } : null;
    },
    [gruppen, modul],
  );
  const reihe = useReiheFenster({
    ortVon,
    bekannt: () => undefined,
    onFrisch: () => undefined,
    onGespeichert: (r) => {
      setLetzte(r.gruppe);
      melden(`Reihe „${r.name}“ angelegt – sie steht im Reiter „Reihen“.`);
    },
    onGeloescht: () => undefined,
    ich: basis ? ich : null,
    eventKalender: basis?.eventKalender ?? [],
    ablaufKalender: basis?.ablaufKalender ?? [],
    eventAnlegen: basis?.eventAnlegen ?? [],
  });

  const option = (label: string, an: boolean, onClick: () => void): Option[] =>
    an ? [{ label, onClick }] : [];
  // „Punkt vorschlagen“ steht im Reiter „Sitzungen“ (dort unter „Neu ⌄“, W17) – darum hier unter „Sitzungen“.
  const optionen = inAbschnitten([
    {
      reiter: 'Sitzungen',
      optionen: [
        ...option('Neue Sitzung', sitzungGruppen.length > 0, () => setOffen({ art: 'sitzung' })),
        ...option('Neues Protokoll', protokollGruppen.length > 0, () =>
          setOffen({ art: 'protokoll' }),
        ),
        ...option('Protokoll nachtragen', nachtragGruppen.length > 0, () =>
          setOffen({ art: 'nachtragen' }),
        ),
        ...option('Punkt vorschlagen', vorschlagGruppen.length > 0, () =>
          setOffen({ art: 'vorschlag', id: crypto.randomUUID() }),
        ),
      ],
    },
    {
      reiter: 'To-Dos',
      optionen: option('Neues To-Do', todoGruppen.length > 0, () => setOffen({ art: 'todo' })),
    },
    {
      reiter: 'Reihen',
      optionen: option('Neue Reihe', !!basis && reiheGruppen.length > 0, () => {
        const g = startGruppe(reiheGruppen, letzte);
        reihe.neu({
          gruppe: g.id,
          gruppenwahl:
            reiheGruppen.length > 1
              ? reiheGruppen.map((x) => ({ id: x.id, name: x.name }))
              : undefined,
        });
      }),
    },
  ]);

  // Das Feld „Gruppe“ nur, wenn es etwas zu wählen gibt – sonst steht die Gruppe wie im Reiter als Zeile unter dem Titel.
  const waehlbar = (liste: readonly GruppenUebersicht[]) =>
    liste.length > 1
      ? {
          gruppen: liste.map((u) => ({ id: u.gruppe.id, name: u.gruppe.name })),
          onWahl: setLetzte,
        }
      : undefined;
  const fuerSitzung = startGruppe(
    sitzungGruppen.map((u) => ({ ...u, id: u.gruppe.id })),
    letzte,
  );
  const fuerNachtragen = startGruppe(
    nachtragGruppen.map((u) => ({ ...u, id: u.gruppe.id })),
    letzte,
  );

  const fenster = (
    <>
      {offen?.art === 'sitzung' &&
        fuerSitzung &&
        fuerSitzung.gruppe.protokolle !== null &&
        fuerSitzung.sitzungen.kalender !== null && (
          <SitzungFestlegen
            art="neu"
            gruppe={fuerSitzung.gruppe}
            modul={modul}
            kategorie={fuerSitzung.gruppe.protokolle}
            kalender={fuerSitzung.sitzungen.kalender}
            sitzungen={[...fuerSitzung.sitzungen.kommend, ...fuerSitzung.sitzungen.protokolle]}
            ich={ich}
            zeitzone={zeitzone}
            gruppenwahl={waehlbar(sitzungGruppen)}
            onFestgelegt={(id) => {
              zu();
              if (id !== null) onSitzung(fuerSitzung.gruppe.id, protokollSchluessel(id));
              else onGeaendert();
            }}
            onClose={zu}
          />
        )}
      {offen?.art === 'protokoll' && (
        <ProtokollNeu
          modul={modul}
          gruppen={protokollGruppen}
          start={startGruppe(protokollGruppen, letzte)?.id}
          ich={ich}
          zeitzone={zeitzone}
          onAngelegt={(g, id) => {
            zu();
            setLetzte(g);
            onSitzung(g, protokollSchluessel(id));
          }}
          onClose={zu}
        />
      )}
      {offen?.art === 'nachtragen' &&
        fuerNachtragen &&
        fuerNachtragen.gruppe.protokolle !== null && (
          <ProtokollNachtragen
            gruppeId={fuerNachtragen.gruppe.id}
            gruppeName={fuerNachtragen.gruppe.name}
            modul={modul}
            kategorie={fuerNachtragen.gruppe.protokolle}
            mitarbeit={fuerNachtragen.gruppe.mitarbeit}
            kalender={fuerNachtragen.sitzungen.kalender}
            kommend={fuerNachtragen.sitzungen.kommend}
            protokolle={fuerNachtragen.sitzungen.protokolle}
            teile={fuerNachtragen.sitzungen.teile}
            ich={ich}
            zeitzone={zeitzone}
            gruppenwahl={waehlbar(nachtragGruppen)}
            onBegonnen={(id) => {
              zu();
              onSitzung(fuerNachtragen.gruppe.id, protokollSchluessel(id));
            }}
            onClose={zu}
          />
        )}
      {offen?.art === 'vorschlag' && (
        <VorschlagNeu
          id={offen.id}
          modul={modul}
          gruppen={vorschlagGruppen}
          start={startGruppe(vorschlagGruppen, letzte)?.id}
          ich={{ person: ich.person, name: vollerName }}
          zeitzone={zeitzone}
          onFertig={(g) => {
            zu();
            setLetzte(g.id);
            // Die Startseite zeigt keine Vorschläge – kein Neuladen.
            melden(`Punkt vorgeschlagen in „${g.name}“`);
          }}
          onClose={zu}
        />
      )}
      {offen?.art === 'todo' && (
        <ToDoFenster
          ich={ich}
          modul={modul}
          gruppen={todoGruppen}
          startGruppe={letzte ?? undefined}
          mitglieder={mitglieder}
          eintrag={null}
          herkunft={null}
          leitungIn={leitungIn}
          onSitzung={(g, s) => {
            zu();
            onSitzung(g, s);
          }}
          onFertig={(hinweis) => {
            zu();
            melden(hinweis ?? 'Gespeichert – es steht im Reiter „To-Dos“.');
            onGeaendert();
          }}
          onClose={zu}
        />
      )}
      {reihe.fenster}
    </>
  );
  return { optionen, fenster };
}
