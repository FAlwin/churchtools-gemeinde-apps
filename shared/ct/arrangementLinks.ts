/**
 * Die externen Links eines Arrangements (Aufnahmen bei Spotify, Apple Music, YouTube …) – die eine
 * Regel für Server und Erweiterung. Rein, ohne Netzzugriff.
 */
import type { ArrangementLink, LinkDienst } from '../types/index';
import { sichererLink } from './sichereAdresse';
import type { CtArrangementLink } from './typen';

/** Je Dienst die Domains; es zählt die Domain selbst oder eine Unterdomain davon. */
const DOMAINS: [LinkDienst, string[]][] = [
  ['spotify', ['spotify.com', 'spotify.link']],
  ['appleMusic', ['music.apple.com']],
  ['youtube', ['youtube.com', 'youtu.be']],
];

export const DIENST_NAME: Record<LinkDienst, string> = {
  spotify: 'Spotify',
  appleMusic: 'Apple Music',
  youtube: 'YouTube',
  link: 'Link',
};

/** Erkannt am geparsten Hostnamen, nie per Textsuche (`spotify.com.beispiel.de` ist nicht Spotify). */
function dienstVon(url: string): LinkDienst {
  const host = new URL(url).hostname;
  const treffer = DOMAINS.find(([, domains]) =>
    domains.some((d) => host === d || host.endsWith(`.${d}`)),
  );
  return treffer?.[0] ?? 'link';
}

const text = (wert: unknown): string => (typeof wert === 'string' ? wert.trim() : '');

/**
 * Die brauchbaren Links aus der ChurchTools-Antwort, in deren Reihenfolge. Bewusst nachsichtig (siehe
 * `CtArrangementLink`): Was keine sichere Adresse hat, fällt weg; ohne Namen heißt ein Link wie sein
 * Dienst.
 */
export function arrangementLinksAus(
  roh: (CtArrangementLink | null)[] | null | undefined,
): ArrangementLink[] {
  if (!Array.isArray(roh)) return [];
  return roh.flatMap((eintrag) => {
    const url = sichererLink(eintrag?.fileUrl);
    if (!url) return [];
    const dienst = dienstVon(url);
    const name = text(eintrag?.filename) || text(eintrag?.name) || DIENST_NAME[dienst];
    return [{ dienst, name, url }];
  });
}
