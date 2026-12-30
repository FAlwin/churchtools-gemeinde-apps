import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Etikett, type EtikettTon } from '@ui/bedienung/Etikett';
import { Sheet } from '@ui/fenster/Sheet';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { GruppenKachel } from '@ui/bedienung/GruppenKachel';
import { KopfKnopf, KopfZurueck } from '@ui/bedienung/KopfKnopf';
import { useNeuAnlegen } from '@ui/bedienung/NeuAnlegen';
import { Icon } from '@ui/icons/icons';
import { fehlerMeldung } from '@ui/ct/fehlerMeldung';
import { gemeindeZeitzone, wannText } from '@shared/ct/zeit';
import type { Versioniert } from '@shared/ct/versionierterWert';
import { gruppenFarbe } from '@shared/organigramm/farbe';
import {
  KEINE_AENDERUNGEN,
  planBaum,
  planGruppen,
  planUnterschied,
  umbauSchritte,
  type Heute,
  type PlanAenderungen,
  type PlanGruppe,
  type PlanKnoten,
  type PlanMarke,
  type Ref,
} from '@shared/organigramm/plan';
import { ladePlan, speicherePlan, verwerfePlan } from './plan';
import type { SpeicherErgebnisGenau } from './speicher';
import { konfliktText, planFehlerText } from './planTexte';
import { NeuerBereichFenster, PlanFenster, type PlanSchritt } from './PlanFenster';
import type { Start } from './start';
import { ladeUmbauStatus } from './struktur';
import { Umbau, type UmbauDaten } from './Umbau';
import { Segment } from '@ui/bedienung/Segment';
import baum from './Organigramm.module.scss';
import styles from './NeueGliederung.module.scss';

type Stand =
  | { art: 'laedt' }
  | { art: 'fehler'; text: string }
  | { art: 'da'; plan: Versioniert<PlanAenderungen> | null };

const MARKE_TON: Record<PlanMarke, EtikettTon> = {
  neu: 'gruen',
  umgehängt: 'blau',
  umbenannt: 'neutral',
  'wird archiviert': 'rot',
};

/**
 * **Seite „Neue Gliederung“** (Bauplan O7-2, Entwurf `o7-plan-v1` abgenommen 24.10.2026) – nur für Gruppen-Admins.
 * Der Plan ist eine Kopie von heute plus Änderungen; jede Änderung wird sofort gespeichert (mit Version, Konflikt und
 * Nachlesen) und gilt dann für alle Gruppen-Admins. ChurchTools selbst ändert sich hier nicht – das macht der Umbau
 * (O7-3).
 *
 * Scheitert das Speichern, bleibt die Änderung als Schritt erhalten: „Nochmal“ wendet sie auf den Stand an, der jetzt
 * dasteht – auch nach einem Konflikt, ohne die Änderung des anderen zu überschreiben.
 */
