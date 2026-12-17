/**
 * **Eigene Ansichten der Anmeldeliste im Speicher der Erweiterung** (Entscheidungsliste E129, Datenschutz vor dem ersten
 * Live-Release). Bis dahin standen sie in den Einstellungen der Veranstaltung – also in der Gruppen-Beschreibung, die
 * ChurchTools ohne Anmeldung über `/publicgroups/{id}` ausliefert. Ein Filter „Name enthält ‚Müller‘“ oder Antworten mit
 * Personenbezug wären damit öffentlich gewesen.
 *
 * - **Ablage:** Kategorie `ANSICHTEN_KATEGORIE`, je Veranstaltung EIN Wert mit Versionsnummer (`versionierterWert`), Art
 *   `anmeldungen-ansichten-<Gruppen-Nr.>`. Ein gespeicherter Wert gilt – auch eine LEERE Liste (sonst kämen gelöschte
 *   Ansichten aus einer alten Beschreibung zurück).
 * - **Lesen:** kein Recht / keine Kategorie / kein Wert → `keine` (der Aufrufer nimmt dann, was noch in der Beschreibung
 *   steht). Netz, Drosselung, 5xx, abgemeldet WERFEN – vorübergehend ist nicht „keine Ansichten“.
 * - **Speichern:** frisch gelesen, nur bei einer Änderung geschrieben, nachgelesen (`dokumentSpeichern`). Jeder Fehlschlag
 *   wirft – nie ersatzweise in die öffentliche Beschreibung.
 * - **Umziehen** alter Ansichten aus der Beschreibung: wirft nie. `true` erst, wenn ein Wert nachweislich dasteht (unser
 *   eigener oder einer, der schon da war) – erst dann darf der Aufrufer sie aus der Beschreibung nehmen.
 * - **Rechte:** wie bei den Vorlagen (E88) – die Träger von „Anmeldungen sehen“ bekommen Kategorie sehen, Daten sehen,
 *   anlegen und ändern; nur ergänzen, nie entziehen. Die Rechte gelten für ALLE Veranstaltungen (ChurchTools kennt sie nur je
 *   Kategorie); wer welche Ansicht ändern darf, steuert die Oberfläche (`darf`). „Daten ändern“ schließt in ChurchTools das
 *   Löschen ein (gemessen 14.12.2026).
 */
import type { CtPort, SollRecht } from '../ct/gruppenart';
import {
  kategorieSicherstellen,
  kategorieSuchen,
  istDauerhaftLeer,
  modulSuchen,
  type KategorieAngabe,
  type ModulPort,
} from '../ct/modulDaten';
import {
  dokumentEntfernen,
  dokumentLesen,
  dokumentSpeichern,
  type Dokumentart,
  type SpeicherGrund,
  type VersionPort,
} from '../ct/versionierterWert';
import { ansichtenPruefen, type EigeneAnsicht } from './formular';
import { datenRechteLesen, traegerRechteErgaenzen } from './nachweisStandAblage';

/** Die Kategorie im Speicher der Erweiterung. */
export const ANSICHTEN_KATEGORIE: KategorieAngabe = {
  kuerzel: 'anmeldungen-ansichten',
  name: 'Ansichten der Anmeldelisten',
  beschreibung: 'Von der Erweiterung „Anmeldungen“ angelegt – bitte nicht löschen.',
};

/** Die Meldung, wenn Speichern nicht geht, weil die Ablage fehlt oder das Recht daran. */
export const ANSICHTEN_NICHT_EINGERICHTET =
  'Ansichten speichern ist in ChurchTools noch nicht eingerichtet. Ein Admin öffnet dazu einmal die Erweiterung „Anmeldungen“.';

/** Woran der Wert einer Veranstaltung erkannt wird. */
export function ansichtenArt(gruppe: number): Dokumentart {
  return { art: `anmeldungen-ansichten-${gruppe}`, fassung: 1 };
}

interface Inhalt {
  ansichten: unknown;
}

