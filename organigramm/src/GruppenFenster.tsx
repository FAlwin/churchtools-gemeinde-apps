import { useId, useState, type ReactNode } from 'react';
import { Sheet } from '@ui/fenster/Sheet';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { RueckgaengigImFenster } from '@ui/fenster/Rueckgaengig';
import type { Aenderung } from '@ui/fenster/aenderung';
import { ApiError } from '@ui/ct/fehler';
import { fehlerMeldung } from '@ui/ct/fehlerMeldung';
import type { Gefunden } from '@ui/ct/personen';
import { GruppenKachel } from '@ui/bedienung/GruppenKachel';
import { PersonBild } from '@ui/bedienung/PersonBild';
import { TextKnopf } from '@ui/bedienung/TextKnopf';
import { ctBasis } from '@ui/ct/basis';
import { useLaden } from '@ui/ct/useLaden';
import { gruppenFarbe } from '@shared/organigramm/farbe';
import { gehoertZu, type Knoten, type OrgGruppe } from '@shared/organigramm/gruppen';
import { wegText, type Sperre, type Stelle } from '@shared/organigramm/stellen';
import {
  anlegbareTypenAus,
  darfStruktur,
  KEINE_GRUPPENRECHTE,
  mitgliederRechte,
} from '@shared/organigramm/rechte';
import {
  aufnehmen,
  aufnehmenZurueck,
  beenden,
  beendenZurueck,
  rolleAendern,
} from '@shared/organigramm/mitgliedschaft';
import { heuteImKalender } from '@shared/ct/zeit';
import {
  gruppeWiederLoeschen,
  obergruppeAendern,
  obergruppeDazu,
  obergruppeLoesen,
  untergruppeAnlegen,
  weiterSichtbarUeber,
} from '@shared/organigramm/struktur';
import { rollenFuerTyp, rollenRang, standardRolle } from '@shared/organigramm/mitglieder';
import {
  gruppenPersonen,
  mitNamen,
  rollenName,
  type PersonenStufe,
} from '@shared/organigramm/personen';
import type { MitgliederDaten } from './ladeMitglieder';
import type { Start } from './start';
import { ladeAktivStatus, strukturZugriff as z } from './struktur';
import { Anlegen, Bestaetigen, ZielWaehlen } from './StrukturSchritte';
import { PersonAufnehmen, RolleWaehlen } from './MitgliedSchritte';
import { VerborgeneGruppe } from './VerborgeneGruppe';
import { ladeGruppenRechte, mitgliedZugriff as mz } from './mitgliedschaft';
import styles from './GruppenFenster.module.scss';

const anzahl = (n: number, eins: string, mehr: string) => `${n} ${n === 1 ? eins : mehr}`;

interface Props {
  start: Start;
  knoten: Knoten;
  mitglieder: MitgliederDaten | null;
  onGruppe: (id: number) => void;
  onNachladen: () => void;
  onSchliessen: () => void;
  /** „‹“ in der Ansicht der Gruppe: zurück zum Fenster davor (Person oder andere Gruppe, 02.11.2026). */
  zurueck?: () => void;
  /**
   * „Im Organigramm hier anfangen“ (O7b-2): diese Gruppe als Spitze des Baums. Fehlt, wenn es nichts darunter gibt
   * oder die Gruppe im Baum gerade nicht zu sehen ist (Typ ausgeblendet).
   */
  onHierAnfangen?: () => void;
  /** Gruppen und Hierarchie neu laden (nach einer Änderung) – `false`, wenn das gerade nicht ging. */
  onStruktur: () => Promise<boolean>;
  /** Die Mitglieder DIESER Gruppe neu laden (nach einer Änderung an ihnen, O6) – `false`, wenn das gerade nicht ging. */
  onMitgliederNeu: () => Promise<boolean>;
  /**
   * Wie viel man von den Personen dieser Gruppe sehen darf (#915 C, `personenGrenze`) – ohne Angabe alles. Wer pflegen
   * darf, leitet oder ist Gruppen-Admin und sieht damit ohnehin alles.
   */
  personenStufe?: PersonenStufe;
  /** „Auch unter …“ (O10-2) – siehe `AuchUnter`. */
  auchUnter?: AuchUnter;
}

