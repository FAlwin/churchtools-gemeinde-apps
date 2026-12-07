/**
 * **Aus einem To-Do einen Punkt vorschlagen** (W17, Alwin 07.12.2026): Das Fenster „Punkt vorschlagen“ ist mit dem To-Do
 * vorbelegt (`themaAus`), danach ist es ein ganz normaler Vorschlag – ohne Bezug zum To-Do. Das To-Do wird danach
 * abgehakt: **die Leitung erledigt es ganz** (auch bei „Jeder für sich“ alle Teile), **ein Mitglied** hakt ab, was es
 * auch in der Liste abhaken dürfte – bei „Jeder für sich“ also nur **seinen Teil**.
 *
 * Die Aktion gibt es nur, wenn danach wirklich etwas abzuhaken ist: kein To-Do-Vorschlag, nicht gelöscht, Abhaken erlaubt
 * (`toDoRechte`), und mein Haken (bzw. für die Leitung das ganze To-Do) noch offen. Geschrieben wird über `toDoAendern`;
 * dort prüft `aenderungVerboten` dieselben Rechte am frisch gelesenen Stand noch einmal.
 */
import {
  istJeder,
  istToDoVorschlag,
  teilFertig,
  toDoRechte,
  type Aufgabe,
  type ToDoAenderung,
} from './aufgaben';

export interface PunktAusToDo {
  /** `ganz`: das To-Do wird erledigt; `teil`: nur mein Teil („Jeder für sich“, Mitglied). */
  wirkung: 'ganz' | 'teil';
  /** Was danach am To-Do geändert wird – auf den frisch gelesenen Stand angewendet. */
  aenderung: ToDoAenderung;
}

/** Was „Als Punkt vorschlagen …“ am To-Do bewirkt – `null`: die Aktion gibt es hier nicht. */
export function punktAusToDo(
  a: Aufgabe,
  q: { ich: number; leitung: boolean; imEntwurf?: boolean },
): PunktAusToDo | null {
  if (a.geloescht || istToDoVorschlag(a)) return null;
  if (!toDoRechte(a, q).haken) return null;
  if (istJeder(a)) {
    if (q.leitung) {
      const offen = a.wer.filter((p) => !teilFertig(a, p));
      if (!offen.length) return null;
      return {
        wirkung: 'ganz',
        aenderung: { teile: offen.map((person) => ({ person, fertig: true })) },
      };
    }
    if (!a.wer.includes(q.ich) || teilFertig(a, q.ich)) return null;
    return { wirkung: 'teil', aenderung: { teile: [{ person: q.ich, fertig: true }] } };
  }
  if (a.status === 'erledigt') return null;
  return { wirkung: 'ganz', aenderung: { status: 'erledigt' } };
}

/** Der Satz im Fenster „Punkt vorschlagen“, was danach mit dem To-Do geschieht. */
export function punktAusToDoText(p: Pick<PunktAusToDo, 'wirkung'>): string {
  return p.wirkung === 'teil'
    ? 'Danach wird dein Teil des To-Dos abgehakt – die anderen bleiben offen.'
    : 'Danach wird das To-Do als erledigt abgehakt.';
}
