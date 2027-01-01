/**
 * **Eine Einteilung beginnen** (H4) – neu oder aus einem vorhandenen Feld der Gemeinde. Vor dem ersten Schreiben wird
 * alles geprüft, damit kein halbes Feld liegen bleibt.
 */
import { ApiError } from '@ui/ct/fehler';
import { istAktiveMitgliedschaft } from '@shared/ct/gruppen';
import type { Lauf } from '@shared/ct/lauf';
import { aendern, arbeitBeginnen, mitGruppeJe } from '@shared/anmeldung/einteilung';
import { UNLESBAR, standAus, wertAus } from '@shared/anmeldung/einteilungAblage';
import { gruppenAusTexten, istAuswahl, type FeldKandidat } from '@shared/anmeldung/einteilungLesen';
import {
  GruppenName,
  einteilungSpeichern,
  type SpeicherAusgang,
} from '@shared/anmeldung/einteilungSpeichern';
import { STUFE_ANTWORTEN, ctFeldName } from '@shared/anmeldung/felder';
import { rohWert } from '@shared/anmeldung/feldwert';
import {
  CT_FELDNAME_MAX,
  SYSTEMFELDER,
  type OeffentlicheEinstellungen,
} from '@shared/anmeldung/formular';
import { mitarbeiterFragen, mitarbeiterVorgabe } from '@shared/anmeldung/einteilungMitarbeiter';
import type { EinteilungsRechte } from '@shared/anmeldung/einteilungRechte';
import { einteilungsRechte } from './einrichten';
import {
  EinteilungFehlt,
  KEINE_GRUPPEN,
  einteilungPort,
  einteilungenVon,
  feldSichtbar,
  mitgliederVon,
  modulMitAblage,
} from './einteilungAnschluss';
import { ctFelderLesen, optionenVon, spalteSpeichern } from './formularFelder';

/** Die Veranstaltung, in der eine Einteilung beginnt. */
export interface Wo {
  id: number;
  e: OeffentlicheEinstellungen;
  /** Felder, an denen schon eine Einteilung hängt. */
  schon: readonly number[];
}

/** Recht und Ablage – beides muss stehen, bevor in ChurchTools etwas entsteht. */
async function vorpruefen(veranstaltung: number): Promise<EinteilungsRechte> {
  const rechte = await einteilungsRechte(veranstaltung);
  if (!rechte.gruppen) throw new ApiError(403, KEINE_GRUPPEN);
  await modulMitAblage();
  if ((await einteilungenVon(veranstaltung)).art === 'unlesbar') throw new ApiError(422, UNLESBAR);
  return rechte;
}

const feldNamen = (felder: ReadonlyMap<number, { name: string }>): string[] => [
  ...[...felder.values()].map((f) => f.name),
  ...SYSTEMFELDER.map((f) => f.name),
];

/**
 * Den Wert zum Feld anlegen, gleich mit der vorgeschlagenen Antwort für Mitarbeiter. Hängt schon eine Einteilung daran,
 * bleibt sie, wie sie ist.
 */
async function wertAnlegen({ id, e, schon }: Wo, feld: number): Promise<void> {
  const felder = await ctFelderLesen(id);
  const stand = standAus(optionenVon(felder.get(feld)), null, {});
  const mitarbeiter = mitarbeiterVorgabe(mitarbeiterFragen(e, felder, new Set(), [...schon, feld]));
  await einteilungPort(id, feld).wertAendern(
    (w) => w ?? wertAus({ ...stand, personen: { ...stand.personen, mitarbeiter } }, null, feld),
  );
}

async function feldAnlegen(
  wo: Wo,
  name: string,
  gruppen: string[],
  stufe = STUFE_ANTWORTEN,
): Promise<number> {
  const feld = await spalteSpeichern(
    wo.id,
    undefined,
    {
      name,
      fieldTypeCode: 'select',
      securityLevel: stufe,
      useInRegistrationForm: false,
      requiredInRegistrationForm: false,
      options: gruppen.map((g) => ({ name: g })),
    },
    name,
  );
  await wertAnlegen(wo, feld);
  return feld;
}

