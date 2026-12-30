/**
 * **Die Formularfelder in ChurchTools** (A5) – jedes Feld des Formulars ist ein Gruppenfeld, also eine Spalte
 * der Mitgliederliste (außer Name, E-Mail, Geburtsdatum und Adresse: die stehen an der Person). Gemessen an der
 * Test-Instanz (`docs/messung-a5-2026-10-13.md`):
 *
 * - Feld und Antworten umbenennen lässt vorhandene Antworten stehen (die ID bleibt).
 * - Eine gewählte Antwort entfernen oder das Feld löschen **löscht die Antworten still** → entfernen heißt bei
 *   vorhandenen Antworten **ausblenden** (Alwin, 13.10.2026), gelöscht wird nur, was noch niemand beantwortet hat.
 * - Antworten ohne ID legt ChurchTools neu an → immer die IDs mitschicken.
 *
 * Reihenfolge jedes Schreibens: erst prüfen (`pruefeFormular`), dann ChurchTools (nachgelesen), dann die
 * Einstellungen. Scheitert der letzte Schritt, bleibt höchstens eine überzählige Spalte – nie ein Feld im
 * Formular ohne Spalte.
 */
import { ctAlleSeiten, ctAnfrage, ctDaten } from '@ui/ct/verbindung';
import { ApiError } from '@ui/ct/fehler';
import {
  SYSTEMFELDER,
  ctAblage,
  ctZusatzSpalten,
  pruefeFormular,
  zusatzSchluessel,
  type Feld,
  type Formular,
  type OeffentlicheEinstellungen,
} from '@shared/anmeldung/formular';
import {
  ctFeldName,
  feldDefinition,
  optionenPlanen,
  type CtFeldDefinition,
  type CtOption,
} from '@shared/anmeldung/felder';
import {
  bereichVon,
  darf,
  kastenAnwenden,
  kastenSperre,
  type Bereich,
} from '@shared/anmeldung/baukasten';
import { kastenVon, type Kasten } from '@shared/anmeldung/teilnehmende';
import {
  bedingungenNachziehen,
  festeAntworten,
  umbenannteAntworten,
  type AntwortBedingung,
  type Bedingung,
  type RegelZiel,
} from '@shared/anmeldung/bedingungen';
import {
  darfVerlegen,
  freiSortierbar,
  regelAnwenden,
  standardStelleIn,
  verlegen,
  verlegenSperre,
  zuPersonenfragen,
} from '@shared/anmeldung/sortieren';
import { freiName } from '@shared/anmeldung/freieAntwort';
import { ersetzeFeld } from './baukastenEntwurf';
import { mitNachweisenUmbenannt } from '@shared/anmeldung/nachweisBedarf';
import { istLeer, rohWert } from '@shared/anmeldung/feldwert';
import { ADRESSE_TEILE } from '@shared/anmeldung/adresse';
import { ANREDE_CT } from '@shared/anmeldung/anrede';
import {
  NichtUebernommen,
  aendereEinstellungen,
  anmeldungenIn,
  einstellungenVon,
} from './einrichten';

export type { Bereich };

export interface CtFeld {
  id: number;
  name: string;
  note?: string | null;
  fieldTypeCode?: string;
  /** Sicherheitsstufe der Spalte (1–4) – die Nachweise prüfen sie nach dem Anlegen (N1b). */
  securityLevel?: number;
  options?: { id: string | number; name: string }[];
  useInRegistrationForm?: boolean;
  requiredInRegistrationForm?: boolean;
}

const json = (body: unknown) => JSON.stringify(body);

/**
 * Der Fragetyp, mit dem `feldDefinition` eine weitere Spalte beschreibt – nach ihrer Art in ChurchTools (Text, langer
 * Text, Zahl für die Summe einer Liste, F6a).
 */
const zusatzTyp = (code: string | undefined): Feld['typ'] =>
  code === 'text' ? 'text' : code === 'number' ? 'number' : 'textarea';

/** Die Gruppenfelder der Veranstaltung, je Nummer. */
export async function ctFelderLesen(id: number): Promise<Map<number, CtFeld>> {
  const roh = await ctDaten<{ type?: string; field?: CtFeld }[]>(`/groups/${id}/memberfields`);
  const m = new Map<number, CtFeld>();
  for (const f of roh) if (f.type === 'group' && f.field) m.set(f.field.id, f.field);
  return m;
}

