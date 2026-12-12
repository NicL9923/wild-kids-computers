import { useRef, useState, type CSSProperties } from 'react';
import { useCarry } from '../../../../activityShell/carry/useCarry.ts';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t } from '../../../../core/strings/defineStrings.ts';
import { feedback } from '../../../../core/strings/shared/index.ts';
import { partName } from '../../strings.ts';
import { BodyPicture } from '../../pictures.tsx';
import '../../myBody.css';
import { BOARD, BUILT_PAUSE_MS, pieceFits, type BodyPiece, type BuildLevel, type PartKind } from './level.ts';

/** Wrong drops of one part before its places are shown more plainly. Counted as a hint. */
const TRIES_BEFORE_HINT = 2;

function boxStyle(x: number, y: number, size: number): CSSProperties {
  const corner = (value: number, span: number) => `${String(((value - size / 2) / span) * 100)}%`;
  const edge = `${String((size / BOARD.width) * 100)}cqw`;
  return { left: corner(x, BOARD.width), top: corner(y, BOARD.height), width: edge, height: edge };
}

/**
 * Places for the parts, with a faint picture of what belongs there, and the loose parts beside
 * them. A part moves by a drag or by a click to pick it up and a click to put it down. A hand
 * fits either hand place. A part put in the wrong kind of place goes back.
 */
export default function BuildABodyActivity({ level, kit }: ActivityProps<BuildLevel>) {
  const [placed, setPlaced] = useState<ReadonlyMap<string, string>>(() => new Map());
  const [hintKind, setHintKind] = useState<PartKind | null>(null);
  const tries = useRef(new Map<string, number>());
  const slotElements = useRef(new Map<string, HTMLElement>());
  const filled = new Set(placed.values());

  const carry = useCarry<string, string>(kit, {
    kind: 'targets',
    accepts: (_pieceId, slotId) => !filled.has(slotId),
    onDrop(pieceId, slotId) {
      const piece = level.pieces.find((item) => item.id === pieceId);
      const slot = level.slots.find((item) => item.id === slotId);
      const element = slotElements.current.get(slotId);
      if (piece === undefined || slot === undefined) return;
      if (pieceFits(piece.kind, slot.kind)) {
        const next = new Map(placed).set(pieceId, slotId);
        setPlaced(next);
        if (hintKind === piece.kind) setHintKind(null);
        kit.feedback.correct({ at: element, say: partName(piece.kind) });
        if (next.size === level.pieces.length) kit.scope.setTimeout(() => kit.roundComplete(), BUILT_PAUSE_MS);
        return;
      }
      kit.feedback.wrong({ at: element, say: feedback.goesSomewhereElse });
      const count = (tries.current.get(pieceId) ?? 0) + 1;
      tries.current.set(pieceId, count);
      if (count === TRIES_BEFORE_HINT) {
        setHintKind(piece.kind);
        kit.hint(feedback.hereItIs);
      }
    },
  });

  const pieceAt = (slotId: string): BodyPiece | undefined =>
    level.pieces.find((piece) => placed.get(piece.id) === slotId);

  return (
    <div className='bb-stage'>
      <div className='bb-board' data-placed={placed.size}>
        {level.slots.map((slot) => {
          const target = carry.target(slot.id);
          const filledPiece = pieceAt(slot.id);
          const showHint = hintKind === slot.kind && filledPiece === undefined;
          return (
            <div
              key={slot.id}
              {...target}
              ref={(element) => {
                target.ref(element);
                if (element === null) slotElements.current.delete(slot.id);
                else slotElements.current.set(slot.id, element);
              }}
              className='bb-slot'
              data-place={slot.id}
              data-kind={slot.kind}
              data-filled={filledPiece !== undefined}
              data-hint={showHint}
              style={boxStyle(slot.x, slot.y, level.size)}
            >
              <span className={filledPiece === undefined ? 'bb-ghost' : undefined}>
                <BodyPicture id={filledPiece === undefined ? slot.kind : filledPiece.kind} tone={level.tone} />
              </span>
            </div>
          );
        })}
        {level.pieces
          .filter((piece) => !placed.has(piece.id))
          .map((piece) => {
            const item = carry.item(piece.id);
            return (
              <button
                key={piece.id}
                type='button'
                {...item}
                className='bb-piece'
                data-piece={piece.id}
                data-kind={piece.kind}
                aria-label={t(partName(piece.kind))}
                style={{ ...item.style, ...boxStyle(piece.x, piece.y, level.size) }}
                onFocus={() => void kit.speak(partName(piece.kind))}
                onPointerEnter={() => void kit.speak(partName(piece.kind))}
              >
                <BodyPicture id={piece.kind} tone={level.tone} />
              </button>
            );
          })}
      </div>
    </div>
  );
}
