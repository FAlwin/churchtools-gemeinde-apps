import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { ApiError } from '@ui/ct/fehler';
import { fehlerMeldung } from '@ui/ct/fehlerMeldung';
import { gemeindeZeitzone, heuteImKalender } from '@shared/ct/zeit';
import { textAus, type Block } from '@shared/protokolle/dokument';
import type { Sitzung } from '@shared/protokolle/sitzungen';
import {
  istVertagbar,
  punktInhalt,
  punktVertagen,
  punktZurueckholen,
  vertagId,
  vertagtBloecke,
  vertagtePunkte,
} from '@shared/protokolle/vertagen';
import {
  beanspruchen,
  einfuegeStelle,
  imProtokoll,
  offeneFuer,
  schonImDokument,
  vertagtVon,
  vorschlagBloecke,
  zumEinfuegen,
  type Vorschlag,
  type Vorschlagend,
} from '@shared/protokolle/vorschlaege';
import type { MitarbeitOrt } from './aufgabenSchreiben';
import type { EditorGriff } from './DokumentEditor';
import { protokollLesen } from './schreiben';
import type { Lage, SchreibSteuerung } from './schreibSteuerung';
import { vertagtSchreiben, vorschlagSchreiben } from './vorschlaegeSchreiben';

/** Was beim Einfügen geschah. */
interface Eingefuegt {
  neu: number;
  vorVerschiedenes: boolean;
  /** Titel der vertagten Punkte, die ohne Notizen kamen – die gibt es nicht mehr. */
  ohneNotizen: string[];
  /** Vorschläge, deren Notizen sich nicht lesen ließen; sie sind noch nicht im Protokoll. */
  fehlt: Vorschlag[];
}

/** Was beim Vertagen oder Zurückholen herauskam: `ok` nur, wenn wirklich etwas geschrieben wurde. */
export interface VertagErgebnis {
  ok: boolean;
  fehler: string | null;
}