export const optionenVon = (f: CtFeld | undefined) =>
  (f?.options ?? []).map((o) => ({ id: String(o.id), name: o.name }));

/** Wie oft ein Feld beantwortet ist – gesamt und je Antwortmöglichkeit (ID). */
export interface Beantwortet {
  gesamt: number;
  jeOption: Map<string, number>;
}

/**
 * **Wer hat was beantwortet?** – aus den Mitgliedern (angemeldet, Warteliste …). Ein nicht angekreuztes
 * Kästchen meldet ChurchTools als `'0'` (gemessen 12.10.2026) – das ist keine Antwort.
 */
export async function antwortenZaehlen(id: number): Promise<Map<number, Beantwortet>> {
  const mitglieder = await ctAlleSeiten<{ fields?: { id?: unknown; value?: unknown }[] }>(
    `/groups/${id}/members`,
    200,
  );
  const m = new Map<number, Beantwortet>();
  for (const p of mitglieder) {
    for (const f of p.fields ?? []) {
      const wert = rohWert(f.value);
      if (wert === null || istLeer(wert) || wert === '0') continue;
      const feldId = Number(f.id);
      const b = m.get(feldId) ?? { gesamt: 0, jeOption: new Map<string, number>() };
      // Auswahl: die ID der Antwort; Mehrfachauswahl (F5c): jede gewählte ID einzeln.
      b.gesamt++;
      for (const schluessel of Array.isArray(wert) ? wert : [wert])
        b.jeOption.set(schluessel, (b.jeOption.get(schluessel) ?? 0) + 1);
      m.set(feldId, b);
    }
  }
  return m;
}

type Aufbau = Pick<OeffentlicheEinstellungen, 'wer' | 'formular'>;

/**
 * Das Feld ins Formular übernehmen: ein vorhandenes an Ort und Stelle ersetzen, ein neues einordnen (`verlegen`,
 * dieselbe Regel wie beim Ziehen im Baukasten – dasselbe `darfVerlegen`, ein Verbot wird zum Fehler mit dem Grund statt zu
 * einem stillen „nichts passiert“). Mit `vorId` (`null` = wirklich ganz unten) wird zusätzlich dorthin verschoben –
 * auch in den anderen Bereich; ohne Angabe kommt ein neues Feld an die Standardstelle (`standardStelleIn`). Danach
 * ziehen die Bedingungen nach (F1c): umbenannte Antworten mit, entfernte fallen weg (`bedingungenNachziehen` –
 * dieselbe Stelle wie der Zwischenstand im Baukasten). Frei sortiert (G2) wird eine Frage, die jetzt auf eine
 * Personenfrage schaut, selbst zur Personenfrage – und eine Quelle steht nie neu hinter ihrer Bedingung. Ob frei sortiert
 * ist, entscheidet `e.wer` – der frisch gelesene Stand.
 */
function ersetzen(
  e: Aufbau,
  bereich: Bereich,
  feld: Feld,
  vorId: string | null | undefined,
  umbenannt: Record<string, string>,
): Formular {
  const { wer, formular } = e;
  const da = bereichVon(formular, feld.id);
  const stelle = vorId === undefined && !da ? standardStelleIn(e, bereich, feld.id) : vorId;
  if (stelle !== undefined) {
    const grund = darfVerlegen(e, feld, { bereich, vorId: stelle });
    if (grund) throw new ApiError(422, `Nicht hier: ${grund}`);
  }
  const mitFeld = ersetzeFeld(formular, feld);
  const ersetzt =
    stelle === undefined
      ? mitFeld
      : verlegen({ wer, formular: mitFeld }, feld.id, { bereich, vorId: stelle }, feld);
  const neu = zuPersonenfragen({
    wer,
    formular: bedingungenNachziehen(ersetzt, { feldId: feld.id, antworten: umbenannt }).formular,
  });
  quellenPruefen(e, neu);
  return neu;
}

/** Frei sortiert (G2): Steht eine Frage jetzt neu vor der, von der sie abhängt, wird nicht gespeichert. */
function quellenPruefen(e: Aufbau, neu: Formular): void {
  const sperre = freiSortierbar(e.wer) ? verlegenSperre(e, neu) : null;
  if (sperre) throw new ApiError(409, sperre);
}