/** Ein Fehlschlag als Fehler des Anschlusses – mit einer Meldung, die sagt, was zu tun ist. */
function fehlerAus(p: VersionPort, grund: SpeicherGrund, verweigert: string): Error {
  switch (grund) {
    case 'kein-recht':
      return p.fehler(403, verweigert);
    case 'abgemeldet':
      return p.fehler(401, 'Du bist nicht mehr bei ChurchTools angemeldet.');
    case 'konflikt':
      return p.fehler(
        409,
        'Jemand anderes hat die Ansichten gerade geändert. Bitte neu laden und noch einmal versuchen.',
      );
    case 'zu-gross':
      return p.fehler(413, 'Die Ansichten sind zu groß für ChurchTools. Bitte eine entfernen.');
    case 'nicht-angekommen':
      return p.fehler(
        502,
        'ChurchTools hat die Ansichten nicht übernommen. Bitte noch einmal versuchen.',
      );
    case 'voruebergehend':
      return p.fehler(503, 'ChurchTools antwortet gerade nicht. Bitte noch einmal versuchen.');
  }
}

export type AnsichtenGelesen =
  /** Ein Wert steht da (auch eine leere Liste) – er gilt. */
  | { art: 'gespeichert'; ansichten: EigeneAnsicht[]; version: number }
  /** Kein Wert, keine Kategorie oder kein Recht – es gilt, was noch in der Beschreibung steht. */
  | { art: 'keine' };

/** Die Kategorie – `null`, wenn es sie nicht gibt oder man sie nicht sehen darf. Vorübergehendes wirft. */
async function kategorie(p: VersionPort, modul: number): Promise<number | null> {
  try {
    return await kategorieSuchen(p, modul, ANSICHTEN_KATEGORIE.kuerzel);
  } catch (e) {
    if (istDauerhaftLeer(p, e)) return null;
    throw e;
  }
}

/** **Die Ansichten einer Veranstaltung lesen.** Wirft bei allem Vorübergehenden (und wenn niemand mehr angemeldet ist). */
export async function ansichtenLesen(
  p: VersionPort,
  modul: number,
  gruppe: number,
): Promise<AnsichtenGelesen> {
  const kat = await kategorie(p, modul);
  if (kat === null) return { art: 'keine' };
  const l = await dokumentLesen<Inhalt>(p, modul, kat, ansichtenArt(gruppe));
  if (!l.ok) {
    if (l.grund === 'kein-recht') return { art: 'keine' };
    throw fehlerAus(p, l.grund, ANSICHTEN_NICHT_EINGERICHTET);
  }
  if (!l.daten) return { art: 'keine' };
  // Ein kaputter Wert gilt als „keine Ansichten“ – aber er GILT (die alten aus der Beschreibung kommen nicht zurück).
  return {
    art: 'gespeichert',
    ansichten: ansichtenPruefen(l.daten.inhalt.ansichten) ?? [],
    version: l.daten.version,
  };
}

const gleich = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * **Die Ansichten einer Veranstaltung speichern** – nur, wenn sie sich vom gespeicherten Wert unterscheiden; danach
 * nachgelesen. Wirft bei JEDEM Fehlschlag (kein Recht, keine Kategorie → `verweigert`). `von` = Personen-Nr. (unbekannt → 0);
 * ein Name wird nicht gespeichert.
 */
export async function ansichtenSpeichern(
  p: VersionPort,
  modul: number,
  gruppe: number,
  ansichten: EigeneAnsicht[],
  von: number | null,
  verweigert: string = ANSICHTEN_NICHT_EINGERICHTET,
): Promise<'gespeichert' | 'unveraendert'> {
  const geprueft = ansichtenPruefen(ansichten);
  if (!geprueft) throw p.fehler(422, 'Eine Ansicht ist ungültig und wurde nicht gespeichert.');
  const kat = await kategorie(p, modul);
  if (kat === null) throw p.fehler(403, verweigert);
  const d = ansichtenArt(gruppe);
  const l = await dokumentLesen<Inhalt>(p, modul, kat, d);
  if (!l.ok) throw fehlerAus(p, l.grund, verweigert);
  if (l.daten && gleich(l.daten.inhalt.ansichten, geprueft)) return 'unveraendert';
  const r = await dokumentSpeichern<Inhalt>(
    p,
    modul,
    kat,
    d,
    { ansichten: geprueft },
    { personId: von ?? 0, name: '' },
    l.daten?.version ?? null,
    verweigert,
  );
  if (!r.ok) throw fehlerAus(p, r.grund, verweigert);
  return 'gespeichert';
}

