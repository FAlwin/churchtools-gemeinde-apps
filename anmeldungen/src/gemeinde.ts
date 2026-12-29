import { ApiError } from '@ui/ct/fehler';
import { ctDaten } from '@ui/ct/verbindung';
import { modulId, modulPort } from '@ui/ct/modulPort';
import {
  inhaltAus,
  kategorieSuchen,
  wertAendern,
  wertAnlegen,
  werteLesen,
} from '@shared/ct/modulDaten';
import {
  ART,
  FASSUNG,
  KATEGORIE_KUERZEL,
  ablageAus,
  gemeindeEinstellungenLesen,
  unserWert,
  type Ablage,
  type GemeindeEinstellungen,
} from '@ui/anmeldeformular/gemeindeAblage';
import { formularAdresseAus, herkunftVon } from '@shared/anmeldung/oeffentlich';
import { linksSauber, type RechtsLinks } from '@shared/anmeldung/rechtsLinks';
import { zahlartenSauber } from '@shared/anmeldung/zahlung';
import {
  vorgabenVorschlag,
  type NeuePersonVorgaben,
  type Stammdaten,
} from '@shared/anmeldung/vorbereiten';
import { stammdaten } from './einrichten';
import { WEG_ZUR_EINRICHTUNG } from '@shared/anmeldung/einstellungenKategorie';

/**
 * **Was für die ganze Gemeinde gilt** (A6-2, #548) – zuerst die Vorgaben für neue Personen (Alwin, 14.10.2026:
 * „einmal je Gemeinde“). Abgelegt im Datenbereich der Erweiterung (wie die Einstellungen der Musik-App): eine
 * Kategorie mit einem Wert, darin JSON. Ein Gruppen-Admin legt sie fest; ohne gespeicherte Einstellung gilt der
 * Vorschlag („Interessent“, dazu Standort und Bereich, wenn es genau einen gibt).
 *
 * Dazu die **Adresse der Formular-Seite** (Alwin, 14.10.2026): Jede Gemeinde legt das öffentliche Formular auf
 * ihren eigenen Webspace – „Voraussetzung für diese Extension, auf keinen Fall soll unsere Domain da sichtbar
 * werden“. Ohne Adresse gibt es keinen Link, und die Erweiterung zeigt nur, was einzurichten ist.
 *
 * Seit A7-2 die **Zahlarten** (Alwin, 19.10.2026: „je Gemeinde + je Veranstaltung“) – ohne Eintrag Überweisung, Bar,
 * PayPal; eine Veranstaltung kann einzelne abwählen.
 *
 * Wer die Kategorie in ChurchTools nicht sehen darf, bekommt eine leere Liste (gemessen, Musik-App) – dann gilt
 * der Vorschlag bzw. „keine Adresse“. Netz, Drosselung, 5xx **werfen**: Ein Aussetzer darf nicht still die Wahl der
 * Gemeinde ersetzen.
 */

export { KATEGORIE_KUERZEL, type GemeindeEinstellungen };

const VERWEIGERT = 'ChurchTools erlaubt dir nicht, die Einstellungen der Anmeldungen zu speichern.';

/** Ohne Ablage wird nichts gespeichert – angelegt wird sie nur in der Einrichtung, nach der Vorschau (ER-6a). */
const NICHT_EINGERICHTET = `Die Einstellungen lassen sich noch nicht speichern: In ChurchTools fehlt die Ablage dafür oder dein Recht daran. ${WEG_ZUR_EINRICHTUNG}`;

/**
 * **Der gespeicherte Wert, streng gelesen** – für die Einrichtung: `null` nur, wenn es Ablage oder Wert nicht gibt; ein
 * fehlendes Recht an den Daten **wirft** (dort ist „nicht lesbar“ nie „fehlt“, anders als bei `gemeindeEinstellungen`).
 */
export async function gemeindeWert(): Promise<GemeindeEinstellungen | null> {
  const modul = await modulId('Die Erweiterung „Anmeldungen“');
  const kategorie = await kategorieSuchen(modulPort, modul, KATEGORIE_KUERZEL);
  if (kategorie === null) return null;
  const w = unserWert(await werteLesen(modulPort, modul, kategorie));
  return w ? ablageAus(w) : null;
}

/** **Nur die Vorgaben für neue Personen speichern** (Einrichtung) – Adresse, Zahlarten und Einladung bleiben stehen. */
export async function vorgabenSpeichern(neuePersonen: NeuePersonVorgaben): Promise<void> {
  await ablageSchreiben({ neuePersonen });
}

/** Was gespeichert ist – „nichts“, wenn es keine Einstellungen gibt oder man sie nicht sehen darf. */
export async function gemeindeEinstellungen(): Promise<GemeindeEinstellungen> {
  return gemeindeEinstellungenLesen(modulPort, () => modulId('Die Erweiterung „Anmeldungen“'));
}

/** Die gespeicherten Vorgaben für neue Personen – `null`, wenn es keine gibt oder man sie nicht sehen darf. */
export async function gespeicherteVorgaben(): Promise<NeuePersonVorgaben | null> {
  return (await gemeindeEinstellungen()).neuePersonen;
}

/** Die Adresse der Formular-Seite – `null`, solange keine eingerichtet ist (dann gibt es keinen Link). */
export async function formularAdresse(): Promise<string | null> {
  return (await gemeindeEinstellungen()).formularAdresse;
}

/**
 * **Was beim Freigeben gilt** – die gespeicherten Vorgaben, sonst der Vorschlag. Gespeichertes, das es in
 * ChurchTools nicht mehr gibt (Standort gelöscht), zählt nicht: Dann gilt der Vorschlag, und ist der unvollständig,
 * sagt das Freigeben, dass ein Admin es festlegen muss.
 */