/**
 * **Ein Feld speichern** – neu oder geändert. `antworten`: die Antworten im Baukasten, je mit der ChurchTools-ID,
 * aus der sie hervorgegangen sind (bei neuen ohne). Ohne Angabe werden `feld.antworten` über den Namen den
 * vorhandenen IDs zugeordnet (Ausblenden, Anlegen). `vorId`: wohin es kommt (vor dieses Feld, `null` = ganz
 * unten) – ohne Angabe bleibt ein vorhandenes Feld, wo es ist, und ein neues kommt an die Standardstelle.
 * Gibt die gespeicherten Einstellungen zurück.
 */
export async function feldSpeichern(
  id: number,
  bereich: Bereich,
  feld: Feld,
  antworten?: { text: string; altId?: string; von?: string }[],
  vorId?: string | null,
): Promise<OeffentlicheEinstellungen> {
  const e = await einstellungenVon(id);
  /** Das Feld, wie es zuletzt gespeichert war – für die umbenannte freie Antwort (F3c). */
  const zuletzt = [...e.formular.anmeldung, ...e.formular.person].find((x) => x.id === feld.id);
  const umbenannt = umbenannteAntworten(antworten, zuletzt, feld);
  const geplant = ersetzen(e, bereich, feld, vorId, umbenannt);
  const fehler = pruefeFormular(geplant);
  if (fehler.length) throw new ApiError(422, fehler.join(' '));

  let ctId: number | undefined = e.ctFelder[feld.id];
  let verborgen: string[] | undefined;
  const ablage = ctAblage(feld);
  if (ablage.ort === 'gruppenfeld' && (ctId !== undefined || feld.zustand !== 'aus')) {
    const { bisher, name } = await spalteUndName(id, ctId, feld.frage);
    let optionen: CtOption[] | undefined;
    // F5c: Eine ältere Mehrfachauswahl liegt als Text-Spalte – sie bleibt Text („Wandern, Spiele“): ChurchTools ändert
    // den Typ einer Spalte nicht (gemessen A5), und Optionen hätte sie keine. Neue werden ein `multiselect`.
    const alsText = feld.typ === 'multi' && !!bisher && bisher.fieldTypeCode !== 'multiselect';
    // Ja/Nein: die vorhandenen IDs behalten (sonst entstünden neue und die Wahl wäre weg) – seit F3c mit derselben
    // Planung wie eine Auswahl, denn die freie Antwort kann dazukommen, umbenannt werden oder wegfallen.
    if (
      feld.typ === 'radio' ||
      feld.typ === 'select' ||
      (feld.typ === 'multi' && !alsText) ||
      (feld.typ === 'janein' && bisher)
    ) {
      const gewaehlt = bisher
        ? new Set((await antwortenZaehlen(id)).get(bisher.id)?.jeOption.keys() ?? [])
        : new Set<string>();
      const alt = optionenVon(bisher);
      const nachName = (t: string) => alt.find((o) => o.name === t)?.id;
      const fest =
        feld.typ === 'janein'
          ? festeAntworten(feld).map((t) => ({ text: t, altId: nachName(t) }))
          : (antworten ?? feld.antworten.map((t) => ({ text: t, altId: nachName(t) })));
      // F3c: Die freie Antwort ist die letzte Option – umbenannt behält sie ihre ID (und damit jede Wahl).
      const frei = freiName(feld);
      const vorher = (zuletzt && freiName(zuletzt)) ?? frei;
      const geplant =
        frei === null
          ? fest
          : [...fest, { text: frei, altId: vorher ? nachName(vorher) : undefined }];
      const plan = optionenPlanen(alt, geplant, gewaehlt);
      optionen = plan.senden;
      verborgen = plan.verborgen.length ? plan.verborgen : undefined;
    }
    ctId = await spalteSpeichern(
      id,
      bisher,
      feldDefinition(alsText ? { ...feld, typ: 'text' } : feld, bereich, name, optionen)!,
      feld.frage,
    );
  }

  // Weitere Spalten des Felds (A6-2b: die Striche der Unterschrift; F3c: der Text der freien Antwort) – angelegt,
  // sobald das Feld eingeschaltet ist, danach mit ihm ein- und ausgeschaltet. Dieselbe Regel wie oben
  // (`spalteSpeichern`). Nie Pflicht in ChurchTools: Den Text gibt es nur, wenn die freie Antwort gewählt ist, und die
  // Pflicht prüft unser Formular (`pruefeAntworten`).
  const zusatz: Record<string, number> = {};
  const spalten = ctZusatzSpalten(feld);
  for (const z of spalten) {
    const zId = e.ctFelder[z.schluessel];
    if (zId === undefined && feld.zustand === 'aus') continue;
    const { bisher, name } = await spalteUndName(id, zId, z.name);
    const definition = feldDefinition(
      {
        ...feld,
        typ: zusatzTyp(z.fieldTypeCode),
        zustand: feld.zustand === 'aus' ? 'aus' : 'freiwillig',
      },
      bereich,
      name,
    )!;
    zusatz[z.schluessel] = await spalteSpeichern(id, bisher, definition, z.name);
  }
  // Fiel eine weitere Spalte weg (F3c: freie Antwort entfernt oder ohne Textfeld; F6a: „Summe zeigen“ aus), kommt sie
  // aus dem Anmeldeformular – die Werte darin bleiben stehen, wie bei einem ausgeblendeten Feld.
  for (const schluessel of zusatzSchluessel(e.ctFelder, feld.id)) {
    if (spalten.some((z) => z.schluessel === schluessel)) continue;
    const bisher = (await ctFelderLesen(id)).get(e.ctFelder[schluessel]);
    if (!bisher?.useInRegistrationForm) continue;
    const definition = feldDefinition(
      { ...feld, typ: zusatzTyp(bisher.fieldTypeCode), zustand: 'aus' },
      bereich,
      bisher.name,
    )!;
    await spalteSpeichern(id, bisher, definition, bisher.name);
  }

  // F4/E77: Adresse und Anrede liegen an der Person – ihre Personenfelder kommen ins Anmeldeformular (oder heraus).
  if (ablage.ort === 'person' && (ablage.feld === 'adresse' || ablage.feld === 'anrede'))
    await profilfelderImFormular(id, ablage.feld, feld.zustand !== 'aus');

  const gespeichert: Feld = { ...feld, verborgen };
  if (!gespeichert.verborgen) delete gespeichert.verborgen;
  return aendereEinstellungen(id, (frisch) => ({
    // N3b: „Nur wenn …“ bei den Nachweisen zieht umbenannte Antworten mit – wie die Bedingungen im Formular.
    ...mitNachweisenUmbenannt(frisch, feld.id, umbenannt),
    formular: ersetzen(frisch, bereich, gespeichert, vorId, umbenannt),
    ctFelder: {
      ...frisch.ctFelder,
      ...(ctId !== undefined ? { [feld.id]: ctId } : {}),
      ...zusatz,
    },
  }));
}

