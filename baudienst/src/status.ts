/**
 * **Der Bau-Dienst meldet zurück, ob die Website online ist** (Bauplan Website W5-4a, E-W39): nach einem Lauf EIN Wert
 * `website-baustatus` in der Kategorie `baudienst-g<WEBSITE_GRUPPE>` (Form und Zeile: `shared/website/bauStatus.ts`). Der Reiter
 * „Freigaben“ zeigt daraus eine Zeile – kein Alarm, keine Mail.
 *
 * **Das ist das EINZIGE, was der Dienst in ChurchTools schreibt.** Der Lauf selbst (`lauf.ts`, `nurLesend`) bleibt strikt lesend;
 * hier gibt es einen eigenen, engen Anschluss (`statusPort`): nur Werte genau dieser einen Kategorie, nur Anlegen (`POST`) und
 * Ändern (`PUT`), nie Löschen, nie eine Kategorie anlegen, nie ein anderes Modul – und seit W5-4b-2 **nur Werte der Art
 * `website-baustatus`**: Der Wunsch der Leitung (`website-bauwunsch`) liegt in derselben Kategorie, und der Dienst schreibt ihn
 * nie (weder als neuen Wert noch über die ID des Wunsches). Alles andere wirft, ohne etwas zu senden.
 *
 * **Den Wunsch lesen** (`wunschLesen`, W5-4b-2): Lesen läuft über den normalen Anschluss; das Bau-Konto hat in der Kategorie nur
 * „Sehen“. Die Quittung (`wunschZeit`/`wunschMeldung`) geht mit dem Status hinaus – `statusEntscheiden` übernimmt sie von Status zu
 * Status (sonst verlöre der nächste Lauf sie und führte denselben Wunsch noch einmal aus) und die Sparregel verschluckt eine neue
 * nie.
 *
 * **Ein Fehler beim Melden macht den Lauf nicht kaputt** („vorübergehend ist nicht ungültig“): fehlende Kategorie, fehlendes Recht
 * (403), 5xx, Netz – es bleibt bei einer Hinweiszeile in der Konsole; nichts wird gelöscht, der Exit-Code hängt nie davon ab.
 *
 * **Sparsam schreiben** (`statusEntscheiden`): `hochgeladen` immer; `online-unveraendert`, ein gleichbleibender `abgebrochen` und ein
 * gleichbleibendes `angehalten` (gleiche Zeit aus der Marke) nur,
 * wenn sich etwas ändert (auch: ein zweiter Schreiber erscheint, verschwindet oder hat eine andere Kennung, W5-4d-1) oder der gespeicherte
 * Wert älter als sechs Stunden ist – ein 3-Minuten-Takt soll ChurchTools nicht
 * dauernd beschreiben (und nicht in die Drosselung laufen).
 *
 * **Die Meldung enthält nie ein Geheimnis** (`meldungSaubern`): Schlüssel, Passwort, Kennungen des Webspace, Anmeldedaten in Adressen
 * und Cookies werden ersetzt, **bevor** auf 300 Zeichen gekürzt wird (sonst bliebe ein halbes Geheimnis an der Schnittkante stehen).
 */
import {
  kategorieAusListe,
  kategorienLesen,
  modulSuchen,
  werteLesen,
  wertePfad,
  type ModulPort,
} from '@shared/ct/modulDaten';
import {
  BAUSTATUS_ART,
  MELDUNG_MAX,
  bauStatusAusWerten,
  bauStatusSchreiben,
  type BauErgebnis,
  type BauStatus,
} from '@shared/website/bauStatus';
import { bauWunschAusWerten, type BauWunsch } from '@shared/website/bauWunsch';
import { kuerzelBaudienst } from '@shared/website/einrichten';

/** So lange darf ein unveränderter Status stehen, bevor seine `zeit` aufgefrischt wird. */
export const SPAR_MS = 6 * 3_600_000;