export async function gemeindeVorgaben(s?: Stammdaten): Promise<Partial<NeuePersonVorgaben>> {
  const [gespeichert, daten] = await Promise.all([gespeicherteVorgaben(), s ?? stammdaten()]);
  const gibt = (liste: { id: number }[], id: number) => liste.some((x) => x.id === id);
  if (
    gespeichert &&
    gibt(daten.status, gespeichert.statusId) &&
    gibt(daten.standorte, gespeichert.campusId) &&
    gibt(daten.bereiche, gespeichert.departmentId)
  )
    return gespeichert;
  return vorgabenVorschlag(daten);
}

/**
 * **Den Wert der Gemeinde schreiben** – lesen, zusammenführen, schreiben, nachlesen. Die EINE Stelle für beide
 * Schreibwege (Fenster „Einstellungen der Gemeinde“ und „Einladung zu ChurchTools einrichten“, L4): Jeder ändert nur
 * seine Teile, alles andere im Wert bleibt stehen – sonst löschte ein späteres „Speichern“ die Einladungsgruppe still.
 * Ein „201“ beweist nicht, dass der Wert dasteht (Lehre vom 11.08.2026). Gibt den geschriebenen Wert zurück.
 */
async function ablageSchreiben(teil: Partial<Omit<Ablage, 'art' | 'fassung'>>): Promise<Ablage> {
  const modul = await modulId('Die Erweiterung „Anmeldungen“');
  const kategorie = await kategorieSuchen(modulPort, modul, KATEGORIE_KUERZEL);
  if (kategorie === null) throw new ApiError(403, NICHT_EINGERICHTET);
  const vorhanden = unserWert(await werteLesen(modulPort, modul, kategorie));
  const alt = vorhanden ? inhaltAus<Ablage>(vorhanden, ART, FASSUNG) : null;
  const neu: Ablage = { ...alt, ...teil, art: ART, fassung: FASSUNG };
  const text = JSON.stringify(neu);
  if (vorhanden) await wertAendern(modulPort, modul, kategorie, vorhanden.id, text, VERWEIGERT);
  else await wertAnlegen(modulPort, modul, kategorie, text, VERWEIGERT);
  const nachher = unserWert(await werteLesen(modulPort, modul, kategorie));
  if (nachher?.value !== text)
    throw new ApiError(
      502,
      'ChurchTools hat die Einstellungen nicht übernommen. Bitte erneut versuchen.',
    );
  return neu;
}

/**
 * **Speichern** (wer in der Kategorie Daten erstellen und bearbeiten darf; das prüft ChurchTools) – und nachlesen (`ablageSchreiben`). Die
 * Einladungsgruppe (L4) bleibt dabei stehen.
 */
export async function speichereGemeindeEinstellungen(g: {
  neuePersonen: NeuePersonVorgaben;
  formularAdresse: string;
  zahlarten: string[];
  /** Impressum und Datenschutzerklärung – leer heißt „keine“; fehlt die Angabe, bleibt der gespeicherte Stand. */
  links?: RechtsLinks;
}): Promise<void> {
  const adresse = formularAdresseAus(g.formularAdresse);
  if (!adresse)
    throw new ApiError(422, 'Bitte eine gültige https-Adresse für das Formular eintragen.');
  const zahlarten = zahlartenSauber(g.zahlarten);
  if (zahlarten.length === 0) throw new ApiError(422, 'Bitte mindestens eine Zahlart eintragen.');
  await ablageSchreiben({
    neuePersonen: g.neuePersonen,
    formularAdresse: adresse,
    zahlarten,
    ...(g.links ? { links: linksSauber(g.links) } : {}),
  });
}

/**
 * **Die Einladungsgruppe festhalten** (L4) – nur ihre Nummer, alles andere im Wert bleibt. Erst aufgerufen, wenn die
 * Gruppe nachgelesen fertig eingerichtet ist (`einladung.ts`).
 */
export async function einladungGruppeMerken(id: number): Promise<void> {
  await ablageSchreiben({ einladungGruppe: id });
}

/** Was die Prüfung der Formular-Seite ergeben hat. `erlaubt: null` = in ChurchTools nicht lesbar. */
export interface SeitenPruefung {
  erreichbar: boolean;
  erlaubt: boolean | null;
  herkunft: string;
}

/**
 * **Die Formular-Seite prüfen**, bevor die Adresse gespeichert wird: Ist sie erreichbar (ohne CORS lässt sich nur
 * „antwortet“ feststellen, nicht der Inhalt), und steht ihre Herkunft in ChurchTools als erlaubt
 * (`access_control_allow_origins`, gemessen A0)? Ohne den Eintrag blockt der Browser jede Anfrage des Formulars.
 */
export async function pruefeFormularSeite(adresse: string): Promise<SeitenPruefung> {
  const herkunft = herkunftVon(adresse);
  const erreichbar = await fetch(adresse, { mode: 'no-cors', cache: 'no-store' }).then(
    () => true,
    () => false,
  );
  let erlaubt: boolean | null = null;
  try {
    const c = await ctDaten<{ access_control_allow_origins?: string | string[] | null }>('/config');
    const roh = c?.access_control_allow_origins;
    const liste: unknown = typeof roh === 'string' ? JSON.parse(roh || '[]') : roh;
    if (Array.isArray(liste))
      erlaubt = liste.some((x) => String(x).replace(/\/+$/, '') === herkunft);
  } catch {
    erlaubt = null;
  }
  return { erreichbar, erlaubt, herkunft };
}
