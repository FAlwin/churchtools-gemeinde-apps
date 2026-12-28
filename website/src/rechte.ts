/**
 * **Wer darf was – lesen und setzen** (Bauplan Website W3b-1, E-W21). Die Regeln stehen in `@shared/website/rechte` (Stufen,
 * Soll, Stufe aus den Rechten), die Mechanik (Soll gegen Ist, Entziehen, Nachschieben, Nachlesen) in
 * `@shared/ct/rollenRechte` – hier wird nur bei ChurchTools gelesen und geschrieben.
 *
 * **Ablauf beim Setzen:** Rechte-Nummern aus den Definitionen → Rollen der Gruppe frisch lesen (nur deren Rollen werden
 * angefasst, auch wenn die Wahl etwas anderes enthielte) → ausrichten und nachlesen. Ein Fehler wird **geworfen**, nichts
 * wird zurückgenommen (vorübergehend ist nicht ungültig); ein zweiter Versuch ergänzt den Rest. Hat ChurchTools nach dem
 * Setzen etwas anderes, als verlangt war, wirft es `NichtUebernommen` – ein `204` ist kein Beleg. **Danach** (W3b-3) wird
 * festgehalten, welche Rollen die Leitung sind (`leitungFesthalten`) – für die Mails im Freigabe-Weg.
 *
 * **Untergruppen (W3b-4a, E-W28):** Die direkten Untergruppen der Gruppe „Website“ (`/groups/hierarchies`) und welche davon
 * eingerichtet sind (ihre `veroeffentlicht-g<ID>`) werden bei jedem Lesen und Setzen **frisch** gelesen (`untergruppenLesen`) –
 * so gehören die Rechte an allen eingerichteten Untergruppen immer zum Soll der Website-Rollen, und „Rechte setzen“ bei der
 * Website entzieht sie nicht.
 *
 * **Bildablage (W4-1, E-W33):** `rechteSetzen` und `untergruppeRechteSetzen` stellen vor dem Ausrichten die Wiki-Kategorie der Bilder
 * sicher (`bildablageDa`, Wert `website-bilder`); gelesen wird der Wert von `ladeWerDarfWas`/`pruefeRechte` – **ohne etwas anzulegen**. Eine Untergruppe richtet `untergruppeRechteSetzen` ein: Kategorie sicherstellen → Rechte ihrer
 * Rollen → **danach** die Rollen der Website nachziehen (mit ihren heutigen Stufen) → ihre Leitung festhalten.
 */
import {
  datenRechteNummernAus,
  gruppenRollenAus,
  entzogenMeldung,
  rechteAusrichten,
  rechteDerRollen,
  type Recht,
  rollenLesen,
  type GruppenRolle,
} from '@shared/ct/rollenRechte';
import {
  MODUL_KUERZEL,
  rechteHinweis,
  sollRechte,
  stufenAus,
  stufenZumNachziehen,
  untergruppenHinweise,
  verwaltetVon,
  websiteHinweis,
  wikiNummernAus,
  type Kategorien,
  type RolleIst,
  type RollenStufe,
  type UntergruppeStand,
  type UntergruppenKategorie,
  type WebsiteHinweis,
  type WebsiteNummern,
} from '@shared/website/rechte';
import { bildablageSicherstellen, type BilderPort } from '@shared/website/bilder';
import { bilderAusWerten } from '@shared/website/mailWerte';
import {
  baudienstKategorie,
  kuerzelBaudienst,
  untergruppenAus,
  untergruppenKategorie,
  untergruppenKategorienAus,
} from '@shared/website/einrichten';
import { leitungSetzen } from '@shared/website/mailWerte';
import { gruppenAus } from '@shared/ct/gruppen';
import {
  kategorieAusListe,
  kategorienLesen,
  kategorieSicherstellen,
  werteLesen,
} from '@shared/ct/modulDaten';
import type { RohHierarchie } from '@shared/organigramm/gruppen';
import { LeitungNichtFestgehalten, WebsiteNichtNachgezogen } from './leitungFehler';
import { ApiError, Entzogen, NichtUebernommen } from '@ui/ct/fehler';
import { modulId, modulPort } from '@ui/ct/modulPort';
import { ctAnfrage, ctDaten } from '@ui/ct/verbindung';

