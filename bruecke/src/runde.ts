/**
 * **Eine Runde der Brücke: ChurchTools → ProPresenter** (A17-2c-1). Jede Minute und auf einen Auftrag hin:
 *
 * 1. Den Termin bestimmen (`terminKandidaten`/`terminSuchen`, Termine alle 10 Minuten neu), Ablauf und Live-Stand lesen.
 * 2. Die Ablage lesen – **ein** Aufruf für Lebenszeichen, Merkliste und Auftrag.
 * 3. Unsere Playlist lesen (UUID aus der Merkliste) oder anlegen (`playlistName`, einmal festgelegt, nie umbenannt).
 * 4. Soll-Liste bilden, zusammenführen, und nur schreiben, wenn `abgleichPause` nichts dagegen hat (oder der Knopf gedrückt
 *    wurde). Nach dem Schreiben **nachlesen**, die Merkliste neu setzen und in der Ablage festhalten; lief etwas, reparieren.
 * 5. Den Auftrag erst **nach dem Lesen der Playlist** quittieren – bei einem Schreiben erst nach dem Nachlesen.
 * 6. Das Lebenszeichen schreiben, wenn sich etwas geändert hat, sonst alle 2 Minuten – in der Uhr von ChurchTools.
 *
 * **Die Merkliste in der Hand ist maßgeblich.** Hat ProPresenter geschrieben (neue UUIDs!), die Ablage aber nicht, gilt die
 * neue Merkliste weiter; vor dem nächsten Schreiben nach ProPresenter muss sie in der Ablage stehen. Sonst hielte die nächste
 * Runde mit der alten Merkliste alles für fremd und verdoppelte die Playlist. **Über einen Neustart hinweg** trägt das der
 * Spiegel `merkliste.json` (A17-6a, `shared/propresenter/spiegel.ts`): vor dem Schreiben nach ProPresenter steht darin die
 * Sendung, nach dem Nachlesen die neue Merkliste – beides vor der Ablage. Beim Laden der Merkliste eines Termins entscheidet
 * `merkZuordnen`, welche Liste gilt; passt keine, schreibt die Brücke nicht. Dasselbe nach einem Schreiben, bei dem offen
 * bleibt, ob ProPresenter es übernommen hat (keine Antwort, Nachlesen passt nicht): Die Merkliste wird neu geladen.
 *
 * **Für das Mitschalten** (A17-2c-2, `mitschalten.ts`) gibt die Runde Termin, Merkliste und eine **Sperre** heraus: Vor dem
 * eigenen Schreiben nach ProPresenter bis 3 Sekunden danach (auch nach einem Fehler) zählen Meldungen aus ProPresenter nicht
 * – sonst schaltete die eigene Rückkopplung (neue UUIDs, Reparatur) die Live-Ansicht.
 */
import type { AltAnfragePort } from '@shared/ct/altSchnittstelle';
import { liveLesen as ctLiveLesen } from '@shared/ct/liveAgenda';
import type { Wert } from '@shared/ct/modulDaten';
import type { CtAgenda, CtEvent } from '@shared/ct/typen';
import { heuteImKalender, tagAusIso } from '@shared/ct/zeit';
import { abgleichPause, type PauseGrund } from '@shared/propresenter/abgleich';
import {
  auftragOffen,
  auftragVon,
  MERK_ART,
  merkText,
  merkVon,
  RECHNER_ART,
  rechnerListe,
  rechnerText,
  type Merkliste,
  type Quittung,
  type Rechner,
} from '@shared/propresenter/ablage';
import { benoetigteLieder, liedKatalog, sollListe } from '@shared/propresenter/soll';
import {
  merkZuordnen,
  nichtZuzuordnen,
  type Sendung,
  type Spiegel,
} from '@shared/propresenter/spiegel';
import {
  playlistName,
  TERMIN_NACHLAUF_MS,
  terminKandidaten,
  terminSuchen,
  hatAblauf,
  terminZeitraum,
} from '@shared/propresenter/termin';
import type { PpArrangement } from '@shared/propresenter/typen';
import { zusammenfuehren, type NeuerEintrag } from '@shared/propresenter/zusammenfuehren';
import type { AblageZugang } from './ablage';
import { PpFehler, type PpVerbindung } from './pp';
import {
  arrangementsLesen,
  bibliothekenLesen,
  folieLesen,
  liveLesen as ppLiveLesen,
  playlistAnlegen,
  playlistLesen,
  playlistSchreiben,
  reparieren,
  versionLesen,
} from './ppPlaylist';
import { stoerungen } from './stoerungen';

