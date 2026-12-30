/**
 * **„Live“ am Liedblatt: Zustand, Takt und Schlange** (LK2) – ohne React, je Termin eine. Lebt über dem Liedblatt: Wer in den
 * Ablauf zurückgeht und ein anderes Lied öffnet, schaltet weiter mit. Nur im Speicher, nach einem Neustart ist „Live“ aus.
 *
 * - **Das Blatt wartet nie aufs Netz.** Ein Schalten gilt sofort als geschehen (`stand` ist vorweggenommen); bestätigt ist erst,
 *   was ChurchTools gemeldet hat (`bestaetigt`). Sonst ginge der zweite von zwei schnellen Wischen verloren.
 * - **Eins nach dem anderen.** Jeder Auftrag nennt den Stand nach dem vorigen. Scheitert einer, verfällt der Rest: Er baute
 *   darauf auf. Von selbst wiederholt wird nichts – später wäre es womöglich falsch.
 * - **Gefragt wird alle 5 s**, nur bei „Live“ an und App im Vordergrund, nie während eines Schaltens. Eine Antwort, die vor
 *   einem Schalten losging, zählt nicht mehr.
 */
import type { LivePunkt, LiveStand } from '@shared/ct/liveAgenda';
import type { Wechsel } from '@shared/ct/liveVerlauf';
import { blattSicht, type BlattSicht } from '@shared/live/blaettern';
import type { LiveTermin, MitschaltAuftrag, MitschaltErgebnis } from '@shared/live/mitschalten';
import { punktName, type BlattStelle } from './liveBlatt';

/** Womit gesprochen wird – `services/liveMitschalten`; Demo und Tests geben ihren eigenen. */
export interface LiveDienst {
  liveTermin(eventId: number): Promise<LiveTermin>;
  liveStand(
    eventId: number,
    agendaId: number,
  ): Promise<{ ok: true; stand: LiveStand } | { ok: false; grund: string }>;
  liveSchalten(eventId: number, auftrag: MitschaltAuftrag): Promise<MitschaltErgebnis>;
}

export const LIVE_TAKT_MS = 5000;
/** Nach Fehlern wird seltener gefragt – höchstens so selten. */
const LIVE_TAKT_MAX_MS = 30_000;
export const RUECKGAENGIG_MS = 8000;
/** So lange, bis ein gescheitertes Laden des Termins noch einmal versucht wird. */
const LADEN_ERNEUT_MS = 30_000;

export type LiveMeldung =
  /** Geschaltet – mit „Rückgängig“. */
  | { art: 'geschaltet'; name: string }
  /** Nicht geschaltet; `nochmal`: Ein zweiter Versuch ergibt Sinn. */
  | { art: 'fehler'; text: string; nochmal: boolean };

interface Rueck {
  /** ID des vorigen Punkts; `null` = Live war nicht gestartet. */
  ziel: number | null;
  /** Wo das Blatt vor und nach dem Schritt stand; `null` = es hat sich nicht bewegt. */
  blatt: { vorher: BlattStelle; nachher: BlattStelle } | null;
  /** Der Stand nach dem eigenen Schalten – nur von dort aus darf zurückgeschaltet werden. */
  danach: LiveStand | null;
}

interface Schritt {
  ziel: number | null;
  name: string;
  /** Der Schritt, den „Rückgängig“ zurücknimmt; `null` bei „Rückgängig“ selbst. */
  rueck: Rueck | null;
  /** Bei „Rückgängig“: der Stand, von dem es ausgeht. */
  von?: Rueck;
  /** Zählerstand (`zug`), nachdem das Blatt diesen Schritt mitgemacht hat. Höher = seitdem weitergeblättert. */
  zug: number;
}

/** Der Stand mit dem Zeitpunkt seines Eintreffens (Uhr des Geräts) – daraus die Uhr von ChurchTools. */
interface Gelesen {
  stand: LiveStand;
  um: number;
}

