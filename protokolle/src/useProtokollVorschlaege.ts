import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { ApiError } from '@ui/ct/fehler';
import { fehlerMeldung } from '@ui/ct/fehlerMeldung';
import { gemeindeZeitzone, heuteImKalender } from '@shared/ct/zeit';
import type { Sitzung } from '@shared/protokolle/sitzungen';
import {
  einfuegeStelle,
  imProtokoll,
  offeneFuer,
  schonImDokument,
  vorschlagBloecke,
  zumEinfuegen,
  type Vorschlag,
  type Vorschlagend,
} from '@shared/protokolle/vorschlaege';
import type { MitarbeitOrt } from './aufgabenSchreiben';
import type { EditorGriff } from './DokumentEditor';
import type { Lage, SchreibSteuerung } from './schreibSteuerung';
import { vorschlagSchreiben } from './vorschlaegeSchreiben';

/**
 * **Vorschläge beim Schreiben eines Protokolls** (S5-4) – Liste, Einfügen ins Protokoll und was dabei gemeldet wird.
 * Herausgelöst aus `ProtokollSchreiben`; die Oberfläche (Kasten, Fenster) bleibt dort.
 */
export function useProtokollVorschlaege({
  bereit,
  lage,
  sitzung,
  kommend,
  direkt,
  mOrt,
  protokoll,
  ichV,
  editor,
  steuerung,
  onVorschlag,
}: {
  /** Das Protokoll ist zum Schreiben geladen. */
  bereit: boolean;
  lage: Lage | undefined;
  sitzung: Sitzung;
  kommend: readonly Sitzung[];
  direkt: boolean;
  mOrt: MitarbeitOrt | null;
  /** Kopf-ID dieses Protokolls. */
  protokoll: string;
  ichV: Vorschlagend;
  editor: RefObject<EditorGriff | null>;
  steuerung: RefObject<SchreibSteuerung | null>;
  onVorschlag?: (v: Vorschlag) => void;
}) {
  // Vorschläge der Gruppe (S5-4) – frisch gelesen beim Öffnen, mit den To-Dos in einem Lesen.
  const [vorschlaege, setVorschlaege] = useState<readonly Vorschlag[]>([]);
  const [vorschlagHinweis, setVorschlagHinweis] = useState<string | null>(null);
  const [vorschlagFehler, setVorschlagFehler] = useState<string | null>(null);
  const [ablehnenFuer, setAblehnenFuer] = useState<Vorschlag | null>(null);
  // Je Öffnen wird einmal eingefügt, was hinein soll – nicht bei jedem Neuzeichnen.
  const eingefuegt = useRef(false);

  // Beide gehören in die Abhängigkeiten des Öffnens – sie müssen dieselben bleiben, sonst lüde der Editor neu.
  const vorschlaegeNeu = useCallback(() => {
    eingefuegt.current = false;
  }, []);
  const vorschlaegeGelesen = useCallback(
    (liste: readonly Vorschlag[]) => setVorschlaege(liste),
    [],
  );

  // Ein Vorschlag nach dem Schreiben in beide Listen.
  const vorschlagNeu = useCallback(
    (v: Vorschlag) => {
      setVorschlaege((l) => l.map((x) => (x.id === v.id ? v : x)));
      onVorschlag?.(v);
    },
    [onVorschlag],
  );

  /**
   * **Vorschläge ins Protokoll** (S5-4): Punkte vor „Verschiedenes“ einfügen (was schon drinsteht – Block-ID
   * `vorschlag-…` – nicht noch einmal), **sofort speichern** und erst danach „im Protokoll“ vermerken. Scheitert das
   * Speichern, bleibt der Vorschlag, wie er war: Beim nächsten Öffnen wird er erkannt und nur noch vermerkt. Liefert, wie
   * viele neu hineinkamen und ob vor „Verschiedenes“.
   */
  const insProtokoll = useCallback(
    async (liste: readonly Vorschlag[]): Promise<{ neu: number; vorVerschiedenes: boolean }> => {
      const g = editor.current;
      const st = steuerung.current;
      if (!g || !st || !mOrt || !liste.length) return { neu: 0, vorVerschiedenes: false };
      const neu = liste.filter((v) => !schonImDokument(g.dokument(), v));
      const vorVerschiedenes = einfuegeStelle(g.dokument()) !== null;
      for (const v of neu) g.einfuegen(vorschlagBloecke(v), einfuegeStelle(g.dokument()));
      if (neu.length) {
        st.geaendert();
        if (!(await st.jetzt()))
          // 409: `fehlerMeldung` zeigt diesen Text statt „ChurchTools antwortet gerade nicht“.
          throw new ApiError(
            409,
            'Das Protokoll ist noch nicht gespeichert – der Vorschlag steht schon drin und wird beim nächsten Öffnen vermerkt.',
          );
      }
      for (const v of liste)
        vorschlagNeu(
          await vorschlagSchreiben(mOrt, v.id, (x) =>
            imProtokoll(x, protokoll, ichV, new Date().toISOString()),
          ),
        );
      return { neu: neu.length, vorVerschiedenes };
    },
    [mOrt, protokoll, ichV, vorschlagNeu, editor, steuerung],
  );

  // Beim Öffnen: angenommene Vorschläge dieser Sitzung – und bei „Direkt eintragen“ auch die offenen – einfügen. Nur,
  // wenn dieses Fenster schreiben darf (niemand sonst schreibt); einmal je Öffnen.
  useEffect(() => {
    if (!bereit || (lage !== 'frei' && lage !== 'schreibe')) return;
    if (eingefuegt.current) return;
    eingefuegt.current = true;
    const zone = gemeindeZeitzone();
    const liste = zumEinfuegen(
      vorschlaege,
      sitzung,
      direkt,
      kommend,
      heuteImKalender(new Date(), zone),
      zone,
    );
    if (!liste.length) return;
    insProtokoll(liste).then(
      (r) => {
        if (r.neu)
          setVorschlagHinweis(
            `${r.neu === 1 ? 'Ein Vorschlag wurde' : `${r.neu} Vorschläge wurden`} als Punkt ${r.vorVerschiedenes ? 'vor „Verschiedenes“' : 'am Ende'} eingefügt.`,
          );
      },
      (e: unknown) => setVorschlagFehler(`Vorschläge: ${fehlerMeldung(e).text}`),
    );
  }, [bereit, lage, vorschlaege, sitzung, direkt, kommend, insProtokoll]);

  const vorschlagTun = (f: () => Promise<unknown>) => async () => {
    setVorschlagFehler(null);
    try {
      await f();
    } catch (e) {
      setVorschlagFehler(fehlerMeldung(e).text);
    }
  };
  const zone = gemeindeZeitzone();
  const offeneVorschlaege = direkt
    ? []
    : offeneFuer(vorschlaege, sitzung, kommend, heuteImKalender(new Date(), zone), zone);

  return {
    vorschlaege,
    vorschlaegeNeu,
    vorschlaegeGelesen,
    vorschlagNeu,
    insProtokoll,
    vorschlagTun,
    offeneVorschlaege,
    vorschlagHinweis,
    vorschlagFehler,
    ablehnenFuer,
    setAblehnenFuer,
  };
}
