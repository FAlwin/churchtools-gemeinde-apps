/**
 * **Adressen aus fremden Daten – die eine Prüfung** (#849, Code-Check 04.11.2026).
 *
 * Was in ChurchTools steht (Links in Protokollen, Termin-Dateien, Arrangement-Dateien, Logos, Links der Gemeinde), kann
 * jeder mit dem passenden Recht über die API setzen – an der Oberfläche vorbei. React blockt `javascript:` in `href`
 * NICHT; ein solcher Link liefe mit der vollen ChurchTools-Sitzung der Person, die ihn antippt. Bis dahin gab es drei
 * eigene Prüfungen (`sichereAdresse` in den Protokollen, `dateiAdresse`, das Links-Schema der Musik-App), und die
 * Dateien der Lied-Ansicht im Dienstplaner gingen ungeprüft an `href`.
 *
 * Geprüft wird über `URL`, nicht über einen Textanfang: `new URL` kennt die Regeln des Browsers (Groß-/Kleinschreibung,
 * Leerzeichen, `https://instanz.church.tools.fremd.de`).
 */

const MIT_STRICHEN = /^https?:\/\//i;

/**
 * Für **Gespeichertes**: `https:x` und `https:/x` gingen bis 12/2026 durch. Hier kommen sie mit `//` zurück, so wie
 * `URL` sie versteht – damit Bestand lesbar bleibt und richtig verlinkt. Alles andere bleibt unverändert.
 */
export function mitSchraegstrichen(roh: string): string {
  if (MIT_STRICHEN.test(roh.trim())) return roh;
  try {
    const u = new URL(roh.trim());
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : roh;
  } catch {
    return roh;
  }
}

/**
 * Ein Link, der sicher zu öffnen ist: nur `http(s)` – auf Wunsch auch `mailto:` und `tel:`, oder strenger nur `https:`.
 * `http(s)` nur mit `//`: `https:gemeinde.de` nimmt `URL` an, als `href` löst der Browser es aber relativ auf. Sonst `null`.
 */
export function sichererLink(
  roh: unknown,
  o: { mailto?: boolean; tel?: boolean; nurHttps?: boolean } = {},
): string | null {
  if (typeof roh !== 'string') return null;
  const adresse = roh.trim();
  try {
    // Geprüft über `URL`, zurück kommt die Adresse wie geschrieben (ohne angehängten „/“ o. Ä.).
    const u = new URL(adresse);
    if (u.protocol === 'https:' || (u.protocol === 'http:' && !o.nurHttps))
      return MIT_STRICHEN.test(adresse) ? adresse : null;
    if (o.mailto && u.protocol === 'mailto:') return adresse;
    if (o.tel && u.protocol === 'tel:') return adresse;
  } catch {
    // keine gültige Adresse
  }
  return null;
}

/**
 * Eine Adresse **in der eigenen ChurchTools-Instanz** (`basis` wie `https://gemeinde.church.tools`) – für Dateien, bei
 * denen die Sitzung mitgehen kann, und für Bilder, die sonst einem fremden Host verraten, wer das Formular ansieht.
 * Sonst `null`.
 */
export function adresseInInstanz(roh: unknown, basis: string): string | null {
  const link = sichererLink(roh);
  if (!link) return null;
  try {
    return new URL(link).origin === new URL(basis).origin ? link : null;
  } catch {
    return null;
  }
}