/** Welche Personenfelder im Anmeldeformular stehen – ihre Schlüssel (`street`, `zip`, `sexId` …). */
async function personenfelderImFormular(id: number): Promise<Set<string>> {
  const roh = await ctDaten<{ type?: string; field?: { dbField?: { key?: string } } }[]>(
    `/groups/${id}/memberfields`,
  );
  return new Set(
    roh.flatMap((f) => (f.type === 'person' && f.field?.dbField?.key ? [f.field.dbField.key] : [])),
  );
}

export type ProfilBaustein = 'adresse' | 'anrede';
/** Die eingebauten Nummern von Straße, PLZ, Ort – die Schlüssel selbst stehen in `adresse.ts`. */
const ADRESSE_EINGEBAUT = { street: 4, zip: 6, city: 7 } as const;
/**
 * **Die Bausteine, die in Personenfelder schreiben** (F4 Adresse, E77 Anrede) – je Baustein die Schlüssel in `/fields`
 * mit der Nummer des eingebauten Felds (gemessen auf der Test-Instanz: Straße 4, PLZ 6, Ort 7 – F0/M1; Anrede 9 – M18)
 * und wie er in Fehlermeldungen heißt. Die EINE Stelle für beide.
 */
const PROFILFELDER: Record<
  ProfilBaustein,
  { felder: { key: string; eingebaut: number }[]; name: string; entfernen: string }
> = {
  adresse: {
    felder: ADRESSE_TEILE.map((t) => ({ key: t.ct, eingebaut: ADRESSE_EINGEBAUT[t.ct] })),
    name: 'die Adresse',
    entfernen: 'das Entfernen der Adresse',
  },
  anrede: {
    felder: [{ key: ANREDE_CT, eingebaut: 9 }],
    name: 'die Anrede',
    entfernen: 'das Entfernen der Anrede',
  },
};

/**
 * Die Nummern der Personenfelder eines Bausteins (`/fields`). Darf man die Liste nicht lesen (403) oder fehlt dort ein
 * Schlüssel des Bausteins, gelten seine eingebauten Nummern – je Baustein, damit eine Liste ohne `sexId` nicht auch die
 * Adresse umstellt. Ob sie stimmen, zeigt das Nachlesen.
 */
