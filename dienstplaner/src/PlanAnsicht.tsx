import { useEffect, useState } from 'react';
import { Etikett } from '@ui/bedienung/Etikett';
import { Icon } from '@ui/icons/icons';
import { KachelLink, TitelLink } from './TerminLink';
import { kachel, tagKurz } from '@shared/ct/datum';
import {
  gruppenFrei,
  gruppenName,
  terminStand,
  type PlanGruppe,
  type PlanSpalte,
  type PlanZeile,
  type TerminStand,
} from '@shared/dienstplan/plan';
import { DIENST_SPALTE, SPALTENBREITE, type Breite } from '@shared/dienstplan/fenster';
import { CtSymbol } from './CtSymbol';
import { AblaufZeilen, HandyAblauf } from './MatrixAblauf';
import { MatrixSerie } from './MatrixSerie';
import { HandyInfos, InfosZeilen } from './MatrixInfos';
import { vorgabeText, type Modus } from '@shared/dienstplan/modusVorgabe';
import { darfPlanen, schluessel, type Sicht, type SperrKnopf, nurAnsehen } from './planSicht';
import { EinteilPlaetze } from './PlanPlaetze';
import { useBisUnten } from './useBisUnten';
import { VorrangEtiketten } from './VorrangEtiketten';
import styles from './Planen.module.scss';

/**
 * „N frei“ eines Termins – über die gezeigten Gruppen (`terminStand`, **mit gültigen Entwürfen**: sie sind ja blau gestrichelt
 * zu sehen); „—“, wo keine davon einen Dienst hat.
 */
function standText(s: PlanSpalte, stand: TerminStand | null): { text: string; offen: boolean } {
  if (s.abgesagt) return { text: 'abgesagt', offen: false };
  if (!stand) return { text: '—', offen: false };
  return stand.frei > 0
    ? { text: `${stand.frei} frei`, offen: true }
    : { text: 'alles besetzt', offen: false };
}

function GruppenStand({ frei }: { frei: number | null }) {
  if (frei === null) return <span className={`${styles.gruppenStand} ${styles.nichts}`}>—</span>;
  return frei > 0 ? (
    <span className={styles.gruppenStand}>{frei} frei</span>
  ) : (
    <span className={`${styles.gruppenStand} ${styles.besetzt}`} aria-label="alles besetzt">
      <Icon name="check" size={14} />
    </span>
  );
}

/** Zauberstab (E5-2) – das Symbol aus ChurchTools (`fa-magic`, Alwin 16.10.), nur wo es etwas zu füllen gibt. */
export function ZauberKnopf({ onKlick, text }: { onKlick?: () => void; text: string }) {
  if (!onKlick) return null;
  return (
    <button
      type="button"
      className={styles.zauber}
      onClick={onKlick}
      aria-label={text}
      title={text}
    >
      <CtSymbol name="magic" size={14} />
    </button>
  );
}

/**
 * **Die Vorgabe am Dienstnamen** (P2m, Entwurf `e9-p2-modus.html`, G4): nur ein rundes Symbol, 18 px mit der Linie der
 * Status-Kreise im Platz – „?“ als Umriss = neue Einteilungen beginnen als Anfrage, Haken gefüllt = direkt. Antippen öffnet
 * das kleine Fenster (`VorgabeFach`); **umgeschaltet wird nie per Klick auf das Symbol**. Nur, wo man den Dienst an einem
 * der gezeigten Termine planen **und** seine Entwürfe ändern darf (`darfAendern`) – sonst gäbe es nichts zu entscheiden.
 */
export function VorgabeKnopf({
  sicht,
  z,
  spalten,
}: {
  sicht: Sicht;
  z: PlanZeile;
  spalten: PlanSpalte[];
}) {
  const v = sicht.vorgabe;
  if (!v || !sicht.darfAendern(z) || !spalten.some((s) => darfPlanen(z, s))) return null;
  const modus: Modus = v.modus(z.dienst.id);
  const text = vorgabeText(z.dienst.name, modus);
  return (
    <button
      type="button"
      className={`${styles.vorgabe}${modus === 'direkt' ? ' ' + styles.vorgabeDirekt : ''}`}
      onClick={() => v.oeffnen(z)}
      aria-label={text}
      title={text}
    >
      {modus === 'direkt' ? <Icon name="check" size={11} stroke={3.2} /> : '?'}
    </button>
  );
}