/** Was ein Lauf zu melden hat. */
export interface StatusMeldung {
  ergebnis: BauErgebnis;
  /** Nur bei `angehalten`: seit wann (Zeit aus der Marke `.angehalten`). */
  angehaltenSeit?: string;
  version?: number;
  meldung?: string;
  fingerabdruck?: string;
  /** Die jüngste Freigabe, die der Lauf gesehen hat (`juengsteFreigabe`). */
  freigabeZeit?: string;
  /** Die Quittung für den Wunsch der Leitung (W5-4b-2): dessen `zeit`, unverändert. Fehlt: nichts zu quittieren, die alte bleibt. */
  wunschZeit?: string;
  /** Nur zusammen mit `wunschZeit`: der Wunsch war endgültig nicht ausführbar – warum. */
  wunschMeldung?: string;
  /** W5-4d-1: ein anderer Bau-Dienst hat binnen einer Stunde auf diesen Webspace geschrieben (`zweiterSchreiber` in `sperre.ts`). */
  zweiterSchreiber?: { kennung: string; zeit: string };
}

const esc = (t: string): string => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Eine Meldung für den Status säubern: Geheimnisse und Kennungen (Host, Benutzer) ersetzen, Anmeldedaten in Adressen und
 * `user@host` entfernen, Zeilenumbrüche glätten – **dann** auf 300 Zeichen kürzen.
 * `geheim`: Werte, die nirgends stehen dürfen (Schlüssel, Passwort) – überall ersetzt. `kennungen`: Host und Benutzer – nur als
 * eigenes Wort ersetzt (ein Benutzer „bau“ soll nicht jedes „Bau“ in „Baudienst“ treffen).
 */
export function meldungSaubern(
  text: string,
  geheim: readonly string[],
  kennungen: readonly string[] = [],
): string {
  let t = text;
  for (const g of [...geheim].filter((x) => x.length > 0).sort((a, b) => b.length - a.length))
    t = t.split(g).join('***');
  for (const k of kennungen.filter((x) => x.length >= 3))
    t = t.replace(new RegExp(`(?<![A-Za-z0-9])${esc(k)}(?![A-Za-z0-9])`, 'g'), '***');
  t = t
    .replace(/[^\s@/]+:[^\s@/]*@\S+/g, '***') // https://user:passwort@host
    .replace(/\S+@\S+/g, '***') // user@host
    .replace(/(cookie|authorization|passwor[dt]|token|schl[uü]ssel)\s*[:=]\s*\S+/gi, '$1: ***')
    .replace(/\s+/g, ' ')
    .trim();
  return t.length > MELDUNG_MAX ? `${t.slice(0, MELDUNG_MAX - 1)}…` : t;
}

/** Ist das ein Status-Wert (`art` im JSON des Werts)? */
const istStatusText = (value: unknown): boolean => {
  if (typeof value !== 'string') return false;
  try {
    return (JSON.parse(value) as { art?: unknown } | null)?.art === BAUSTATUS_ART;
  } catch {
    return false;
  }
};

/**
 * **Der enge Schreib-Anschluss:** wie `p`, aber `schreibe` lässt nur durch, was den Status betrifft – `POST` auf die Werte der
 * Kategorie `kategorie` im Modul `modul` und `PUT` auf einen Wert darin. Der Pfad wird **genau** verglichen (Kategorie 12 ist nicht
 * 123, kein Umweg über `..`). **Und nur Status** (W5-4b-2): Der geschriebene Inhalt muss ein Status sein, und ein `PUT` trifft nur
 * einen Wert, der **jetzt** ein Status ist (frisch gelesen) – nie den Wunsch der Leitung, der in derselben Kategorie liegt.
 */
export function statusPort(p: ModulPort, modul: number, kategorie: number): ModulPort {
  const werte = wertePfad(modul, kategorie);
  const verboten = (): Promise<never> =>
    Promise.reject(new Error('Der Bau-Dienst darf nur seinen Status schreiben, sonst nichts.'));
  return {
    ...p,
    schreibe: async (pfad, auftrag) => {
      if (!istStatusText((auftrag.json as { value?: unknown } | undefined)?.value))
        return verboten();
      if (auftrag.method === 'POST' && pfad === werte) return p.schreibe(pfad, auftrag);
      if (auftrag.method === 'PUT' && new RegExp(`^${esc(werte)}/(\\d+)$`).test(pfad)) {
        const id = Number(pfad.slice(werte.length + 1));
        const ziel = (await werteLesen(p, modul, kategorie)).find((w) => w.id === id);
        if (ziel && istStatusText(ziel.value)) return p.schreibe(pfad, auftrag);
      }
      return verboten();
    },
  };
}

