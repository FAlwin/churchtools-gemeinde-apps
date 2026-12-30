/**
 * **„Einladung zu ChurchTools“ einrichten und lesen** (Paket L, L4, E107/E115/E121) – die Einladungsgruppe
 * „Zugang zu ChurchTools“ in ChurchTools. Die Regeln stehen ohne Netz in `@shared/anmeldung/einladung`; hier wird gelesen
 * und geschrieben.
 *
 * **Reihenfolge mit Absicht:** Die Gruppe entsteht als Entwurf (für Gäste unsichtbar), bekommt ihre Einstellungen, die
 * Leitung und den Ablauf mit `invite-member` – und wird erst ganz zuletzt aktiv und öffentlich. Sonst käme eine Anmeldung
 * dazwischen ohne Einladung durch. Danach der Beleg wie für Gäste (`anmeldeBedingungen`, ohne Login), und erst dann wird
 * die Nummer in den Einstellungen der Gemeinde festgehalten – ab da zeigt das Formular den Haken.
 *
 * **Jeder Schritt liest nach** (ein 200 beweist nichts; Gruppen-Einstellungen nur FLACH, verschachtelt ist ein stiller
 * No-op). **Jeder Schritt ist wiederholbar:** Ist die Gruppe angelegt, aber nicht festgehalten, findet „Einrichten“ sie
 * über den Namen wieder und legt keine zweite an. Vorübergehende Fehler werfen – nie wird etwas Halbes festgehalten.
 *
 * **L5 (E117):** Dazu bekommt die Leiter-Rolle der Gruppenart „Anmeldung“ das Recht „Gruppenmitglieder zu ChurchTools
 * einladen“ – damit lädt die Leitung einer Veranstaltung früher Angemeldete einzeln ein. „Einrichten“ ergänzt es und liest
 * nach; `einladungLesen` meldet es als fehlend – aber nur, wenn die Rechte lesbar sind (403 ist „unbekannt“, nicht „fehlt“).
 * Ist es in ChurchTools bewusst **entzogen**, bleibt es das, und alles andere wird trotzdem eingerichtet.
 *
 * **ER-6c:** Eingerichtet wird nur noch aus dem Einrichtungsassistenten, nach der Vorschau (`anmeldenDaten.ts`).
 */
import { ctAlleSeiten, ctAnfrage, ctDaten } from '@ui/ct/verbindung';
import { ctPortMit } from '@ui/ct/ctPort';
import { ApiError, NichtUebernommen } from '@ui/ct/fehler';
import { mitgliedAendern, mitgliedAnlegen } from '@ui/ct/mitglieder';
import { ctId } from '@shared/ct/ctId';
import { istAktiveMitgliedschaft, wiederOffen } from '@shared/ct/gruppen';
import {
  GruppenartFehler,
  listeHolen,
  rechteErgaenzen,
  rechteLage,
  type CtPort,
  type RechtRoh,
} from '@shared/ct/gruppenart';
import {
  EINLADEN_RECHT_TEXT,
  EINLADUNG_ABLAUF_NAME,
  EINLADUNG_LEITER_RECHTE,
  EINLADUNG_NAME,
  einladungAblaufErkannt,
  einladungAblaufStimmt,
  einladungAenderung,
  einladungSchritte,
  type EinladungGruppeRoh,
} from '@shared/anmeldung/einladung';
import { gleicherGruppenName, type NachweisSchrittRoh } from '@shared/anmeldung/nachweise';
import type { NeuePersonVorgaben } from '@shared/anmeldung/vorbereiten';
import {
  anmeldeBedingungen,
  anmeldungsArt,
  leiterRolle,
  meineId,
  teilnehmerRolle,
  type MitgliedRoh,
} from './einrichten';
import { einladungGruppeMerken, gemeindeWert } from './gemeinde';
import { uebersetzt } from '@ui/einrichtung/meldung';

const json = (body: unknown) => JSON.stringify(body);

const port = (): CtPort =>
  ctPortMit('Dir fehlt in ChurchTools das Recht dafür (Berechtigungen verwalten).');

interface ZuordnungRoh {
  id: number;
  groupTypeRoleId: number;
  groupMemberStatus: string;
  routine?: { name?: string } | null;
}

interface RoutineRoh {
  isEnabled?: boolean;
  steps?: NachweisSchrittRoh[];
}