export interface LiveZustand {
  an: boolean;
  termin: LiveTermin | null;
  /** Der gezeigte Stand – während eines Schaltens schon der neue. */
  stand: LiveStand | null;
  /** `false`: Seit mindestens zwei Abfragen kommt keine Antwort. */
  verbunden: boolean;
  meldung: LiveMeldung | null;
  /** Lässt sich der letzte Schritt gerade zurücknehmen? */
  rueck: Rueck | null;
}

const gleich = (a: LiveStand, b: LiveStand) =>
  (a.stelle ?? 0) === (b.stelle ?? 0) && a.seit === b.seit;

export class LiveSteuerung {
  private zustand: LiveZustand = {
    an: false,
    termin: null,
    stand: null,
    verbunden: true,
    meldung: null,
    rueck: null,
  };
  private hoerer = new Set<() => void>();
  private bestaetigt: Gelesen | null = null;
  private offen: Wechsel[] = [];
  private schlange: Schritt[] = [];
  private schaltet = false;
  private gescheitert: Schritt | null = null;
  /** Zählt, wie oft das Blatt von Hand bewegt wurde: „Nochmal“ gilt nur, solange es noch dort steht. */
  private zug = 0;
  /** Zählt jedes Schalten: Eine Abfrage von davor bringt einen älteren Stand. */
  private nr = 0;
  private fragt = false;
  private fehlschlaege = 0;
  private verfolger = 0;
  private takt: ReturnType<typeof setTimeout> | undefined;
  private rueckUhr: ReturnType<typeof setTimeout> | undefined;
  private ladeUhr: ReturnType<typeof setTimeout> | undefined;
  private ladeNr = 0;
  private geladenFuer: string | null = null;

  constructor(
    private readonly eventId: number,
    private readonly dienst: LiveDienst,
  ) {}

  // ── Für die Oberfläche ──

  lesen = (): LiveZustand => this.zustand;

  abonnieren = (h: () => void): (() => void) => {
    this.hoerer.add(h);
    return () => this.hoerer.delete(h);
  };

  private setze(teil: Partial<LiveZustand>): void {
    this.zustand = { ...this.zustand, ...teil };
    this.hoerer.forEach((h) => h());
  }

  /** Jetzt in der Uhr von ChurchTools. */
  jetzt(): number {
    const b = this.bestaetigt;
    return b ? b.stand.serverZeit + (Date.now() - b.um) : Date.now();
  }

  /** Was gerade läuft – `null`, solange nichts gelesen ist. */
  sicht(): BlattSicht | null {
    const { termin, stand } = this.zustand;
    if (!termin?.darf || !stand) return null;
    return blattSicht({ ...termin, stand, jetzt: this.jetzt() });
  }

  // ── Termin (Recht und Punkte) ──

  /**
   * Recht und Punkte holen. `ablauf` beschreibt den Ablauf, wie die App ihn kennt: Hat er sich nicht geändert, wird nicht noch
   * einmal gefragt. Bis die Antwort da ist, bleiben die alten Punkte stehen. Leer = noch nicht bekannt.
   */
  async laden(ablauf: string): Promise<void> {
    const zuvor = this.geladenFuer;
    this.geladenFuer = ablauf || (zuvor ?? '');
    if (zuvor === this.geladenFuer || zuvor === '') return;
    const nr = ++this.ladeNr;
    clearTimeout(this.ladeUhr);
    try {
      const termin = await this.dienst.liveTermin(this.eventId);
      if (nr !== this.ladeNr) return;
      this.setze(termin.darf ? { termin } : { termin, an: false, meldung: null, rueck: null });
    } catch {
      if (nr !== this.ladeNr) return;
      // Ein Aussetzer ist kein „darf nicht“: später noch einmal, solange das Blatt offen ist.
      const offen = this.geladenFuer ?? ''; // nicht `ablauf`: Der Abdruck kann während der Frage bekannt geworden sein
      this.geladenFuer = null;
      if (this.verfolger > 0)
        this.ladeUhr = setTimeout(() => void this.laden(offen), LADEN_ERNEUT_MS);
    }
  }

  // ── An, aus, Takt ──

