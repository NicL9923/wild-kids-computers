import { useEffect, useState, type CSSProperties } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { feedback, shapes as shapeNames } from '../../../../core/strings/shared/index.ts';
import { ANSWER_PAUSE_MS, TRIES_BEFORE_HINT } from '../../choice/rules.ts';
import { NearMissArt, ShapeArt } from '../../shapes/ShapeArt.tsx';
import type { ShapeKind } from '../../shapes/shapes.ts';
import { useSortRound } from '../../sorting/useSortRound.ts';
import type {
  FindAllLevel,
  FindCard,
  FindTargetShape,
  HolesLevel,
  PieceId,
  ShapeSorterLevel,
  SideBin,
  SortSidesLevel,
} from './level.ts';
import './shapeSorter.css';
import { strings } from './strings.ts';

type HoleId = `hole-${ShapeKind}`;
const holeId = (shape: ShapeKind): HoleId => `hole-${shape}`;

function boxStyle(width: number, height: number): CSSProperties {
  return {
    width: `calc(var(--ss-unit) * ${String(width / 100)})`,
    height: `calc(var(--ss-unit) * ${String(height / 100)})`,
  };
}

const FIND_INSTRUCTIONS: Readonly<Record<FindTargetShape, SpokenHandle>> = {
  triangle: strings.findTriangles,
  square: strings.findSquares,
  rectangle: strings.findRectangles,
};

const BIN_LABELS: Readonly<Record<SideBin, SpokenHandle>> = {
  'curved-0': strings.binCurved,
  'sides-3': strings.binThree,
  'sides-4': strings.binFour,
  'sides-more': strings.binMore,
};

function whyForCard(card: FindCard): SpokenHandle {
  if (card.isNearMiss) {
    if (card.kind === 'open-triangle') return strings.whyOpenTriangle;
    if (card.kind === 'curved-triangle' || card.kind === 'curved-square') return strings.whyCurvedSide;
    return strings.whyOpenShape;
  }
  return strings.whyWrongSides;
}