/** Was die Einstellungen der Gemeinde über die Einladung zeigen. */
export type EinladungLage =
  /** Noch nicht eingerichtet – das Formular zeigt keinen Haken. */
  | { art: 'fehlt' }
  /** Festgehalten war eine Gruppe, die es in ChurchTools nicht mehr gibt (404). */
  | { art: 'verschwunden'; id: number }
  /** Festgehalten, aber etwas stimmt nicht (mehr) – „Einrichten“ zieht es nach. */
  | { art: 'unvollstaendig'; id: number; name: string; was: string[] }
  | {
      art: 'eingerichtet';
      id: number;
      name: string;
      /** Das Recht der Leitung ist in ChurchTools bewusst entzogen – die Erweiterung lässt es so. */
      rechtEntzogen?: true;
    };

const gruppe = (id: number) => ctDaten<EinladungGruppeRoh>(`/groups/${id}`);

/** Die Gruppe – `null` nur bei 404 (es gibt sie nicht mehr). Alles andere wirft: vorübergehend ist nicht „weg“. */
async function gruppeOderNichts(id: number): Promise<EinladungGruppeRoh | null> {
  try {
    return await gruppe(id);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
}

/** Die Zuordnung des Ablaufs an die Rolle Teilnehmer (aktiv) – wie ChurchTools sie an der Gruppe führt. */
async function ablaufZuordnung(id: number): Promise<ZuordnungRoh | undefined> {
  const rolle = await teilnehmerRolle(id);
  const zuordnungen = await ctDaten<ZuordnungRoh[]>(`/groups/${id}/members/routines`);
  return zuordnungen.find((z) => z.groupTypeRoleId === rolle && z.groupMemberStatus === 'active');
}

/** Steht der eigene Ablauf eingeschaltet mit genau der Einladung da? */
async function ablaufStimmt(id: number): Promise<boolean> {
  const z = await ablaufZuordnung(id);
  if (!z || z.routine?.name !== EINLADUNG_ABLAUF_NAME) return false;
  return einladungAblaufStimmt(await ctDaten<RoutineRoh>(`/routines/${z.id}`));
}

/**
 * **Hat die Leitung das Recht zum Einladen?** (L5) `null` = nicht lesbar – ohne „Berechtigungen verwalten“ antwortet
 * ChurchTools mit 403, und **nicht lesbar ist nicht „fehlt“** (sonst sähe jede Leitung eine Mängelliste, die sie nicht
 * beheben kann). Nur 403 zählt so; alles andere (502/503/Netz/Zeit, auch „Antwort in unbekannter Gestalt“) wirft.
 */
async function leiterRecht(art: number): Promise<'da' | 'fehlt' | 'entzogen' | null> {
  try {
    const rolle = await leiterRolle(art);
    const zeilen = await listeHolen<RechtRoh>(
      port(),
      `/permissions/group_type_role/${rolle}`,
      'Die Rechte der Rolle „Leiter“',
    );
    const { fehlt, entzogen } = rechteLage(zeilen, EINLADUNG_LEITER_RECHTE);
    return fehlt.length ? 'fehlt' : entzogen.length ? 'entzogen' : 'da';
  } catch (e) {
    if (e instanceof ApiError && e.status === 403) return null;
    throw uebersetzt(e);
  }
}

/**
 * **Was an einer Gruppe fehlt** – Einstellungen (dieselbe Regel wie beim Schreiben), Ablauf und, wenn sonst alles steht,
 * was ChurchTools Gästen meldet (`anmeldeBedingungen`: Leitung, Vorgaben, Zeitraum …). Leer = eingerichtet.
 */
async function befund(
  g: EinladungGruppeRoh,
  v: NeuePersonVorgaben,
  streng: boolean,
): Promise<{ was: string[]; rechtEntzogen: boolean }> {
  const was = einladungAenderung(g, v, '', true).was;
  if (!(await ablaufStimmt(g.id))) was.push('den Ablauf mit der Einladung');
  const art = Number(g.information?.groupTypeId);
  const recht = Number.isInteger(art) ? await leiterRecht(art) : null;
  if (recht === null && streng)
    throw new GruppenartFehler('unlesbar', 'Die Rechte der Leitung ließen sich nicht lesen.', '');
  if (recht === 'fehlt') was.push(EINLADEN_RECHT_TEXT);
  if (was.length === 0) was.push(...(await anmeldeBedingungen(g.id)));
  return { was, rechtEntzogen: recht === 'entzogen' };
}

/**
 * **Wie steht es um die Einladung?** Für das Fenster „Einstellungen der Gemeinde“ und die Einrichtung. Wirft bei
 * vorübergehenden Fehlern und wenn man die Einstellungen nicht lesen darf – „unklar“ darf nie wie „nicht eingerichtet“ aussehen.
 *
 * `streng` (Einrichtung): Auch nicht lesbare Rechte werfen. `vorgaben`: statt der gespeicherten Angaben für neue Personen.
 */
export async function einladungLesen(
  o: { streng?: boolean; vorgaben?: NeuePersonVorgaben } = {},
): Promise<EinladungLage> {
  const gemeinde = await gemeindeWert();
  const id = gemeinde?.einladungGruppe ?? null;
  if (id === null) return { art: 'fehlt' };
  const g = await gruppeOderNichts(id);
  if (!g) return { art: 'verschwunden', id };
  const name = (g.name ?? EINLADUNG_NAME).trim();
  // Ohne gespeicherte Vorgaben lässt sich nichts vergleichen – dann gelten die der Gruppe als richtig.
  const v = o.vorgaben ??
    gemeinde?.neuePersonen ?? {
      statusId: g.settings?.newMember?.statusId ?? -1,
      campusId: g.settings?.newMember?.campusId ?? -1,
      departmentId: g.settings?.newMember?.departmentId ?? -1,
    };
  const { was, rechtEntzogen } = await befund(g, v, o.streng === true);
  if (was.length) return { art: 'unvollstaendig', id, name, was };
  return { art: 'eingerichtet', id, name, ...(rechtEntzogen && { rechtEntzogen }) };
}

/**
 * Schritt 1: die Gruppe – die festgehaltene, sonst eine gleichnamige der Art „Anmeldung“ (vom letzten Versuch), sonst
 * neu als Entwurf. Zwei gleichnamige: nicht raten.
 */
async function gruppeSichern(festgehalten: number | null, art: number): Promise<number> {
  if (festgehalten !== null && (await gruppeOderNichts(festgehalten))) return festgehalten;
  const kandidaten = await ctAlleSeiten<{ id: number; name: string }>(
    `/groups?group_type_ids[]=${art}&group_status_ids[]=1&group_status_ids[]=2`,
  );
  const gleiche = kandidaten.filter((g) => gleicherGruppenName(g.name, EINLADUNG_NAME));
  if (gleiche.length > 1)
    throw new ApiError(
      409,
      `In ChurchTools gibt es ${gleiche.length} Gruppen „${EINLADUNG_NAME}“ (${gleiche.map((g) => g.id).join(', ')}). Welche gemeint ist, lässt sich nicht erraten – bitte die überzähligen dort entfernen.`,
    );
  if (gleiche.length === 1) return gleiche[0].id;
  const neu = await ctAnfrage<{ data?: { id?: number } } | null>('/groups', {
    method: 'POST',
    body: json({ name: EINLADUNG_NAME, groupTypeId: art, groupStatusId: 2 }),
  });
  const id = ctId(neu?.data?.id);
  if (id === null)
    throw new NichtUebernommen(
      `die Gruppe „${EINLADUNG_NAME}“ (Nummer nicht geliefert; „Einrichten“ findet sie beim nächsten Mal wieder und legt keine zweite an)`,
    );
  return id;
}

/** Schritt 2 und 5: die Einstellungen (flach), nachgelesen mit derselben Regel. */
async function einstellungenSichern(
  id: number,
  art: number,
  v: NeuePersonVorgaben,
  jetzt: string,
  offen: boolean,
): Promise<EinladungGruppeRoh> {
  let g = await gruppe(id);
  if (Number(g.information?.groupTypeId) !== art)
    throw new ApiError(
      409,
      `Die Gruppe „${g.name ?? EINLADUNG_NAME}“ gehört in ChurchTools nicht zur Gruppenart „Anmeldung“.`,
    );
  const vorher = einladungAenderung(g, v, jetzt, offen);
  if (vorher.was.length === 0) return g;
  await ctAnfrage(`/groups/${id}`, { method: 'PATCH', body: json(vorher.rumpf) });
  g = await gruppe(id);
  const rest = einladungAenderung(g, v, jetzt, offen).was;
  if (rest.length) throw new NichtUebernommen(rest.join(', '));
  return g;
}

/** Schritt 3: wer einrichtet, wird Leitung (ChurchTools nimmt ohne Leitung keine Anmeldung an). Nachgelesen. */
async function leitungSichern(id: number, art: number, ich: number): Promise<void> {
  const rolle = await leiterRolle(art);
  const vorher = await ctAlleSeiten<MitgliedRoh>(`/groups/${id}/members`);
  const leitung = (m: MitgliedRoh) => m.groupTypeRoleId === rolle && istAktiveMitgliedschaft(m);
  if (vorher.some(leitung)) return;
  const da = vorher.find((m) => m.personId === ich);
  await (da ? mitgliedAendern : mitgliedAnlegen)(id, ich, {
    groupTypeRoleId: rolle,
    groupMemberStatus: 'active',
    ...wiederOffen(da),
  });
  const nachher = await ctAlleSeiten<MitgliedRoh>(`/groups/${id}/members`);
  if (!nachher.some((m) => m.personId === ich && leitung(m)))
    throw new NichtUebernommen('die Leitung der Gruppe');
}

/**
 * Schritt 4: der Ablauf für die Rolle Teilnehmer – wie bei den Nachweisen: neu ausgeschaltet anlegen (`POST /routines`
 * hängt sich an die Gruppe), dann Schritte schreiben und einschalten, nachlesen. Ein fremder oder umgebauter Ablauf bleibt
 * unberührt.
 */
async function ablaufSichern(id: number): Promise<void> {
  const meine = await ablaufZuordnung(id);
  let routineId = meine?.id;
  let vorher: NachweisSchrittRoh[] = [];
  if (meine) {
    if (meine.routine?.name !== EINLADUNG_ABLAUF_NAME)
      throw new ApiError(
        409,
        `In ChurchTools gibt es für „${EINLADUNG_NAME}“ schon einen eigenen Ablauf („${meine.routine?.name ?? 'ohne Namen'}“). Die Erweiterung lässt ihn stehen – bitte dort entfernen.`,
      );
    vorher = (await ctDaten<RoutineRoh>(`/routines/${meine.id}`)).steps ?? [];
    if (!einladungAblaufErkannt(vorher))
      throw new ApiError(
        409,
        `Der Ablauf von „${EINLADUNG_NAME}“ wurde in ChurchTools umgebaut. Die Erweiterung lässt ihn stehen – bitte dort ansehen.`,
      );
  } else {
    const neu = await ctAnfrage<{ data?: { id?: number } } | null>('/routines', {
      method: 'POST',
      body: json({
        domainType: 'group_membership',
        name: EINLADUNG_ABLAUF_NAME,
        isEnabled: false,
        domainContext: {
          groupId: id,
          groupTypeRoleId: await teilnehmerRolle(id),
          groupMemberStatus: 'active',
        },
      }),
    });
    routineId = ctId(neu?.data?.id) ?? undefined;
    if (routineId === undefined) throw new NichtUebernommen('den Ablauf mit der Einladung');
  }
  await ctAnfrage(`/routines/${routineId}`, {
    method: 'PATCH',
    body: json({ isEnabled: true, steps: einladungSchritte(vorher) }),
  });
  if (!einladungAblaufStimmt(await ctDaten<RoutineRoh>(`/routines/${routineId}`)))
    throw new NichtUebernommen('den Ablauf mit der Einladung');
}

/**
 * **Einrichten** – nur aus der Einrichtung, nach der Vorschau (das Recht prüft ChurchTools). Gibt die eingerichtete Gruppe zurück. Wirft beim
 * ersten Fehler; was bis dahin steht, bleibt stehen, und ein neuer Klick macht dort weiter. Festgehalten (und damit im
 * Formular sichtbar) wird die Gruppe erst, wenn ChurchTools sie wie für Gäste als „nimmt Anmeldungen an“ meldet.
 */
export async function einladungEinrichten(
  jetzt: Date = new Date(),
): Promise<{ id: number; name: string }> {
  const gemeinde = await gemeindeWert();
  const v = gemeinde?.neuePersonen;
  if (!v)
    throw new ApiError(
      422,
      'Für die Einladung fehlen die Angaben für neue Personen (Status, Standort und Bereich). Bitte in der Einrichtung mit auswählen.',
    );
  const art = await anmeldungsArt();
  if (art === null) throw new ApiError(422, 'In ChurchTools fehlt die Gruppenart „Anmeldung“.');
  const ich = await meineId();
  const id = await gruppeSichern(gemeinde?.einladungGruppe ?? null, art);
  const iso = jetzt.toISOString();
  await einstellungenSichern(id, art, v, iso, false);
  await leitungSichern(id, art, ich);
  await ablaufSichern(id);
  const g = await einstellungenSichern(id, art, v, iso, true);
  const fehlt = await anmeldeBedingungen(id);
  if (fehlt.length)
    throw new ApiError(
      409,
      `ChurchTools nimmt in „${EINLADUNG_NAME}“ noch keine Anmeldung an: ${fehlt.join(' ')}`,
    );
  // L5 (E117): die Leitung darf früher Angemeldete einzeln einladen. Liest nach und wirft, wenn ChurchTools es nicht übernimmt.
  try {
    await rechteErgaenzen(port(), await leiterRolle(art), EINLADUNG_LEITER_RECHTE);
  } catch (e) {
    // Bewusst entzogen: Das bleibt so. Die Einladung über das Formular geht auch ohne dieses Recht.
    if (!(e instanceof GruppenartFehler && e.art === 'entzogen')) throw uebersetzt(e);
  }
  if (gemeinde?.einladungGruppe !== id) await einladungGruppeMerken(id);
  return { id, name: (g.name ?? EINLADUNG_NAME).trim() };
}