async function profilNummern(baustein: ProfilBaustein): Promise<Map<string, number>> {
  const felder = PROFILFELDER[baustein].felder;
  const eingebaut = new Map<string, number>(felder.map((f) => [f.key, f.eingebaut]));
  try {
    const roh = await ctDaten<{ id?: number; key?: string }[]>('/fields');
    const m = new Map<string, number>();
    for (const f of roh) if (f.key && typeof f.id === 'number') m.set(f.key, f.id);
    return felder.every((f) => m.has(f.key)) ? m : eingebaut;
  } catch (x) {
    if (x instanceof ApiError && x.status === 403) return eingebaut;
    throw x;
  }
}

/**
 * **Die Personenfelder eines Bausteins ins Anmeldeformular nehmen – oder heraus** (F4 Adresse, gemessen F0/M1; E77
 * Anrede, gemessen M18). Nie Pflicht in ChurchTools: Die Pflicht prüft unser Formular, und bei „einmal je Anmeldung“
 * trägt jede Person dieselbe Adresse. Nachgelesen – ein 200 allein beweist nichts.
 */
export async function profilfelderImFormular(
  id: number,
  baustein: ProfilBaustein,
  an: boolean,
): Promise<void> {
  const { felder, name, entfernen } = PROFILFELDER[baustein];
  const da = await personenfelderImFormular(id);
  const aendern = felder.filter((t) => da.has(t.key) !== an);
  if (!aendern.length) return;
  const nummern = await profilNummern(baustein);
  for (const [i, t] of aendern.entries()) {
    const pfad = `/groups/${id}/memberfields/person/${nummern.get(t.key)}`;
    await ctAnfrage(
      pfad,
      an
        ? { method: 'PUT', body: json({ sortKey: 100 + i, requiredInRegistrationForm: false }) }
        : { method: 'DELETE' },
    );
  }
  const nachher = await personenfelderImFormular(id);
  if (felder.some((t) => nachher.has(t.key) !== an))
    throw new NichtUebernommen(an ? `${name} im Anmeldeformular` : entfernen);
}

/**
 * Die vorhandene Spalte (falls es sie noch gibt) und ein Name, den keine andere Spalte und kein Systemfeld trägt –
 * ChurchTools unterscheidet Spalten in Listen und Mails nur am Namen.
 */
async function spalteUndName(
  id: number,
  ctId: number | undefined,
  wunsch: string,
): Promise<{ bisher: CtFeld | undefined; name: string }> {
  const felder = await ctFelderLesen(id);
  const bisher = ctId !== undefined ? felder.get(ctId) : undefined;
  const andere = [...felder.values()].filter((f) => f.id !== bisher?.id).map((f) => f.name);
  return { bisher, name: ctFeldName(wunsch, [...andere, ...SYSTEMFELDER.map((x) => x.name)]) };
}

/**
 * **Eine Spalte anlegen oder ändern – und nachlesen**: Vorhanden → `PATCH`, sonst (neu oder inzwischen gelöscht,
 * z. B. „Rückgängig“ nach dem Entfernen) `POST`. Danach muss dastehen, was geschickt wurde (Name, im
 * Anmeldeformular, Pflicht, Antworten) – ein 200 allein beweist das nicht. Gibt die Nummer der Spalte zurück.
 */
export async function spalteSpeichern(
  id: number,
  bisher: CtFeld | undefined,
  definition: CtFeldDefinition,
  was: string,
): Promise<number> {
  let ctId = bisher?.id;
  if (bisher) {
    await ctAnfrage(`/groups/${id}/memberfields/group/${bisher.id}`, {
      method: 'PATCH',
      body: json(definition),
    });
  } else {
    const neu = await ctAnfrage<{ data?: { id?: number } }>(`/groups/${id}/memberfields/group`, {
      method: 'POST',
      body: json(definition),
    });
    ctId = neu?.data?.id;
    if (typeof ctId !== 'number') throw new NichtUebernommen(`das Feld „${was}“`);
  }
  const nachher = (await ctFelderLesen(id)).get(ctId!);
  const namenNachher = optionenVon(nachher).map((o) => o.name);
  if (
    !nachher ||
    nachher.name !== definition.name ||
    nachher.useInRegistrationForm !== definition.useInRegistrationForm ||
    nachher.requiredInRegistrationForm !== definition.requiredInRegistrationForm ||
    (definition.options && definition.options.some((o) => !namenNachher.includes(o.name)))
  )
    throw new NichtUebernommen(`das Feld „${was}“`);
  return ctId!;
}

