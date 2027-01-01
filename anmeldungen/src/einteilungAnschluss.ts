/**
 * **Die Einteilung an ChurchTools** (H4) – der Browser-Anschluss für `einteilungSpeichern`. Regeln und Messwerte in
 * `shared/anmeldung/einteilung*.ts`.
 */
import { ctAlleSeiten, ctAnfrage } from '@ui/ct/verbindung';
import { ApiError } from '@ui/ct/fehler';
import { mitgliedAendern, mitgliedOderNichts } from '@ui/ct/mitglieder';
import { istAktiveMitgliedschaft } from '@shared/ct/gruppen';
import { istDauerhaftLeer, kategorieSuchen } from '@shared/ct/modulDaten';
import { ANSICHTEN_KATEGORIE } from '@shared/anmeldung/ansichtenAblage';
import {
  EINTEILUNG_NICHT_EINGERICHTET,
  UNLESBAR,
  einteilungenLesen,
  einteilungenSpeichern,
  type EinteilungenGelesen,
} from '@shared/anmeldung/einteilungAblage';
import { frischAus, gruppeVon, istAuswahl } from '@shared/anmeldung/einteilungLesen';
import type { EinteilungsRechte } from '@shared/anmeldung/einteilungRechte';
import type { EinteilungPort, FrischerStand } from '@shared/anmeldung/einteilungSpeichern';
import type { MitgliedRoh } from '@shared/anmeldung/mitgliederstand';
import { eigenesModul, speicherAnschluss } from './ansichtenAblage';
import { einteilungsRechte } from './einrichten';
import { ctFelderLesen, optionenVon, type CtFeld } from './formularFelder';
import { meineNummer } from './vorlagenAblage';

const KEIN_EINTEILEN =
  'Einteilen darf, wer in dieser Veranstaltung die Personen und ihre Angaben sehen und ändern darf.';
export const KEINE_GRUPPEN = 'Gruppen anlegen und umbenennen darf, wer Veranstaltungen einrichtet.';

/** Wirft, wenn man das Feld wegen seiner Sicherheitsstufe nicht ganz sieht und ändert. */
export function feldSichtbar(f: { securityLevel?: number }, rechte: EinteilungsRechte): void {
  if ((f.securityLevel ?? 0) > rechte.stufe)
    throw new ApiError(
      403,
      'Dieses Feld ist in ChurchTools so eingestellt, dass du seine Angaben nicht sehen oder ändern darfst.',
    );
}

export class EinteilungFehlt extends ApiError {
  constructor() {
    super(422, 'Das Feld dieser Einteilung gibt es in ChurchTools nicht mehr.');
    this.name = 'EinteilungFehlt';
  }
}

export const mitgliederVon = (veranstaltung: number): Promise<MitgliedRoh[]> =>
  ctAlleSeiten<MitgliedRoh>(`/groups/${veranstaltung}/members`, 200);

export async function einteilungenVon(veranstaltung: number): Promise<EinteilungenGelesen> {
  const modul = await eigenesModul();
  if (modul === null) return { art: 'keine' };
  return einteilungenLesen(speicherAnschluss(), modul, veranstaltung);
}

/** Die Nummer des Moduls, wenn die Ablage da ist – sonst 403 mit dem Weg zur Einrichtung. */
export async function modulMitAblage(): Promise<number> {
  const modul = await eigenesModul();
  if (modul !== null) {
    try {
      const p = speicherAnschluss();
      if ((await kategorieSuchen(p, modul, ANSICHTEN_KATEGORIE.kuerzel)) !== null) return modul;
    } catch (e) {
      if (!istDauerhaftLeer(speicherAnschluss(), e)) throw e;
    }
  }
  throw new ApiError(403, EINTEILUNG_NICHT_EINGERICHTET);
}

