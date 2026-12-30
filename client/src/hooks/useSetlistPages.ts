import { useEffect, useRef, useState } from 'react';
import type { SetlistPageOwner } from '@ui/lied/chordPdf';
import { ladeDokument } from '../services/fileDownload';
import { renderPdfToCanvases } from '@ui/teilen/pdfSeiten';
import { dokumentSeiten } from '../utils/dokumentSeiten';
import type { SongSettings } from '../utils/chartSettings';
import {
  composeStream,
  docPagesToKeep,
  type ChordPage,
  type StreamOwner,
} from '../utils/streamCompose';
import { useLatestRef } from './useLatestRef';
import { dunkleKopie } from '../utils/dunkelAnzeige';
import type { Heft } from '../utils/heft';

interface Args {
  /** Kombinierte ChordPro-PDF (alle Lieder) – Quelle der Akkord-Seiten. */
  chordPdfData: ArrayBuffer | null;
  /** Seiten-Besitzer der ChordPro-PDF (ein Eintrag je Akkord-Seite, in derselben Reihenfolge). */
  chordOwners: SetlistPageOwner[];
  /**
   * Ist die Akkord-PDF dunkel gesetzt (OS3)? Dann werden hochgeladene Dokumente für die Anzeige umgekehrt – als
   * Kopie, der Vorrat bleibt hell (zurück auf „Hell“ zeigt sofort wieder das Original).
   */
  chordDunkel?: boolean;
  /** Die Lieder, zu denen `chordPdfData` gehört, samt ihren Ablaufpunkten (`useHeftSeiten`). */
  heft: Heft;
  settings: Record<number, SongSettings>;
  /**
   * Ein gewähltes Dokument konnte nicht geladen werden (#251). Ohne diese Meldung fiel das Lied
   * STILL auf seine Akkorde zurück – der Nutzer hatte „Dokument anzeigen" gewählt und bekam ohne ein
   * Wort Akkorde.
   */
  onDocError?: (songTitles: string[]) => void;
}

/** Dokument-Seiten fürs dunkle Blatt (OS3): umgekehrte Kopien, je Original-Leinwand nur einmal gerechnet. */
function dunkleDokumente(
  vorrat: Map<number, HTMLCanvasElement[]>,
  kopien: WeakMap<HTMLCanvasElement, HTMLCanvasElement>,
): Map<number, HTMLCanvasElement[]> {
  return new Map(
    [...vorrat].map(([id, seiten]) => [
      id,
      seiten.map((c) => {
        let k = kopien.get(c);
        if (!k) kopien.set(c, (k = dunkleKopie(c)));
        return k;
      }),
    ]),
  );
}

/**
 * Baut den durchgehenden Setlist-Strom als EINE geordnete Seiten-Liste (Leinwände) + Besitzer.
 * Für jedes Lied steuert – je nach `viewSource` – entweder die ChordPro-Seite(n) ODER das gewählte
 * hochgeladene Dokument (PDF/Bild) bei. So lässt sich mit einer einzigen 2-up-Ansicht nahtlos über
 * den ganzen Ablauf wischen. Dokument-Seiten werden je Datei-ID zwischengespeichert, damit ein
 * Neuaufbau der Akkord-Seiten (z. B. beim Transponieren) sie nicht erneut laden muss.
 */
