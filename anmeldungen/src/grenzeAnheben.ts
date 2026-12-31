/**
 * **Erst die Grenze anheben, dann zulassen** (Alwin, 30.12.2026: „Erst wenn die Grenze angehoben wurde, können weitere
 * zugelassen werden“) – die EINE Stelle vor jedem Platz, den das Team vergibt: Nachrücken, Bestätigen, Von Hand,
 * Person dazu und Zurückholen. Gerechnet wird in `@shared/anmeldung/begrenzung` (`noetigeAnhebung`), hier frisch gelesen, geschrieben
 * und nachgelesen. Wirft diese Stelle, darf niemand hineinkommen.
 */
import {
  anhebungErlaubt,
  grenzLage,
  noetigeAnhebung,
  type Anhebung,
  type Dazu,
} from '@shared/anmeldung/begrenzung';
import { sperrtEintrag } from '@shared/anmeldung/vonHand';
import { ApiError } from '@ui/ct/fehler';
import { zaehlen } from './begrenzungNachziehen';
import {
  NichtUebernommen,
  aendereEinstellungen,
  anmeldungVon,
  darfVeranstaltungEinrichten,
  einstellungenVon,
  setzeMaxMembers,
} from './einrichten';

/** Was danach gilt – und wie die Grenze wieder zurückgeht. */
export interface PlatzDa {
  /** Personen mit Platz, frisch gezählt – `null`, wenn es keine Grenze gibt (dann wird nicht gezählt). */
  belegt: number | null;
  /** Die Grenze zurück auf den alten Wert – nur, wenn sie seitdem niemand geändert hat. Ohne Anheben: nichts. */
  zurueck: () => Promise<void>;
}

const OHNE_RECHT =
  'Es ist kein Platz frei, und die Grenze anheben darf nur, wer diese Veranstaltung bearbeiten darf. Bitte jemanden aus der Leitung darum. Bis dahin kommt niemand dazu.';
const SPERRE_OHNE_RECHT =
  'ChurchTools nimmt hier gerade niemanden direkt auf. Einen Platz vergeben kann dann nur, wer diese Veranstaltung bearbeiten darf. Bitte jemanden aus der Leitung darum. Es ist niemand dazugekommen.';
const INZWISCHEN_VOLL =
  'Inzwischen hat sich etwas geändert: Der Platz reicht nicht mehr. Es ist niemand dazugekommen. Bitte die Seite neu laden und noch einmal versuchen – dann fragt das Fenster nach der Grenze.';

/**
 * Platz für `dazu` sicherstellen. `erlaubt`: wozu im Fenster Ja gesagt wurde (`null`: es wurde nicht gefragt, weil Platz
 * war). Reicht das nicht mehr, weil inzwischen jemand dazukam, wird nichts geändert. Innerhalb von `mitNachziehen`.
 */
export async function platzSchaffen(
  id: number,
  dazu: Dazu,
  erlaubt: Anhebung | null,
  /** Beim Bestätigen (H3): Offene Anfragen zählen nicht mit – auch die nicht, die gerade bestätigt werden. */
  nurBestaetigte = false,
): Promise<PlatzDa> {
  const [e, a] = await Promise.all([einstellungenVon(id), anmeldungVon(id)]);
  if (!e.begrenzung && a.maxPlaetze === null) return { belegt: null, zurueck: async () => {} };
  const lage = grenzLage(e, await zaehlen(id, e, nurBestaetigte), a.maxPlaetze);
  const noetig = noetigeAnhebung(lage, dazu);
  if (!noetig) return { belegt: lage.belegt, zurueck: async () => {} };
  if (!anhebungErlaubt(noetig, erlaubt)) throw new ApiError(409, INZWISCHEN_VOLL);
  if (!(await darfVeranstaltungEinrichten(id))) throw new ApiError(403, OHNE_RECHT);
  const zurueck = async () => {
    if (e.begrenzung) return begrenzungSetzen(id, noetig, 'auf', 'von');
    const { von, auf } = noetig.personen!;
    if ((await anmeldungVon(id)).maxPlaetze === auf) await setzeMaxMembers(id, von);
  };
  try {
    if (e.begrenzung) await begrenzungSetzen(id, noetig, 'von', 'auf');
    else await setzeMaxMembers(id, noetig.personen!.auf);
  } catch (x) {
    // Halb durch (geschrieben, aber die Sicherung oder das Nachlesen scheiterte)? Dann käme sonst ein Gast hinein.
    await zurueck().catch((y: unknown) =>
      console.warn('Grenze nach Fehler nicht zurückgesetzt', y),
    );
    // ChurchTools sagt trotz Recht nein: derselbe Satz statt einer Fehlernummer.
    if (x instanceof ApiError && x.status === 403) throw new ApiError(403, OHNE_RECHT);
    throw x;
  }
  return { belegt: lage.belegt, zurueck };
}

/**
 * **Die Sperrzahl für einen Eintrag öffnen** – bei „höchstens … Anmeldungen“, wenn sie den Platz verdeckt (`sperrtEintrag`).
 * Prüft gleich und gibt zurück, was kurz vor dem Eintragen zu tun ist: Fehlt das Recht, wirft es, **bevor** eine neue Person
 * angelegt ist. Wieder zu macht sie `mitNachziehen`.
 */
export async function sperreOeffnen(id: number, belegt: number): Promise<() => Promise<void>> {
  if (!sperrtEintrag((await anmeldungVon(id)).maxPlaetze, belegt)) return async () => {};
  if (!(await darfVeranstaltungEinrichten(id))) throw new ApiError(403, SPERRE_OHNE_RECHT);
  return () => setzeMaxMembers(id, belegt + 1);
}

/**
 * Die Grenzen in den Einstellungen umstellen – jede nur, wenn dort noch der alte Wert steht, und nachgelesen. Beim
 * Anheben muss es klappen; zurück bleibt, was inzwischen jemand anders gesetzt hat.
 */
async function begrenzungSetzen(
  id: number,
  a: Anhebung,
  alt: 'von' | 'auf',
  neu: 'von' | 'auf',
): Promise<void> {
  const jetzt = (await einstellungenVon(id)).begrenzung;
  const passt = (k: 'anmeldungen' | 'personen') => !!a[k] && jetzt?.[k] === a[k][alt];
  const teile = (['anmeldungen', 'personen'] as const).filter((k) => a[k]);
  if (alt === 'von' && !teile.every(passt)) throw new ApiError(409, INZWISCHEN_VOLL);
  const setzen = teile.filter(passt);
  if (!setzen.length) return;
  await aendereEinstellungen(id, (e) =>
    e.begrenzung
      ? {
          ...e,
          begrenzung: {
            ...e.begrenzung,
            ...Object.fromEntries(setzen.map((k) => [k, a[k]![neu]])),
          },
        }
      : e,
  );
  const steht = (await einstellungenVon(id)).begrenzung;
  if (!setzen.every((k) => steht?.[k] === a[k]![neu]))
    throw new NichtUebernommen('die neue Grenze');
}
