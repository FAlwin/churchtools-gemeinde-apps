import type { ReactNode } from 'react';
import { absagePlan, type Mail, type NachlassWahl } from '@shared/anmeldung/bewegung';
import { hatAnfrage } from '@shared/anmeldung/anfragen';
import { abgelehntMail, bestaetigtMail } from '@shared/anmeldung/anfrageMail';
import {
  angefragteVon,
  bestaetigenPlan,
  betragRichtigstellen,
  type BestaetigenPlan,
} from '@shared/anmeldung/bestaetigen';
import type { OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import type { ListenAnmeldung } from '@shared/anmeldung/liste';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { FrageKnoepfe } from './AnmeldungAktion';
import type { FensterMeldung, PlatzLage } from './AnmeldungAnsehen';
import { AblehnenFrage, BestaetigenFrage, RichtigstellenFrage } from './AnfrageFragen';
import { abgelehntText, bestaetigtText } from './anfrageText';
import { centAus, euroEingabe } from './anzeige';
import { bestaetigenLassen, type Bestaetigt } from './bestaetigen';
import { ablehnenLassen, type Abgelehnt } from './bewegung';
import { useSpeichern } from './useSpeichern';

/** Die Rückfragen zu einer Anfrage – neben denen für Nachrücken und Absagen (`FensterModus`). */
export type AnfrageModus =
  /** `ids`: wer angehakt ist; `betrag`: was statt der Rechnung eingetragen wurde (nur bei einem Betrag von Hand). */
  | { art: 'bestaetigen'; ids: number[]; betrag?: string }
  | { art: 'ablehnen'; ids: number[]; nachlass?: NachlassWahl }
  | { art: 'richtig'; betrag?: string };

interface Frage {
  titel: string;
  inhalt: ReactNode;
  knoepfe: ReactNode;
}

/**
 * **Bestätigen und Ablehnen im Fenster einer Anmeldung** (H3) – aus dem Modus wird die Rückfrage samt Knöpfen, und sie wird
 * ausgeführt. Dazu, was die Anmeldung selbst zeigt: die Knöpfe unten (`grund`) und ob der Betrag erst richtiggestellt
 * werden muss (`richtig`).
 */
export function useAnfrage({
  id,
  e,
  x,
  lage,
  heute,
  kostet,
  darf,
  veranstaltung,
  mitBestaetigung,
  anfrageMail,
  modus,
  setModus,
  zurAnmeldung,
  onGemeldet,
}: {
  id: number;
  e: OeffentlicheEinstellungen;
  x: ListenAnmeldung;
  lage: PlatzLage;
  heute: string;
  kostet: boolean;
  darf: boolean;
  veranstaltung: string;
  mitBestaetigung: boolean;
  /** ChurchTools schickt „Anfrage eingegangen“ – nach „Rückgängig“ noch einmal. */
  anfrageMail: boolean;
  modus: AnfrageModus | null;
  setModus: (m: AnfrageModus | null) => void;
  zurAnmeldung: () => void;
  onGemeldet: (m: FensterMeldung) => void;
}) {
  const { arbeitet, fehler, speichern } = useSpeichern(() => {});
  const offene = angefragteVon(x);
  const plaetze = lage.bestaetigt ?? { belegt: lage.belegt, max: lage.max, wartend: 0 };
  const darfAnheben = lage.darfAnheben !== false;
  const person = (pid: number) => x.personen.find((p) => p.personId === pid)!;
  const richtig = darf ? betragRichtigstellen(e, x, plaetze, heute) : null;

  /** Mit einem Betrag von Hand gilt, was im Feld steht – vorbelegt mit der Rechnung. `null`: keine gültige Zahl. */
  const mitBetrag = (ids: number[], betrag: string | undefined) => {
    const plan = bestaetigenPlan(e, x, ids, plaetze, heute);
    if (plan.vonHandCent === null) return { plan, text: '', gueltig: true };
    const text = betrag ?? euroEingabe(plan.gerechnetCent ?? 0);
    const cent = centAus(text);
    return {
      plan: cent === null ? plan : bestaetigenPlan(e, x, ids, plaetze, heute, cent),
      text,
      gueltig: cent !== null,
    };
  };

  /** Die fertige Mail, wenn die aus ChurchTools nicht alles sagt: Teil bestätigt, Betrag bei einer schon Bestätigten. */
  const mailNach = (plan: BestaetigenPlan): Mail | null => {
    const traeger = plan.haupt?.personId ?? x.zahlungBei;
    const betragFehlt =
      !!plan.betragCent &&
      plan.hauptFuer.length > 0 &&
      !plan.schritte.some((s) => s.personId === traeger);
    if (mitBestaetigung && !plan.offen.length && !betragFehlt) return null;
    const ids = new Set([...plan.hauptFuer, ...plan.schritte].map((p) => p.personId));
    const [erste, ...weitere] = x.personen.filter((p) => ids.has(p.personId));
    return bestaetigtMail(e, {
      veranstaltung,
      x,
      bestaetigt: [erste, ...weitere],
      offen: plan.offen.map((p) => p.vor),
      betragCent: plan.betragCent ?? 0,
      gezahltCent: plan.gezahltCent,
      heute,
    });
  };

  const bestaetigen = (plan: BestaetigenPlan) => {
    let r: Bestaetigt = { fertig: [], abbruch: null };
    void speichern(
      async () => {
        r = await bestaetigenLassen(id, e, x, plan);
      },
      () => {
        setModus(null);
        const { text, hinweis } = bestaetigtText(plan, r);
        onGemeldet({
          aenderung: { text, rueckgaengig: null },
          ...(hinweis ? { hinweis } : {}),
          mail: r.abbruch ? null : mailNach(plan),
        });
      },
    );
  };
  const richtigstellen = (plan: BestaetigenPlan) =>
    void speichern(
      () => bestaetigenLassen(id, e, x, plan),
      () => {
        setModus(null);
        onGemeldet({
          aenderung: { text: 'Der Betrag ist richtiggestellt.', rueckgaengig: null },
          mail: mailNach(plan),
        });
      },
    );
  const ablehnen = (plan: ReturnType<typeof absagePlan>) => {
    let r: Abgelehnt | null = null;
    void speichern(
      async () => {
        r = await ablehnenLassen(id, e, plan);
      },
      () => {
        setModus(null);
        const fertig = r!;
        const { text, hinweis } = abgelehntText(fertig, plan.personen, kostet, anfrageMail);
        onGemeldet({
          aenderung: { text, rueckgaengig: () => fertig.zurueck() },
          // Nach „Rückgängig“ ist alles wie vorher – dann stimmt auch der Hinweis nicht mehr.
          ...(hinweis ? { hinweis, hinweisBisRueckgaengig: true } : {}),
          mail: abgelehntMail(e, {
            veranstaltung,
            x,
            abgelehnt: fertig.fertig.map((p) => person(p.personId)),
            rueckzahlungCent: plan.haupt?.rueckzahlungCent ?? plan.rueckzahlungOhneRestCent,
          }),
        });
      },
    );
  };

  let frage: Frage | null = null;
  if (modus?.art === 'bestaetigen' && offene.length > 0) {
    const ids = modus.ids.filter((y) => offene.some((p) => p.personId === y));
    const r = ids.length ? mitBetrag(ids, modus.betrag) : null;
    const plan = r?.plan ?? null;
    frage = {
      titel: 'Anmeldung bestätigen?',
      inhalt: (
        <BestaetigenFrage
          x={x}
          plan={plan}
          gewaehlt={ids}
          onWahl={(neu) => setModus({ art: 'bestaetigen', ids: neu })}
          betragText={r?.text ?? ''}
          onBetrag={(betrag) => setModus({ art: 'bestaetigen', ids, betrag })}
          kostet={kostet}
          darfAnheben={darfAnheben}
          mitBestaetigung={mitBestaetigung}
          arbeitet={arbeitet}
          fehler={fehler}
        />
      ),
      knoepfe: (
        <FrageKnoepfe
          arbeitet={arbeitet}
          gesperrt={!plan || !r?.gueltig || (!!plan.anheben && !darfAnheben)}
          ja={
            !plan
              ? 'Bestätigen'
              : plan.anheben && darfAnheben
                ? 'Ja, anheben und bestätigen'
                : ids.length > 1
                  ? `${ids.length} Personen bestätigen`
                  : `${person(ids[0]).vor} bestätigen`
          }
          onJa={() => plan && bestaetigen(plan)}
          onAbbrechen={zurAnmeldung}
        />
      ),
    };
  } else if (
    modus?.art === 'ablehnen' &&
    modus.ids.every((y) => offene.some((p) => p.personId === y))
  ) {
    const plan = absagePlan(e, x, modus.ids, heute, modus.nachlass);
    frage = {
      titel: plan.personen.length > 1 ? 'Anfragen ablehnen?' : `${plan.name} ablehnen?`,
      inhalt: (
        <AblehnenFrage
          x={x}
          plan={plan}
          haelt={!!lage.haelt}
          kostet={kostet}
          uebergabeAn={plan.uebergabeAn === null ? null : person(plan.uebergabeAn)}
          fehler={fehler}
          onNachlass={(nachlass) => setModus({ ...modus, nachlass })}
        />
      ),
      knoepfe: (
        <FrageKnoepfe
          arbeitet={arbeitet}
          ja="Ja, ablehnen"
          gefahr
          onJa={() => ablehnen(plan)}
          onAbbrechen={zurAnmeldung}
        />
      ),
    };
  } else if (modus?.art === 'richtig' && richtig) {
    const { plan, text, gueltig } = mitBetrag([], modus.betrag);
    const h = plan.haupt!;
    frage = {
      titel: 'Betrag richtigstellen?',
      inhalt: (
        <RichtigstellenFrage
          plan={plan}
          betragText={text}
          onBetrag={(betrag) => setModus({ art: 'richtig', betrag })}
          uebergabeAn={h.von === null ? null : person(h.personId).vor}
          fehler={fehler}
        />
      ),
      knoepfe: (
        <FrageKnoepfe
          arbeitet={arbeitet}
          gesperrt={!gueltig}
          ja="Ja, richtigstellen"
          onJa={() => richtigstellen(plan)}
          onAbbrechen={zurAnmeldung}
        />
      ),
    };
  }

  const alle = offene.map((p) => p.personId);
  const n = alle.length;
  const zeigen = darf && hatAnfrage(x);
  return {
    frage,
    arbeitet,
    richtig,
    /** Unten im Fenster der Anmeldung: links „Ablehnen“, rechts „3 Personen bestätigen“. */
    grund: zeigen
      ? {
          knoepfe: (
            <FensterKnopf onClick={() => setModus({ art: 'bestaetigen', ids: alle })}>
              {n > 1
                ? `${n} Personen bestätigen`
                : x.personen.length > 1
                  ? `${offene[0].vor} bestätigen`
                  : 'Bestätigen'}
            </FensterKnopf>
          ),
          links: richtig ? undefined : (
            <FensterKnopf art="loeschen" onClick={() => setModus({ art: 'ablehnen', ids: alle })}>
              {n > 1 ? 'Alle ablehnen' : 'Ablehnen'}
            </FensterKnopf>
          ),
        }
      : null,
  };
}