/**
 * **Soll geschrieben werden – und was?** `null`: nichts. `laufStart`: Beginn des Laufs (wird `zeit`), `jetzt`: Ende (wird bei einem
 * erfolgreichen Umschalten `onlineSeit`). `onlineSeit` bleibt sonst erhalten, `freigabeZeit` bei einem Fehler vor dem Lesen auch.
 */
export function statusEntscheiden(
  alt: BauStatus | null,
  m: StatusMeldung,
  laufStart: number,
  jetzt: number,
): BauStatus | null {
  const iso = (ms: number): string => new Date(ms).toISOString();
  const freigabeZeit =
    m.freigabeZeit ?? (m.ergebnis === 'abgebrochen' ? alt?.freigabeZeit : undefined);
  // Die Quittung (W5-4b-2): eine neue ersetzt die alte samt Meldung; sonst bleibt die alte bestehen – sie darf nie verschwinden.
  const wunschZeit = m.wunschZeit ?? alt?.wunschZeit;
  const wunschMeldung = m.wunschZeit ? m.wunschMeldung : alt?.wunschMeldung;
  const neu: BauStatus = {
    art: 'website-baustatus',
    fassung: 1,
    zeit: iso(laufStart),
    ergebnis: m.ergebnis,
    ...(m.version === undefined ? {} : { version: m.version }),
    ...(m.meldung ? { meldung: m.meldung } : {}),
    ...(m.fingerabdruck ? { fingerabdruck: m.fingerabdruck } : {}),
    ...(m.ergebnis === 'hochgeladen'
      ? { onlineSeit: iso(jetzt) }
      : alt?.onlineSeit
        ? { onlineSeit: alt.onlineSeit }
        : {}),
    ...(freigabeZeit ? { freigabeZeit } : {}),
    ...(m.ergebnis === 'angehalten' && m.angehaltenSeit
      ? { angehaltenSeit: m.angehaltenSeit }
      : {}),
    ...(wunschZeit ? { wunschZeit } : {}),
    ...(wunschZeit && wunschMeldung ? { wunschMeldung } : {}),
    // Nur, was DIESER Lauf gesehen hat – nie aus dem alten Status übernommen (sonst verschwände der Hinweis nie).
    ...(m.zweiterSchreiber ? { zweiterSchreiber: m.zweiterSchreiber } : {}),
  };
  if (m.ergebnis === 'hochgeladen') return neu;
  // Unverändert / gleicher Fehler: nur schreiben, wenn sich etwas ändert oder der Wert alt wird.
  if (
    alt &&
    alt.ergebnis === neu.ergebnis &&
    alt.meldung === neu.meldung &&
    alt.freigabeZeit === neu.freigabeZeit &&
    alt.angehaltenSeit === neu.angehaltenSeit &&
    alt.wunschZeit === neu.wunschZeit &&
    alt.wunschMeldung === neu.wunschMeldung &&
    alt.version === neu.version &&
    // Erscheinen, Verschwinden und eine andere Kennung zählen – die Zeit nicht: Der andere Dienst schreibt sie alle 3 Minuten neu, sonst
    // schriebe jeder Lauf nach ChurchTools.
    alt.zweiterSchreiber?.kennung === neu.zweiterSchreiber?.kennung &&
    laufStart - Date.parse(alt.zeit) < SPAR_MS
  )
    return null;
  return neu;
}

export interface StatusUmgebung {
  /** Der Speicher-Anschluss des Dienstes (Bau-Konto) – wird hier auf den Status verengt. */
  port: ModulPort;
  /** Die Website-Gruppe: `baudienst-g<gruppe>`. */
  gruppe: number;
  /** Schlüssel und Passwort – stehen in keiner Meldung. */
  geheim: readonly string[];
  /** Host und Benutzer des Webspace – stehen in keiner Meldung. */
  kennungen: readonly string[];
  jetzt?: () => number;
  log: (text: string) => void;
}