const NUR_ADMIN =
  'Rechte setzen darf nur, wer in ChurchTools „Personen administrieren“ (Berechtigungen verwalten) hat.';
const KATEGORIE_VERWEIGERT =
  'Eine Untergruppe einrichten darf nur, wer in ChurchTools bei der Erweiterung „Kategorien erstellen“ hat.';
const MODUL_WER = 'Die Erweiterung „Website“';

/** Die Nummern der Rechte – die der Erweiterung **und** die zwei Wiki-Rechte der Bildablage (W4-1), nie fest im Code. */
async function nummernLesen(): Promise<WebsiteNummern> {
  const definitionen = await ctDaten('/permissions/definitions');
  const n = datenRechteNummernAus(definitionen, MODUL_KUERZEL);
  if (!n)
    throw new ApiError(
      404,
      'Die Rechte der Erweiterung „Website“ fehlen in ChurchTools – ist sie mit dem Kürzel „website“ installiert?',
    );
  const wiki = wikiNummernAus(definitionen);
  if (!wiki)
    throw new ApiError(
      404,
      'Die Wiki-Rechte „Einzelne Wiki-Kategorien sehen / bearbeiten“ fehlen in ChurchTools – für die Bildablage der Website werden sie gebraucht.',
    );
  return { ...n, ...wiki };
}

/** Der Anschluss ans Wiki: der Speicher-Anschluss plus `POST` mit Antwort (die ID der neuen Kategorie steht nur dort). */
const wikiPort: BilderPort = {
  ...modulPort,
  async anlegen<T>(pfad: string, json: unknown, verweigert: string): Promise<T> {
    const body = await ctAnfrage<{ data?: T } | null>(pfad, {
      method: 'POST',
      body: JSON.stringify(json),
      verweigert,
    });
    return (body?.data ?? body) as T;
  },
};

/**
 * Die Wiki-Kategorie der Bildablage laut Wert `website-bilder` – `undefined`, wenn noch nicht eingerichtet. **Legt nichts an**
 * (das tut nur `bildablageDa`). Ein Lesefehler wird geworfen.
 */
async function bilderLesen(entwuerfe: number): Promise<number | undefined> {
  const modul = await modulId(MODUL_WER);
  return bilderAusWerten(await werteLesen(modulPort, modul, entwuerfe))?.kategorie;
}

/**
 * **Die Bildablage sicherstellen** (W4-1, E-W33) und die Kategorien samt ihrer Wiki-Kategorie zurückgeben – vor jedem Ausrichten,
 * das die Wiki-Rechte rechnet. Alles Weitere (vorhanden → wiederverwenden, anlegen, nachlesen, Wert schreiben) steht in
 * `bildablageSicherstellen`.
 */
async function bildablageDa(gruppe: number, kat: Kategorien): Promise<Kategorien> {
  const modul = await modulId(MODUL_WER);
  const b = await bildablageSicherstellen(
    wikiPort,
    { p: modulPort, modul, kategorie: kat.entwuerfe },
    await gruppenName(gruppe),
  );
  return { ...kat, bilder: b.kategorie };
}

/**
 * **Die Status-Kategorie des Bau-Dienstes** (W5-4a) laut Liste – `undefined`, wenn es sie nicht gibt oder man sie nicht sieht.
 * **Legt nichts an** (das tut `baudienstDa`). Ein Lesefehler wird geworfen.
 */
async function baudienstLesen(gruppe: number): Promise<number | undefined> {
  const modul = await modulId(MODUL_WER);
  return (
    kategorieAusListe(await kategorienLesen(modulPort, modul), kuerzelBaudienst(gruppe)) ??
    undefined
  );
}