/**
 * **Spalten löschen – und nachlesen**: Nur, was es noch gibt; steht danach noch eine da, `NichtUebernommen` (ein 204
 * allein beweist nichts).
 */
async function spaltenLoeschen(
  id: number,
  ctIds: (number | undefined)[],
  was: string,
): Promise<void> {
  const da = await ctFelderLesen(id);
  const weg = ctIds.filter((x): x is number => x !== undefined && da.has(x));
  if (!weg.length) return;
  for (const x of weg)
    await ctAnfrage(`/groups/${id}/memberfields/group/${x}`, { method: 'DELETE' });
  const nachher = await ctFelderLesen(id);
  if (weg.some((x) => nachher.has(x))) throw new NichtUebernommen(was);
}

/**
 * **Ein Feld aus dem Formular nehmen.** Empfohlene Felder (Telefon, Geburtsdatum …) werden nur ausgeschaltet –
 * ihre Kachel bietet sie wieder an. Eigene Felder: Hat sie schon jemand beantwortet, werden sie nur
 * **ausgeblendet** (Alwin: „ausblenden“) – die Spalte und die Antworten bleiben, im Formular erscheint das Feld
 * nicht mehr. Sonst wird die Spalte gelöscht. Gibt zurück, was passiert ist.
 */
export async function feldEntfernen(
  id: number,
  feldId: string,
): Promise<{ art: 'geloescht' } | { art: 'ausgeblendet'; antworten: number }> {
  const e = await einstellungenVon(id);
  const bereich = bereichVon(e.formular, feldId);
  const feld = bereich ? e.formular[bereich].find((f) => f.id === feldId) : undefined;
  if (!bereich || !feld) return { art: 'geloescht' };
  if (feld.art === 'fest' || feld.art === 'preis')
    throw new ApiError(422, 'Name, E-Mail, Datenschutz und Preise gehören immer dazu.');
  const ctId = e.ctFelder[feldId];
  const antworten = ctId !== undefined ? ((await antwortenZaehlen(id)).get(ctId)?.gesamt ?? 0) : 0;
  if (feld.art === 'standard' || antworten > 0) {
    await feldSpeichern(id, bereich, { ...feld, zustand: 'aus' });
    return { art: 'ausgeblendet', antworten };
  }
  // Mit dem Feld gehen seine weiteren Spalten („(Daten)“, Text der freien Antwort, Summe) – sonst blieben sie als
  // Waisen in ChurchTools und in `ctFelder` stehen.
  const weitere = zusatzSchluessel(e.ctFelder, feldId);
  await spaltenLoeschen(id, [ctId, ...weitere.map((k) => e.ctFelder[k])], 'das Löschen des Felds');
  await aendereEinstellungen(id, (frisch) => {
    const ctFelder = { ...frisch.ctFelder };
    delete ctFelder[feldId];
    for (const k of zusatzSchluessel(frisch.ctFelder, feldId)) delete ctFelder[k];
    return {
      ...frisch,
      // Schaute eine Bedingung auf das Feld, fällt sie mit weg (F1c, Alwin 12.11.2026).
      formular: bedingungenNachziehen({
        anmeldung: frisch.formular.anmeldung.filter((f) => f.id !== feldId),
        person: frisch.formular.person.filter((f) => f.id !== feldId),
      }).formular,
      ctFelder,
    };
  });
  return { art: 'geloescht' };
}

/**
 * **Den Fragetyp eines Felds ändern** (Feinheiten A5). ChurchTools ändert den Typ einer Spalte nicht: `PATCH` mit
 * neuem `fieldTypeCode` antwortet 200 und lässt den Typ, wie er ist (gemessen 13.10.2026). Also: alte Spalte
 * löschen, neue anlegen – das geht nur, solange niemand geantwortet hat (sonst wären die Antworten weg).
 * `feld` ist das Feld mit dem neuen Typ (und allem, was gerade im Baukasten daran geändert ist).
 */
