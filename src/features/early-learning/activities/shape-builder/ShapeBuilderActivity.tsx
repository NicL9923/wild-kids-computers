import { useEffect, useState, type CSSProperties } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { emojiNames, feedback, shapes as shapeNames } from '../../../../core/strings/shared/index.ts';
import { ShapeArt } from '../../shapes/ShapeArt.tsx';
import type { Turn } from '../../shapes/shapes.ts';
import { useSortRound } from '../../sorting/useSortRound.ts';
import { fitsPiece, nextTurn, TRAY, type ShapeBuilderLevel, type Tile, type TileId } from './level.ts';
import { BOARD, type Part, type Picture } from './pictures.ts';
import './shapeBuilder.css';
import { strings } from './strings.ts';

type OutlineId = `outline-${number}`;
const outlineId = (index: number): OutlineId => `outline-${index}`;

/** The picture and the tray side by side, with a gap between, in board units. */
const GAP = 40;
const WIDTH = BOARD.width + GAP + TRAY.width;

/** Places a box on the whole stage, in percent, from its left and top in stage units. */
function place(left: number, top: number, width: number, height: number): CSSProperties {
  return {
    left: `${String((left / WIDTH) * 100)}%`,
    top: `${String((top / BOARD.height) * 100)}%`,
    width: `${String((width / WIDTH) * 100)}%`,
    height: `${String((height / BOARD.height) * 100)}%`,
  };
}

/** Places a tile in the tray, in percent of the tray. */
const inTray = (tile: Tile): CSSProperties => ({
  left: `${String((tile.left / TRAY.width) * 100)}%`,
  top: `${String((tile.top / TRAY.height) * 100)}%`,
  width: `${String((tile.width / TRAY.width) * 100)}%`,
  height: `${String((tile.height / TRAY.height) * 100)}%`,
});

const placePart = (part: Part) => place(part.x - part.width / 2, part.y - part.height / 2, part.width, part.height);

function nameOf(picture: Picture): SpokenHandle {
  return picture.name === 'robot' ? strings.robot : emojiNames[picture.name];
}

/** A part drawn as a piece or an outline, optionally placed on the board. */
const art = (part: Omit<Part, 'x' | 'y'>, look: 'piece' | 'outline', className?: string, style?: CSSProperties) => (
  <ShapeArt
    kind={part.shape}
    width={part.width}
    height={part.height}
    turn={part.turn ?? 0}
    paint={part.paint}
    look={look}
    className={className}
    style={style}
  />
);

/**
 * A picture with some pieces missing, and the missing pieces in a tray beside it. At higher levels,
 * a piece can start turned; clicking the Turn button rotates the selected (or carried) piece by 90
 * degrees clockwise so the child can line it up with its outline.
 */