/**
 * **Die Status-Kategorie sicherstellen** (W5-4a) und in `kat` eintragen – vor jedem Ausrichten, das ihr Soll (lesen für alle
 * Rollen) rechnet. Vorhanden → wiederverwendet, sonst angelegt und nachgelesen (`kategorieSicherstellen`). **Das ist der Weg, auf
 * dem eine schon eingerichtete Website sie bekommt** („Rechte setzen“), wie die Bildablage (W4-1).
 */
async function baudienstDa(gruppe: number, kat: Kategorien): Promise<Kategorien> {
  const modul = await modulId(MODUL_WER);
  const id = await kategorieSicherstellen(
    modulPort,
    modul,
    baudienstKategorie(gruppe, await gruppenName(gruppe)),
    KATEGORIE_VERWEIGERT,
  );
  return { ...kat, baudienst: id };
}

/** Die aktiven Rollen der Gruppe – für die Wahl der Stufen beim Einrichten (noch ohne Kategorien, also ohne Rechte zu lesen). */
export async function ladeRollen(gruppe: number): Promise<GruppenRolle[]> {
  return gruppenRollenAus(await rollenLesen(modulPort, gruppe));
}

export interface WerDarfWas {
  rollen: GruppenRolle[];
  /** Die Stufe je Rolle, abgeleitet aus den Rechten in ChurchTools (`abweicht` = von Hand verändert). */
  ist: RolleIst[];
  /** Die direkten Untergruppen der Gruppe (W3b-4a) – eingerichtet oder nicht. */
  untergruppen: UntergruppeStand[];
  /** Ist die Bildablage eingerichtet (Wert `website-bilder` da)? Gelesen, nie angelegt (W4-1). */
  bildablage: boolean;
  /** Ist die Status-Kategorie des Bau-Dienstes da (W5-4a)? Gelesen, nie angelegt. */
  baudienst: boolean;
}

/** Eine Untergruppe, wie sie frisch aus ChurchTools kommt – noch ohne Rollen. */
interface Untergruppe {
  gruppe: number;
  /** Ihre Veröffentlicht-Kategorie – `null`: nicht eingerichtet. */
  kategorie: number | null;
}

/**
 * **Die Untergruppen der Website, frisch gelesen** (W3b-4a): die direkten Kinder aus `/groups/hierarchies` und, welche davon
 * eine Kategorie haben. Ein Lesefehler wird geworfen – nie „keine Untergruppen“ (sonst entzöge das Ausrichten ihre Rechte).
 */
async function untergruppenLesen(gruppe: number): Promise<Untergruppe[]> {
  const modul = await modulId(MODUL_WER);
  const [hierarchie, liste] = await Promise.all([
    ctDaten<RohHierarchie[] | null>('/groups/hierarchies'),
    kategorienLesen(modulPort, modul),
  ]);
  const kinder = untergruppenAus(hierarchie, gruppe);
  const eingerichtet = untergruppenKategorienAus(liste, kinder);
  return kinder.map((g) => ({
    gruppe: g,
    kategorie: eingerichtet.find((u) => u.gruppe === g)?.kategorie ?? null,
  }));
}

/**
 * Die Kategorien samt aller eingerichteten Untergruppen – das, wogegen das Soll der Website gerechnet wird. **`...kat` nimmt alles
 * mit, was schon dasteht – auch `bilder`** (W4-1): Ein Neuaufbau Feld für Feld ließ die Bildablage fallen, und „Rechte setzen“
 * hätte die Wiki-Rechte wieder entzogen.
 */
function mitUntergruppen(kat: Kategorien, untergruppen: readonly Untergruppe[]): Kategorien {
  return {
    ...kat,
    untergruppen: untergruppen.flatMap((u) =>
      u.kategorie === null ? [] : [{ gruppe: u.gruppe, kategorie: u.kategorie }],
    ),
  };
}