export async function feldTypAendern(id: number, feld: Feld): Promise<OeffentlicheEinstellungen> {
  const e = await einstellungenVon(id);
  const bereich = bereichVon(e.formular, feld.id);
  if (!bereich) throw new ApiError(404, `Das Feld „${feld.frage}“ gibt es nicht mehr.`);
  if (feld.art !== 'eigen')
    throw new ApiError(422, 'Nur bei eigenen Fragen lässt sich der Fragetyp ändern.');
  const ctId = e.ctFelder[feld.id];
  if (ctId !== undefined) {
    const antworten = (await antwortenZaehlen(id)).get(ctId)?.gesamt ?? 0;
    if (antworten > 0)
      throw new ApiError(
        409,
        `Bei „${feld.frage}“ haben schon ${antworten === 1 ? 'eine Anmeldung' : `${antworten} Anmeldungen`} geantwortet – der Fragetyp lässt sich nicht mehr ändern. Lege dafür ein neues Feld an.`,
      );
    // Die weiteren Spalten des alten Typs („(Daten)“, Summe, Text der freien Antwort) gehen mit – niemand hat
    // geantwortet, und der neue Typ legt seine eigenen an.
    const weitere = zusatzSchluessel(e.ctFelder, feld.id);
    await spaltenLoeschen(
      id,
      [ctId, ...weitere.map((k) => e.ctFelder[k])],
      'das Ändern des Fragetyps',
    );
    if (weitere.length)
      await aendereEinstellungen(id, (frisch) => {
        const ctFelder = { ...frisch.ctFelder };
        for (const k of zusatzSchluessel(frisch.ctFelder, feld.id)) delete ctFelder[k];
        return { ...frisch, ctFelder };
      });
  }
  // Ohne Spalte legt `feldSpeichern` eine neue an (wie nach „Rückgängig“ eines Entfernens).
  return feldSpeichern(id, bereich, { ...feld, verborgen: undefined });
}

/**
 * **Ein Feld verschieben** – vor `vorId` in `bereich` (`null` = ganz unten), auch in den anderen Bereich; frei sortiert
 * (G2) wechselt der Bereich nur ohne `vorId`, die Stelle bleibt dann (`verlegen`). Nur die
 * Einstellungen: ChurchTools kennt keine Formular-Reihenfolge, und die Spalte gehört zur Gruppe, nicht zum Bereich.
 * Stünde danach eine Quelle hinter ihrer Bedingung, wird nicht verschoben (`verlegenSperre`, F1c) – der Baukasten
 * prüft das schon vorher, hier zählt der frisch gelesene Stand.
 */
export async function feldEinordnen(
  id: number,
  feldId: string,
  bereich: Bereich,
  vorId: string | null | undefined,
): Promise<void> {
  await aendereEinstellungen(id, (frisch) => {
    const feld = [...frisch.formular.anmeldung, ...frisch.formular.person].find(
      (f) => f.id === feldId,
    );
    // Dieselbe Regel wie beim Ziehen (`darfVerlegen`) – ohne die beantworteten Fragen, die kennt nur der Baukasten.
    const grund = feld ? darfVerlegen(frisch, feld, { bereich, vorId }) : null;
    if (grund) throw new ApiError(409, `Nicht hier: ${grund}`);
    const formular = verlegen(frisch, feldId, { bereich, vorId });
    const sperre = verlegenSperre(frisch, formular);
    if (sperre) throw new ApiError(409, sperre);
    return { ...frisch, formular };
  });
}

/**
 * **Den Kasten „Weitere Personen“/„Kinder anmelden“ ändern** (A2-4): hinzufügen, entfernen (`null`), tauschen und/oder
 * an eine andere Stelle setzen (`vorId`: vor dieses Anmeldungsfeld, `null` = hinter alle) – in EINEM Schreiben, also mit
 * einem „Rückgängig“. Ändert sich der Baustein, gilt `kastenSperre`: Mit Anmeldungen geht es nicht (409) – gezählt wird
 * hier frisch, nicht nach dem Stand des Baukastens; scheitert das Zählen, wird nichts geschrieben. Das Verschieben des
 * Kastens bleibt möglich. Dieselbe Stellen-Regel wie beim Ziehen (`darf` mit `'kasten'`).
 */
export async function kastenSpeichern(
  id: number,
  kasten: Kasten,
  vorId?: string | null,
): Promise<void> {
  if (kastenVon((await einstellungenVon(id)).wer) !== kasten) {
    const grund = kastenSperre((await anmeldungenIn(id)) > 0);
    if (grund) throw new ApiError(409, grund);
  }
  await aendereEinstellungen(id, (frisch) => {
    const grund =
      vorId === undefined
        ? null
        : darf({ formular: frisch.formular }, 'kasten', { bereich: 'anmeldung', vorId });
    if (grund) throw new ApiError(409, `Nicht hier: ${grund}`);
    return kastenAnwenden(frisch, kasten, vorId);
  });
}

