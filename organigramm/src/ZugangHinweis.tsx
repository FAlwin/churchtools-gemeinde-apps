import { TextKnopf } from '@ui/bedienung/TextKnopf';
import { zugangHinweis, type ZugangLage } from '@shared/organigramm/zugangSoll';
import { Hinweis } from './KjHinweis';

/**
 * „Noch nicht eingerichtet“ über dem Organigramm (ER-5b) – nur für die, die einrichten können oder denen dazu genau eines der
 * zwei Rechte fehlt. Die Seite darunter läuft normal weiter.
 */
export function ZugangHinweis({
  lage,
  onEinrichten,
}: {
  lage: ZugangLage;
  onEinrichten: () => void;
}) {
  const art = zugangHinweis(lage);
  if (art === null) return null;
  return (
    <Hinweis>
      {art === 'einrichten' && (
        <>
          Das Organigramm ist noch nicht eingerichtet. Lege fest, wer es öffnen darf. Vorher siehst
          du jede Änderung. <TextKnopf onClick={onEinrichten}>Einrichten …</TextKnopf>
        </>
      )}
      {art === 'anlegenFehlt' && (
        <>
          Das Organigramm ist noch nicht eingerichtet. Dir fehlt dazu das Recht{' '}
          <b>„Kategorien erstellen“</b> bei der Erweiterung „Organigramm“. Du kannst es dir in
          ChurchTools unter Administration, Berechtigungen selbst geben. Öffne danach diese Seite
          neu.
        </>
      )}
      {art === 'verwaltenFehlt' && (
        <>
          Das Organigramm ist noch nicht eingerichtet, oder dir fehlt das Leserecht dafür. Zum
          Einrichten brauchst du in ChurchTools auch das Recht <b>„Berechtigungen verwalten“</b>.
          Bitte jemanden, der es hat, das Organigramm einmal zu öffnen und einzurichten.
        </>
      )}
    </Hinweis>
  );
}