/**
 * Die anderen Stellen dieser Gruppe im Organigramm (O10-2): Sie hängt unter mehreren Obergruppen. Ohne Angabe – nur eine
 * Obergruppe oder nichts mehr zu zeigen – gibt es den Abschnitt nicht.
 */
export interface AuchUnter {
  /** „Auch unter“ (aus dem Baum geöffnet, die eigene Stelle fehlt) oder „Steht im Organigramm unter“ (alle). */
  titel: string;
  stellen: (Stelle & { sperre: Sperre })[];
  /** Fenster zu und zur Stelle springen. */
  onDorthin: (pfad: string) => void;
}

const SPERRE_TEXT: Record<Exclude<Sperre, null>, string> = {
  suche: 'während der Suche nicht',
  bereich: 'außerhalb des gewählten Bereichs',
};

/** Was das Fenster gerade zeigt: die Gruppe – oder einen Schritt, der die Struktur ändert (O5). */
type Modus =
  | { art: 'ansehen' }
  | { art: 'waehlen'; zweck: 'aendern'; alt: OrgGruppe }
  | { art: 'waehlen'; zweck: 'dazu' }
  | { art: 'aendern'; alt: OrgGruppe; neu: OrgGruppe }
  | { art: 'dazu'; neu: OrgGruppe }
  | { art: 'loesen'; alt: OrgGruppe }
  | { art: 'anlegen' }
  | { art: 'aufnehmen'; gewaehlt: Gefunden | null; rolleId: number | null }
  | { art: 'rolle'; personId: number; rolleId: number | null }
  | { art: 'austragen'; personId: number };

/**
 * **Das Gruppenfenster** (O2): Mitglieder nach Rollen (Leitung zuerst, Reihenfolge wie in ChurchTools), Ober- und
 * Untergruppen zum Weiterklicken, die Dienste der Gruppe und „In ChurchTools öffnen“. Modal in der Mitte (`Sheet`),
 * wie alle Fenster der Gemeinde-Apps.
 *
 * **Seit O5** (Alwin, 23.10.2026) für alle, die es in ChurchTools dürfen (`darfStruktur`): Obergruppe ändern, lösen,
 * eine weitere dazu, Untergruppe anlegen – mit Bestätigung (was sich an den Rechten ändert), Nachlesen und
 * „Rückgängig“ im Fenster. Leitungen dürfen das in ChurchTools nicht; sie sehen keine Knöpfe.
 */