/** „Plätze Technik am Do. 24.12. sperren“ – bzw. „… für alle gezeigten Termine öffnen“. */
function schlossText(gruppe: string, wann: string, knopf?: SperrKnopf): string {
  const wo = wann === 'alle' ? 'für alle gezeigten Termine' : `am ${wann}`;
  return `Plätze ${gruppe} ${wo} ${knopf?.gesperrt ? 'öffnen' : 'sperren'}`;
}

/** Ein Symbolknopf in der Gruppenzeile (Regler, Schloss): eine Optik (`.regler`), ein Knopf im Quelltext. */
function IconKnopf({
  icon,
  text,
  onKlick,
  an,
  aus,
  klasse,
}: {
  icon: 'regler' | 'lock' | 'lock-open';
  text: string;
  onKlick: () => void;
  /** Schaltet etwas ein und aus (Schloss): `aria-pressed`. */
  an?: boolean;
  aus?: boolean;
  klasse?: string;
}) {
  return (
    <button
      type="button"
      className={klasse ? `${styles.regler} ${klasse}` : styles.regler}
      onClick={onKlick}
      disabled={aus}
      aria-pressed={an}
      aria-label={text}
      title={text}
    >
      <Icon name={icon} size={14} />
    </button>
  );
}

/** Regler in der Gruppenzeile (E4-5-3, wie im Gesamtentwurf) – nur, wo man einen Dienst der Gruppe plant. */
function ReglerKnopf({ onKlick, text }: { onKlick?: () => void; text: string }) {
  if (!onKlick) return null;
  return <IconKnopf icon="regler" text={text} onKlick={onKlick} />;
}

/**
 * **Das Schloss der Gruppe** (Z2): zu, wenn alle betroffenen Plätze für den Zauberstab gesperrt sind; ein Klick sperrt dann alle
 * bzw. öffnet alle. Gleiche Optik wie der Regler daneben; `aria-pressed` sagt den Zustand, während der Schreibvorgang läuft
 * ist der Knopf aus (kein zweiter Aufruf).
 */
export function SchlossKnopf({
  knopf,
  gruppe,
  wann,
}: {
  knopf?: SperrKnopf;
  gruppe: string;
  /** „Do. 24.12.“ oder `alle` (alle gezeigten Termine). */
  wann: string;
}) {
  if (!knopf) return null;
  return (
    <IconKnopf
      icon={knopf.gesperrt ? 'lock' : 'lock-open'}
      text={schlossText(gruppe, wann, knopf)}
      onKlick={knopf.onKlick}
      an={knopf.gesperrt}
      aus={knopf.laeuft}
      klasse={styles.schlossKnopf}
    />
  );
}

/**
 * Kopf einer Gruppe: aufklappen, Name – und rechts „nur ansehen“, wo man nicht einteilen darf (Alwin, 16.10.2026:
 * „du planst“ an jeder planbaren Gruppe war unklar und stand je nach Namenslänge woanders). Planbare Gruppen brauchen
 * kein Schild: Dort sind die Plätze antippbar.
 */
function GruppenKnopf({
  g,
  offen,
  onUmschalten,
  nurAnsehen,
}: {
  g: PlanGruppe;
  offen: boolean;
  onUmschalten: () => void;
  nurAnsehen: boolean;
}) {
  return (
    <button
      type="button"
      className={styles.gruppenKnopf}
      aria-expanded={offen}
      onClick={onUmschalten}
    >
      <span className={styles.chev}>
        <Icon name="chev-down" size={16} />
      </span>
      {/* Gekürzt nur neben den Knöpfen – „nur ansehen“ hat keine, dort stand der Name immer ganz. */}
      <span className={nurAnsehen ? undefined : styles.gruppenName}>{gruppenName(g)}</span>
      {nurAnsehen && (
        <span className={styles.nurAnsehen}>
          <Etikett>nur ansehen</Etikett>
        </span>
      )}
    </button>
  );
}