/**
 * Der Name einer Gruppe für die Anzeige (`/groups/{id}`); ohne lesbaren Namen „Gruppe 347“. Auch für die Bereiche in „Seite
 * einstellen“ (W3b-4b) – dieselben Namen wie hier.
 */
export async function gruppenName(gruppe: number): Promise<string> {
  const roh = await ctDaten<{ id?: unknown; name?: unknown } | null>(`/groups/${gruppe}`);
  return gruppenAus(roh ? [roh] : [])[0]?.name ?? `Gruppe ${gruppe}`;
}

/**
 * **Die Rollen der Gruppe und ihre Stufen, wie ChurchTools sie heute hat** – samt der Untergruppen (W3b-4a). Es wird nichts
 * gespeichert – die Rechte sind die einzige Quelle. Ein Lesefehler wird geworfen (nie „keine Rechte“).
 */
export async function ladeWerDarfWas(gruppe: number, kat: Kategorien): Promise<WerDarfWas> {
  const [nummern, roh, unter, bilder, baudienst] = await Promise.all([
    nummernLesen(),
    rollenLesen(modulPort, gruppe),
    untergruppenLesen(gruppe),
    bilderLesen(kat.entwuerfe),
    baudienstLesen(gruppe),
  ]);
  const voll = mitUntergruppen(
    {
      ...kat,
      ...(bilder === undefined ? {} : { bilder }),
      ...(baudienst === undefined ? {} : { baudienst }),
    },
    unter,
  );
  const rollen = gruppenRollenAus(roh);
  const rechte = await rechteDerRollen(
    modulPort,
    rollen.map((r) => r.id),
  );
  const untergruppen = await Promise.all(
    unter.map(async (u): Promise<UntergruppeStand> => {
      const [name, uRoh] = await Promise.all([
        gruppenName(u.gruppe),
        rollenLesen(modulPort, u.gruppe),
      ]);
      const uRollen = gruppenRollenAus(uRoh);
      if (u.kategorie === null) return { ...u, name, rollen: uRollen, ist: [] };
      const ids = uRollen.map((r) => r.id);
      const uRechte = await rechteDerRollen(modulPort, ids);
      return {
        ...u,
        name,
        rollen: uRollen,
        ist: stufenAus(ids, uRechte, voll, nummern, { gruppe: u.gruppe, kategorie: u.kategorie }),
      };
    }),
  );
  return {
    rollen,
    ist: stufenAus(
      rollen.map((r) => r.id),
      rechte,
      voll,
      nummern,
    ),
    untergruppen,
    bildablage: bilder !== undefined,
    baudienst: baudienst !== undefined,
  };
}

/**
 * Die Rechte dieser Rollen ausrichten und nachlesen – der eine Weg für die Website und jede Untergruppe. Wirft
 * `NichtUebernommen` (mit `was`), wenn ChurchTools nach dem Setzen etwas anderes hat. Liefert, was dort bewusst entzogen ist und
 * darum so blieb: Das ist ein Dauerzustand – der Aufrufer macht alles Übrige fertig und wirft erst **zuletzt** `Entzogen`.
 */
async function ausrichten(
  rollen: readonly RollenStufe[],
  kat: Kategorien,
  nummern: WebsiteNummern,
  was: string,
  unter?: UntergruppenKategorie,
): Promise<Recht[]> {
  const a = await rechteAusrichten(modulPort, {
    rollen: rollen.map((r) => r.rolle),
    soll: sollRechte(rollen, kat, nummern, unter),
    verwaltet: verwaltetVon(kat, nummern),
    modulSehen: nummern.modulSehen,
    verweigert: NUR_ADMIN,
  });
  if (a.fehlt.length > 0 || a.nochDa.length > 0) throw new NichtUebernommen(was);
  return a.entzogen;
}