export async function einteilungNeu(wo: Wo, name: string, gruppen: string[] = []): Promise<number> {
  const feldName = name.trim();
  if (!feldName) throw new ApiError(422, 'Bitte gib der Einteilung einen Namen.');
  if (feldName.length > CT_FELDNAME_MAX)
    throw new ApiError(422, `Der Name darf höchstens ${CT_FELDNAME_MAX} Zeichen lang sein.`);
  const namen = gruppen.map((g) => g.trim());
  // ChurchTools ließe die zweite gleichnamige Gruppe still fallen.
  if (namen.includes('') || gruppenAusTexten(namen).length !== namen.length)
    throw new ApiError(422, new GruppenName().message);
  await vorpruefen(wo.id);
  const belegt = feldNamen(await ctFelderLesen(wo.id));
  if (belegt.some((n) => n.trim().toLowerCase() === feldName.toLowerCase()))
    throw new ApiError(
      422,
      `Ein Feld „${feldName}“ gibt es schon. Bitte einen anderen Namen wählen oder das Feld übernehmen.`,
    );
  return feldAnlegen(wo, feldName, namen);
}

/**
 * **Ein Feld der Gemeinde übernehmen.** Eine Auswahl bleibt, wie sie ist. Aus einem Textfeld wird ein neues Auswahlfeld;
 * die Personen ordnet `einteilungSpeichern` zu (`ausgang`), das Textfeld bleibt unberührt.
 */
export async function feldUebernehmen(
  wo: Wo,
  k: FeldKandidat,
  lauf: Lauf,
): Promise<{ feld: number; ausgang: SpeicherAusgang | null }> {
  const veranstaltung = wo.id;
  const rechte = await vorpruefen(veranstaltung);
  const felder = await ctFelderLesen(veranstaltung);
  const alt = felder.get(k.id);
  if (!alt || (k.art === 'auswahl' ? !istAuswahl(alt) : alt.fieldTypeCode !== 'text'))
    throw new EinteilungFehlt();
  feldSichtbar(alt, rechte);
  if (k.art === 'auswahl') {
    await wertAnlegen(wo, k.id);
    return { feld: k.id, ausgang: null };
  }
  const texte = new Map(
    (await mitgliederVon(veranstaltung)).flatMap((m) => {
      const w = rohWert(m.fields?.find((f) => Number(f.id) === k.id)?.value);
      return typeof m.personId === 'number' && istAktiveMitgliedschaft(m) && typeof w === 'string'
        ? [[m.personId, w.trim()] as const]
        : [];
    }),
  );
  const gruppen = gruppenAusTexten(texte.values());
  if (!gruppen.length)
    throw new ApiError(422, `Im Feld „${alt.name}“ steht noch bei niemandem etwas.`);
  const feld = await feldAnlegen(
    wo,
    ctFeldName(alt.name, feldNamen(felder)),
    gruppen,
    // Nie für mehr Leute sichtbar als das Textfeld.
    Math.max(STUFE_ANTWORTEN, alt.securityLevel ?? 0),
  );

  const port = einteilungPort(veranstaltung, feld);
  const f = await port.lesen();
  const basis = standAus(f.optionen, f.wert, f.zu);
  const nummer = new Map(f.optionen.map((o) => [o.name.trim().toLowerCase(), o.id]));
  const stand = mitGruppeJe(
    basis,
    f.personen.map((p) => [p.id, nummer.get(texte.get(p.id)?.toLowerCase() ?? '') ?? f.zu[p.id]]),
  );
  return {
    feld,
    ausgang: await einteilungSpeichern(aendern(arbeitBeginnen(basis), stand), port, lauf),
  };
}
