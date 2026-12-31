import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { numberHandle } from '../../../../core/strings/shared/index.ts';
import { graphemeCueForWord, isGrapheme, soundsOfWord, type Grapheme } from '../../reading/phonics.ts';
import { useRoundInstruction } from '../../reading/useRoundInstruction.ts';
import { slotId, useSlotRound } from '../../reading/useSlotRound.ts';
import type { SpellMoreWordsLevel } from './level.ts';
import { strings, wordHandle } from './strings.ts';
import '../../reading/reading.css';
import './spellMoreWords.css';

function graphemeCue(value: string, word: string, answers: readonly Grapheme[]): SpokenHandle[] {
  if (!isGrapheme(value)) return [];
  return [graphemeCueForWord(value, word, answers)];
}

/**
 * Builds words with extended phonics graphemes (levels 1 to 5) or two-syllable chunks (levels 6
 * to 10) using `useSlotRound` (drag, click-to-place, and keyboard).
 */
export default function SpellMoreWordsActivity({ level, kit }: ActivityProps<SpellMoreWordsLevel>) {
  const word = wordHandle(level.word);
  const prompt = level.mode === 'syllables' ? strings.syllableInstruction : strings.instruction;
  useRoundInstruction(kit, [prompt, word], [prompt]);

  const onTileCue = (value: string): SpokenHandle[] =>
    level.mode === 'graphemes' ? graphemeCue(value, level.word, level.answers) : [];

  const onDone = level.mode === 'graphemes' ? [...soundsOfWord(level.word), word] : [word];
  const onMiss = (value: string): SpokenHandle[] =>
    level.mode === 'graphemes' ? onTileCue(value) : [strings.tryAnotherPart, word];

  const { carry, filled, hint, attachTileRow } = useSlotRound(kit, {
    tiles: level.tiles,
    answers: level.answers,
    onPlaced: onTileCue,
    onDone,
    onMiss,
    targetName: (index) => numberHandle(index + 1),
  });

  const placed = new Set(filled);
  const look = level.mode === 'syllables' ? 'word' : 'letter';

  return (
    <div
      className='rd-stage smw-stage'
      data-mode={level.mode}
      data-word={level.word}
      data-crowded={level.tiles.length > 6}
    >
      <div className='rd-prompt'>
        <button
          type='button'
          className={level.picture === undefined ? 'rd-listen' : 'rd-listen rd-picture-button'}
          data-control='hear'
          aria-label={t(strings.hearAgain)}
          onClick={() => void kit.speak(word)}
        >
          <Emoji id={level.picture ?? 'speaker'} decorative />
        </button>
        <ol className='rd-slots' aria-label={t(strings.boxes)}>
          {level.answers.map((part, index) => {
            const isFilled = filled[index] !== null;
            return (
              <li
                key={slotId(index)}
                className='rd-slot smw-slot'
                data-look={look}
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
        {level.tiles.map((tile) =>
          placed.has(tile.id) ? (
            <span key={tile.id} className='rd-tile-home' data-look={look} data-home={tile.id} />
          ) : (
            <button
              key={tile.id}
              type='button'
              className='rd-tile smw-tile'
              data-look={look}
              data-tile={tile.id}
              data-hint={hint?.tile === tile.id}
              onPointerEnter={level.mode === 'graphemes' ? () => void kit.speakLabel(onTileCue(tile.value)) : undefined}
              onFocus={level.mode === 'graphemes' ? () => void kit.speakLabel(onTileCue(tile.value)) : undefined}
              {...carry.item(tile.id)}
            >
              {tile.value}
            </button>
          ),
        )}
      </fieldset>
    </div>
  );
}
