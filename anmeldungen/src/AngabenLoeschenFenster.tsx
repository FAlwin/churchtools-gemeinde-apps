import { useState } from 'react';
import { Sheet } from '@ui/fenster/Sheet';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { ConfirmDialog } from '@ui/fenster/ConfirmDialog';
import { TextKnopf } from '@ui/bedienung/TextKnopf';
import {
  austragenRueckfrage,
  loeschGrundText,
  personenZahl,
} from '@shared/anmeldung/nachweisLoeschen';
import { nachweisBehalten } from './nachweisAngaben';
import { personenAustragen } from './nachweisAustragen';
import type { NachweisArt } from './nachweisArten';
import type { PersonMitStand } from './nachweisPersonen';
import { fehlerMeldung } from './zustand';
import f from './Formular.module.scss';
import n from './Nachweise.module.scss';

/**
 * **„Angaben löschen?“** (N5b, Entwurf `n5b-loeschen-v1`, Ansichten 2 und 3) – die Vorschläge einer Art: wer 12 Monate in
 * keiner Veranstaltung mit diesem Nachweis war. Alle sind vorausgewählt; je Zeile der Grund und „Behalten“ (noch 12 Monate,
 * dann fragt die Erweiterung wieder). „n austragen“ fragt vorher nach (`ConfirmDialog`), danach trägt `personenAustragen`
 * nacheinander aus. Geht alles durch, schließt das Fenster mit „n Personen ausgetragen.“ (ohne Rückgängig – gelöscht ist
 * gelöscht). Sonst bleibt es offen und sagt je Person, was geschah; die Ausgetragenen fallen aus der Liste.
 */
export function AngabenLoeschenFenster({
  art,
  personen,
  heute,
  onClose,
  onFertig,
}: {
  art: Pick<NachweisArt, 'id' | 'name' | 'gruppenName'>;
  /** Die Vorschläge (`vorschlag` gesetzt). */
  personen: PersonMitStand[];
  heute: string;
  /** `geaendert`: Es wurde schon etwas geändert – die Seite soll neu lesen. */
  onClose: (geaendert: boolean) => void;
  onFertig: (text: string) => void;
}) {
  const [liste, setListe] = useState(personen);
  const [gewaehlt, setGewaehlt] = useState<Set<number>>(
    () => new Set(personen.map((p) => p.personId)),
  );
  const [rueckfrage, setRueckfrage] = useState(false);
  const [arbeitet, setArbeitet] = useState(false);
  const [geaendert, setGeaendert] = useState(false);
  const [meldung, setMeldung] = useState<{ text: string; fehler: boolean } | null>(null);

  const auswahl = liste.filter((p) => gewaehlt.has(p.personId));
  const c = auswahl.length;

  const behalten = async (p: PersonMitStand) => {
    setArbeitet(true);
    setMeldung(null);
    try {
      await nachweisBehalten(art.id, p.personId, heute);
      const text = `${p.name} bleibt. Die Erweiterung fragt in 12 Monaten wieder.`;
      const rest = liste.filter((x) => x.personId !== p.personId);
      if (rest.length === 0) return onFertig(text);
      setListe(rest);
      setGeaendert(true);
      setMeldung({ text, fehler: false });
    } catch (e) {
      setMeldung({ text: fehlerMeldung(e).text, fehler: true });
    } finally {
      setArbeitet(false);
    }
  };

  const austragen = async () => {
    setArbeitet(true);
    setMeldung(null);
    const r = await personenAustragen(art.id, auswahl);
    setArbeitet(false);
    setRueckfrage(false);
    if (r.allesGut) return onFertig(r.text);
    // Wer nicht mehr in der Gruppe ist, fällt aus der Liste – auch wenn die Angaben noch nicht ganz gelöscht sind.
    const weg = (p: PersonMitStand) => {
      const a = r.ausgang.get(p.personId)?.art;
      return a === 'ausgetragen' || a === 'ohneLoeschen';
    };
    const rest = liste.filter((p) => !weg(p));
    // Niemand mehr übrig (alle aus der Gruppe, einige Angaben noch da): Fenster zu, die Meldung steht auf der Seite.
    if (rest.length === 0) return onFertig(r.text);
    if (rest.length < liste.length) setGeaendert(true);
    setListe(rest);
    setMeldung({ text: r.text, fehler: true });
  };

  return (
    <>
      <Sheet
        title="Angaben löschen?"
        onClose={() => onClose(geaendert)}
        beschaeftigt={arbeitet}
        mittel
        knoepfe={
          <FensterKnopf
            art="gefahr"
            disabled={arbeitet || c === 0}
            onClick={() => setRueckfrage(true)}
          >
            {c} austragen
          </FensterKnopf>
        }
      >
        <p className={f.hinweis}>
          {art.name} · {personenZahl(liste.length)} ohne Einsatz seit 12 Monaten
        </p>
        <p className={f.hinweis}>
          Arbeitet jemand nicht mehr mit, trägst du aus. „Behalten“ heißt: noch 12 Monate, dann
          fragt die Erweiterung wieder.
        </p>
        <div>
          {liste.map((p) => (
            <div key={p.personId} className={n.vorschlag}>
              <input
                type="checkbox"
                id={`loeschen-${p.personId}`}
                checked={gewaehlt.has(p.personId)}
                disabled={arbeitet}
                onChange={(e) => {
                  const neu = new Set(gewaehlt);
                  if (e.target.checked) neu.add(p.personId);
                  else neu.delete(p.personId);
                  setGewaehlt(neu);
                }}
              />
              <label htmlFor={`loeschen-${p.personId}`}>
                <b>{p.name}</b>
                {p.vorschlag && <small>{loeschGrundText(p.vorschlag)}</small>}
              </label>
              <TextKnopf
                titel="noch 12 Monate, dann fragt die Erweiterung wieder"
                disabled={arbeitet}
                onClick={() => void behalten(p)}
              >
                Behalten
              </TextKnopf>
            </div>
          ))}
        </div>
        {meldung && (
          <p
            className={meldung.fehler ? f.fehler : f.hinweis}
            role={meldung.fehler ? 'alert' : 'status'}
          >
            {meldung.text}
          </p>
        )}
      </Sheet>
      {rueckfrage && (
        <ConfirmDialog
          title={`${personenZahl(c)} austragen?`}
          message={austragenRueckfrage(false, art.gruppenName)}
          confirmLabel={arbeitet ? 'Wird ausgetragen …' : 'Austragen'}
          cancelLabel="Zurück"
          beschaeftigt={arbeitet}
          onConfirm={() => void austragen()}
          onCancel={() => setRueckfrage(false)}
        />
      )}
    </>
  );
}