function HolesRound({ level, kit }: { level: HolesLevel; kit: ActivityProps<ShapeSorterLevel>['kit'] }) {
  const pieceOf = (id: PieceId) => {
    const piece = level.pieces.find((each) => each.id === id);
    if (piece === undefined) throw new Error(`Shape sorter has no ${id}.`);
    return piece;
  };
  const { carry, placed, hint, attachTray } = useSortRound<PieceId, HoleId>(kit, {
    required: level.pieces.map((piece) => piece.id),
    targets: level.holes.map((hole) => holeId(hole.shape)),
    fits: (piece, hole) => hole === holeId(pieceOf(piece).shape),
    holds: 'one',
    onPlaced: (piece) => [shapeNames[pieceOf(piece).shape]],
    onDone: (piece) => [shapeNames[pieceOf(piece).shape]],
    onMiss: (piece) => [shapeNames[pieceOf(piece).shape]],
    targetName: (target) => {
      const hole = level.holes.find((each) => holeId(each.shape) === target);
      return hole === undefined ? shapeNames.circle : shapeNames[hole.shape];
    },
  });

  return (
    <div className='ss-stage' data-mode='holes' data-count={level.pieces.length}>
      <ul ref={attachTray} className='ss-pieces' aria-label={t(strings.shapes)}>
        {level.pieces.map((piece) => (
          <li key={piece.id} className='ss-slot' style={boxStyle(piece.width, piece.height)}>
            {!placed.has(piece.id) && (
              <button
                type='button'
                className='ss-piece'
                data-piece={piece.id}
                data-shape={piece.shape}
                data-hint={hint?.item === piece.id}
                aria-label={t(shapeNames[piece.shape])}
                onPointerEnter={() => void kit.speakLabel(shapeNames[piece.shape])}
                onFocus={() => void kit.speakLabel(shapeNames[piece.shape])}
                {...carry.item(piece.id)}
              >
                <ShapeArt
                  kind={piece.shape}
                  width={piece.width}
                  height={piece.height}
                  turn={piece.turn}
                  triangleForm={piece.triangleForm}
                  paint={piece.paint}
                  look='piece'
                />
              </button>
            )}
          </li>
        ))}
      </ul>
      <ul className='ss-lid' aria-label={t(strings.holes)}>
        {level.holes.map((hole) => {
          const inside = level.pieces.find((piece) => placed.get(piece.id) === holeId(hole.shape));
          return (
            <li
              key={hole.shape}
              className='ss-hole'
              data-hole={hole.shape}
              data-filled={inside !== undefined}
              data-hint={hint?.target === holeId(hole.shape)}
              aria-label={t(shapeNames[hole.shape])}
              style={boxStyle(hole.width, hole.height)}
              {...carry.target(holeId(hole.shape))}
            >
              <ShapeArt
                kind={hole.shape}
                width={hole.width}
                height={hole.height}
                turn={hole.turn}
                triangleForm={hole.triangleForm}
                look='hole'
              />
              {inside !== undefined && (
                <ShapeArt
                  className='ss-dropped'
                  kind={hole.shape}
                  width={hole.width}
                  height={hole.height}
                  turn={hole.turn}
                  triangleForm={hole.triangleForm}
                  paint={inside.paint}
                  look='piece'
                />
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function FindAllRound({ level, kit }: { level: FindAllLevel; kit: ActivityProps<ShapeSorterLevel>['kit'] }) {
  const [found, setFound] = useState<ReadonlySet<PieceId>>(() => new Set());
  const [tried, setTried] = useState<ReadonlySet<PieceId>>(() => new Set());
  const [misses, setMisses] = useState(0);
  const [done, setDone] = useState(false);

  const targets = level.cards.filter((card) => card.isMatch);
  const nextUnfound = targets.find((card) => !found.has(card.id));
  const hintedId = !done && misses >= TRIES_BEFORE_HINT ? (nextUnfound?.id ?? null) : null;

  useEffect(() => {
    kit.setInstruction(FIND_INSTRUCTIONS[level.targetShape]);
  }, [kit, level.targetShape]);

  function pick(card: FindCard, element: HTMLElement): void {
    if (done || found.has(card.id) || tried.has(card.id)) return;
    if (card.isMatch) {
      const next = new Set(found).add(card.id);
      setFound(next);
      setMisses(0);
      kit.feedback.correct({ at: element });
      if (next.size === targets.length) {
        setDone(true);
        const closing =
          level.targetShape === 'triangle'
            ? [strings.whyTriangleStill, feedback.youDidIt]
            : [shapeNames[level.targetShape], feedback.youDidIt];
        void kit.speakSequence(closing);
        kit.scope.setTimeout(() => kit.roundComplete(), ANSWER_PAUSE_MS);
      } else {
        void kit.speak(shapeNames[level.targetShape]);
      }
      return;
    }
    const nextTried = new Set(tried).add(card.id);
    const nextMisses = misses + 1;
    setTried(nextTried);
    setMisses(nextMisses);
    kit.feedback.wrong({ at: element });
    if (nextMisses === TRIES_BEFORE_HINT) kit.hint();
    void kit.speakSequence([whyForCard(card), feedback.tryAnother]);
  }

  return (
    <div className='ss-stage ss-find-stage' data-mode='find-all' data-resting={done}>
      <fieldset className='ss-find-grid' aria-label={t(strings.shapes)}>
        {level.cards.map((card) => {
          const isFound = found.has(card.id);
          const isTried = tried.has(card.id);
          const label = card.isNearMiss ? t(strings.nearMissLabel) : t(shapeNames[card.kind]);
          return (
            <button
              key={card.id}
              type='button'
              className='ss-find-card'
              data-card={card.id}
              data-match={card.isMatch}
              data-found={isFound}
              data-missed={isTried}
              data-hint={hintedId === card.id}
              aria-label={label}
              aria-pressed={isFound}
              disabled={done || isFound || isTried}
              onClick={(event) => pick(card, event.currentTarget)}
            >
              {card.isNearMiss ? (
                <NearMissArt
                  kind={card.kind}
                  width={card.width}
                  height={card.height}
                  turn={card.turn}
                  paint={card.paint}
                />
              ) : (
                <ShapeArt
                  kind={card.kind}
                  width={card.width}
                  height={card.height}
                  turn={card.turn}
                  triangleForm={card.triangleForm}
                  paint={card.paint}
                  look='piece'
                />
              )}
            </button>
          );
        })}
      </fieldset>
    </div>
  );
}

function SortSidesRound({ level, kit }: { level: SortSidesLevel; kit: ActivityProps<ShapeSorterLevel>['kit'] }) {
  const pieceOf = (id: PieceId) => {
    const piece = level.pieces.find((each) => each.id === id);
    if (piece === undefined) throw new Error(`Shape sorter has no ${id}.`);
    return piece;
  };
  const { carry, placed, hint, attachTray } = useSortRound<PieceId, SideBin>(kit, {
    required: level.pieces.map((piece) => piece.id),
    targets: level.bins,
    fits: (piece, bin) => pieceOf(piece).bin === bin,
    holds: 'many',
    onPlaced: (piece) => [shapeNames[pieceOf(piece).shape], BIN_LABELS[pieceOf(piece).bin]],
    onDone: (piece) => [shapeNames[pieceOf(piece).shape], feedback.youDidIt],
    onMiss: () => [strings.whyWrongSides],
    targetName: (bin) => BIN_LABELS[bin],
  });

  useEffect(() => {
    kit.setInstruction(strings.sortSidesInstruction);
  }, [kit]);

  return (
    <div className='ss-stage ss-sides-stage' data-mode='sort-sides'>
      <ul ref={attachTray} className='ss-pieces' aria-label={t(strings.shapes)}>
        {level.pieces.map((piece) => (
          <li key={piece.id} className='ss-slot' style={boxStyle(piece.width, piece.height)}>
            {!placed.has(piece.id) && (
              <button
                type='button'
                className='ss-piece'
                data-piece={piece.id}
                data-shape={piece.shape}
                data-bin={piece.bin}
                data-hint={hint?.item === piece.id}
                aria-label={t(shapeNames[piece.shape])}
                onPointerEnter={() => void kit.speakLabel(shapeNames[piece.shape])}
                onFocus={() => void kit.speakLabel(shapeNames[piece.shape])}
                {...carry.item(piece.id)}
              >
                <ShapeArt
                  kind={piece.shape}
                  width={piece.width}
                  height={piece.height}
                  turn={piece.turn}
                  triangleForm={piece.triangleForm}
                  paint={piece.paint}
                  look='piece'
                />
              </button>
            )}
          </li>
        ))}
      </ul>
      <ul className='ss-bins' aria-label={t(strings.binsLabel)}>
        {level.bins.map((bin) => {
          const inside = level.pieces.filter((piece) => placed.get(piece.id) === bin);
          return (
            <li
              key={bin}
              className='ss-bin'
              data-side-bin={bin}
              data-count={inside.length}
              data-hint={hint?.target === bin}
              aria-label={t(BIN_LABELS[bin])}
              {...carry.target(bin)}
            >
              <span className='ss-bin-label'>{t(BIN_LABELS[bin])}</span>
              <div className='ss-bin-items'>
                {inside.map((piece) => (
                  <span key={piece.id} className='ss-bin-mini'>
                    <ShapeArt
                      kind={piece.shape}
                      width={piece.width}
                      height={piece.height}
                      turn={piece.turn}
                      triangleForm={piece.triangleForm}
                      paint={piece.paint}
                      look='piece'
                    />
                  </span>
                ))}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default function ShapeSorterActivity({ level, kit }: ActivityProps<ShapeSorterLevel>) {
  if (level.mode === 'find-all') return <FindAllRound level={level} kit={kit} />;
  if (level.mode === 'sort-sides') return <SortSidesRound level={level} kit={kit} />;
  return <HolesRound level={level} kit={kit} />;
}
