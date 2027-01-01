/**
 * **Ziehen in der Einteilung** (H4): eine Person (oder die Auswahl) auf eine Gruppe oder die Liste. Maus nach 6 px,
 * Finger nach langem Drücken, keine Tastatur – dort wählen Leertaste und Enter aus. Was Ablegen bedeutet, sagt
 * `ablegen` in `@shared/anmeldung/einteilungSicht`.
 */
import { createContext, useContext, useState, type ReactNode } from 'react';
import {
  DndContext,
  DragOverlay,
  pointerWithin,
  useDraggable,
  useDroppable,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { innerScrollOnly, resetViewportAfterDrag } from '@ui/bedienung/dndAutoScroll';
import { useZiehSensorenLangDruecken } from '@ui/bedienung/useZiehSensoren';
import { BodyPortal } from '@ui/fenster/BodyPortal';
import styles from './EinteilungReiter.module.scss';

/** Am Handy und beim Speichern wird nicht gezogen. */
const Gesperrt = createContext(false);

export function ZiehBereich({
  gesperrt,
  bild,
  onAblegen,
  children,
}: {
  gesperrt: boolean;
  /** Der Text unter dem Zeiger (Name oder „3 Personen“). */
  bild: (person: number) => string;
  /** `ziel`: Gruppe, `null` = „Ohne Gruppe“, `undefined` = nichts darunter. */
  onAblegen: (person: number, ziel: string | null | undefined) => void;
  children: ReactNode;
}) {
  const sensors = useZiehSensorenLangDruecken({ tastatur: false });
  const [gezogen, setGezogen] = useState<number | null>(null);
  const ende = () => {
    resetViewportAfterDrag();
    setGezogen(null);
  };
  return (
    <Gesperrt.Provider value={gesperrt}>
      <DndContext
        sensors={sensors}
        collisionDetection={pointerWithin}
        onDragStart={(e: DragStartEvent) => setGezogen(Number(e.active.id))}
        onDragEnd={(e: DragEndEvent) => {
          ende();
          onAblegen(Number(e.active.id), e.over?.data.current?.ziel as string | null | undefined);
        }}
        onDragCancel={ende}
        autoScroll={innerScrollOnly}
        accessibility={{ container: document.body }}
      >
        {children}
        <BodyPortal>
          <DragOverlay dropAnimation={null} style={{ zIndex: 'var(--ebene-fenster)' }}>
            {gezogen !== null && <div className={styles.ziehBild}>{bild(gezogen)}</div>}
          </DragOverlay>
        </BodyPortal>
      </DndContext>
    </Gesperrt.Provider>
  );
}

/** Eine Zeile, die man ziehen kann. Ohne die `attributes` von dnd-kit: Die Zeile darin bleibt ein Umschaltknopf. */
export function ZiehZeile({ person, children }: { person: number; children: ReactNode }) {
  const disabled = useContext(Gesperrt);
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: person, disabled });
  return (
    <div
      ref={setNodeRef}
      className={`${disabled ? '' : styles.ziehbar}${isDragging ? ` ${styles.gezogen}` : ''}`}
      {...(disabled ? {} : listeners)}
    >
      {children}
    </div>
  );
}

/** Eine Ablagefläche. `id` je Fläche eindeutig: Die geöffnete Gruppe ist Kachel UND Liste. */
export function Ablage({
  id,
  ziel,
  aus,
  className,
  children,
}: {
  id: string;
  ziel: string | null;
  aus?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const gesperrt = useContext(Gesperrt);
  const { setNodeRef, isOver } = useDroppable({ id, data: { ziel }, disabled: gesperrt || aus });
  return (
    <div
      ref={setNodeRef}
      className={`${styles.ablage}${className ? ` ${className}` : ''}${isOver ? ` ${styles.darueber}` : ''}`}
    >
      {children}
    </div>
  );
}