/** Termine werden so oft neu gelesen (ms). */
export const TERMINE_MS = 10 * 60_000;
/** So lange gilt für die Bühne „kein Termin“ aus der letzten Suche (ms) – die Runde sucht jede Minute neu. */
export const OHNE_TERMIN_MS = 90_000;
/** So lange gelten Lieder-Katalog und Arrangements aus ProPresenter (ms). */
export const KATALOG_MS = 5 * 60_000;
/** Spätestens so oft schreibt die Brücke ihr Lebenszeichen, auch ohne Änderung (ms). */
export const LEBENSZEICHEN_MS = 2 * 60_000;
/** Sperre fürs Mitschalten ab dem Beginn des eigenen Schreibens nach ProPresenter (ms) … */
export const SPERRE_VOR_MS = 10_000;
/** … und nach seinem Ende (die letzten Meldungen des Stroms abwarten, wie im Prototyp). */
export const SPERRE_NACH_MS = 3_000;
/** Eine UUID von ProPresenter ist so lang – für die Probe, ob die Merkliste nach dem Schreiben in einen Wert passt. */
const UUID_LAENGE = 36;

export interface RundeUmgebung {
  ct: {
    daten<T>(pfad: string): Promise<T>;
    /** Jetzt nach der Uhr von ChurchTools (ms). */
    ctJetzt(): number;
  };
  alt: AltAnfragePort;
  ablage: AblageZugang;
  /** Der Spiegel der Merkliste im Ordner der Brücke (A17-6a). `schreiben` wirft, wenn es nicht geht. */
  spiegel: { lesen(): Spiegel | null; schreiben(s: Spiegel): void };
  pp: PpVerbindung['anfrage'];
  kennung: string;
  /** Name aus der Einstellungsdatei – hat Vorrang vor dem Namen aus ProPresenter (Alwin 11.12.2026); `null`: keiner eingetragen. */
  name: string | null;
  /** Name des Rechners im Betriebssystem – gilt, wenn weder die Datei noch ProPresenter einen nennt. */
  rechner: string;
  version: string;
  zeitzone: () => string;
  log: (text: string) => void;
}

export interface MitschaltBasis {
  termin: CtEvent | null;
  merk: Merkliste | null;
  sperreBis: number;
}

export interface TerminHinweis {
  name: string;
  beginn: string;
}

/** Warum die letzte Suche keinen Termin ergab. */
export interface OhneTermin {
  /** Der nächste Termin, der noch nicht vorbei ist – `null`: im Zeitraum keiner gefunden. */
  naechster: (TerminHinweis & { keinRecht: boolean }) | null;
  /** `naechster` ist `null`, weil alle geprüften Termine abgesagt oder vorbei sind – nicht, weil es keine gibt. */
  nurErledigte: boolean;
  /** Ein weiterer Termin, dessen Ablauf das Konto nicht sehen darf. */
  gesperrt: TerminHinweis | null;
}

/** Was die Einrichtungsseite von der Runde zeigt. */
export interface RundeStand {
  /** Anzeigename: Datei, sonst ProPresenter, sonst Rechnername. */
  name: string;
  /** ProPresenter-Version aus `/version` – `null`: noch nicht gelesen. */
  pp: string | null;
  termin: { id: number; name: string; beginn: string; playlist: string | null } | null;
  /** Gesetzt, wenn die letzte Suche gelungen ist und keinen Termin ergab. */
  ohneTermin: OhneTermin | null;
  abgleich: Rechner['abgleich'];
  ablageFehlt: boolean;
  pause: PauseGrund[];
  offen: number;
}