/**
 * **Alte Ansichten aus der Beschreibung umziehen.** Wirft nie. `true` = es steht nachweislich ein Wert für diese
 * Veranstaltung da (eben geschrieben und nachgelesen – oder schon vorher, dann gilt der). Nur dann darf der Aufrufer die
 * Ansichten aus der Beschreibung nehmen; bei `false` (nicht eingerichtet, kein Recht, vorübergehend, nicht angekommen)
 * bleiben sie dort stehen.
 */
export async function ansichtenUmziehen(
  p: VersionPort,
  modul: number,
  gruppe: number,
  alt: EigeneAnsicht[],
  von: number | null,
): Promise<boolean> {
  try {
    const kat = await kategorie(p, modul);
    if (kat === null) return false;
    const d = ansichtenArt(gruppe);
    const l = await dokumentLesen<Inhalt>(p, modul, kat, d);
    if (!l.ok) return false;
    if (l.daten) return true;
    const r = await dokumentSpeichern<Inhalt>(
      p,
      modul,
      kat,
      d,
      { ansichten: alt },
      { personId: von ?? 0, name: '' },
      null,
      ANSICHTEN_NICHT_EINGERICHTET,
    );
    // Konflikt: Ein anderer hat inzwischen einen Wert geschrieben – der steht da und gilt.
    return r.ok || (r.grund === 'konflikt' && !!r.jetzt);
  } catch {
    return false;
  }
}

/**
 * **Die Ansichten einer gelöschten Veranstaltung entfernen.** „Keine da“ ist Erfolg; alles andere wirft – der Aufrufer
 * entscheidet, ob es stört (beim endgültigen Löschen nur ein Hinweis in der Konsole).
 */
export async function ansichtenEntfernen(
  p: VersionPort,
  modul: number,
  gruppe: number,
  verweigert: string = ANSICHTEN_NICHT_EINGERICHTET,
): Promise<void> {
  const kat = await kategorie(p, modul);
  if (kat === null) return;
  const d = ansichtenArt(gruppe);
  const l = await dokumentLesen<Inhalt>(p, modul, kat, d);
  if (!l.ok) throw fehlerAus(p, l.grund, verweigert);
  if (!l.daten) return;
  const r = await dokumentEntfernen<Inhalt>(p, modul, kat, d, l.daten.version, verweigert);
  if (!r.ok) throw fehlerAus(p, r.grund, verweigert);
}

/**
 * **Kategorie anlegen und Rechte ergänzen** – nur mit „Berechtigungen verwalten“ (Admin). Wiederholbar: legt nur an, was
 * fehlt, entzieht nie etwas, liest jedes Ziel nach (wie `vorlagenAblageSichern`). Die Träger von „Anmeldungen sehen“
 * bekommen Kategorie sehen, Daten sehen, anlegen und ändern.
 */
export async function ansichtenAblageSichern(
  ct: CtPort,
  modul: ModulPort,
  verweigert: string,
): Promise<{ kategorie: number }> {
  const modulId = await modulSuchen(modul, 'Die Erweiterung „Anmeldungen“');
  const kat = await kategorieSicherstellen(modul, modulId, ANSICHTEN_KATEGORIE, verweigert);
  const n = await datenRechteLesen(ct);
  const soll: SollRecht[] = [
    { authId: n.kategorieSehen, name: 'Kategorie „Ansichten“ sehen', dataId: kat },
    { authId: n.datenSehen, name: 'Daten „Ansichten“ sehen', dataId: kat },
    { authId: n.datenAnlegen, name: 'Daten „Ansichten“ anlegen', dataId: kat },
    { authId: n.datenAendern, name: 'Daten „Ansichten“ ändern', dataId: kat },
  ];
  await traegerRechteErgaenzen(ct, n, soll);
  return { kategorie: kat };
}
