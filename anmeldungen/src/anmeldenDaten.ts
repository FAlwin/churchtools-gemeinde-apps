/**
 * **Der Anschluss für „Anmelden“, Einladung und offene Veranstaltungen in der Einrichtung** (ER-6c). Die Regeln stehen in
 * `@shared/anmeldung/anmeldenSoll`, das Einrichten der Einladung in `einladung.ts`.
 */
import { ApiError } from '@ui/ct/fehler';
import { ctAlleSeiten } from '@ui/ct/verbindung';
import type { EigenerPunkt } from '@shared/ct/einrichtung';
import type { CtPort } from '@shared/ct/gruppenart';
import { heuteImKalender } from '@shared/ct/zeit';
import {
  altersgruppePunkt,
  anmeldenLageAus,
  anmeldenNummer,
  EINLADUNG_PUNKT,
  type AnmeldenLage,
  type OffeneVeranstaltung,
} from '@shared/anmeldung/anmeldenSoll';
import { ANMELDUNGEN_ANLEITUNG } from '@shared/anmeldung/einrichtungSoll';
import { EINLADEN_RECHT_TEXT, EINLADUNG_NAME } from '@shared/anmeldung/einladung';
import { einstellungenLesen } from '@shared/anmeldung/formular';
import { istVeranstaltung, phaseVon } from '@shared/anmeldung/uebersicht';
import { vorgabenVollstaendig, type NeuePersonVorgaben } from '@shared/anmeldung/vorbereiten';
import { anmeldungsArt, ladeFuerWenStammdaten } from './einrichten';
import { einladungEinrichten, einladungLesen, type EinladungLage } from './einladung';

/** Abgemeldet bleibt abgemeldet; alles andere heißt „nicht lesbar“. */
export async function oderUnlesbar<T, U>(lesen: () => Promise<T>, unlesbar: U): Promise<T | U> {
  try {
    return await lesen();
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) throw e;
    return unlesbar;
  }
}

export const ladeAnmelden = (ct: Pick<CtPort, 'holen'>): Promise<AnmeldenLage> =>
  oderUnlesbar<AnmeldenLage, AnmeldenLage>(
    async () => {
      const nummer = anmeldenNummer(await ct.holen<unknown>('/permissions/definitions'));
      return nummer === null
        ? { art: 'fehlt' }
        : anmeldenLageAus(
            await ct.holen<unknown>(`/permissions/global/auths/${nummer}/assignment-summary`),
          );
    },
    { art: 'unklar' },
  );

interface GruppeRoh {
  name?: string;
  information?: { note?: string | null; groupTypeId?: number };
}

/** Die freigegebenen Veranstaltungen, die noch nicht vorbei sind – alle, die man selbst sieht. `null`: nicht lesbar. */
export const ladeOffene = (): Promise<OffeneVeranstaltung[] | null> =>
  oderUnlesbar(async () => {
    const art = await anmeldungsArt();
    if (art === null) return [];
    const heute = heuteImKalender(new Date());
    const gruppen = await ctAlleSeiten<GruppeRoh>(
      `/groups?group_type_ids[]=${art}&group_status_ids[]=1`,
    );
    return gruppen.flatMap((g) => {
      const note = g.information?.note ?? '';
      if (!istVeranstaltung({ beschreibung: note, typId: art }, art)) return [];
      const einstellungen = einstellungenLesen(note);
      return einstellungen && phaseVon(1, einstellungen.termin, heute) === 'anstehend'
        ? [{ name: (g.name ?? '').trim(), einstellungen }]
        : [];
    });
  }, null);

export const kinderAltersgruppe = (): EigenerPunkt =>
  altersgruppePunkt(async () => (await ladeFuerWenStammdaten())?.altersgruppen ?? null, {
    text: 'So geht es in ChurchTools',
    adresse: `${ANMELDUNGEN_ANLEITUNG}#anmelden-und-einladung`,
  });

/** Was das Einrichten der Einladung auslöst – steht in der Vorschau offen an der Zeile. */
function folgenAus(l: EinladungLage): string[] {
  if (l.art === 'eingerichtet') return [];
  if (l.art === 'unvollstaendig') return [`Wird nachgezogen: ${l.was.join(', ')}`];
  return [
    `Legt die öffentliche Gruppe „${EINLADUNG_NAME}“ an. Du wirst dort Leitung.`,
    'Wer ihr beitritt, bekommt von ChurchTools von selbst eine Einladung per E-Mail.',
    'Leitungen von Veranstaltungen dürfen danach ihre Angemeldeten zu ChurchTools einladen.',
  ];
}

/**
 * **Die Einladung als ein Punkt.** Verglichen wird mit den **gewählten** Angaben für neue Personen: Ändert man sie im selben
 * Durchgang, zieht die Einladungsgruppe mit. Ab dem Einrichten zählt, was gespeichert ist – die Angaben kann man in der Vorschau
 * abwählen. `zuletzt`: Sie braucht Gruppentyp und Angaben, und scheitert sie, ist alles andere schon da.
 */
export function einladungPunkt(gewaehlt: Partial<NeuePersonVorgaben>): EigenerPunkt {
  let laeuft = false;
  let lage: EinladungLage | null = null;
  const lesen = async () =>
    (lage = await einladungLesen({
      streng: true,
      vorgaben: !laeuft && vorgabenVollstaendig(gewaehlt) ? gewaehlt : undefined,
    }));
  return {
    art: 'eigen',
    id: EINLADUNG_PUNKT,
    titel: 'Einladung zu ChurchTools',
    zweck: 'freiwilliger Haken im Anmeldeformular',
    zeilen: [
      `Gruppe „${EINLADUNG_NAME}“ vom Typ „Anmeldung“: öffentlich, nimmt sofort auf, mit Bestätigung per E-Mail`,
      'Hat sie noch keine Leitung, wirst du es',
      'Ein Ablauf in dieser Gruppe verschickt die Einladung',
      `Rolle „Leiter“ des Gruppentyps „Anmeldung“: ${EINLADEN_RECHT_TEXT} (nur in der eigenen Veranstaltung)`,
      'Den Haken zeigt eine Veranstaltung, sobald sie einmal gespeichert wurde',
    ],
    zuletzt: true,
    stimmt: async () => (await lesen()).art === 'eingerichtet',
    folgen: async () => folgenAus(lage ?? (await lesen())),
    async tun() {
      laeuft = true;
      await einladungEinrichten();
    },
  };
}
