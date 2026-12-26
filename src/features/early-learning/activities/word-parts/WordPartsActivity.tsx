import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t } from '../../../../core/strings/defineStrings.ts';
import { useRoundInstruction } from '../../reading/useRoundInstruction.ts';
import { slotId, useSlotRound } from '../../reading/useSlotRound.ts';
import type { WordPartsLevel } from './level.ts';
import { affixHandle, clueHandle, strings, wordHandle } from './strings.ts';
import '../../reading/reading.css';
import './wordParts.css';

/**
 * A meaning clue, a base word with a single slot before (prefix) or after (suffix) it, and
 * affix tiles built with useSlotRound (so drag, click-to-place, and keyboard all work).
 */
export default function WordPartsActivity({ level, kit }: ActivityProps<WordPartsLevel>) {
  const clue = clueHandle(level.word);
  const completed = wordHandle(level.word);
  useRoundInstruction(kit, [strings.instruction, clue], [strings.instruction]);

  const { carry, filled, hint, attachTileRow } = useSlotRound(kit, {
    tiles: level.tiles.map((tile) => ({ id: tile.id, value: tile.affix })),
    answers: [level.affix],
    onPlaced: () => [],
    onDone: [completed],
    onMiss: (value) => [affixHandle(value), strings.meaningHint],
    targetName: () => strings.slot,
  });

  const placed = new Set(filled);
  const isFilled = filled[0] !== null;

  const slotNode = (
    <span
      className='rd-slot wp-slot'
      data-look='word'
      data-box={0}
      data-filled={isFilled}
      data-hint={hint?.slot === 0}
      {...carry.target(slotId(0))}
    >
      {isFilled ? level.affix : null}
    </span>
  );

  const baseNode = (
    <span className='rd-shown wp-base' data-base={level.base}>
      {level.base}
    </span>
  );

  return (
    <div className='rd-stage wp-stage' data-word={level.word} data-kind={level.kind}>
      <div className='rd-prompt rd-prompt-stack wp-prompt'>
        <p className='wp-clue' data-clue={level.word}>
          {t(clue)}
        </p>
        <div className='wp-build' aria-label={t(strings.slot)}>
          {level.kind === 'prefix' ? (
            <>
              {slotNode}
              {baseNode}
            </>
          ) : (
            <>
              {baseNode}
              {slotNode}
            </>
          )}
        </div>
      </div>
      <fieldset ref={attachTileRow} className='rd-tiles' aria-label={t(strings.tiles)}>
        {level.tiles.map((tile) =>
          placed.has(tile.id) ? (
            <span key={tile.id} className='rd-tile-home' data-look='word' data-home={tile.id} />
          ) : (
            <button
              key={tile.id}
              type='button'
              className='rd-tile wp-tile'
              data-look='word'
              data-tile={tile.id}
              data-affix={tile.affix}
              data-hint={hint?.tile === tile.id}
              onPointerEnter={() => void kit.speakLabel(affixHandle(tile.affix))}
              onFocus={() => void kit.speakLabel(affixHandle(tile.affix))}
              {...carry.item(tile.id)}
            >
              {level.kind === 'prefix' ? `${tile.affix}-` : `-${tile.affix}`}
            </button>
          ),
        )}
      </fieldset>
    </div>
  );
}