export default function ShapeBuilderActivity({ level, kit }: ActivityProps<ShapeBuilderLevel>) {
  const { picture, missing, tiles, canTurn } = level;
  const [turns, setTurns] = useState<Readonly<Record<TileId, Turn>>>(
    () => Object.fromEntries(tiles.map((tile) => [tile.id, tile.turn ?? 0])) as Record<TileId, Turn>,
  );
  const [selected, setSelected] = useState<TileId | null>(null);

  const currentTile = (tile: Tile): Tile => ({ ...tile, turn: turns[tile.id] ?? tile.turn ?? 0 });
  const tileOf = (id: TileId): Tile => {
    const tile = tiles.find((each) => each.id === id);
    if (tile === undefined) throw new Error(`Shape builder has no ${id}.`);
    return currentTile(tile);
  };
  const outlineOf = (outline: OutlineId) => picture.pieces[Number(outline.slice('outline-'.length))];

  const round = useSortRound<TileId, OutlineId>(kit, {
    required: tiles.filter((tile) => tile.piece !== null).map((tile) => tile.id),
    targets: missing.map(outlineId),
    fits: (id, outline) => {
      const piece = outlineOf(outline);
      return piece !== undefined && fitsPiece(tileOf(id), piece);
    },
    holds: 'one',
    onPlaced: (id) => [shapeNames[tileOf(id).shape]],
    onDone: () => [feedback.youDidIt, nameOf(picture)],
    onMiss: (id) => {
      const tile = tileOf(id);
      const needsTurn =
        canTurn &&
        tile.piece !== null &&
        picture.pieces[tile.piece] !== undefined &&
        (picture.pieces[tile.piece]?.turn ?? 0) !== (tile.turn ?? 0);
      return needsTurn ? [strings.turnHint] : [shapeNames[tile.shape]];
    },
    targetName: (outline) => {
      const piece = outlineOf(outline);
      return piece === undefined ? shapeNames.circle : shapeNames[piece.shape];
    },
  });
  const { carry, placed, hint, attachTray } = round;

  useEffect(() => {
    if (canTurn) kit.setInstruction(strings.turnInstruction);
  }, [kit, canTurn]);

  const activeTileId =
    selected !== null && !placed.has(selected)
      ? selected
      : (tiles.find((tile) => !placed.has(tile.id) && tile.piece !== null)?.id ??
        tiles.find((tile) => !placed.has(tile.id))?.id ??
        null);

  function rotateActive(): void {
    if (activeTileId === null || placed.has(activeTileId)) return;
    const prev = turns[activeTileId] ?? 0;
    setTurns({ ...turns, [activeTileId]: nextTurn(prev) });
    kit.play('tap');
  }

  const filled = new Map([...placed.entries()].map(([tile, outline]) => [outline, tileOf(tile)]));
  const shown = (index: number) => !missing.includes(index) || filled.has(outlineId(index));

  return (
    <div className='sb-stage' data-can-turn={canTurn}>
      <div className='sb-board' data-picture={picture.name}>
        <div className='sb-picture' style={place(0, 0, BOARD.width, BOARD.height)} />
        {picture.pieces.map((piece, index) => {
          const key = `piece-${String(index)}`;
          if (!missing.includes(index))
            return <span key={key}>{art(piece, 'piece', 'sb-part', placePart(piece))}</span>;
          const tile = filled.get(outlineId(index));
          return (
            <div key={key} className='sb-spot' style={placePart(piece)}>
              <fieldset
                className='sb-target sb-outline'
                data-outline={index}
                data-filled={tile !== undefined}
                data-hint={hint?.target === outlineId(index)}
                aria-label={t(shapeNames[piece.shape])}
                {...carry.target(outlineId(index))}
              >
                {art(tile ?? piece, tile === undefined ? 'outline' : 'piece')}
              </fieldset>
            </div>
          );
        })}
        {picture.details.map((detail, index) =>
          shown(detail.on) ? (
            <span key={`detail-${String(index)}`}>{art(detail, 'piece', 'sb-part sb-detail', placePart(detail))}</span>
          ) : null,
        )}
        <ul
          ref={attachTray}
          className='sb-tray'
          aria-label={t(strings.tray)}
          style={place(BOARD.width + GAP, 0, TRAY.width, BOARD.height)}
        >
          {tiles.map((rawTile) => {
            const tile = currentTile(rawTile);
            const itemProps = carry.item(tile.id);
            return (
              <li key={tile.id} className='sb-spot' style={inTray(tile)}>
                {!placed.has(tile.id) && (
                  <button
                    type='button'
                    className='sb-target sb-tile'
                    data-tile={tile.id}
                    data-shape={tile.shape}
                    data-turn={tile.turn ?? 0}
                    data-selected={canTurn && activeTileId === tile.id}
                    data-hint={hint?.item === tile.id}
                    aria-label={t(shapeNames[tile.shape])}
                    onPointerEnter={() => void kit.speakLabel(shapeNames[tile.shape])}
                    onFocus={() => {
                      setSelected(tile.id);
                      void kit.speakLabel(shapeNames[tile.shape]);
                    }}
                    {...itemProps}
                    onPointerDown={(event) => {
                      setSelected(tile.id);
                      itemProps.onPointerDown(event);
                    }}
                  >
                    {art(tile, 'piece')}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </div>
      {canTurn && activeTileId !== null && (
        <div className='sb-controls'>
          <button type='button' className='sb-turn-btn' data-action='turn' onClick={rotateActive}>
            {t(strings.turnButton)}
          </button>
        </div>
      )}
    </div>
  );
}