export function NeueGliederung({
  start,
  onStruktur,
  onZurueck,
}: {
  start: Start;
  /** „‹ Organigramm“ – die Seite liegt im „⋯“ des Reiters Organigramm (R13), von dort geht es hierher und wieder zurück. */
  onZurueck?: () => void;
  /** Nach einem Umbau-Schritt: Gruppen und Hierarchie der Seite neu lesen (wie nach O5). */
  onStruktur: () => Promise<boolean>;
}) {
  const heute = useMemo<Heute>(() => ({ gruppen: start.gruppen, eltern: start.eltern }), [start]);
  const [stand, setStand] = useState<Stand>({ art: 'laedt' });
  const [problem, setProblem] = useState<{ text: string; nochmal: PlanSchritt | null } | null>(
    null,
  );
  const [arbeitet, setArbeitet] = useState(false);
  const [offen, setOffen] = useState<Ref | null>(null);
  const [neuerBereich, setNeuerBereich] = useState(false);
  const [verwerfenFragen, setVerwerfenFragen] = useState(false);
  // Der zuletzt gelesene/gespeicherte Plan – auch für Abläufe, die über mehrere Schritte laufen (Umbau „Alle“): Die
  // lesen sonst einen veralteten Stand aus dem Render und scheitern beim zweiten Speichern an der Version.
  const aktuell = useRef<Versioniert<PlanAenderungen> | null | undefined>(undefined);
  const planSetzen = useCallback((p: Versioniert<PlanAenderungen> | null) => {
    aktuell.current = p;
    setStand({ art: 'da', plan: p });
  }, []);

  const [ansicht, setAnsicht] = useState<'plan' | 'umbau'>('plan');
  const [umbauDaten, setUmbauDaten] = useState<UmbauDaten | null>(null);
  const [umbauFehler, setUmbauFehler] = useState(false);
  const umbauDatenLaden = useCallback(async () => {
    try {
      setUmbauDaten(await ladeUmbauStatus());
      setUmbauFehler(false);
    } catch {
      // Vorübergehend ist nicht ungültig: der letzte Stand bleibt; ohne ihn kann nur nichts ausgeführt werden.
      setUmbauFehler(true);
    }
  }, []);
  useEffect(() => {
    void umbauDatenLaden();
  }, [umbauDatenLaden]);

  const laden = useCallback(() => {
    aktuell.current = undefined;
    setStand({ art: 'laedt' });
    setProblem(null);
    ladePlan().then(
      (r) =>
        r.ok ? planSetzen(r.daten) : setStand({ art: 'fehler', text: planFehlerText(r.grund) }),
      (e: unknown) => setStand({ art: 'fehler', text: fehlerMeldung(e).text }),
    );
  }, [planSetzen]);
  useEffect(laden, [laden]);

  const plan = useMemo(
    () => (stand.art === 'da' && stand.plan ? planGruppen(heute, stand.plan.inhalt) : []),
    [stand, heute],
  );
  const knoten = useMemo(() => planBaum(plan), [plan]);
  const schritte = useMemo(
    () =>
      stand.art === 'da' && stand.plan
        ? umbauSchritte(heute, stand.plan.inhalt, umbauDaten?.archivierteGruppen ?? null)
        : [],
    [stand, heute, umbauDaten],
  );
  const offenZahl = schritte.filter((x) => !x.erledigt).length;
  const ctGruppe = useMemo(() => new Map(start.gruppen.map((g) => [g.id, g])), [start.gruppen]);
  const farbe = (g: PlanGruppe) =>
    gruppenFarbe(
      {
        farbe: typeof g.ref === 'number' ? (ctGruppe.get(g.ref)?.farbe ?? null) : null,
        typId: g.typId,
      },
      start.typFarben,
    );
  const heuteName = (id: number) => ctGruppe.get(id)?.name ?? '';

  /** Speichern; `true`, wenn es dasteht. */
  const schreiben = async (
    tun: () => Promise<SpeicherErgebnisGenau<PlanAenderungen>>,
    nochmal: PlanSchritt | null,
  ): Promise<boolean> => {
    setArbeitet(true);
    setProblem(null);
    setOffen(null);
    setNeuerBereich(false);
    setVerwerfenFragen(false);
    try {
      const r = await tun();
      if (r.ok) {
        planSetzen(r.daten);
        return true;
      }
      // Was jetzt dasteht, gilt – sonst scheitert das nächste Speichern an der alten Version.
      if (r.jetzt !== undefined) planSetzen(r.jetzt);
      if (r.grund === 'konflikt') {
        const jetzt = r.jetzt ?? null;
        setProblem({
          text: konfliktText(jetzt?.von.name ?? null),
          nochmal: jetzt ? nochmal : null,
        });
      } else {
        const nochmalSinnvoll = r.grund === 'voruebergehend' || r.grund === 'nicht-angekommen';
        setProblem({ text: planFehlerText(r.grund), nochmal: nochmalSinnvoll ? nochmal : null });
      }
      return false;
    } catch (e) {
      // Modul oder Kategorie nicht erreichbar (`speicherePlan` sucht sie vorher) – nichts geschrieben.
      const m = fehlerMeldung(e);
      setProblem({ text: m.text, nochmal: m.nochmal ? nochmal : null });
      return false;
    } finally {
      setArbeitet(false);
    }
  };

  const aendern = (schritt: PlanSchritt): Promise<boolean> => {
    const basis = aktuell.current;
    if (basis === undefined) return Promise.resolve(false);
    const neu = schritt(basis?.inhalt ?? KEINE_AENDERUNGEN);
    const von = { personId: start.ichId, name: start.vorname };
    return schreiben(() => speicherePlan(neu, von, basis?.version ?? null), schritt);
  };

  const verwerfen = () => {
    const basis = aktuell.current;
    if (!basis) return;
    void schreiben(() => verwerfePlan(basis.version), null);
  };

  const problemZeile = problem && (
    <div className={`${baum.hinweis} ${styles.warnung}`} role="alert">
      <span>{problem.text}</span>
      {problem.nochmal && (
        <button
          type="button"
          className={baum.nochmal}
          disabled={arbeitet}
          onClick={() => problem.nochmal && void aendern(problem.nochmal)}
        >
          Nochmal auf dem neuen Stand
        </button>
      )}
    </div>
  );

  const zeile = (k: PlanKnoten, bereich: boolean): ReactNode => {
    const g = k.gruppe;
    const u = planUnterschied(g, heuteName);
    const inhalt = (
      <>
        <GruppenKachel name={g.name} farbe={farbe(g)} groesse={bereich ? 40 : undefined} />
        <span className={baum.text}>
          <b className={`${bereich ? baum.bereichName : ''} ${g.archiv ? styles.archiv : ''}`}>
            {g.name}
          </b>
          {u.vorher && <span className={baum.meta}>{u.vorher}</span>}
        </span>
        <span className={styles.marken}>
          {u.marken.map((m) => (
            <Etikett key={m} ton={MARKE_TON[m]}>
              {m}
            </Etikett>
          ))}
        </span>
      </>
    );
    return (
      <button
        type="button"
        className={bereich ? baum.kopf : baum.zeile}
        onClick={() => setOffen(g.ref)}
      >
        {inhalt}
      </button>
    );
  };
  const zeilen = (liste: PlanKnoten[]): ReactNode => (
    <ul className={baum.zeilen}>
      {liste.map((k) => (
        <li key={String(k.gruppe.ref)}>
          {zeile(k, false)}
          {k.kinder.length > 0 && zeilen(k.kinder)}
        </li>
      ))}
    </ul>
  );

  const offeneGruppe = offen === null ? undefined : plan.find((g) => g.ref === offen);

  // „Neuer Bereich“ (R3): am Rechner/iPad grün in der Leiste, am Handy das schwebende Plus (`useNeuAnlegen`).
  const neuKnopf = useNeuAnlegen({
    label: 'Neuer Bereich',
    onClick: () => setNeuerBereich(true),
    sichtbar: stand.art === 'da' && !!stand.plan && ansicht === 'plan',
    disabled: arbeitet,
  });

  return (
    <div className={baum.seite}>
      {onZurueck && (
        <div className={styles.kopf}>
          <KopfZurueck onClick={onZurueck} ziel="Organigramm" />
          <h2>Neue Gliederung</h2>
        </div>
      )}
      <p className={styles.einleitung}>
        Nur für Gruppen-Admins. Hier entsteht der Plan, wie die Gemeinde künftig gegliedert ist –
        ChurchTools ändert sich erst, wenn ihr einen Schritt im Umbau ausführt.
      </p>

      {stand.art === 'laedt' && <p className={baum.leer}>Plan wird geladen …</p>}

      {stand.art === 'fehler' && (
        <div className={baum.hinweis} role="alert">
          {stand.text}
          <button type="button" className={baum.nochmal} onClick={laden}>
            Erneut versuchen
          </button>
        </div>
      )}

      {stand.art === 'da' && problemZeile}

      {stand.art === 'da' && !stand.plan && (
        <section className={`${baum.karte} ${styles.leerKarte}`}>
          <p>
            <b>Noch kein Plan.</b>
          </p>
          <p className={baum.meta}>
            „Plan anlegen“ kopiert die heutige Gliederung aus ChurchTools. Daran ändert ihr dann,
            was neu werden soll.
          </p>
          <FensterKnopf art="haupt" disabled={arbeitet} onClick={() => void aendern((a) => a)}>
            {arbeitet ? 'Wird angelegt …' : 'Plan anlegen'}
          </FensterKnopf>
        </section>
      )}

      {stand.art === 'da' && stand.plan && (
        <>
          <div className={styles.leiste}>
            <Segment
              value={ansicht}
              options={[
                { value: 'plan', label: 'Plan' },
                { value: 'umbau', label: `Umbau · ${offenZahl} offen` },
              ]}
              onChange={setAnsicht}
              ariaLabel="Plan oder Umbau"
              verbunden
            />
            <span className={baum.meta}>
              {arbeitet
                ? 'Wird gespeichert …'
                : `Gespeichert von ${stand.plan.von.name}, ${wannText(stand.plan.zeit, gemeindeZeitzone())} · für alle Gruppen-Admins`}
            </span>
            <span className={styles.rechts}>
              {/* Die Knöpfe des Seitenkopfs: so hoch wie der Umschalter daneben (vorher 31 px, und „Neuer Bereich“ hatte
                  seit O7b-3 gar keinen Stil mehr – Test-Instanz 29.10.2026). Grün wie „+ Gruppe erstellen“ in CT. */}
              {neuKnopf.kopf}
              <KopfKnopf
                label="Plan verwerfen"
                symbol={<Icon name="trash" size={16} />}
                disabled={arbeitet}
                onClick={() => setVerwerfenFragen(true)}
              />
            </span>
          </div>
          {ansicht === 'plan' ? (
            <>
              <p className={baum.meta}>
                Klick auf eine Gruppe: umbenennen, woanders einhängen, Untergruppe anlegen,
                archivieren.
              </p>
              <div className={baum.bereiche}>
                {knoten.map((b) => (
                  <section
                    key={String(b.gruppe.ref)}
                    className={baum.karte}
                    aria-label={b.gruppe.name}
                  >
                    {zeile(b, true)}
                    {b.kinder.length > 0 ? (
                      zeilen(b.kinder)
                    ) : (
                      <p className={baum.keine}>Keine Untergruppen.</p>
                    )}
                  </section>
                ))}
              </div>
            </>
          ) : (
            <Umbau
              plan={plan}
              schritte={schritte}
              daten={umbauDaten}
              datenFehler={umbauFehler}
              typName={(id) => start.typNamen.get(id) ?? 'Gruppe'}
              aktuellerPlan={() => aktuell.current?.inhalt ?? null}
              planAendern={aendern}
              onNeu={async () => {
                await Promise.all([onStruktur(), umbauDatenLaden()]);
              }}
              onDatenNochmal={() => void umbauDatenLaden()}
            />
          )}
        </>
      )}

      {neuKnopf.schwebend}
      {neuerBereich && (
        <NeuerBereichFenster
          start={start}
          heute={heute}
          farbe={farbe}
          arbeitet={arbeitet}
          onAendern={aendern}
          onSchliessen={() => setNeuerBereich(false)}
        />
      )}
      {offeneGruppe && (
        <PlanFenster
          key={String(offeneGruppe.ref)}
          start={start}
          heute={heute}
          plan={plan}
          gruppe={offeneGruppe}
          farbe={farbe}
          arbeitet={arbeitet}
          onAendern={aendern}
          onSchliessen={() => setOffen(null)}
        />
      )}
      {verwerfenFragen && (
        <Sheet
          title="Plan verwerfen?"
          onClose={() => setVerwerfenFragen(false)}
          knoepfe={
            <FensterKnopf art="gefahr" disabled={arbeitet} onClick={verwerfen}>
              Verwerfen
            </FensterKnopf>
          }
        >
          <p className={baum.meta}>
            Der Plan wird für alle Gruppen-Admins gelöscht. ChurchTools bleibt, wie es ist.
          </p>
        </Sheet>
      )}
    </div>
  );
}