/** **Alles zu einer Einteilung frisch lesen** – für das Speichern (`lesen`) und die Ansicht (`ladeEinteilung`). */
export async function leseAlles(
  veranstaltung: number,
  feld: number,
): Promise<{
  frisch: FrischerStand;
  mitglieder: MitgliedRoh[];
  /** Alle Felder der Veranstaltung, auch die übrigen Fragen. */
  felder: ReadonlyMap<number, CtFeld>;
  name: string;
  rechte: EinteilungsRechte;
}> {
  const [mitglieder, felder, rechte, gespeichert] = await Promise.all([
    mitgliederVon(veranstaltung),
    ctFelderLesen(veranstaltung),
    einteilungsRechte(veranstaltung),
    einteilungenVon(veranstaltung),
  ]);
  // Ohne Recht antwortet ChurchTools mit 200 und leerer Liste: Der Kern hielte alle für abgemeldet und löschte ihre
  // Nummern aus der Einteilung.
  if (!rechte.einteilen) throw new ApiError(403, KEIN_EINTEILEN);
  const f = felder.get(feld);
  if (!f || !istAuswahl(f)) throw new EinteilungFehlt();
  feldSichtbar(f, rechte);
  if (gespeichert.art === 'unlesbar') throw new ApiError(422, UNLESBAR);
  const da = gespeichert.art === 'gespeichert' ? gespeichert : null;
  return {
    frisch: {
      ...frischAus({ veranstaltung, feld, optionen: optionenVon(f), roh: mitglieder }),
      wert: da?.inhalt.einteilungen.find((e) => e.feld === feld) ?? null,
      version: da?.version ?? null,
    },
    mitglieder,
    felder,
    name: f.name,
    rechte,
  };
}

export function einteilungPort(veranstaltung: number, feld: number): EinteilungPort {
  return {
    async lesen() {
      return (await leseAlles(veranstaltung, feld)).frisch;
    },
    async gruppenSchreiben(optionen) {
      // Nur die Antworten: Name, Stufe usw. des Felds bleiben, wie sie sind.
      await ctAnfrage(`/groups/${veranstaltung}/memberfields/group/${feld}`, {
        method: 'PATCH',
        body: JSON.stringify({ options: optionen }),
        verweigert: KEINE_GRUPPEN,
      });
    },
    async personLesen(s) {
      const m = await mitgliedOderNichts<MitgliedRoh>(s.veranstaltung, s.personId);
      return m && istAktiveMitgliedschaft(m) ? gruppeVon(m, feld) : undefined;
    },
    async personSchreiben(s) {
      await mitgliedAendern(
        s.veranstaltung,
        s.personId,
        { fields: { [feld]: s.nach }, informLeader: false },
        { verweigert: KEIN_EINTEILEN },
      );
    },
    async wertAendern(aendern) {
      const modul = await modulMitAblage();
      for (let versuch = 0; ; versuch++) {
        const l = await einteilungenLesen(speicherAnschluss(), modul, veranstaltung);
        if (l.art === 'unlesbar') throw new ApiError(422, UNLESBAR);
        const inhalt = l.art === 'gespeichert' ? l.inhalt : { einteilungen: [] };
        const alt = inhalt.einteilungen.find((e) => e.feld === feld) ?? null;
        const neu = aendern(alt);
        try {
          await einteilungenSpeichern(
            speicherAnschluss(),
            modul,
            veranstaltung,
            {
              ...inhalt,
              einteilungen: alt
                ? inhalt.einteilungen.map((e) => (e === alt ? neu : e))
                : [...inhalt.einteilungen, neu],
            },
            await meineNummer(),
            l.art === 'gespeichert' ? l.version : null,
          );
          return;
        } catch (e) {
          if (versuch > 0 || !(e instanceof ApiError && e.status === 409)) throw e;
        }
      }
    },
    fehlerArt(e) {
      const status = e instanceof ApiError ? e.status : null;
      if (status === 404) return 'weg';
      return status === 400 || status === 422 ? 'einzeln' : 'abbruch';
    },
  };
}
