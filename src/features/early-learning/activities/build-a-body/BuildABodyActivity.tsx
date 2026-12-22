import { useEffect, useRef, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { useCarry } from '../../../../activityShell/carry/useCarry.ts';
import { t } from '../../../../core/strings/defineStrings.ts';
import { strings as feedback } from '../../../../core/strings/shared/feedback.ts';
import { BOARD, type Box } from '../../body/board.ts';
import { boxStyle } from '../../body/boxStyle.ts';
import '../../body/body.css';
import { childAt } from '../../body/children.ts';
import { colorPaint, ghostPaint } from '../../body/ChildArt.tsx';
import './buildABody.css';
import type { BuildABodyLevel, Piece } from './level.ts';
import { PartArt } from './PartArt.tsx';
import { artBox, dropBox, placeOf, PLACES, type PartKind, type PlaceId } from './places.ts';
import { strings } from './strings.ts';

/** Wrong places tried with one kind of part before its place is shown, which counts as a hint. */
const WRONG_BEFORE_HINT = 2;

/** The wait with the whole body on screen before the round ends. */
const DONE_PAUSE_MS = 2500;

const viewBoxOf = ({ x, y, width, height }: Box) => `${x} ${y} ${width} ${height}`;

/** The art at its size on the board, in the middle of the slot it waits in. */
function artStyle(art: Box, slot: Box) {
  return { width: `${(art.width / slot.width) * 100}%`, height: `${(art.height / slot.height) * 100}%` };
}

/**
 * An outline of a child with loose parts beside it. A part says its name when it is picked up and
 * when it is put where it goes. Put anywhere else, it goes back with a neutral nudge.
 */
export default function BuildABodyActivity({ level, kit }: ActivityProps<BuildABodyLevel>) {
  /** The places filled by the child, and by which piece. */
  const [filled, setFilled] = useState<ReadonlyMap<PlaceId, PlaceId>>(new Map());
  const [misses, setMisses] = useState<{ readonly kind: PartKind; readonly count: number } | null>(null);
  const hand = !level.loose.hands;
  const board = useRef<HTMLDivElement>(null);
  const placedPieces = new Set(filled.values());

  const pieceOf = (id: PlaceId): Piece => {
    const piece = level.pieces.find((each) => each.id === id);
    if (piece === undefined) throw new Error(`Build a body has no piece ${id}.`);
    return piece;
  };

  const carry = useCarry<PlaceId, PlaceId>(kit, {
    kind: 'targets',
    accepts: (_piece, place) => !filled.has(place) && !level.given.includes(place),
    onDrop: (id, place) => {
      const { kind } = pieceOf(id);
      const spot = board.current?.querySelector(`[data-place="${place}"]`);
      const where = spot ? { at: spot } : {};
      if (placeOf(place).kind !== kind) {
        const count = misses?.kind === kind ? misses.count + 1 : 1;
        setMisses({ kind, count });
        kit.feedback.wrong(where);
        if (count === WRONG_BEFORE_HINT) kit.hint();
        void kit.speakSequence([strings[kind], feedback.goesSomewhereElse]);
        return;
      }
      setMisses(null);
      const next = new Map(filled).set(place, id);
      setFilled(next);
      kit.feedback.correct(where);
      if (next.size < level.pieces.length) {
        void kit.speak(strings[kind]);
        return;
      }
      void kit.speakSequence([strings[kind], strings.done]);
      kit.scope.setTimeout(() => kit.roundComplete(), DONE_PAUSE_MS);
    },
  });

  // A part is named as it is picked up, however that was done.
  const carriedKind = carry.carried === null ? null : pieceOf(carry.carried).kind;
  const speak = kit.speak;
  useEffect(() => {
    if (carriedKind !== null) void speak(strings[carriedKind]);
  }, [carriedKind, speak]);

  const child = childAt(level.child);
  const full = colorPaint(child);
  const empty = ghostPaint(child);
  const shown = PLACES.filter(({ kind }) => kind !== 'hand' || level.loose.hands);

  return (
    <div className='body-stage'>
      <div ref={board} className='body-board build-board' data-count={level.pieces.length}>
        <svg className='body-art' viewBox={viewBoxOf({ x: 0, y: 0, ...BOARD })} aria-hidden='true' focusable='false'>
          {shown.map(({ id }) => {
            const done = level.given.includes(id) || filled.has(id);
            return (
              <g key={id} data-part={id} data-filled={done}>
                <PartArt place={id} hand={hand} paint={done ? full : empty} />
              </g>
            );
          })}
        </svg>
        <ul className='build-list' aria-label={t(strings.places)}>
          {shown
            .filter(({ id }) => !level.given.includes(id))
            .map(({ id, kind }) => (
              <li
                key={id}
                className='build-place'
                data-place={id}
                data-filled={filled.has(id)}
                data-hint={
                  misses !== null && misses.count >= WRONG_BEFORE_HINT && misses.kind === kind && !filled.has(id)
                }
                aria-label={t(strings[`place-${kind}`])}
                style={boxStyle(dropBox(id, hand))}
                {...carry.target(id)}
              />
            ))}
        </ul>
        <ul className='build-list' aria-label={t(strings.parts)}>
          {level.pieces
            .filter((piece) => !placedPieces.has(piece.id))
            .map((piece) => {
              const art = artBox(piece.kind, piece.side, hand);
              const item = carry.item(piece.id);
              return (
                <li key={piece.id} className='build-slot' style={boxStyle(piece.slot)}>
                  <button
                    type='button'
                    className='build-piece'
                    data-piece={piece.id}
                    aria-label={t(strings[piece.kind])}
                    {...item}
                  >
                    <svg
                      viewBox={viewBoxOf(art)}
                      style={artStyle(art, piece.slot)}
                      aria-hidden='true'
                      focusable='false'
                    >
                      <PartArt place={piece.id} hand={hand} paint={full} loose />
                    </svg>
                  </button>
                </li>
              );
            })}
        </ul>
      </div>
    </div>
  );
}
