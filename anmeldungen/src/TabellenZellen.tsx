import { Etikett } from '@ui/bedienung/Etikett';
import { tagPunkt } from '@shared/ct/datum';
import type { ListenAnmeldung } from '@shared/anmeldung/liste';
import { ampelTon, ampelZelle, type AmpelFall } from '@shared/anmeldung/nachweisAmpel';
import { bezahltText } from '@shared/anmeldung/zellTexte';
import {
  ZUGANG_ERKLAERUNG,
  ZUGANG_TEXT,
  ZUGANG_TON,
  type ZugangZustand,
} from '@shared/anmeldung/zugangStatus';

/**
 * **Eine Zelle der Nachweis-Spalte** (N3d): Etikett in der Farbe des Werts, „nicht nötig“ leise ohne Etikett, ein Wert, der noch
 * nicht feststeht (der Stand lädt), als „…“. „Läuft vor Ende ab“ nennt beim Darüberfahren den Tag. Nie das Ergebnis.
 */
export function AmpelZelle({ fall, leise }: { fall: AmpelFall | null; leise: string }) {
  if (!fall) return <small className={leise}>…</small>;
  const ton = ampelTon(fall.wert);
  if (ton === null) return <small className={leise}>{ampelZelle(fall)}</small>;
  const tag = fall.bis ? tagPunkt(fall.bis) : null;
  const title = !tag
    ? undefined
    : fall.wert === 'abgelaufen'
      ? `abgelaufen seit ${tag}`
      : fall.wert === 'laeuftAb'
        ? `gültig bis ${tag}`
        : undefined;
  return (
    <Etikett ton={ton} title={title}>
      {ampelZelle(fall)}
    </Etikett>
  );
}

/** **Eine Zelle der Spalte „Zugang zu ChurchTools“** (L5): je Zustand ein Etikett, ohne Zustand „–“. */
export function ZugangZelle({ zustaende, leise }: { zustaende: ZugangZustand[]; leise: string }) {
  if (zustaende.length === 0) return <small className={leise}>–</small>;
  return (
    <>
      {zustaende.map((z) => (
        <Etikett key={z} ton={ZUGANG_TON[z]} title={ZUGANG_ERKLAERUNG[z]}>
          {ZUGANG_TEXT[z]}
        </Etikett>
      ))}
    </>
  );
}

/** **Eine Zelle der Spalte „Bezahlt“**: „✓ Bar 14.11.“, „offen“ oder leer. */
export function ZahlungPille({ x, kostet }: { x: ListenAnmeldung; kostet: boolean }) {
  const text = bezahltText(x, kostet);
  if (!text) return null;
  return x.bezahlt ? <Etikett ton="gruen">✓ {text}</Etikett> : <Etikett ton="rot">{text}</Etikett>;
}