/** Nur Rollen, die die Wahl nennt UND die zu dieser Gruppe gehören – alles andere bleibt unberührt. */
async function eigeneWahl(
  gruppe: number,
  wahl: readonly RollenStufe[],
): Promise<{ rollen: RollenStufe[]; namen: { id: number; name: string }[] }> {
  const namen = gruppenRollenAus(await rollenLesen(modulPort, gruppe));
  const eigene = new Set(namen.map((r) => r.id));
  return { rollen: wahl.filter((w) => eigene.has(w.rolle)), namen };
}

const leitungsRollen = (wahl: readonly RollenStufe[]): number[] =>
  wahl.filter((r) => r.stufe === 'leitung').map((r) => r.rolle);

/**
 * **Rechte setzen (Gruppe „Website“):** richtet die Rechte der Rollen auf die gewählten Stufen aus – einschließlich der
 * Kategorien aller eingerichteten Untergruppen (W3b-4a: sonst entzöge das Ausrichten sie). Entzogen wird nur, was auf unsere
 * Kategorien zeigt. Rollen, die nicht zu dieser Gruppe gehören, werden ignoriert.
 */
export async function rechteSetzen(
  gruppe: number,
  kat: Kategorien,
  wahl: readonly RollenStufe[],
): Promise<void> {
  const nummern = await nummernLesen();
  const { rollen, namen } = await eigeneWahl(gruppe, wahl);
  // Erst die Bildablage (Kategorie, Seite, Wert – alles nachgelesen), dann die Rechte daran.
  const mitBildern = await bildablageDa(gruppe, kat);
  // Ebenso die Status-Kategorie des Bau-Dienstes (W5-4a) – ihr Lesen gehört zum Soll jeder Rolle.
  const mitBaudienst = await baudienstDa(gruppe, mitBildern);
  const voll = mitUntergruppen(mitBaudienst, await untergruppenLesen(gruppe));
  const entzogen = await ausrichten(rollen, voll, nummern, 'die Rechte der Rollen');
  await leitungFesthalten(kat.entwuerfe, leitungsRollen(rollen), null);
  if (entzogen.length > 0) throw new Entzogen(entzogenMeldung(entzogen, namen));
}

/**
 * **Eine Untergruppe einrichten oder ihre Stufen ändern** (W3b-4a, nur wer Rechte setzen darf). Der Ablauf, jeder Schritt
 * nachgelesen:
 * 1. Ist es (noch) eine direkte Untergruppe der Website? Sonst nichts tun.
 * 2. Ihre Kategorie `veroeffentlicht-g<ID>` sicherstellen (vorhanden → wiederverwendet).
 *    Ebenso die Bildablage (W4-1) – auch die Rollen der Untergruppe bekommen die Wiki-Rechte an ihr.
 * 3. Die Rechte ihrer Rollen ausrichten.
 * 4. **Danach die Rollen der Website nachziehen**, damit sie die neue Kategorie lesen bzw. schreiben – mit ihren **heutigen**
 *    Stufen (`stufenZumNachziehen`), nicht neu vorbelegt; eine abweichende Rolle bleibt unberührt.
 * 5. Die Leitung der Untergruppe festhalten (`website-leitung` mit `gruppe`).
 *
 * Scheitert Schritt 4, ist die Untergruppe eingerichtet, die Website-Rollen aber noch nicht – das sagt
 * `WebsiteNichtNachgezogen`. Ein zweiter Versuch holt den Rest nach (Soll gegen Ist ändert dann nur, was fehlt).
 */