interface Gewaehlt {
  e: CtEvent;
  /** Alle Termine aus dem Zeitraum – für den Playlist-Namen (alle Termine des Tages mit Ablauf). */
  alle: CtEvent[];
  geholt: number;
}

const meldung = (f: unknown): string => (f instanceof Error ? f.message : String(f));
const istNichtGefunden = (f: unknown): boolean =>
  typeof f === 'object' && f !== null && (f as { status?: unknown }).status === 404;
/** 403 kommt aus `ct.daten` nur, wenn ChurchTools selbst „verboten“ sagt – ein 403 von dazwischen wird dort 502. */
const istKeinRecht = (f: unknown): boolean =>
  typeof f === 'object' && f !== null && (f as { status?: unknown }).status === 403;

export function bruecke(u: RundeUmgebung) {
  let gewaehlt: Gewaehlt | null = null;
  let katalog: { karte: Map<string, string>; zeit: number } | null = null;
  const arrangements = new Map<string, { liste: PpArrangement[] | undefined; zeit: number }>();
  let merk: Merkliste | null = null;
  /** Steht `merk` so in der Ablage? */
  let merkGespeichert = true;
  let quittung: Quittung | null = null;
  let quittungGelesen = false;
  let abgleich: Rechner['abgleich'] = null;
  let pause: PauseGrund[] = [];
  let offen: string[] = [];
  let ppName: string | null = null;
  let ppVersion: string | null = null;
  let playlist: string | null = null;
  let geschrieben: { zeichen: string; zeit: number } | null = null;
  let letzterHinweis = '';
  const stoerung = stoerungen(u.log);
  let ohneTermin: OhneTermin | null = null;
  /** Wann zuletzt nach einem Termin gesucht wurde – „keiner“ gilt für die Bühne bis zur nächsten Runde. */
  let gesuchtUm = -Infinity;
  /** Die laufende Suche – Runde und Bühne (A17-6g) teilen sie. */
  let suche: Promise<Gewaehlt | null> | null = null;
  let laeuft = false;
  /** Fand die letzte Runde die Ablage nicht (für die Einrichtungsseite)? */
  let ablageFehlt = false;
  /** Bis wann Meldungen aus ProPresenter nicht mitschalten (Uhr von ChurchTools, ms). */
  let sperreBis = 0;

  async function ablauf(id: number): Promise<CtAgenda | null> {
    try {
      return await u.ct.daten<CtAgenda>(`/events/${id}/agenda`);
    } catch (f) {
      if (istNichtGefunden(f)) return null;
      throw f;
    }
  }

  /** Termine, deren Ablauf das Konto nicht sehen darf – je einmal gemeldet. */
  const ohneRecht = new Set<number>();

  /**
   * Der Ablauf eines anderen Termins beim Wählen und Benennen. Darf das Konto ihn nicht sehen (anderer Kalender ohne
   * „Abläufe sehen“), zählt er wie „kein Ablauf“ – sonst legte EIN fremder Termin die ganze Brücke still (2d, 11.12.2026).
   */
  async function ablaufFalls(e: CtEvent, gesperrt?: Set<number>): Promise<CtAgenda | null> {
    try {
      return await ablauf(e.id);
    } catch (f) {
      if (!istKeinRecht(f)) throw f;
      gesperrt?.add(e.id);
      if (!ohneRecht.has(e.id)) {
        ohneRecht.add(e.id);
        u.log(
          `Termin ${e.name} (ID ${e.id}) übergangen: Seinen Ablauf darf dieses Konto nicht sehen (Recht „Abläufe sehen“ für seinen Kalender).`,
        );
      }
      return null;
    }
  }

  function grundOhneTermin(
    kandidaten: readonly CtEvent[],
    gesperrt: ReadonlySet<number>,
    jetzt: number,
  ): OhneTermin {
    const hinweis = (t: CtEvent): TerminHinweis => ({ name: t.name, beginn: t.startDate });
    // Ein abgesagter oder beendeter Termin bekommt keinen Ablauf mehr – ihn zu nennen führte in die Irre.
    const offene = kandidaten.filter(
      (t) => Date.parse(t.endDate) > jetzt && (t as { isCanceled?: unknown }).isCanceled !== true,
    );
    const n = offene[0] ?? null;
    const g = offene.find((t) => t !== n && gesperrt.has(t.id)) ?? null;
    return {
      naechster: n && { ...hinweis(n), keinRecht: gesperrt.has(n.id) },
      nurErledigte: !n && kandidaten.length > 0,
      gesperrt: g && hinweis(g),
    };
  }

  /** Der Termin der Brücke – Termine alle 10 Minuten neu, und sobald der gewählte samt Nachlauf vorbei ist. */
  async function termin(jetzt: number): Promise<Gewaehlt | null> {
    if (
      gewaehlt &&
      jetzt - gewaehlt.geholt < TERMINE_MS &&
      Date.parse(gewaehlt.e.endDate) > jetzt - TERMIN_NACHLAUF_MS
    ) {
      return gewaehlt;
    }
    suche ??= terminNeu(jetzt).finally(() => (suche = null));
    return suche;
  }

  async function terminNeu(jetzt: number): Promise<Gewaehlt | null> {
    const { von, bis } = terminZeitraum(heuteImKalender(new Date(jetzt), u.zeitzone()));
    const alle = (await u.ct.daten<CtEvent[]>(`/events?from=${von}&to=${bis}`)) ?? [];
    const kandidaten = terminKandidaten(alle, jetzt);
    /** Je Suche frisch – `ohneRecht` merkt sich nur, was schon gemeldet ist, und wird nie geleert. */
    const gesperrt = new Set<number>();
    const e =
      (
        await terminSuchen(
          kandidaten,
          (k) => ablaufFalls(k, gesperrt),
          async (k, agendaId) => {
            const s = await ctLiveLesen(u.alt, k.id, agendaId);
            return s.ok ? s.stand.stelle : null;
          },
        )
      )?.termin ?? null;
    if (e && e.id !== gewaehlt?.e.id) u.log(`Termin: ${e.name} (ID ${e.id})`);
    if (!e && gewaehlt) u.log('Kein Termin mit Ablauf gefunden');
    ohneTermin = e ? null : grundOhneTermin(kandidaten, gesperrt, jetzt);
    gewaehlt = e ? { e, alle, geholt: jetzt } : null;
    gesuchtUm = jetzt;
    return gewaehlt;
  }

  /** Der Name einer neuen Playlist: alle Termine desselben Tages mit Ablauf zählen (Bauplan, Vormerkung 2). */
  async function neuerName(g: Gewaehlt): Promise<string> {
    const zone = u.zeitzone();
    const tag = tagAusIso(g.e.startDate, zone);
    const mitAblauf: CtEvent[] = [g.e];
    for (const t of g.alle) {
      if (t.id === g.e.id || tagAusIso(t.startDate, zone) !== tag) continue;
      if (hatAblauf(await ablaufFalls(t))) mitAblauf.push(t);
    }
    return playlistName(g.e, mitAblauf, zone);
  }

  async function soll(items: CtAgenda['items'], jetzt: number) {
    if (!katalog || jetzt - katalog.zeit >= KATALOG_MS) {
      katalog = { karte: liedKatalog(await bibliothekenLesen(u.pp)), zeit: jetzt };
    }
    for (const uuid of benoetigteLieder(items, katalog.karte)) {
      const da = arrangements.get(uuid);
      if (da && jetzt - da.zeit < KATALOG_MS) continue;
      arrangements.set(uuid, { liste: await arrangementsLesen(u.pp, uuid), zeit: jetzt });
    }
    return sollListe(items, katalog.karte, (uuid) => arrangements.get(uuid)?.liste);
  }

  /** Die Merkliste in der Ablage festhalten (nachgelesen). Liefert die frischen Werte. */
  async function merkSpeichern(
    o: { modul: number; kategorie: number },
    werte: Wert[],
    m: Merkliste,
  ): Promise<Wert[]> {
    const text = merkText(m);
    if (text === null) throw new Error('Die Merkliste passt nicht in einen Wert der Ablage.');
    const nach = await u.ablage.schreiben(
      o,
      MERK_ART.art,
      werte,
      (w) => merkVon(w, m.terminId, u.kennung)?.wert ?? null,
      text,
    );
    if (merk === m) merkGespeichert = true;
    return nach;
  }

  /** Den Spiegel auf die Merkliste in der Hand setzen (dazu die Sendung, falls gerade geschickt wird). Wirft bei Fehler. */
  function spiegeln(sendung: Sendung | null = null): void {
    u.spiegel.schreiben({ merk, sendung });
  }

  /** Wird die Merkliste nach diesem Schreiben noch in einen Wert passen? Sonst gar nicht erst nach ProPresenter schreiben. */
  function passtNachSchreiben(m: Merkliste, neu: readonly NeuerEintrag[]): boolean {
    const probe = neu.map((n) => ({
      uuid: 'x'.repeat(UUID_LAENGE),
      key: n.key,
      gesendet: n.gesendet,
    }));
    return merkText({ ...m, eintraege: probe }) !== null;
  }

  async function lebenszeichen(
    o: { modul: number; kategorie: number },
    werte: Wert[],
    jetzt: number,
  ): Promise<boolean> {
    const r: Rechner = {
      kennung: u.kennung,
      name: u.name ?? ppName ?? u.rechner,
      zeit: jetzt,
      version: { bruecke: u.version, pp: ppVersion },
      termin: gewaehlt ? { id: gewaehlt.e.id, playlist } : null,
      abgleich,
      pause,
      offen,
      quittung,
    };
    // Verglichen wird ohne die Zeiten, die sich jede Runde ändern – sonst schriebe die Brücke jede Minute.
    const zeichen = JSON.stringify({
      ...r,
      zeit: 0,
      abgleich: abgleich && { ok: abgleich.ok, text: abgleich.text },
    });
    if (geschrieben?.zeichen === zeichen && jetzt - geschrieben.zeit < LEBENSZEICHEN_MS)
      return false;
    await u.ablage.schreiben(
      o,
      RECHNER_ART.art,
      werte,
      (w) => rechnerListe(w).find((x) => x.rechner.kennung === u.kennung)?.wert ?? null,
      rechnerText(r),
    );
    geschrieben = { zeichen, zeit: jetzt };
    return true;
  }

  /** Eine Runde – nie zwei zugleich, auch nicht während des Lebenszeichens (sonst legten zwei Runden je eines an). */
  async function runde(): Promise<void> {
    if (laeuft) return;
    laeuft = true;
    try {
      await rundeOhneSperre();
    } finally {
      laeuft = false;
    }
  }

  async function rundeOhneSperre(): Promise<void> {
    const jetzt = u.ct.ctJetzt();
    let ort: { modul: number; kategorie: number } | null = null;
    let werte: Wert[] | null = null;
    let auftrag: { id: string } | null = null;
    try {
      ort = await u.ablage.finden();
      ablageFehlt = !ort;
      if (!ort) {
        stoerung.melden(
          'abgleich',
          'Die Ablage „Dienstplaner: ProPresenter“ fehlt in ChurchTools (oder ist nicht sichtbar) – die Brücke wartet.',
        );
        return;
      }
      werte = await u.ablage.lesen(ort);
      if (!quittungGelesen) {
        // Nach einem Neustart: Worauf hat die Brücke zuletzt geantwortet? Sonst führte sie den letzten Auftrag noch einmal aus.
        quittung =
          rechnerListe(werte).find((x) => x.rechner.kennung === u.kennung)?.rechner.quittung ??
          null;
        quittungGelesen = true;
      }
      const v = await versionLesen(u.pp).catch(() => null);
      if (v) ({ name: ppName, pp: ppVersion } = v);

      const g = await termin(jetzt);
      if (!g) {
        pause = [];
        offen = [];
        playlist = null;
        abgleich = { zeit: jetzt, ok: true }; // kein Termin ist kein Fehler – das Lebenszeichen schreibt `finally`
        stoerung.behoben('abgleich', 'Abgleich geht wieder');
        return;
      }
      const a = await ablauf(g.e.id);
      if (!a || !hatAblauf(a) || a.id === undefined) {
        gewaehlt = null; // beim nächsten Mal neu wählen
        throw new Error('Der Ablauf des Termins ist nicht (mehr) zu lesen.');
      }
      const live = await ctLiveLesen(u.alt, g.e.id, a.id);
      if (!live.ok) throw new Error(`Live-Stand nicht lesbar (${live.grund}).`);

      const a2 = auftragVon(werte, g.e.id)?.auftrag ?? null;
      auftrag = a2 && auftragOffen(a2, { quittung }) ? a2 : null;
      if (auftrag) u.log(`Auftrag „In ProPresenter aktualisieren“ (${auftrag.id})`);

      let stand: Awaited<ReturnType<typeof playlistLesen>> = null;
      let gelesen = false;
      if (!merk || merk.terminId !== g.e.id) {
        // Laden (Neustart, anderer Termin): Spiegel und Ablage gegen die Playlist in ProPresenter halten (A17-6a).
        merk = null;
        merkGespeichert = true;
        const ausAblage = merkVon(werte, g.e.id, u.kennung)?.merk ?? null;
        const sp = u.spiegel.lesen();
        const ausSpiegel =
          sp?.merk?.terminId === g.e.id && sp.merk.kennung === u.kennung ? sp.merk : null;
        const sendung =
          sp?.sendung?.terminId === g.e.id && sp.sendung.kennung === u.kennung ? sp.sendung : null;
        const basis = ausSpiegel ?? ausAblage;
        if (basis) {
          stand = await playlistLesen(u.pp, basis.playlist);
          gelesen = true;
          if (!stand) merk = basis;
          else {
            const z = merkZuordnen(
              stand.items,
              basis.playlist,
              [
                ...(ausSpiegel ? [{ merk: ausSpiegel, quelle: 'spiegel' as const }] : []),
                ...(ausAblage ? [{ merk: ausAblage, quelle: 'ablage' as const }] : []),
              ],
              sendung,
            );
            if (!z) throw new Error(nichtZuzuordnen(stand.name));
            merk = z.merk;
            if (z.quelle !== 'ablage') {
              u.log(
                z.quelle === 'sendung'
                  ? 'Merkliste nach einem Neustart aus der letzten Sendung zugeordnet'
                  : 'Merkliste nach einem Neustart aus merkliste.json übernommen',
              );
            }
            merkGespeichert = !!ausAblage && merkText(ausAblage) === merkText(merk);
            if (sendung || z.quelle !== 'spiegel') spiegeln();
          }
        }
      }
      if (merk && !merkGespeichert) {
        // Erst festhalten, was ProPresenter zuletzt vergeben hat – vorher wird nicht geschrieben.
        werte = await merkSpeichern(ort, werte, merk);
      }

      if (merk && !gelesen) stand = await playlistLesen(u.pp, merk.playlist);
      if (!merk || !stand) {
        if (merk) u.log('Die Playlist gibt es in ProPresenter nicht mehr – lege sie neu an');
        const name = await neuerName(g);
        const uuid = await playlistAnlegen(u.pp, name);
        u.log(`Playlist „${name}“ in ProPresenter angelegt`);
        merk = { terminId: g.e.id, kennung: u.kennung, playlist: uuid, eintraege: [] };
        merkGespeichert = false;
        spiegeln(); // vor der Ablage – sonst legte ein Neustart genau hier eine zweite Playlist an
        werte = await merkSpeichern(ort, werte, merk);
        stand = { name, items: [] };
      }
      playlist = stand.name;

      const { neu, aenderungen } = zusammenfuehren(
        stand.items,
        merk.eintraege,
        await soll(a.items, jetzt),
      );
      const ppLive = await ppLiveLesen(u.pp);
      const lage = {
        ctStelle: live.stand.stelle,
        items: a.items,
        terminId: g.e.id,
        playlistLive: ppLive.playlist === merk.playlist,
        playlistLeer: stand.items.length === 0,
      };
      pause = abgleichPause({ ...lage, knopf: false });
      const gruende = abgleichPause({ ...lage, knopf: !!auftrag });

      if (aenderungen.length && gruende.length) {
        offen = aenderungen;
        const zeichen = aenderungen.join('|');
        if (zeichen !== letzterHinweis) {
          letzterHinweis = zeichen;
          u.log(`Ablauf geändert – pausiert (${gruende.join(', ')}): ${aenderungen.join(' · ')}`);
        }
      } else if (aenderungen.length) {
        if (!passtNachSchreiben(merk, neu)) {
          throw new Error('Die Playlist wäre zu lang für die Merkliste – nicht geschrieben.');
        }
        const folie = lage.playlistLive ? await folieLesen(u.pp) : null;
        const liveKey = lage.playlistLive
          ? (merk.eintraege.find((m) => m.uuid === ppLive.item)?.key ?? null)
          : null;
        // Erst in den Spiegel, was geschickt wird – geht das nicht, wird nicht geschrieben (A17-6a).
        spiegeln({
          terminId: merk.terminId,
          kennung: merk.kennung,
          playlist: merk.playlist,
          eintraege: neu.map((n) => ({ key: n.key, gesendet: n.gesendet })),
        });
        sperreBis = u.ct.ctJetzt() + SPERRE_VOR_MS;
        try {
          let r: Awaited<ReturnType<typeof playlistSchreiben>>;
          try {
            r = await playlistSchreiben(u.pp, merk.playlist, neu);
          } catch (f) {
            // ProPresenter hat abgelehnt (4xx): Das `PUT` gilt ganz oder gar nicht (§8), also kam nichts an – die Sendung aus
            // dem Spiegel nehmen. Sonst hielte ein Neustart Einträge des Operators in einer leeren Playlist für unzuordenbar.
            if (f instanceof PpFehler && f.status !== null && f.status >= 400 && f.status < 500) {
              try {
                spiegeln();
              } catch {
                // bleibt die Sendung stehen – dann meldet ein Neustart schlimmstenfalls „nicht zuzuordnen“, verdoppelt nichts
              }
            } else {
              // Sonst ist offen, ob ProPresenter geschrieben hat (keine Antwort, Nachlesen passt nicht). Die alte Merkliste
              // hielte dann alles für fremd, und die nächste Runde schriebe doppelt. Also die Merkliste neu laden: Die
              // nächste Runde ordnet über `merkZuordnen` zu – aus der Sendung im Spiegel oder gar nicht.
              merk = null;
              merkGespeichert = true;
            }
            throw f;
          }
          merk = { ...merk, eintraege: r.merk };
          merkGespeichert = false;
          try {
            spiegeln();
          } catch (f) {
            // Dann steht dort noch die Sendung – ein Neustart ordnet daraus dieselbe Merkliste zu.
            u.log(`merkliste.json nicht geschrieben (${meldung(f)})`);
          }
          offen = [];
          letzterHinweis = '';
          u.log(`Aktualisiert: ${aenderungen.join(' · ')}`);
          if (lage.playlistLive) u.log(await reparieren(u.pp, merk.playlist, folie, liveKey, neu));
        } finally {
          sperreBis = u.ct.ctJetzt() + SPERRE_NACH_MS;
        }
        try {
          werte = await merkSpeichern(ort, werte, merk);
        } catch (f) {
          u.log(
            `Merkliste nicht gespeichert (${meldung(f)}) – nächster Versuch vor dem nächsten Schreiben`,
          );
        }
      } else {
        offen = [];
      }
      abgleich = { zeit: jetzt, ok: true };
      stoerung.behoben('abgleich', 'Abgleich geht wieder');
      if (auftrag) {
        quittung = { auftrag: auftrag.id, ergebnis: 'erledigt', zeit: jetzt };
        u.log('Auftrag erledigt');
      }
    } catch (f) {
      stoerung.melden('abgleich', `Abgleich: ${meldung(f)}`);
      abgleich = { zeit: jetzt, ok: false, text: meldung(f) };
      if (auftrag) {
        // Jeder Auftrag bekommt sein Ergebnis, auch während einer schon gemeldeten Störung.
        u.log(`Auftrag fehlgeschlagen: ${meldung(f)}`);
        quittung = {
          auftrag: auftrag.id,
          ergebnis: 'fehlgeschlagen',
          zeit: jetzt,
          text: meldung(f),
        };
      }
    } finally {
      // Auch ohne Termin (`return` oben): Sonst meldete sich die Brücke wochenlang nicht (2d, 11.12.2026).
      if (ort && werte) {
        await lebenszeichen(ort, werte, jetzt)
          .then((geschrieben) => {
            if (geschrieben) stoerung.behoben('lebenszeichen', 'Lebenszeichen geht wieder');
          })
          .catch((f: unknown) => stoerung.melden('lebenszeichen', `Lebenszeichen: ${meldung(f)}`));
      }
    }
  }

  /**
   * **Während der Pause alle 10 Sekunden:** Liegt ein offener Auftrag in der Ablage, gleich eine Runde – sonst wartete der
   * Knopf im Dienstplaner bis zur nächsten Minute. Außerhalb der Pause gleicht die Minuten-Runde ohnehin ab.
   */
  async function auftragPruefen(): Promise<void> {
    if (laeuft || !pause.length || !gewaehlt) return;
    const ort = await u.ablage.finden().catch(() => null);
    if (!ort) return;
    const werte = await u.ablage.lesen(ort).catch(() => null);
    const a = werte && auftragVon(werte, gewaehlt.e.id)?.auftrag;
    if (a && auftragOffen(a, { quittung })) await runde();
  }

  return {
    runde,
    auftragPruefen,
    /**
     * Der Termin für die Bühne (A17-6g) – dieselbe Wahl und dieselbe gemerkte Liste wie die Runde. Sucht selbst nur, wenn die
     * Runde es nicht getan hat (sie wartet z. B. noch auf ihre Ablage).
     */
    async buehnenTermin(): Promise<CtEvent | null> {
      const jetzt = u.ct.ctJetzt();
      if (!gewaehlt && ohneTermin && jetzt - gesuchtUm < OHNE_TERMIN_MS) return null;
      return (await termin(jetzt))?.e ?? null;
    },
    /** Nach dem Aufwachen: Termin neu bestimmen. */
    vergessen(): void {
      gewaehlt = null;
      gesuchtUm = -Infinity;
    },
    /** Was die Einrichtungsseite zeigt (A17-5) – nur gelesen, ohne Anfrage. */
    stand: (): RundeStand => ({
      name: u.name ?? ppName ?? u.rechner,
      pp: ppVersion,
      termin: gewaehlt
        ? { id: gewaehlt.e.id, name: gewaehlt.e.name, beginn: gewaehlt.e.startDate, playlist }
        : null,
      ohneTermin: gewaehlt ? null : ohneTermin,
      abgleich,
      ablageFehlt,
      pause: [...pause],
      offen: offen.length,
    }),
    /** Die Merkliste in der Hand (Tests). */
    merkliste: () => merk,
    /** Was das Mitschalten braucht: Termin, Merkliste in der Hand, Sperre nach dem eigenen Schreiben (Uhr von ChurchTools). */
    mitschaltLage: (): MitschaltBasis => ({ termin: gewaehlt?.e ?? null, merk, sperreBis }),
  };
}

export type Bruecke = ReturnType<typeof bruecke>;