const titelListe = (titel: readonly string[]) => titel.map((t) => `„${t}“`).join(', ');
const keineNotizen = (titel: readonly string[]) =>
  `Die Notizen zu ${titelListe(titel)} gibt es nicht mehr.`;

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
  modul,
  kategorie,
  gruppe,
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
  modul: number;
  /** Kategorie „Protokolle“ der Gruppe – dort stehen die früheren Protokolle. */
  kategorie: number;
  gruppe: number;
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

  // Ein Vorschlag nach dem Schreiben in beide Listen (ein neuer – ein vertagter Punkt – kommt dazu).
  const vorschlagNeu = useCallback(
    (v: Vorschlag) => {
      setVorschlaege((l) =>
        l.some((x) => x.id === v.id) ? l.map((x) => (x.id === v.id ? v : x)) : [...l, v],
      );
      onVorschlag?.(v);
    },
    [onVorschlag],
  );

  // Nach dem Lesen der Quelle darf nur noch eingefügt werden, wenn dieses Fenster noch da ist.
  const da = useRef(true);
  useEffect(() => {
    da.current = true;
    return () => {
      da.current = false;
    };
  }, []);
  // Ein Einfügen nach dem anderen – sonst sähe das zweite den noch ungespeicherten Block und vermerkte ihn zu früh.
  const reihe = useRef<Promise<unknown>>(Promise.resolve());

  const einfuegen = useCallback(
    async (liste: readonly Vorschlag[]): Promise<Eingefuegt> => {
      const nichts: Eingefuegt = { neu: 0, vorVerschiedenes: false, ohneNotizen: [], fehlt: [] };
      const g = editor.current;
      const st = steuerung.current;
      if (!g || !st || !mOrt || !liste.length) return nichts;

      // Vertagte Punkte bringen ihre Notizen mit: jede Quelle einmal frisch lesen.
      const gelesen = new Map<string, ReturnType<typeof protokollLesen>>();
      const quellen = new Map<string, Block[] | null>();
      const fehlt: Vorschlag[] = [];
      for (const v of liste) {
        const x = vertagtVon(v);
        if (!x || schonImDokument(g.dokument(), v)) continue;
        let lesen = gelesen.get(x.sitzung);
        if (!lesen) {
          lesen = protokollLesen({ modul, kategorie, sitzung: x.sitzung });
          gelesen.set(x.sitzung, lesen);
        }
        try {
          const q = await lesen;
          // Kopf da, Text unvollständig: nicht „gibt es nicht mehr“ – später noch einmal.
          if (q.kopf && !q.dokument) fehlt.push(v);
          else quellen.set(v.id, q.kopf ? punktInhalt(q.dokument!, x.punkt) : null);
        } catch {
          fehlt.push(v);
        }
      }

      const darfNoch = () =>
        da.current &&
        editor.current === g &&
        steuerung.current === st &&
        (st.zustand.lage === 'frei' || st.zustand.lage === 'schreibe');
      const abbrechen = () => {
        eingefuegt.current = false;
        return nichts;
      };
      if (!darfNoch()) return abbrechen();
      // Ein vertagter Punkt steht überall im Angebot: erst beanspruchen – wer ihn nicht bekommt, fügt ihn nicht ein.
      let vergeben: Error | null = null;
      const rein: Vorschlag[] = [];
      for (const v of liste) {
        if (fehlt.includes(v)) continue;
        if (!vertagtVon(v) || schonImDokument(g.dokument(), v)) {
          rein.push(v);
          continue;
        }
        try {
          vorschlagNeu(
            await vorschlagSchreiben(mOrt, v.id, (x) =>
              beanspruchen(x, v, sitzung, protokoll, ichV, new Date().toISOString()),
            ),
          );
          rein.push(v);
        } catch (e) {
          vergeben = e instanceof Error ? e : new Error(String(e));
        }
      }
      // Erst jetzt prüfen, ob noch geschrieben werden darf – bis zum letzten Einfügen ohne Pause.
      if (!darfNoch()) return abbrechen();
      let neu = 0;
      const ohneNotizen: string[] = [];
      const vorVerschiedenes = einfuegeStelle(g.dokument()) !== null;
      for (const v of rein) {
        if (schonImDokument(g.dokument(), v)) continue;
        const vertagt = !!vertagtVon(v);
        if (vertagt && !quellen.has(v.id)) continue;
        const quelle = quellen.get(v.id) ?? null;
        g.einfuegen(
          vertagt ? vertagtBloecke(v, quelle) : vorschlagBloecke(v),
          einfuegeStelle(g.dokument()),
        );
        neu++;
        if (vertagt && !quelle) ohneNotizen.push(v.titel);
      }
      if (neu) st.geaendert();
      // Auch ohne Neues: Steht der Punkt schon drin, aber noch nicht gespeichert, wird erst gespeichert.
      if (!(await st.jetzt()))
        // 409: `fehlerMeldung` zeigt diesen Text statt „ChurchTools antwortet gerade nicht“.
        throw new ApiError(
          409,
          'Das Protokoll ist noch nicht gespeichert – der Vorschlag steht schon drin und wird beim nächsten Öffnen vermerkt.',
        );
      for (const v of rein)
        if (schonImDokument(g.dokument(), v))
          vorschlagNeu(
            await vorschlagSchreiben(mOrt, v.id, (x) =>
              imProtokoll(x, protokoll, ichV, new Date().toISOString()),
            ),
          );
      // Die übrigen sind drin und vermerkt – jetzt erst melden, was nicht zu bekommen war.
      if (vergeben) throw vergeben;
      return { neu, vorVerschiedenes, ohneNotizen, fehlt };
    },
    [mOrt, modul, kategorie, protokoll, sitzung, ichV, vorschlagNeu, editor, steuerung],
  );

  /**
   * **Vorschläge ins Protokoll** (S5-4): Punkte vor „Verschiedenes“ einfügen (was schon drinsteht – Block-ID
   * `vorschlag-…` – nicht noch einmal), **sofort speichern** und erst danach „im Protokoll“ vermerken. Scheitert das
   * Speichern, bleibt der Vorschlag, wie er war: Beim nächsten Öffnen wird er erkannt und nur noch vermerkt. Ein vertagter
   * Punkt kommt mit seinen Notizen; lassen die sich nicht lesen, bleibt er draußen und wird später noch einmal versucht.
   */
  const insProtokoll = useCallback(
    (liste: readonly Vorschlag[]): Promise<Eingefuegt> => {
      const lauf = reihe.current.then(
        () => einfuegen(liste),
        () => einfuegen(liste),
      );
      reihe.current = lauf;
      return lauf.then((r) => {
        if (r.ohneNotizen.length) setVorschlagHinweis(keineNotizen(r.ohneNotizen));
        if (r.fehlt.length) {
          // Von selbst noch einmal kommt nur, was beim Öffnen eingefügt wird – sonst muss man wieder „Übernehmen“.
          const vonSelbst = r.fehlt.every(
            (v) => v.stand === 'angenommen' || (direkt && !vertagtVon(v)),
          );
          setVorschlagFehler(
            `Die Notizen zu ${titelListe(r.fehlt.map((v) => v.titel))} konnten nicht gelesen werden – der Punkt ist noch nicht im Protokoll. ${vonSelbst ? 'Beim nächsten Öffnen wird es noch einmal versucht.' : 'Bitte gleich noch einmal übernehmen.'}`,
          );
        }
        return r;
      });
    },
    [einfuegen, direkt],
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
            `${r.neu === 1 ? 'Ein Vorschlag wurde' : `${r.neu} Vorschläge wurden`} als Punkt ${r.vorVerschiedenes ? 'vor „Verschiedenes“' : 'am Ende'} eingefügt.${r.ohneNotizen.length ? ` ${keineNotizen(r.ohneNotizen)}` : ''}`,
          );
      },
      (e: unknown) => setVorschlagFehler(`Vorschläge: ${fehlerMeldung(e).text}`),
    );
  }, [bereit, lage, vorschlaege, sitzung, direkt, kommend, insProtokoll]);

  const versuchen = async (f: () => Promise<unknown>): Promise<string | null> => {
    setVorschlagFehler(null);
    try {
      await f();
      return null;
    } catch (e) {
      const { text } = fehlerMeldung(e);
      setVorschlagFehler(text);
      return text;
    }
  };
  const vorschlagTun = (f: () => Promise<unknown>) => async () => {
    await versuchen(f);
  };
  const zone = gemeindeZeitzone();
  // „Direkt eintragen“: Nur die vertagten brauchen eine Entscheidung, alles andere kommt von selbst.
  const offeneVorschlaege = offeneFuer(
    vorschlaege,
    sitzung,
    kommend,
    heuteImKalender(new Date(), zone),
    zone,
  ).filter((v) => !direkt || vertagtVon(v));

  /** Die Punkte dieses Protokolls, die vertagt sind: Block-ID der Überschrift → Vorschlag. */
  const vertagt = useMemo(() => vertagtePunkte(vorschlaege, protokoll), [vorschlaege, protokoll]);

  // Vorher muss gespeichert sein, was getippt ist. Ist nichts offen, entsteht dadurch weder Sperre noch Speichern.
  const gesichert = async () => {
    const st = steuerung.current;
    if (st && !(await st.jetzt()))
      throw new ApiError(
        409,
        'Das Protokoll ist noch nicht gespeichert – bitte gleich noch einmal versuchen.',
      );
  };

  /** **Punkte aufs nächste Mal** (Block-IDs der Überschriften); was nicht vertagbar ist, bleibt außen vor. */
  const vertage = async (blockIds: readonly string[]): Promise<VertagErgebnis> => {
    let n = 0;
    const fehler = await versuchen(async () => {
      const g = editor.current;
      if (!g || !mOrt) return;
      await gesichert();
      const dokument = g.dokument();
      for (const punkt of blockIds) {
        if (!istVertagbar(dokument, punkt)) continue;
        const titel = textAus(punktInhalt(dokument, punkt)![0].content);
        const am = new Date().toISOString();
        vorschlagNeu(
          await vertagtSchreiben(mOrt, vertagId(protokoll, punkt), (bisher) =>
            punktVertagen(bisher, {
              gruppe,
              sitzung: protokoll,
              sitzungTitel: sitzung.titel,
              beginn: sitzung.beginn,
              punkt,
              titel,
              vorschlaege,
              ich: ichV,
              am,
            }),
          ),
        );
        n++;
      }
    });
    return { ok: !fehler && n > 0, fehler };
  };

  /** **Zurückholen** – nur, solange der Punkt noch offen ist. */
  const holeZurueck = async (blockId: string): Promise<VertagErgebnis> => {
    let geschrieben = false;
    const fehler = await versuchen(async () => {
      const v = vertagt.get(blockId);
      if (!v || !mOrt) return;
      await gesichert();
      vorschlagNeu(
        await vorschlagSchreiben(mOrt, v.id, (x) =>
          punktZurueckholen(x, ichV, new Date().toISOString()),
        ),
      );
      geschrieben = true;
    });
    return { ok: geschrieben, fehler };
  };

  return {
    vertagt,
    vertage,
    holeZurueck,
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