/**
 * **Eine Regel aus dem Reiter „Bedingungen“ speichern** (F1d) – an allen Zielen zugleich, in EINEM Schreiben, also
 * auch mit EINEM „Rückgängig“. Nur die Einstellungen: Bedingungen kennt ChurchTools nicht. Geprüft wird der frisch
 * gelesene Stand (`pruefeFormular` – darin `bedingungFehler`); stimmt er nicht mehr, wird nichts gespeichert.
 */
export async function regelSpeichern(
  id: number,
  alt: RegelZiel[],
  ziele: RegelZiel[],
  bed: Bedingung | AntwortBedingung | null,
): Promise<void> {
  await aendereEinstellungen(id, (frisch) => {
    const formular = regelAnwenden(frisch, alt, ziele, bed);
    const fehler = pruefeFormular(formular);
    if (fehler.length) throw new ApiError(422, fehler.join(' '));
    quellenPruefen(frisch, formular);
    return { ...frisch, formular };
  });
}

/**
 * **Ältere Veranstaltungen und Kopien nachziehen** (#597): Felder der Anmeldung und Personenfragen „nur für die erste
 * Person“, deren Spalte (oder weitere Spalte) in ChurchTools noch „Pflicht“ ist, neu speichern; Adresse (F4) und Anrede (E77) ins Anmeldeformular – über `feldSpeichern`, also mit der Regel aus `feldDefinition` und
 * nachgelesen. Was schon stimmt, bleibt unberührt. Aufgerufen beim Freigeben (`anmeldenVorbereiten`).
 */
export async function pflichtNachziehen(id: number): Promise<void> {
  const e = await einstellungenVon(id);
  const felder = await ctFelderLesen(id);
  // Felder der Anmeldung (nie Pflicht in ChurchTools) und – seit A2-1, E87 – Personenfragen „nur für die erste Person“
  // (`nurErste`; ChurchTools lehnte sonst jede Anmeldung mit mehreren Personen ab, #597 – `ctPflicht` in `felder.ts` ist
  // die Regel dazu). Eine Personenfrage, die bei jeder Person gestellt wird, bleibt Pflicht und wird nicht angefasst.
  for (const bereich of ['anmeldung', 'person'] as const) {
    for (const f of e.formular[bereich]) {
      if (bereich === 'person' && !f.nurErste) continue;
      const spalten = [f.id, ...ctZusatzSpalten(f).map((z) => z.schluessel)];
      const pflicht = (s: string) => {
        const ctId = e.ctFelder[s];
        return ctId !== undefined && felder.get(ctId)?.requiredInRegistrationForm === true;
      };
      if (spalten.some(pflicht)) await feldSpeichern(id, bereich, f);
    }
  }
  // F4/E77: Steht die Adresse (oder die Anrede) im Formular, müssen ihre Personenfelder im Anmeldeformular von
  // ChurchTools sein – auch bei einer Kopie (ob ChurchTools die Personenfelder mitkopiert, ist nicht gemessen). Ohne den
  // Baustein bleibt alles, wie es ist: Was die Leitung in ChurchTools selbst eingestellt hat, nimmt das Tool nicht heraus.
  for (const baustein of ['adresse', 'anrede'] as const) {
    const f = [...e.formular.anmeldung, ...e.formular.person].find((x) => x.typ === baustein);
    if (f) await profilfelderImFormular(id, baustein, f.zustand !== 'aus');
  }
}

/**
 * **Alle eingeschalteten Felder in ChurchTools anlegen** – nach dem Anlegen einer Veranstaltung (die Vorlage
 * bringt Telefon, Bemerkungen, Allergien … mit; aufgerufen von „Neue Veranstaltung“). Was schon eine Spalte
 * hat, bleibt unberührt – mehrfach aufrufen schadet nicht.
 */
export async function felderAnlegen(id: number): Promise<void> {
  const e = await einstellungenVon(id);
  for (const bereich of ['anmeldung', 'person'] as const) {
    for (const f of e.formular[bereich]) {
      if (f.zustand === 'aus' || e.ctFelder[f.id] !== undefined) continue;
      if (ctAblage(f).ort !== 'gruppenfeld') continue;
      await feldSpeichern(id, bereich, f);
    }
  }
}