/** Eine Hinweiszeile statt eines Fehlers – ohne Geheimnisse. */
const hinweis = (u: StatusUmgebung, e: unknown): string =>
  `Hinweis: Status des Bau-Dienstes nicht gemeldet – der Lauf selbst ist davon nicht betroffen${
    e instanceof Error ? ` (${meldungSaubern(e.message, u.geheim, u.kennungen)})` : ''
  }`;

/** Modul und Status-Kategorie – `null`, wenn es die Kategorie nicht gibt oder man sie nicht sieht. Ein Lesefehler wird geworfen. */
async function statusKategorie(
  u: StatusUmgebung,
): Promise<{ modul: number; kategorie: number } | null> {
  const modul = await modulSuchen(u.port, 'Die Erweiterung „Website“');
  const liste = await kategorienLesen(u.port, modul);
  const kategorie = kategorieAusListe(liste, kuerzelBaudienst(u.gruppe));
  return kategorie === null ? null : { modul, kategorie };
}

/** Was der Dienst vom Wunsch der Leitung wissen muss: der Wunsch und die `zeit`, die er zuletzt quittiert hat. */
export interface WunschStand {
  wunsch: BauWunsch | null;
  quittiert: string | undefined;
}

/**
 * **Den Wunsch lesen** (W5-4b-2): der Wunsch und `wunschZeit` des Status, aus EINEM Lesen der Werte. Gibt es die Kategorie nicht
 * (oder sieht das Bau-Konto sie nicht), gibt es auch keinen Wunsch, der sich lesen ließe: `{ wunsch: null }` – das ist dauerhaft
 * und kein Grund, Läufe zu blockieren. **Jeder andere Fehler wird geworfen** (Netz, 5xx, Drosselung): Ein vorübergehender Fehler ist
 * nicht „kein Wunsch“ – sonst ginge ein wartender Notstopp in dem Moment unter, in dem ChurchTools wackelt.
 */
export async function wunschLesen(u: StatusUmgebung): Promise<WunschStand> {
  const k = await statusKategorie(u);
  if (!k) return { wunsch: null, quittiert: undefined };
  let werte;
  try {
    werte = await werteLesen(u.port, k.modul, k.kategorie);
  } catch (e) {
    if (u.port.istKeinRecht(e)) return { wunsch: null, quittiert: undefined };
    throw e;
  }
  return { wunsch: bauWunschAusWerten(werte), quittiert: bauStatusAusWerten(werte)?.wunschZeit };
}

/**
 * Den Status melden. **Wirft nie.** Rückgabe: `true` = alles in Ordnung (geschrieben oder bewusst nichts zu schreiben), `false` = es
 * wurde eine Hinweiszeile geschrieben – der Takt zählt so einen Lauf nicht mehr als „ruhig“ (ein dauernd fehlendes Schreibrecht
 * soll nicht in der ruhigen Konsole verschwinden).
 */
export async function statusMelden(
  u: StatusUmgebung,
  m: StatusMeldung,
  laufStart: number,
): Promise<boolean> {
  const jetzt = u.jetzt ?? Date.now;
  try {
    const k = await statusKategorie(u);
    if (!k) {
      u.log(
        `Hinweis: Status des Bau-Dienstes nicht gemeldet – die Kategorie ${kuerzelBaudienst(u.gruppe)} fehlt oder ist nicht lesbar („Rechte setzen“ in der Erweiterung legt sie an).`,
      );
      return false;
    }
    const { modul, kategorie } = k;
    const alt = bauStatusAusWerten(await werteLesen(u.port, modul, kategorie));
    const sauber = (t: string): string => meldungSaubern(t, u.geheim, u.kennungen);
    const neu = statusEntscheiden(
      alt,
      {
        ...m,
        ...(m.meldung ? { meldung: sauber(m.meldung) } : {}),
        ...(m.wunschMeldung ? { wunschMeldung: sauber(m.wunschMeldung) } : {}),
      },
      laufStart,
      jetzt(),
    );
    if (!neu) return true;
    await bauStatusSchreiben(statusPort(u.port, modul, kategorie), modul, kategorie, neu);
    return true;
  } catch (e) {
    u.log(hinweis(u, e));
    return false;
  }
}