export function TabellenPlan({ sicht, breite }: { sicht: Sicht; breite: Breite }) {
  const { plan, spalten, gruppen, zugeklappt, neben, onUmschalten } = sicht;
  const bisUnten = useBisUnten();
  // Schmal/breit ist die Spaltenbreite selbst – fest, ohne Strecken (Alwin, 28.10.2026: „S/M kein Unterschied“; seit
  // 29.10.2026 nur noch zwei Breiten). Vorher füllten die Spalten die Breite; dann sahen S und M fast gleich aus.
  // Wie viele Termine ins Fenster passen, rechnet `passendeAnzahl` mit derselben Breite – übrig bleibt höchstens
  // eine Spalte Platz.
  const cw = SPALTENBREITE[breite];
  const zelleKlasse = (s: PlanSpalte) =>
    `${s.abgesagt ? ' ' + styles.abgesagtSpalte : ''}${neben(s) ? ' ' + styles.neben : ''}`;
  return (
    <div className={styles.rahmen} ref={bisUnten.ref} style={bisUnten.style}>
      {/* Feste Breiten: Sonst dehnt der Inhalt die Spalten, und „passend“ passt nicht mehr – dann rutscht
          der erste Termin beim Wischen unter die Dienst-Spalte (Alwin, 14.10.2026). */}
      <table
        className={styles.plan}
        style={{ ['--cw' as string]: `${cw}px`, width: DIENST_SPALTE + spalten.length * cw }}
      >
        <thead>
          <tr>
            <th className={`${styles.svc} ${styles.svcKopf}`} scope="col">
              Dienst
            </th>
            {spalten.map((i) => {
              const s = plan.spalten[i];
              const k = kachel(s.tag);
              const stand = terminStand(gruppen, i, sicht.entwurf);
              const st = standText(s, stand);
              return (
                <th
                  key={s.id}
                  scope="col"
                  className={`${styles.kopf}${zelleKlasse(s)}`}
                  data-neben={neben(s) || undefined}
                >
                  <div className={styles.kopfDatum}>
                    <KachelLink
                      tag={k.tag}
                      monat={k.monat}
                      onKlick={sicht.onTermin ? () => sicht.onTermin?.(s.id) : undefined}
                    />
                    <small>
                      {tagKurz(s.tag).slice(0, 2)} · {s.uhrzeit}
                    </small>
                  </div>
                  {sicht.onTermin ? (
                    <button
                      type="button"
                      className={`${styles.kopfName} ${styles.kopfLink}`}
                      title={`${s.name} öffnen – Ablauf und Dienste`}
                      onClick={() => sicht.onTermin?.(s.id)}
                    >
                      {s.name}
                    </button>
                  ) : (
                    <span className={styles.kopfName} title={s.name}>
                      {s.name}
                    </span>
                  )}
                  {/* Die Predigtserie (27.11.2026, Entwurf `predigtserie-matrix-3.html` C) – kursiv mit Buch. */}
                  {sicht.ablauf && <MatrixSerie ma={sicht.ablauf} s={s} />}
                  {/* „zuerst“/„später“ (Z1-3): nur mit eingeschalteter Regel der Dienstgruppe, an Terminen ab heute. */}
                  <VorrangEtiketten marken={sicht.vorrang?.(i, sicht.gruppen) ?? []} />
                  <div className={styles.fuellung} aria-hidden="true">
                    <i
                      style={{
                        width: `${stand?.plaetze ? Math.round(((stand.plaetze - stand.frei) / stand.plaetze) * 100) : 0}%`,
                      }}
                    />
                  </div>
                  <span className={`${styles.stand}${st.offen ? ' ' + styles.offen : ''}`}>
                    {st.text}
                  </span>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {/* Der Ablauf steht oben, über den Dienstgruppen (Entwurf E6-6, Alwin 23.10. und 28.10.2026). Darunter ein
              Streifen in der Seitenfarbe und die Überschrift „Dienste“ – sonst sah man nicht, wo der Ablauf endet
              (Alwin, 29.10.2026, Entwurf `e6-6-trennung.html` C; dazu „Ende“ in jeder Spalte). */}
          {/* „Infos & Dateien“ über dem Ablauf (T1b, Entwurf `matrix-infos.html` Variante 2, Alwin 02.11.2026). */}
          {sicht.infos && (
            <InfosZeilen mi={sicht.infos} plan={plan} spalten={spalten} zelleKlasse={zelleKlasse} />
          )}
          {sicht.ablauf && (
            <>
              <AblaufZeilen
                ma={sicht.ablauf}
                plan={plan}
                spalten={spalten}
                zelleKlasse={zelleKlasse}
              />
              <tr className={styles.abschnittAbstand} aria-hidden="true">
                <td colSpan={spalten.length + 1} />
              </tr>
              <tr className={styles.abschnittKopf}>
                <th className={styles.svc} scope="row">
                  Dienste
                </th>
                {spalten.map((i) => (
                  <td key={plan.spalten[i].id} />
                ))}
              </tr>
            </>
          )}
          {gruppen.map((g) => {
            const k = schluessel(g);
            const offen = !zugeklappt.has(k);
            return [
              <tr key={`g-${k}`} className={styles.gruppe}>
                <th className={styles.svc} style={{ padding: 0 }} scope="row">
                  <div className={styles.gruppenKopfZeile}>
                    <GruppenKnopf
                      g={g}
                      offen={offen}
                      onUmschalten={() => onUmschalten(k)}
                      nurAnsehen={nurAnsehen(
                        g,
                        spalten.map((i) => plan.spalten[i]),
                      )}
                    />
                    {spalten.length > 1 && (
                      <ZauberKnopf
                        onKlick={sicht.onZauberstab(spalten, g)}
                        text={`Automatische Planung ${gruppenName(g)} für alle gezeigten Termine`}
                      />
                    )}
                    {spalten.length > 1 && (
                      <SchlossKnopf
                        knopf={sicht.onSperren?.(spalten, g)}
                        gruppe={gruppenName(g)}
                        wann="alle"
                      />
                    )}
                  </div>
                </th>
                {spalten.map((i) => (
                  <td key={i}>
                    <div className={styles.gruppenZelle}>
                      <GruppenStand frei={gruppenFrei(g, i, sicht.entwurf)} />
                      <span className={styles.gruppenKnoepfe}>
                        <ZauberKnopf
                          onKlick={sicht.onZauberstab([i], g)}
                          text={`Automatische Planung ${gruppenName(g)} am ${tagKurz(plan.spalten[i].tag)}`}
                        />
                        <SchlossKnopf
                          knopf={sicht.onSperren?.([i], g)}
                          gruppe={gruppenName(g)}
                          wann={tagKurz(plan.spalten[i].tag)}
                        />
                        <ReglerKnopf
                          onKlick={sicht.onPlaetze(i, g)}
                          text={`Plätze ${gruppenName(g)} am ${tagKurz(plan.spalten[i].tag)} ändern`}
                        />
                      </span>
                    </div>
                  </td>
                ))}
              </tr>,
              ...(offen
                ? g.zeilen.map((z) => (
                    <tr key={`d-${z.dienst.id}`}>
                      <th
                        className={styles.svc}
                        scope="row"
                        aria-labelledby={`dienstname-${z.dienst.id}`}
                      >
                        {/* Der Name der Zeile ist der Dienst – das Symbol gehört nicht in den Namen (Vorleser, Tests). */}
                        <div className={styles.dienstKopf}>
                          <b id={`dienstname-${z.dienst.id}`}>{z.dienst.name}</b>
                          <VorgabeKnopf
                            sicht={sicht}
                            z={z}
                            spalten={spalten.map((i) => plan.spalten[i])}
                          />
                        </div>
                      </th>
                      {spalten.map((i) => {
                        const zelle = z.zellen[i];
                        return (
                          <td key={i} className={`${styles.zelle}${zelleKlasse(plan.spalten[i])}`}>
                            {zelle === null ? (
                              <span className={styles.na} aria-label="nicht vorgesehen">
                                –
                              </span>
                            ) : (
                              <EinteilPlaetze am={sicht} s={plan.spalten[i]} i={i} z={z} />
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))
                : []),
            ];
          })}
        </tbody>
      </table>
    </div>
  );
}

export function HandyPlan({ sicht, amEnde }: { sicht: Sicht; amEnde?: () => void }) {
  const { plan, spalten, gruppen, zugeklappt, neben, onUmschalten } = sicht;
  const [gewaehlt, setGewaehlt] = useState<number | null>(null);
  const id =
    gewaehlt !== null && spalten.some((i) => plan.spalten[i].id === gewaehlt) ? gewaehlt : null;
  const i = id === null ? spalten[0] : spalten.find((x) => plan.spalten[x].id === id)!;
  // Letzten Termin der Datumsleiste gewählt → weitere Wochen im Hintergrund nachladen (statt „Weitere
  // Termine laden“, 14.10.2026).
  const amLetzten = spalten.length > 1 && i === spalten[spalten.length - 1];
  useEffect(() => {
    if (amLetzten && amEnde) amEnde();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- nur beim Erreichen des letzten Termins
  }, [amLetzten]);
  const s = plan.spalten[i];
  const k = kachel(s.tag);
  const st = standText(s, terminStand(gruppen, i, sicht.entwurf));

  return (
    <div>
      <div className={styles.datumsleiste} role="group" aria-label="Termine">
        {spalten.map((x) => {
          const sx = plan.spalten[x];
          const stx = standText(sx, terminStand(gruppen, x, sicht.entwurf));
          return (
            <button
              key={sx.id}
              type="button"
              className={`${styles.datumChip}${neben(sx) ? ' ' + styles.neben : ''}`}
              aria-pressed={sx.id === s.id}
              onClick={() => setGewaehlt(sx.id)}
            >
              <b>{tagKurz(sx.tag)}</b>
              <small>{sx.name}</small>
              <Etikett ton={stx.offen ? 'rot' : 'gruen'}>{stx.text}</Etikett>
            </button>
          );
        })}
      </div>
      <section className={styles.karte} aria-label={`${s.name}, ${tagKurz(s.tag)}`}>
        <div className={styles.handyKopf}>
          {/* Datum und Titel öffnen den Termin (Wunsch 8) – wie „Ablauf & Dienste“ daneben. */}
          <KachelLink
            tag={k.tag}
            monat={k.monat}
            onKlick={sicht.onTermin ? () => sicht.onTermin?.(s.id) : undefined}
          />
          <div>
            <TitelLink onKlick={sicht.onTermin ? () => sicht.onTermin?.(s.id) : undefined}>
              <b>{s.name}</b>
            </TitelLink>
            <small>
              {tagKurz(s.tag)} · {s.uhrzeit} Uhr ·{' '}
              <span className={st.offen ? styles.offen : styles.besetzt}>{st.text}</span>
            </small>
            <VorrangEtiketten marken={sicht.vorrang?.(i, sicht.gruppen) ?? []} />
          </div>
          {sicht.onTermin && (
            <button
              type="button"
              className={styles.handyOeffnen}
              onClick={() => sicht.onTermin?.(s.id)}
            >
              Ablauf &amp; Dienste <Icon name="chev-right" size={14} />
            </button>
          )}
        </div>
        {sicht.infos && <HandyInfos mi={sicht.infos} s={s} />}
        {sicht.ablauf && <HandyAblauf ma={sicht.ablauf} s={s} />}
        {gruppen.map((g) => {
          const dienste = g.zeilen.filter((z) => z.zellen[i] !== null);
          const plaetze = sicht.onPlaetze(i, g);
          // Ohne einen Dienst an diesem Termin fällt die Gruppe weg – außer man kann sie hier einschalten: Dann bleibt
          // ihr Kopf mit dem Plätze-Knopf stehen, wie am PC (Fund 20.11.2026, „Abendmahl“). Dieselbe Regel wie der Knopf.
          if (dienste.length === 0 && !plaetze) return null;
          const gk = schluessel(g);
          const offen = !zugeklappt.has(gk);
          return (
            <div key={gk} className={styles.handyGruppe}>
              <div className={styles.handyGruppenKopf}>
                <GruppenKnopf
                  g={g}
                  offen={offen}
                  onUmschalten={() => onUmschalten(gk)}
                  nurAnsehen={nurAnsehen(g, [s])}
                />
                <GruppenStand frei={gruppenFrei(g, i, sicht.entwurf)} />
                <ZauberKnopf
                  onKlick={sicht.onZauberstab([i], g)}
                  text={`Automatische Planung ${gruppenName(g)} am ${tagKurz(s.tag)}`}
                />
                <SchlossKnopf
                  knopf={sicht.onSperren?.([i], g)}
                  gruppe={gruppenName(g)}
                  wann={tagKurz(s.tag)}
                />
                <ReglerKnopf
                  onKlick={plaetze}
                  text={`Plätze ${gruppenName(g)} am ${tagKurz(s.tag)} ändern`}
                />
              </div>
              {offen &&
                dienste.map((z) => (
                  <div key={z.dienst.id} className={styles.handyDienst}>
                    <span className={styles.dienstKopf}>
                      {z.dienst.name}
                      <VorgabeKnopf sicht={sicht} z={z} spalten={[s]} />
                    </span>
                    <EinteilPlaetze am={sicht} s={s} i={i} z={z} />
                  </div>
                ))}
            </div>
          );
        })}
      </section>
    </div>
  );
}