  schalteAn(an: boolean): void {
    if (an === this.zustand.an || (an && !this.zustand.termin?.darf)) return;
    clearTimeout(this.takt);
    if (!an) {
      this.rueckWeg();
      // Der Stand verfällt: Beim nächsten Einschalten zählt nur ein frischer. Laufendes Schalten endet normal.
      this.schlange = [];
      this.setze({ an, stand: null, meldung: null, verbunden: true });
      return;
    }
    this.fehlschlaege = 0;
    this.setze({ an, stand: null, verbunden: true, meldung: null });
    void this.holen();
  }

  /** Solange ein Liedblatt offen ist. Liefert das Aufräumen. */
  verfolgen(): () => void {
    // Beim Öffnen gilt nichts Gemerktes: Vielleicht wurde jemand inzwischen eingeteilt. Bis zur Antwort bleibt das Alte stehen.
    if (this.verfolger === 0) this.geladenFuer = null;
    this.verfolger++;
    const sichtbar = () => {
      if (document.visibilityState !== 'hidden') void this.holen();
    };
    document.addEventListener('visibilitychange', sichtbar);
    void this.holen();
    return () => {
      this.verfolger--;
      document.removeEventListener('visibilitychange', sichtbar);
      if (this.verfolger > 0) return;
      clearTimeout(this.takt);
      clearTimeout(this.ladeUhr);
    };
  }

  private darfFragen(): boolean {
    return (
      this.zustand.an &&
      this.verfolger > 0 &&
      !this.schaltet &&
      document.visibilityState !== 'hidden'
    );
  }

  private planen(): void {
    clearTimeout(this.takt);
    if (!this.darfFragen()) return;
    const ms = Math.min(LIVE_TAKT_MAX_MS, LIVE_TAKT_MS * 2 ** Math.max(0, this.fehlschlaege - 1));
    this.takt = setTimeout(() => void this.holen(), ms);
  }

  private async holen(): Promise<void> {
    const { termin } = this.zustand;
    if (!this.darfFragen() || this.fragt || !termin?.darf) return;
    clearTimeout(this.takt);
    this.fragt = true;
    const nr = this.nr;
    const r = await this.dienst.liveStand(this.eventId, termin.agendaId);
    this.fragt = false;
    // Inzwischen geschaltet oder ausgeschaltet: Diese Antwort ist von gestern. Nach dem Schalten plant `abarbeiten`.
    if (nr !== this.nr || !this.zustand.an) return this.planen();
    if (r.ok) {
      this.fehlschlaege = 0;
      this.uebernehmen(r.stand);
    } else {
      this.fehlschlaege++;
      if (this.fehlschlaege >= 2 && this.zustand.verbunden) this.setze({ verbunden: false });
    }
    this.planen();
  }

  /** Ein von ChurchTools gemeldeter Stand. Hat jemand anderes geschaltet, gilt „Rückgängig“ (und „Nochmal“) nicht mehr. */
  private uebernehmen(stand: LiveStand): void {
    const fremd = this.bestaetigt !== null && !gleich(this.bestaetigt.stand, stand);
    this.bestaetigt = { stand, um: Date.now() };
    if (fremd) {
      this.rueckWeg();
      this.gescheitert = null;
    }
    this.setze({ stand, verbunden: true, ...(fremd ? { meldung: null } : {}) });
  }

  // ── Schalten ──

  /** Live auf diesen Punkt stellen. `blatt`: Wohin das Blatt dabei geht – „Rückgängig“ nimmt es mit zurück. */
  schalte(ziel: LivePunkt, blatt: Rueck['blatt'] = null): void {
    const { termin, stand, an } = this.zustand;
    if (!an || !termin?.darf || !stand) return;
    const vorher = termin.liste[(stand.stelle ?? 0) - 1]?.id ?? null;
    if (vorher === ziel.id) return;
    const rueck: Rueck = { ziel: vorher, blatt, danach: null };
    this.rueckWeg();
    this.setze({ rueck });
    this.einreihen({ ziel: ziel.id, name: punktName(ziel), rueck, zug: this.zugMit(blatt) });
  }