export async function untergruppeRechteSetzen(
  website: number,
  kat: Kategorien,
  unter: { id: number; name: string },
  wahl: readonly RollenStufe[],
): Promise<void> {
  const nummern = await nummernLesen();
  const vorher = await untergruppenLesen(website);
  if (!vorher.some((u) => u.gruppe === unter.id))
    throw new ApiError(
      409,
      `„${unter.name}“ ist keine direkte Untergruppe der Website mehr. Bitte neu laden.`,
    );
  const modul = await modulId(MODUL_WER);
  const kategorie = await kategorieSicherstellen(
    modulPort,
    modul,
    untergruppenKategorie(unter.id, unter.name),
    KATEGORIE_VERWEIGERT,
  );
  const eigene: UntergruppenKategorie = { gruppe: unter.id, kategorie };
  // Auch die Rollen der Untergruppe bekommen die Wiki-Rechte an der Bildablage – sie muss also da sein.
  const mitBildern = await bildablageDa(website, kat);
  const mitBaudienst = await baudienstDa(website, mitBildern);
  const voll = mitUntergruppen(
    mitBaudienst,
    vorher.map((u) => (u.gruppe === unter.id ? { gruppe: u.gruppe, kategorie } : u)),
  );
  const { rollen, namen } = await eigeneWahl(unter.id, wahl);
  const alleNamen = namen.map((r) => ({ ...r, name: `${r.name} (${unter.name})` }));
  const entzogen = await ausrichten(
    rollen,
    voll,
    nummern,
    `die Rechte der Rollen von „${unter.name}“`,
    eigene,
  );

  // Die Website-Rollen mit ihren heutigen Stufen nachziehen – sonst lesen sie die neue Kategorie nicht.
  try {
    const ober = gruppenRollenAus(await rollenLesen(modulPort, website));
    const oberRollen = ober.map((r) => r.id);
    alleNamen.push(...ober);
    const oberIst = await rechteDerRollen(modulPort, oberRollen);
    entzogen.push(
      ...(await ausrichten(
        stufenZumNachziehen(oberRollen, oberIst, voll, nummern),
        voll,
        nummern,
        'die Rechte der Website-Rollen',
      )),
    );
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) throw e;
    throw new WebsiteNichtNachgezogen(unter.name);
  }
  await leitungFesthalten(kat.entwuerfe, leitungsRollen(rollen), unter.id);
  if (entzogen.length > 0) throw new Entzogen(entzogenMeldung(entzogen, alleNamen));
}

/**
 * **Wer die Leitung ist, festhalten** – der EINE Schreiber des Werts `website-leitung` (`mailWerte.ts`): nur hier, wo der Admin
 * die Stufen festlegt, und erst **nach** dem Setzen der Rechte. Ein Redakteur, der einreicht, kann die Stufen nicht lesen (nur
 * der Admin kann es) und liest stattdessen diesen Wert, um die Leitung zu benachrichtigen. Je Gruppe ein Wert (W3b-4a):
 * `gruppe = null` = die Gruppe „Website“. Abgemeldet (401) kommt unverändert an; jeder andere Fehler wird zu
 * `LeitungNichtFestgehalten`.
 */
async function leitungFesthalten(
  entwuerfe: number,
  rollen: number[],
  gruppe: number | null,
): Promise<void> {
  try {
    const modul = await modulId(MODUL_WER);
    await leitungSetzen({ p: modulPort, modul, kategorie: entwuerfe }, rollen, gruppe);
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) throw e;
    throw new LeitungNichtFestgehalten();
  }
}

/**
 * **Prüfung beim Start (nur wer Rechte setzen darf):** weichen die Rechte der Rollen vom Soll ab, oder gibt es eine Untergruppe,
 * die noch nicht eingerichtet ist bzw. deren Rechte abweichen (W3b-4a)? Liefert den Hinweis – oder `null`, wenn alles stimmt.
 * Scheitert das Lesen, kommt auch `null` (ein Hinweis soll nie wegen eines Aussetzers erscheinen, und die Seite selbst darf
 * daran nicht scheitern); der Admin sieht den Stand ohnehin unter „Wer darf was“.
 */
export async function pruefeRechte(
  gruppe: number,
  kat: Kategorien,
): Promise<WebsiteHinweis | null> {
  try {
    const w = await ladeWerDarfWas(gruppe, kat);
    return websiteHinweis(
      rechteHinweis(w.rollen, w.ist),
      untergruppenHinweise(w.untergruppen),
      !w.bildablage,
      !w.baudienst,
    );
  } catch {
    return null;
  }
}
