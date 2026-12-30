import { useState } from 'react';
import { useLaden } from '@ui/ct/useLaden';
import {
  BEITRAG_WIRD_GEPRUEFT,
  beitragFehler,
  type BeitragGruppe,
  type BeitragInhalt,
} from '@shared/dienstplan/abfrageBeitrag';
import type { BeitragAnschluss } from './abfrageBeitragSenden';

/** Was beim Start veröffentlicht werden soll – festgehalten, bevor die Abfrage gespeichert wird. */
export type BeitragAuftrag = BeitragInhalt & { gruppen: { id: number; name: string }[] };

interface Eingabe {
  /** Die Dienstgruppe, zu der die Eingabe gehört – eine andere beginnt leer. */
  fuer: number | null;
  an: boolean;
  /** `null`: noch der Vorschlag. Auch ein geleertes Feld (`''`) ist selbst geändert. */
  titel: string | null;
  text: string | null;
  abgewaehlt: readonly number[];
}

const leer = (fuer: number | null): Eingabe => ({
  fuer,
  an: false,
  titel: null,
  text: null,
  abgewaehlt: [],
});

/**
 * **Der Zustand des Häkchens „Als Beitrag veröffentlichen“** (Bauplan Z5). Nichts wird gemerkt: Beim Öffnen ist es aus.
 * Die Rechte werden gelesen, solange das Start-Formular offen ist (`aktiv`); das Fenster wartet nicht darauf.
 */
export function useAbfrageBeitrag({
  anschluss,
  dienstgruppeId,
  aktiv,
  vorschlag,
  sofort,
}: {
  anschluss: BeitragAnschluss | undefined;
  dienstgruppeId: number | null;
  aktiv: boolean;
  /** `null`: Das Formular passt noch nicht. */
  vorschlag: BeitragInhalt | null;
  /** Die Abfrage öffnet heute – nur dann gibt es einen Beitrag. */
  sofort: boolean;
}) {
  const [zustand, setZustand] = useState<Eingabe>(() => leer(dienstgruppeId));
  const eingabe = zustand.fuer === dienstgruppeId ? zustand : leer(dienstgruppeId);
  const { stand } = useLaden<{ fuer: number; gruppen: BeitragGruppe[] }>(
    () =>
      anschluss && aktiv && dienstgruppeId !== null
        ? anschluss.gruppen(dienstgruppeId).then((gruppen) => ({ fuer: dienstgruppeId, gruppen }))
        : null,
    [anschluss, aktiv, dienstgruppeId],
  );
  // `null`: wird noch geprüft (oder es gibt nichts zu prüfen).
  const gruppen =
    stand.art === 'fertig' && stand.daten.fuer === dienstgruppeId ? stand.daten.gruppen : null;
  const moeglich = gruppen?.filter((g) => g.recht === 'ja') ?? [];
  const gewaehlt = moeglich.filter((g) => !eingabe.abgewaehlt.includes(g.id));
  const titel = eingabe.titel ?? vorschlag?.titel ?? '';
  const text = eingabe.text ?? vorschlag?.text ?? '';
  const an = eingabe.an && sofort && moeglich.length > 0;
  // Haken gesetzt, aber die Rechte werden gerade neu gelesen: warten, sonst startete die Abfrage still ohne Beitrag.
  const wirdGeprueft = eingabe.an && sofort && gruppen === null && stand.art === 'laedt';
  const fehler = wirdGeprueft
    ? BEITRAG_WIRD_GEPRUEFT
    : an && vorschlag
      ? beitragFehler({ titel, text, gruppen: gewaehlt })
      : null;
  const setze = (teil: Partial<Eingabe>) => setZustand({ ...eingabe, ...teil });

  return {
    /** Fehlt der Anschluss, zeigt das Fenster nichts. */
    da: anschluss !== undefined,
    fehlgeschlagen: stand.art === 'fehler',
    gruppen,
    moeglich,
    sofort,
    an: eingabe.an,
    titel,
    text,
    fehler,
    istGewaehlt: (id: number) => !eingabe.abgewaehlt.includes(id),
    setAn: (wert: boolean) => setze({ an: wert }),
    setTitel: (wert: string) => setze({ titel: wert }),
    setText: (wert: string) => setze({ text: wert }),
    setGewaehlt: (id: number, wert: boolean) =>
      setze({
        abgewaehlt: wert ? eingabe.abgewaehlt.filter((x) => x !== id) : [...eingabe.abgewaehlt, id],
      }),
    /** `null`: kein Beitrag. */
    auftrag: (): BeitragAuftrag | null =>
      an && !fehler && vorschlag
        ? { titel, text, gruppen: gewaehlt.map(({ id, name }) => ({ id, name })) }
        : null,
    zuruecksetzen: () => setZustand(leer(dienstgruppeId)),
  };
}

export type AbfrageBeitragStand = ReturnType<typeof useAbfrageBeitrag>;