export function useSetlistPages({
  chordPdfData,
  chordOwners,
  chordDunkel = false,
  heft,
  settings,
  onDocError,
}: Args) {
  const [pages, setPages] = useState<HTMLCanvasElement[]>([]);
  const [owners, setOwners] = useState<StreamOwner[]>([]);
  // Einstellungs-Schnappschuss, mit dem die AKTUELL SICHTBAREN Seiten gebaut wurden. Anmerkungs-
  // Schlüssel (v. a. die Darstellungsart „Nur Text") müssen DARAN hängen, nicht an den Live-
  // Einstellungen – sonst wechseln die Notiz-Ebenen schon während des asynchronen Neuaufbaus
  // (Notizen „erscheinen vor dem Text", Stift schreibt in die falsche Ebene).
  const [publishedSettings, setPublishedSettings] = useState<Record<number, SongSettings>>({});
  // Dunkel oder hell – GEMEINSAM mit den Seiten veröffentlicht, damit Fläche und Filter der Anmerkungen nicht vor den
  // Seiten umspringen (der Neuaufbau läuft asynchron).
  const [dunkel, setDunkel] = useState(false);
  // Das Heft DIESER Seiten – ebenfalls gemeinsam veröffentlicht, sonst nennt eine alte Seite den Punkt des Nachbarlieds.
  const [publishedHeft, setPublishedHeft] = useState<Heft>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const docCache = useRef<Map<number, HTMLCanvasElement[]>>(new Map());
  // Die dunklen Kopien je Original-Leinwand – fällt ein Dokument aus dem Vorrat, fallen sie mit.
  const dunkleSeiten = useRef<WeakMap<HTMLCanvasElement, HTMLCanvasElement>>(new WeakMap());
  const firstDone = useRef(false);
  // Die Eingaben, die sich JEDES Render neu ergeben, über Refs lesen statt als Abhängigkeit führen
  // (Muster aus #193). Dadurch braucht der Effekt unten kein abgeschaltetes `exhaustive-deps` mehr.
  const liveRef = useLatestRef({ chordOwners, chordDunkel, heft, settings, onDocError });

  // Neu bauen, wenn sich die Akkord-PDF (Transponieren/Text/Reihenfolge) oder die Quellwahl
  // (Akkorde ↔ Dokument) je Lied ändert.
  const viewSig = heft.songs
    .map((s) => `${s.id}:${settings[s.id]?.viewSource ?? 'chords'}`)
    .join(',');

  useEffect(() => {
    let cancelled = false;
    if (!chordPdfData || liveRef.current.heft.songs.length === 0) {
      setPages([]);
      setOwners([]);
      setPublishedSettings({});
      setPublishedHeft(undefined);
      setLoading(false);
      return;
    }
    if (!firstDone.current) setLoading(true);
    setError(null);

    (async () => {
      // 1) Akkord-Seiten der kombinierten PDF rendern und je Lied gruppieren (Reihenfolge = localPage).
      const chordCanvases = await renderPdfToCanvases(chordPdfData.slice(0));
      if (cancelled) return;
      const chordBySong = new Map<number, ChordPage<HTMLCanvasElement>[]>();
      liveRef.current.chordOwners.forEach((o, i) => {
        const c = chordCanvases[i];
        if (!c) return;
        const list = chordBySong.get(o.songIdx) ?? [];
        list.push({
          canvas: c,
          versionKey: o.versionKey,
          localPage: o.localPage,
          ...(o.abbildung ? { abbildung: o.abbildung } : {}),
          ...(o.satz ? { satz: o.satz } : {}),
          ...(o.lage !== undefined ? { lage: o.lage } : {}),
        });
        chordBySong.set(o.songIdx, list);
      });

      // 2) Für Lieder mit gewähltem Dokument dessen Seiten rendern (je Datei-ID gecacht).
      const { heft: curHeft, settings: curSettings } = liveRef.current;
      const curSongs = curHeft.songs;
      // Vorrat auf die aktuell gewählten Dokumente eingrenzen (#251) – vorher wuchs er unbegrenzt:
      // jedes einmal angesehene Dokument blieb bis zum Neuladen der Seite im Speicher.
      const keep = docPagesToKeep(curSongs, curSettings);
      for (const fileId of [...docCache.current.keys()]) {
        if (!keep.has(fileId)) docCache.current.delete(fileId);
      }
      for (const song of curSongs) {
        const vs = curSettings[song.id]?.viewSource ?? 'chords';
        if (vs === 'chords') continue;
        const docMatch = song.documents.find((d) => d.fileId === vs);
        if (!docMatch || docCache.current.has(docMatch.fileId)) continue;
        try {
          const bytes = await ladeDokument(song.id, docMatch.fileId);
          const canvases = await dokumentSeiten(bytes, docMatch.type);
          if (cancelled) return;
          docCache.current.set(docMatch.fileId, canvases);
        } catch {
          // Fehlgeschlagen → das Lied fällt unten auf seine Akkorde zurück; gemeldet wird es dort.
        }
      }

      // 3) In Setlist-Reihenfolge zusammensetzen – reine Umformung, deshalb ausgelagert und
      // getestet (#251): Stimmt die Besitzer-Zuordnung nicht, landen Anmerkungen auf falschen Seiten.
      const {
        pages: nextPages,
        owners: nextOwners,
        fellBackToChords,
      } = composeStream({
        songs: curSongs,
        settings: curSettings,
        chordBySong,
        docPages: liveRef.current.chordDunkel
          ? dunkleDokumente(docCache.current, dunkleSeiten.current)
          : docCache.current,
      });

      // Ein gewähltes Dokument, das nicht geladen werden konnte, darf nicht STILL zu Akkorden werden.
      if (fellBackToChords.length > 0) {
        const titel = fellBackToChords.map((id) => curSongs.find((x) => x.id === id)?.title ?? '');
        liveRef.current.onDocError?.(titel.filter(Boolean));
      }

      if (cancelled) return;
      setPages(nextPages);
      setOwners(nextOwners);
      setDunkel(liveRef.current.chordDunkel);
      // Schnappschuss GEMEINSAM mit den Seiten veröffentlichen (siehe Kommentar am State).
      setPublishedSettings(curSettings);
      setPublishedHeft(curHeft);
      firstDone.current = true;
      setLoading(false);
    })().catch((e) => {
      if (!cancelled) {
        setError(e instanceof Error ? e.message : 'Ablauf konnte nicht vorbereitet werden.');
        setLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
    // `liveRef` ist stabil (useLatestRef); alles Instabile wird daraus gelesen → keine
    // abgeschaltete Prüfung mehr nötig. Die Kopplung ist bewusst: `chordPdfData` entsteht bei
    // JEDER Einstellungsänderung neu (ChordChart baut den Strom dann neu), deshalb genügt es als
    // Auslöser zusammen mit `viewSig`.
  }, [chordPdfData, viewSig, liveRef]);

  return { pages, owners, publishedSettings, heft: publishedHeft, dunkel, loading, error };
}