  /** Bewegt der Schritt selbst das Blatt, meldet `geblaettert` das erst nach dem Schalten. */
  private zugMit(blatt: Rueck['blatt']): number {
    return this.zug + (blatt ? 1 : 0);
  }

  /** Das Blatt wurde von Hand bewegt: Ein „Nochmal“ von davor schaltete jetzt auf das falsche Lied. */
  geblaettert(anzahl: number): void {
    this.zug += anzahl;
    if (this.gescheitert && this.zug > this.gescheitert.zug) this.meldungSchliessen();
  }

  /** Nach einem Neuaufbau der Seiten: die gemerkten Stellen unter ihren neuen Nummern. */
  blattUmrechnen(neu: (s: BlattStelle) => BlattStelle): void {
    const { rueck } = this.zustand;
    if (!rueck?.blatt) return;
    const { vorher, nachher } = rueck.blatt;
    const blatt = { vorher: neu(vorher), nachher: neu(nachher) };
    if (JSON.stringify(blatt) === JSON.stringify(rueck.blatt)) return;
    // Dasselbe Objekt: Ein laufendes Schalten erkennt seinen Schritt daran wieder.
    rueck.blatt = blatt;
    this.setze({ rueck });
  }

  /** „Rückgängig“ – liefert die Stelle, an die das Blatt zurückgeht (`null` = es bleibt). */
  zurueck(): BlattStelle | null {
    const { rueck, termin } = this.zustand;
    if (!rueck || !termin?.darf) return null;
    const punkt = termin.liste.find((p) => p.id === rueck.ziel);
    this.rueckWeg();
    this.einreihen({
      ziel: rueck.ziel,
      name: punkt ? punktName(punkt) : '',
      rueck: null,
      von: rueck,
      zug: this.zugMit(rueck.blatt),
    });
    return rueck.blatt?.vorher ?? null;
  }

  /** „Nochmal“ nach einem Fehler – vom jetzigen Stand aus, auf dasselbe Ziel. */
  nochmal(): void {
    const s = this.gescheitert;
    if (!s) return;
    this.gescheitert = null;
    if (s.rueck) {
      s.rueck.danach = null;
      this.setze({ rueck: s.rueck });
    }
    this.einreihen({ ...s, von: undefined, zug: this.zug });
  }

  meldungSchliessen(): void {
    this.gescheitert = null;
    this.setze({ meldung: null });
  }

  private rueckWeg(): void {
    clearTimeout(this.rueckUhr);
    if (this.zustand.rueck)
      this.setze({
        rueck: null,
        ...(this.zustand.meldung?.art === 'geschaltet' ? { meldung: null } : {}),
      });
  }

  private einreihen(s: Schritt): void {
    const { termin } = this.zustand;
    if (!termin?.darf) return;
    this.gescheitert = null;
    const um = this.jetzt();
    const stelle = s.ziel === null ? 0 : termin.liste.findIndex((p) => p.id === s.ziel) + 1;
    this.setze({ meldung: null, stand: { stelle, seit: um, zusatzSek: 0, serverZeit: um } });
    this.schlange.push(s);
    void this.abarbeiten();
  }

  private async abarbeiten(): Promise<void> {
    if (this.schaltet) return;
    this.schaltet = true;
    clearTimeout(this.takt);
    let unklar = false;
    for (let s = this.schlange.shift(); s; s = this.schlange.shift()) {
      // Zurückgenommen wird nur genau der eigene Wechsel. (Heute ist das immer auch der zuletzt bestätigte Stand.)
      const erwartet = s.von?.danach ?? this.bestaetigt?.stand;
      if (!erwartet) break;
      this.nr++;
      const r = await this.dienst.liveSchalten(this.eventId, {
        ziel: s.ziel,
        erwartet: { stelle: erwartet.stelle, seit: erwartet.seit },
        offen: this.offen,
      });
      this.nr++;
      unklar = r.art === 'fehler' && r.grund !== 'abgemeldet' && r.grund !== 'kein-recht';
      this.fertig(s, r);
    }
    this.schaltet = false;
    if (this.zustand.an && this.bestaetigt) this.setze({ stand: this.bestaetigt.stand });
    // Nach einem Fehler sofort nachsehen: Vielleicht kam es doch an.
    if (unklar) void this.holen();
    else this.planen();
  }