export function GruppenFenster({
  start,
  knoten,
  mitglieder,
  onGruppe,
  onNachladen,
  onSchliessen,
  zurueck,
  onHierAnfangen,
  onStruktur,
  onMitgliederNeu,
  personenStufe = 'alle',
  auchUnter,
}: Props) {
  const g = knoten.gruppe;
  const stand = mitglieder?.je.get(g.id);
  const [modus, setModus] = useState<Modus>({ art: 'ansehen' });
  const [arbeitet, setArbeitet] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const [aenderung, setAenderung] = useState<Aenderung | null>(null);
  const anlegenFormular = useId();
  const darf = darfStruktur(start.rechte, g);
  // ALLE Obergruppen aus der Hierarchie (auch unsichtbare) – EINE Quelle für „erste?“, „letzte?“ und „weiter sichtbar?“.
  const alleEltern = start.eltern.get(g.id) ?? [];
  const ohneObergruppe = alleEltern.length === 0;
  const typen = darf ? anlegbareTypenAus(start.rechte, start.typNamen.keys()) : [];

  // Mitglieder pflegen (O6): global ODER was die eigene Rolle in dieser Gruppe erlaubt. Die Rechte je Gruppe kommen nur
  // dann aus ChurchTools, wenn die globalen nicht schon alles erlauben. Nicht ladbar → nur die globalen (sicher zu).
  const global = mitgliederRechte(start.rechte, KEINE_GRUPPENRECHTE, g);
  const allesGlobal = global.aufnehmen && global.rolleAendern && global.beenden;
  const internStand = useLaden(
    () => (allesGlobal ? null : ladeGruppenRechte(g.id)),
    [g.id, allesGlobal],
  ).stand;
  const intern = internStand.art === 'fertig' ? internStand.daten : KEINE_GRUPPENRECHTE;
  const pflege =
    stand?.art === 'sichtbar' ? mitgliederRechte(start.rechte, intern, g) : KEINE_GRUPPENRECHTE;
  // Was nach „Rückgängig“ neu geladen wird – dasselbe wie nach der Änderung selbst.
  const [ladenNachZurueck, setLadenNachZurueck] = useState<() => Promise<boolean>>(
    () => onStruktur,
  );

  /** Einen neuen Schritt beginnen – die Meldung der letzten Änderung gehört dann nicht mehr dazu. */
  const beginnen = (m: Modus) => {
    setAenderung(null);
    setFehler(null);
    setModus(m);
  };
  /** Nach einer Änderung (oder einem Fehlschlag) den echten Stand zeigen; scheitert das Neuladen, sagen wir es. */
  const neuLaden = async (laden: () => Promise<boolean>) => {
    if (!(await laden())) {
      setFehler(
        'Gespeichert – aber die Anzeige ließ sich gerade nicht neu laden. Bitte die Seite neu laden.',
      );
    }
  };
  /** Eine Änderung ausführen: schreiben, neu laden, „Rückgängig“ anbieten – oder den Fehler zeigen. */
  const ausfuehren = async (
    tun: () => Promise<unknown>,
    text: string,
    zurueck: (() => Promise<unknown>) | null,
    /** Was danach neu geladen wird: die Struktur (O5) oder die Mitglieder dieser Gruppe (O6). */
    laden: () => Promise<boolean> = onStruktur,
  ) => {
    setArbeitet(true);
    setFehler(null);
    setAenderung(null);
    try {
      await tun();
      setAenderung({
        text,
        rueckgaengig: zurueck
          ? async () => {
              await zurueck();
            }
          : null,
      });
      setModus({ art: 'ansehen' });
      setLadenNachZurueck(() => laden);
      await neuLaden(laden);
    } catch (e) {
      setFehler(fehlerMeldung(e).text);
      setModus({ art: 'ansehen' });
      // Auch nach einem Fehlschlag: Was ChurchTools jetzt hat, zeigt die neu geladene Anzeige.
      await laden();
    } finally {
      setArbeitet(false);
    }
  };
  const anlegen = async (name: string, typId: number) => {
    let neueId: number | null = null;
    await ausfuehren(
      async () => {
        const statusId = await ladeAktivStatus(g.statusId);
        if (statusId === null) throw new ApiError(409, 'ChurchTools nennt keinen Status „aktiv“.');
        neueId = await untergruppeAnlegen(z, { name, typId, statusId, elternId: g.id });
      },
      `„${name}“ ist angelegt.`,
      () => (neueId === null ? Promise.resolve() : gruppeWiederLoeschen(z, neueId)),
    );
  };
  // ── Mitglieder (O6) – danach nur die Mitglieder dieser Gruppe neu laden ──
  const personName = (id: number) => mitglieder?.personen.get(id)?.name ?? `Person ${id}`;
  const rolleHeisst = (id: number | null) => rollenName(start.rollen, id);
  const personAufnehmen = (personId: number, anzeige: string, rolleId: number) => {
    let vorher: Awaited<ReturnType<typeof aufnehmen>> = null;
    void ausfuehren(
      async () => {
        vorher = await aufnehmen(mz, g.id, personId, rolleId);
      },
      `„${anzeige}“ ist jetzt in „${g.name}“ (${rolleHeisst(rolleId)}).`,
      () => aufnehmenZurueck(mz, g.id, personId, vorher),
      onMitgliederNeu,
    );
  };
  const rolleSetzen = (personId: number, alt: number | null, neu: number) =>
    void ausfuehren(
      () => rolleAendern(mz, g.id, personId, neu),
      `„${personName(personId)}“ ist jetzt ${rolleHeisst(neu)}.`,
      alt === null ? null : () => rolleAendern(mz, g.id, personId, alt),
      onMitgliederNeu,
    );
  const austragen = (personId: number) =>
    void ausfuehren(
      () => beenden(mz, g.id, personId, heuteImKalender()),
      `„${personName(personId)}“ ist ausgetragen – die Mitgliedschaft endet heute.`,
      () => beendenZurueck(mz, g.id, personId),
      onMitgliederNeu,
    );

  const rang = rollenRang(start.rollen);
  const person = (id: number) => mitglieder?.personen.get(id);
  const name = (id: number) => person(id)?.name ?? '';
  const liste = stand?.art === 'sichtbar' ? gruppenPersonen(stand.mitglieder, name, rang) : [];

  // Abschnitte je Rolle, in der Reihenfolge von ChurchTools – mit Namen nur, wo die Stufe es erlaubt (#915 C); sonst
  // steht nur die Überschrift mit der Zahl. Bei „Keine Personen“ nicht einmal die.
  const abschnitte: { rolle: string; ids: number[]; namen: boolean }[] = [];
  if (personenStufe !== 'aus')
    for (const m of liste) {
      const rolle = rollenName(start.rollen, m.rolleId);
      const letzter = abschnitte[abschnitte.length - 1];
      if (letzter?.rolle === rolle) letzter.ids.push(m.personId);
      else
        abschnitte.push({
          rolle,
          ids: [m.personId],
          namen: mitNamen(personenStufe, start.rollen, m.rolleId),
        });
    }
  const ohneNamen =
    liste.length > 0 && (personenStufe === 'aus' || abschnitte.some((a) => !a.namen));

  // Obergruppen: die sichtbaren als Knöpfe, die nicht sichtbaren (O10-4) als graue Zeile mit Schloss – alle Bedingungen des
  // Abschnitts „Gehört zu“ hängen an `alleEltern`, nicht nur an den sichtbaren.
  const zugehoerig = gehoertZu(alleEltern, start.gruppen, darf);
  const obergruppen = zugehoerig.sichtbar;
  const dienste = start.dienste
    ? [...start.dienste.values()].filter((d) => d.gruppenIds.includes(g.id))
    : [];
  const typ = g.typId !== null ? start.typNamen.get(g.typId) : undefined;
  const rollen = rollenFuerTyp(start.rollen, g.typId);

  /**
   * Ein Schritt ersetzt den Inhalt des Fensters. **„‹“ oben** führt einen Schritt zurück (seit 02.11.2026; vorher ein
   * „Zurück“ unten, Alwin 26.10.2026), ganz zu nur über das X. Unten wie in ChurchTools „Abbrechen · …“ (Entwurf
   * „Fenster mit Zurück“): „Abbrechen“ bricht den Schritt ab und führt zur Gruppe – bei einer Rückfrage dorthin, wo man
   * herkam (z. B. zurück zur Wahl des Ziels).
   */
  const zurGruppe = () => setModus({ art: 'ansehen' });
  const frage = (
    frage: string,
    folgen: string,
    knopf: string,
    onJa: () => void,
    zurueck: () => void = zurGruppe,
  ) => ({
    inhalt: <Bestaetigen frage={frage} folgen={folgen} />,
    zurueck,
    // Eine Rückfrage: „Abbrechen“ führt wie in ChurchTools dorthin zurück, wo man herkam.
    abbrechen: zurueck,
    knoepfe: (
      <FensterKnopf disabled={arbeitet} onClick={onJa}>
        {arbeitet ? 'Wird gespeichert …' : knopf}
      </FensterKnopf>
    ),
  });
  const schritt = ((): {
    inhalt: ReactNode;
    knoepfe: ReactNode;
    zurueck: () => void;
    abbrechen?: () => void;
  } | null => {
    switch (modus.art) {
      case 'ansehen':
        return null;
      case 'aufnehmen': {
        const { gewaehlt } = modus;
        const rolle = rollen.find((r) => r.id === modus.rolleId);
        return {
          inhalt: (
            <PersonAufnehmen
              start={start}
              gruppe={g}
              dabei={new Set(liste.map((m) => m.personId))}
              gewaehlt={gewaehlt}
              rolleId={modus.rolleId}
              onWahl={(p) => setModus({ ...modus, gewaehlt: p })}
              onRolle={(id) => setModus({ ...modus, rolleId: id })}
            />
          ),
          zurueck: gewaehlt ? () => setModus({ ...modus, gewaehlt: null }) : zurGruppe,
          // Ohne gewählte Person gibt es noch nichts zu tun – dann keine Fußzeile (nicht eine leere).
          knoepfe: gewaehlt ? (
            <FensterKnopf
              disabled={arbeitet || !rolle}
              onClick={() =>
                rolle &&
                personAufnehmen(
                  gewaehlt.personId,
                  `${gewaehlt.vor} ${gewaehlt.nach}`.trim(),
                  rolle.id,
                )
              }
            >
              {arbeitet ? 'Wird gespeichert …' : 'Aufnehmen'}
            </FensterKnopf>
          ) : null,
        };
      }
      case 'rolle': {
        const { personId, rolleId } = modus;
        const jetzt = liste.find((m) => m.personId === personId)?.rolleId ?? null;
        const rolle = rollen.find((r) => r.id === rolleId);
        return {
          inhalt: (
            <RolleWaehlen
              start={start}
              gruppe={g}
              name={personName(personId)}
              jetzt={jetzt}
              rolleId={rolleId}
              onRolle={(id) => setModus({ ...modus, rolleId: id })}
            />
          ),
          zurueck: zurGruppe,
          knoepfe: (
            <FensterKnopf
              disabled={arbeitet || !rolle || rolleId === jetzt}
              onClick={() => rolle && rolleSetzen(personId, jetzt, rolle.id)}
            >
              {arbeitet ? 'Wird gespeichert …' : 'Ändern'}
            </FensterKnopf>
          ),
        };
      }
      case 'austragen': {
        const { personId } = modus;
        return frage(
          `„${personName(personId)}“ aus „${g.name}“ austragen?`,
          'Die Mitgliedschaft endet heute; in ChurchTools bleibt sie in der Historie stehen. Über diese Gruppe sieht die Person danach nichts mehr.',
          'Austragen',
          () => austragen(personId),
        );
      }
      case 'waehlen': {
        const m = modus;
        return {
          inhalt: (
            <ZielWaehlen
              start={start}
              gruppe={g}
              titel={
                m.zweck === 'aendern'
                  ? `Statt „${m.alt.name}“ unter …`
                  : ohneObergruppe
                    ? `„${g.name}“ unter …`
                    : `„${g.name}“ zusätzlich unter …`
              }
              onWahl={(neu) =>
                setModus(
                  m.zweck === 'aendern'
                    ? { art: 'aendern', alt: m.alt, neu }
                    : { art: 'dazu', neu },
                )
              }
            />
          ),
          zurueck: zurGruppe,
          knoepfe: null,
        };
      }
      case 'aendern': {
        const { alt, neu } = modus;
        return frage(
          `„${g.name}“ unter „${neu.name}“ hängen statt unter „${alt.name}“?`,
          `Rechte wirken in ChurchTools nach unten: Wer in „${neu.name}“ ist, sieht danach auch „${g.name}“ samt Untergruppen; ${
            weiterSichtbarUeber(start.eltern, alt.id, [neu.id])
              ? `wer in „${alt.name}“ ist, sieht es weiterhin – „${neu.name}“ liegt darunter.`
              : weiterSichtbarUeber(
                    start.eltern,
                    alt.id,
                    alleEltern.filter((e) => e !== alt.id),
                  )
                ? `wer in „${alt.name}“ ist, sieht es weiterhin – über eine andere Obergruppe darunter.`
                : `wer es nur über „${alt.name}“ sah, sieht es nicht mehr.`
          }`,
          'Umhängen',
          () =>
            void ausfuehren(
              () => obergruppeAendern(z, g.id, alt.id, neu.id),
              `„${g.name}“ hängt jetzt unter „${neu.name}“.`,
              () => obergruppeAendern(z, g.id, neu.id, alt.id),
            ),
          // Einen Schritt zurück heißt hier: noch einmal das Ziel wählen.
          () => setModus({ art: 'waehlen', zweck: 'aendern', alt }),
        );
      }
      case 'dazu': {
        const { neu } = modus;
        return frage(
          ohneObergruppe
            ? `„${g.name}“ unter „${neu.name}“ hängen?`
            : `„${g.name}“ zusätzlich unter „${neu.name}“ hängen?`,
          `Rechte wirken in ChurchTools nach unten: Wer in „${neu.name}“ ist, sieht danach auch „${g.name}“ samt Untergruppen.`,
          ohneObergruppe ? 'Einhängen' : 'Hinzufügen',
          () =>
            void ausfuehren(
              () => obergruppeDazu(z, g.id, neu.id),
              ohneObergruppe
                ? `„${g.name}“ hängt jetzt unter „${neu.name}“.`
                : `„${g.name}“ hängt jetzt auch unter „${neu.name}“.`,
              () => obergruppeLoesen(z, g.id, neu.id),
            ),
          () => setModus({ art: 'waehlen', zweck: 'dazu' }),
        );
      }
      case 'loesen': {
        const { alt } = modus;
        return frage(
          `„${g.name}“ von „${alt.name}“ lösen?`,
          `${alleEltern.length === 1 ? `„${g.name}“ ist danach ein eigener Bereich. ` : ''}${
            weiterSichtbarUeber(
              start.eltern,
              alt.id,
              alleEltern.filter((e) => e !== alt.id),
            )
              ? `Wer in „${alt.name}“ ist, sieht „${g.name}“ weiterhin – über eine andere Obergruppe darunter.`
              : `Wer „${g.name}“ nur über „${alt.name}“ sah, sieht es danach nicht mehr.`
          }`,
          'Lösen',
          () =>
            void ausfuehren(
              () => obergruppeLoesen(z, g.id, alt.id),
              `„${g.name}“ hängt nicht mehr unter „${alt.name}“.`,
              () => obergruppeDazu(z, g.id, alt.id),
            ),
        );
      }
      case 'anlegen':
        return {
          inhalt: (
            <Anlegen
              formular={anlegenFormular}
              start={start}
              obergruppe={g}
              typen={typen}
              onAnlegen={(name, typId) => void anlegen(name, typId)}
            />
          ),
          zurueck: zurGruppe,
          knoepfe: (
            <FensterKnopf type="submit" form={anlegenFormular} disabled={arbeitet}>
              {arbeitet ? 'Wird angelegt …' : 'Anlegen'}
            </FensterKnopf>
          ),
        };
    }
  })();

  if (schritt)
    return (
      <Sheet
        title={g.name}
        onClose={onSchliessen}
        zurueck={schritt.zurueck}
        onAbbrechen={schritt.abbrechen ?? zurGruppe}
        beschaeftigt={arbeitet}
        knoepfe={schritt.knoepfe}
      >
        {schritt.inhalt}
      </Sheet>
    );

  return (
    <Sheet
      title={g.name}
      onClose={onSchliessen}
      zurueck={zurueck}
      beschaeftigt={arbeitet}
      knoepfe={null}
    >
      <div className={styles.kopf}>
        <GruppenKachel name={g.name} farbe={gruppenFarbe(g, start.typFarben)} groesse={40} />
        <p className={styles.meta}>
          {[typ, stand?.art === 'sichtbar' ? anzahl(liste.length, 'Person', 'Personen') : null]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>

      {!mitglieder && <p className={styles.leise}>Mitglieder werden geladen …</p>}
      {stand?.art === 'verborgen' && (
        <p className={styles.leise}>
          Die Mitglieder dieser Gruppe darfst du in ChurchTools nicht sehen.
        </p>
      )}
      {stand?.art === 'fehler' && (
        <p className={styles.leise}>
          Die Mitglieder ließen sich gerade nicht laden.{' '}
          <button type="button" className={styles.link} onClick={onNachladen}>
            Erneut versuchen
          </button>
        </p>
      )}
      {stand?.art === 'sichtbar' && liste.length === 0 && (
        <p className={styles.leise}>Keine Mitglieder sichtbar.</p>
      )}

      {abschnitte.map((a) => (
        <section key={a.rolle} className={styles.abschnitt} aria-label={a.rolle}>
          <h3>
            {a.rolle} · {a.ids.length}
          </h3>
          {a.namen && (
            <ul className={styles.personen}>
              {a.ids.map((id) => {
                const p = person(id);
                return (
                  <li key={id}>
                    {p && <PersonBild name={p.name} bild={p.bild} initialen={p.initialen} />}
                    <span className={styles.personName}>{name(id)}</span>
                    {pflege.rolleAendern && (
                      <button
                        type="button"
                        className={styles.klein}
                        aria-label={`Rolle von ${name(id)}`}
                        onClick={() =>
                          beginnen({
                            art: 'rolle',
                            personId: id,
                            rolleId: liste.find((m) => m.personId === id)?.rolleId ?? null,
                          })
                        }
                      >
                        Rolle
                      </button>
                    )}
                    {pflege.beenden && (
                      <button
                        type="button"
                        className={styles.klein}
                        aria-label={`${name(id)} austragen`}
                        onClick={() => beginnen({ art: 'austragen', personId: id })}
                      >
                        Austragen
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ))}
      {ohneNamen && (
        <p className={styles.leise}>
          {personenStufe === 'aus' ? 'Die Personen sind' : 'Namen sind'} hier ausgeblendet –
          eingestellt von Gruppen-Admins.
        </p>
      )}

      {pflege.aufnehmen && (
        <button
          type="button"
          className={styles.dazu}
          onClick={() =>
            beginnen({
              art: 'aufnehmen',
              gewaehlt: null,
              rolleId: standardRolle(start.rollen, g.typId)?.id ?? null,
            })
          }
        >
          ＋ Person aufnehmen
        </button>
      )}
      {stand?.art === 'sichtbar' && internStand.art === 'fehler' && (
        <p className={styles.leise}>
          Deine Rechte für diese Gruppe ließen sich gerade nicht laden – Mitglieder pflegen geht
          hier erst nach dem Neuladen.
        </p>
      )}
      {aenderung && (
        <RueckgaengigImFenster
          key={aenderung.text}
          aenderung={aenderung}
          onRueckgaengig={() => void neuLaden(ladenNachZurueck)}
        />
      )}
      {fehler && (
        <p className={styles.fehler} role="alert">
          {fehler}
        </p>
      )}

      {auchUnter && auchUnter.stellen.length > 0 && (
        <section className={styles.abschnitt} aria-label={auchUnter.titel}>
          <h3>{auchUnter.titel}</h3>
          <ul className={styles.stellen}>
            {auchUnter.stellen.map((s) => (
              <li key={s.pfad}>
                <span className={styles.weg}>{wegText(s.weg)}</span>
                {s.sperre === null ? (
                  <TextKnopf
                    ariaLabel={`Dorthin: ${wegText(s.weg)}`}
                    onClick={() => auchUnter.onDorthin(s.pfad)}
                  >
                    Dorthin
                  </TextKnopf>
                ) : (
                  <span className={styles.leise}>{SPERRE_TEXT[s.sperre]}</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {(alleEltern.length > 0 || knoten.kinder.length > 0 || darf) && (
        <section className={styles.abschnitt}>
          {zugehoerig.ueberschrift && <h3>Gehört zu</h3>}
          {zugehoerig.keine && (
            <p className={styles.leise}>Keiner Gruppe – „{g.name}“ ist ein eigener Bereich.</p>
          )}
          <div className={styles.gruppen}>
            {Array.from({ length: zugehoerig.verborgen }, (_, i) => (
              <VerborgeneGruppe key={`verborgen-${i}`} />
            ))}
            {obergruppen.map((o) => (
              <span key={o.id} className={styles.mitAktion}>
                <button type="button" className={styles.gruppe} onClick={() => onGruppe(o.id)}>
                  <GruppenKachel
                    name={o.name}
                    farbe={gruppenFarbe(o, start.typFarben)}
                    groesse={20}
                  />
                  {o.name}
                </button>
                {darf && (
                  <>
                    <button
                      type="button"
                      className={styles.klein}
                      onClick={() => beginnen({ art: 'waehlen', zweck: 'aendern', alt: o })}
                    >
                      Ändern
                    </button>
                    <button
                      type="button"
                      className={styles.klein}
                      onClick={() => beginnen({ art: 'loesen', alt: o })}
                    >
                      Lösen
                    </button>
                  </>
                )}
              </span>
            ))}
          </div>
          {darf && (
            <button
              type="button"
              className={styles.dazu}
              onClick={() => beginnen({ art: 'waehlen', zweck: 'dazu' })}
            >
              {zugehoerig.weitere ? '＋ Weitere Obergruppe' : '＋ Unter eine Gruppe hängen'}
            </button>
          )}
          {(knoten.kinder.length > 0 || typen.length > 0) && <h3>Untergruppen</h3>}
          <div className={styles.gruppen}>
            {knoten.kinder.map((k) =>
              k.verborgen ? (
                <VerborgeneGruppe key={`verborgen-${k.gruppe.id}`} />
              ) : (
                <button
                  key={k.gruppe.id}
                  type="button"
                  className={styles.gruppe}
                  onClick={() => onGruppe(k.gruppe.id)}
                >
                  <GruppenKachel
                    name={k.gruppe.name}
                    farbe={gruppenFarbe(k.gruppe, start.typFarben)}
                    groesse={20}
                  />
                  {k.gruppe.name}
                </button>
              ),
            )}
          </div>
          {typen.length > 0 && (
            <button
              type="button"
              className={styles.dazu}
              onClick={() => beginnen({ art: 'anlegen' })}
            >
              ＋ Untergruppe anlegen
            </button>
          )}
          {onHierAnfangen && (
            <button type="button" className={styles.dazu} onClick={onHierAnfangen}>
              Im Organigramm hier anfangen
            </button>
          )}
        </section>
      )}

      {dienste.length > 0 && (
        <section className={styles.abschnitt}>
          <h3>Dienste aus dieser Gruppe</h3>
          <p className={styles.dienste}>{dienste.map((d) => d.name).join(' · ')}</p>
        </section>
      )}

      <a className={styles.oeffnen} href={`${ctBasis()}/groups/${g.id}/dashboard`} target="_top">
        In ChurchTools öffnen
      </a>
    </Sheet>
  );
}
