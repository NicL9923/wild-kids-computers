import type { ActivityKit, ActivityProps } from '../../../../activityShell/kit.ts';
import { t } from '../../../../core/strings/defineStrings.ts';
import { numberHandle } from '../../../../core/strings/shared/index.ts';
import { useRoundInstruction } from '../../reading/useRoundInstruction.ts';
import { slotId, useSlotRound } from '../../reading/useSlotRound.ts';
import type { AffixWordLevel, SplitWordLevel, WordPartsLevel } from './level.ts';
import { affixHandle, clueHandle, optionalAffixHandle, strings, wordHandle } from './strings.ts';
import '../../reading/reading.css';
import './wordParts.css';

function AffixOrRootRound({ level, kit }: { level: AffixWordLevel; kit: ActivityKit }) {
  const clue = clueHandle(level.word);
  const completed = wordHandle(level.word);
  const prompt = level.mode === 'root' ? strings.rootInstruction : strings.instruction;
  useRoundInstruction(kit, [prompt, clue], [prompt]);

  const { carry, filled, hint, attachTileRow } = useSlotRound(kit, {
    tiles: level.tiles.map((tile) => ({ id: tile.id, value: tile.value })),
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
    <div className='rd-stage wp-stage' data-mode={level.mode} data-word={level.word} data-kind={level.kind}>
      <div className='wp-layout'>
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
                data-affix={tile.value}
                data-hint={hint?.tile === tile.id}
                onPointerEnter={() => void kit.speakLabel(affixHandle(tile.value))}
                onFocus={() => void kit.speakLabel(affixHandle(tile.value))}
                {...carry.item(tile.id)}
              >
                {level.mode === 'root' ? tile.value : level.kind === 'prefix' ? `${tile.value}-` : `-${tile.value}`}
              </button>
            ),
          )}
        </fieldset>
      </div>
    </div>
  );
}

function SplitWordRound({ level, kit }: { level: SplitWordLevel; kit: ActivityKit }) {
  const whole = wordHandle(level.word);
  useRoundInstruction(kit, [strings.splitInstruction, whole], [strings.splitInstruction]);

  const { carry, filled, hint, attachTileRow } = useSlotRound(kit, {
    tiles: level.tiles.map((tile) => ({ id: tile.id, value: tile.value })),
    answers: level.parts,
    onPlaced: () => [],
    onDone: [whole],
    onMiss: () => [strings.splitHint],
    targetName: (index) => numberHandle(index + 1),
  });

  const placed = new Set(filled);

  return (
    <div className='rd-stage wp-stage' data-mode='split' data-word={level.word}>
      <div className='wp-layout'>
        <div className='rd-prompt rd-prompt-stack wp-prompt'>
          <button
            type='button'
            className='wp-clue wp-split-word'
            data-clue={level.word}
            data-control='hear'
            onClick={() => void kit.speak(whole)}
          >
            {t(whole)}
          </button>
          <ol className='rd-slots wp-split-slots' aria-label={t(strings.splitSlots)}>
            {level.parts.map((part, index) => {
              const isFilled = filled[index] !== null;
              return (
                <li
                  key={slotId(index)}
                  className='rd-slot wp-slot'
                  data-look='word'
                  data-box={index}
                  data-filled={isFilled}
                  data-hint={hint?.slot === index}
                  {...carry.target(slotId(index))}
                >
                  {isFilled ? part : null}
                </li>
              );
            })}
          </ol>
        </div>
        <fieldset ref={attachTileRow} className='rd-tiles' aria-label={t(strings.tiles)}>
          {level.tiles.map((tile) => {
            const labelHandle = optionalAffixHandle(tile.value);
            return placed.has(tile.id) ? (
              <span key={tile.id} className='rd-tile-home' data-look='word' data-home={tile.id} />
            ) : (
              <button
                key={tile.id}
                type='button'
                className='rd-tile wp-tile'
                data-look='word'
                data-tile={tile.id}
                data-affix={tile.value}
                data-hint={hint?.tile === tile.id}
                onPointerEnter={labelHandle !== null ? () => void kit.speakLabel(labelHandle) : undefined}
                onFocus={labelHandle !== null ? () => void kit.speakLabel(labelHandle) : undefined}
                {...carry.item(tile.id)}
              >
                {tile.value}
              </button>
            );
          })}
        </fieldset>
      </div>
    </div>
  );
}

/**
 * Word parts: affixes and Greek/Latin roots built around a base word, or long multi-part words
 * split into prefix, base, and suffix using `useSlotRound`.
 */
export default function WordPartsActivity({ level, kit }: ActivityProps<WordPartsLevel>) {
  if (level.mode === 'split') return <SplitWordRound level={level} kit={kit} />;
  return <AffixOrRootRound level={level} kit={kit} />;
}