  private fertig(s: Schritt, r: MitschaltErgebnis): void {
    if (r.art === 'geschaltet') this.offen = r.offen;
    if (r.art === 'geschaltet' || r.art === 'schon-dort') {
      this.bestaetigt = { stand: r.stand, um: Date.now() };
      this.fehlschlaege = 0;
      if (!this.zustand.an) return;
      const letzter = s.rueck !== null && s.rueck === this.zustand.rueck;
      if (r.art === 'schon-dort') {
        // Jemand anderes war gleichzeitig dran – dessen Schalten nehmen wir nicht zurück.
        if (letzter) this.rueckWeg();
        this.schlange = this.schlange.filter((x) => x.von !== s.rueck || s.rueck === null);
        return this.setze({ verbunden: true });
      }
      if (s.rueck) s.rueck.danach = r.stand;
      this.setze({
        verbunden: true,
        ...(letzter ? { meldung: { art: 'geschaltet', name: s.name } } : {}),
      });
      if (letzter) this.rueckUhr = setTimeout(() => this.rueckWeg(), RUECKGAENGIG_MS);
      return;
    }

    // Nicht geschaltet: Was darauf aufbaute, verfällt mit.
    this.schlange = [];
    if (!this.zustand.an) return;
    this.rueckWeg();
    const melde = (text: string, nochmal = false) => {
      if (nochmal) this.gescheitert = s;
      this.setze({ meldung: { art: 'fehler', text, nochmal } });
    };
    const kopf = s.rueck ? 'Live nicht weitergeschaltet' : 'Live nicht zurückgeschaltet';
    switch (r.art) {
      case 'inzwischen':
        this.bestaetigt = { stand: r.stand, um: Date.now() };
        return melde(`${kopf}: Jemand anderes hat gerade geschaltet.`);
      case 'zu-frueh':
        return melde('Live lässt sich erst am Tag des Termins starten.');
      case 'punkt-weg':
        this.neuLaden();
        return melde(`${kopf}: Der Punkt steht nicht mehr im Ablauf.`);
      case 'darf-nicht':
        this.schalteAn(false);
        this.setze({ termin: { darf: false } });
        return melde('Du darfst Live bei diesem Termin nicht (mehr) steuern.');
      case 'fehler':
        if (r.grund === 'abgemeldet') return melde(`${kopf}: Du bist nicht mehr angemeldet.`);
        if (r.grund === 'kein-recht') return melde(`${kopf}: ChurchTools erlaubt es dir nicht.`);
        return melde(`${kopf}.`, this.zug <= s.zug);
    }
  }

  /** Der Ablauf hat sich geändert, ohne dass die App es weiß: Punkte frisch holen. */
  private neuLaden(): void {
    const ablauf = this.geladenFuer;
    this.geladenFuer = null;
    if (ablauf !== null) void this.laden(ablauf);
  }
}

// ── Eine je Termin ──

let aktuelle: { eventId: number; dienst: LiveDienst; steuerung: LiveSteuerung } | null = null;

/** Die Steuerung dieses Termins. Bei einem anderen Termin beginnt „Live“ neu, also aus. */
export function liveSteuerungFuer(eventId: number, dienst: LiveDienst): LiveSteuerung {
  if (aktuelle?.eventId === eventId && aktuelle.dienst === dienst) return aktuelle.steuerung;
  aktuelle?.steuerung.schalteAn(false);
  aktuelle = { eventId, dienst, steuerung: new LiveSteuerung(eventId, dienst) };
  return aktuelle.steuerung;
}

/** Beim Abmelden und beim Personenwechsel: Recht und „Live an“ gehören der vorigen Person (`clearDeviceData`). */
export function liveSteuerungVergessen(): void {
  aktuelle?.steuerung.schalteAn(false);
  aktuelle = null;
}
