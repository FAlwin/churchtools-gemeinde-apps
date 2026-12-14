import { useState } from 'react';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { Sheet } from '@ui/fenster/Sheet';
import {
  altersgruppeText,
  geschlechtDerZielgruppe,
  type FuerWenStammdaten,
  type FuerWenWahl,
} from '@shared/anmeldung/fuerWen';
import { speichereFuerWen } from './einrichten';
import { Fehler } from './Bearbeiten';
import { useSpeichern } from './useSpeichern';
import f from './Formular.module.scss';

/**
 * **Das Fenster „Für wen?“** (L3, E104) – die Zielgruppe (eine oder keine) und die Altersgruppen (beliebig viele) aus den
 * ChurchTools-Stammdaten. Gespeichert wird über `speichereFuerWen` (flach, nachgelesen); „Rückgängig“ kommt wie bei den
 * anderen Fenstern danach über die Seite (`gespeichert`). Das Recht dazu prüft ChurchTools – ohne es steht die Meldung
 * im Fenster.
 */
export function FuerWenFenster({
  id,
  wahl,
  stamm,
  onClose,
  onGespeichert,
}: {
  id: number;
  wahl: FuerWenWahl;
  stamm: FuerWenStammdaten;
  onClose: () => void;
  onGespeichert: () => void;
}) {
  const [zielgruppe, setZielgruppe] = useState<number | null>(wahl.zielgruppeId);
  const [alter, setAlter] = useState<ReadonlySet<number>>(new Set(wahl.altersgruppeIds));
  const { arbeitet, fehler, speichern } = useSpeichern(onGespeichert);
  const gewaehlt = stamm.zielgruppen.find((z) => z.id === zielgruppe) ?? null;
  const umschalten = (nr: number) =>
    setAlter((alt) => {
      const neu = new Set(alt);
      if (!neu.delete(nr)) neu.add(nr);
      return neu;
    });

  return (
    <Sheet
      title="Für wen?"
      onClose={onClose}
      beschaeftigt={arbeitet}
      knoepfe={
        <FensterKnopf
          disabled={arbeitet}
          onClick={() =>
            speichern(() =>
              speichereFuerWen(id, {
                zielgruppeId: zielgruppe,
                // In der Reihenfolge der Stammdaten, nicht der des Anklickens.
                altersgruppeIds: stamm.altersgruppen
                  .filter((a) => alter.has(a.id))
                  .map((a) => a.id),
              }),
            )
          }
        >
          {arbeitet ? 'Wird gespeichert …' : 'Speichern'}
        </FensterKnopf>
      }
    >
      <label className={f.feld}>
        <span>Zielgruppe</span>
        <select
          className={f.eingabe}
          value={zielgruppe ?? ''}
          onChange={(e) => setZielgruppe(e.target.value === '' ? null : Number(e.target.value))}
        >
          <option value="">Keine – für alle</option>
          {stamm.zielgruppen.map((z) => (
            <option key={z.id} value={z.id}>
              {z.nameTranslated}
            </option>
          ))}
        </select>
      </label>
      <p className={f.hinweis}>
        {geschlechtDerZielgruppe(gewaehlt) !== null
          ? `„${gewaehlt?.nameTranslated}“: „Anmelden“ zeigt die Veranstaltung nur Personen dieses Geschlechts oben.`
          : 'Nur „Männer“ und „Frauen“ ordnen Personen zu; jede andere Zielgruppe sagt nur, wen die Veranstaltung meint.'}
      </p>
      <div className={f.feld} role="group" aria-labelledby="fuerwen-alter">
        <span id="fuerwen-alter">Altersgruppen (Alter am ersten Tag der Veranstaltung)</span>
        {stamm.altersgruppen.length === 0 && (
          <p className={f.hinweis}>In ChurchTools sind noch keine Altersgruppen angelegt.</p>
        )}
        {stamm.altersgruppen.map((a) => (
          <label key={a.id}>
            <input type="checkbox" checked={alter.has(a.id)} onChange={() => umschalten(a.id)} />{' '}
            {a.name}
            {!/\d/.test(a.name) && altersgruppeText(a) !== a.name && ` (${altersgruppeText(a)})`}
          </label>
        ))}
      </div>
      <p className={f.hinweis}>
        Fehlt eine Altersgruppe (z. B. 0–12)? Ein Admin legt sie in ChurchTools unter Stammdaten der
        Gruppen an.
      </p>
      <Fehler text={fehler} />
    </Sheet>
  );
}
