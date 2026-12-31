import { useRef, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { controls, emojiNames, letterNames } from '../../../../core/strings/shared/index.ts';
import { usePlatformOs } from '../../../toy-desktop/desktop/usePlatformOs.ts';
import { ActivityKeyboard, useKeyboardFace } from '../../shared/ActivityKeyboard.tsx';
import { useInstruction } from '../../shared/instruction.ts';
import { isLetter, rowOf } from '../../shared/keyboardLayout.ts';
import type { KeyMark } from '../../shared/KeyboardPicture.tsx';
import { useTyping, type Stroke } from '../../shared/stroke.ts';
import { NEXT_WORD_MS, type TypeWordItem, type TypeWordLevel } from './level.ts';
import { dictationHandle, strings } from './strings.ts';
import './typeTheWord.css';

/** Other letters for one place in the word before its key lights up and is named. */
const WRONG_BEFORE_HELP = 2;
/** How long a pressed key stays lit on the picture. */
const PRESSED_MS = 300;

function spokenForItem(item: TypeWordItem): SpokenHandle {
  return item.picture !== undefined ? emojiNames[item.picture] : dictationHandle(item.id);
}

function hintHandleForChar(char: string): SpokenHandle {
  if (char === ' ') return strings.spaceKey;
  if (char === '.') return strings.periodKey;
  if (isLetter(char)) return letterNames[char];
  return strings.dictationInstruction;
}

function keyCodeForChar(
  char: string,
  placeOf: (value: string) => { readonly code: string } | null | undefined,
): string | undefined {
  if (char === ' ') return 'Space';
  if (char === '.') return 'Period';
  return placeOf(char)?.code;
}

/**
 * Types a word or short sentence letter by letter. Levels 1-5 show pale letters to copy; level 6
 * hides the pale letters (dictation with picture); levels 7-8 play audio only with blank slots
 * for word and sentence dictation. After two misses on one character, the key lights up, is named,
 * and the character appears faintly so a child never gets stuck.
 */
export default function TypeTheWordActivity({ level, kit }: ActivityProps<TypeWordLevel>) {
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [pressed, setPressed] = useState<string | null>(null);
  const slots = useRef<HTMLOListElement>(null);
  const live = useRef({ index, typed, wrong });
  const word = level.words[index];
  if (word === undefined) throw new RangeError('A type-the-word level has at least one word.');
  const spoken = spokenForItem(word);
  const done = typed >= word.letters.length;
  const next = word.letters[typed];

  const os = usePlatformOs();
  const face = useKeyboardFace(os === 'mac', next, wrong);

  const lead = word.isSentence ? strings.typeSentence : strings.type;
  const shown = level.blind ? [strings.dictationInstruction] : [lead, spoken];
  useInstruction(kit, `${String(index)}-${word.id}`, [lead, spoken], shown);

  function light(code: string): void {
    setPressed(code);
    kit.scope.setTimeout(() => setPressed((current) => (current === code ? null : current)), PRESSED_MS);
  }

  function onStroke(stroke: Stroke): void {
    const { index: at, typed: filledSoFar, wrong: wrongSoFar } = live.current;
    const current = level.words[at];
    const want = current?.letters[filledSoFar];
    if (current === undefined || want === undefined) return;
    if (stroke.repeat || stroke.char === null) return;
    if (stroke.char === ' ' && !current.isSentence) return;
    if (stroke.char !== ' ' && stroke.char.trim() === '') return;
    const char = stroke.char.toLowerCase();
    stroke.preventDefault();
    light(stroke.code);
    if (char !== want) {
      const count = wrongSoFar + 1;
      live.current = { ...live.current, wrong: count };
      setWrong(count);
      kit.feedback.wrong({ at: slots.current?.children[filledSoFar] ?? undefined });
      if (count === WRONG_BEFORE_HELP) kit.hint(hintHandleForChar(want));
      return;
    }
    kit.play('key-tap');
    const filled = filledSoFar + 1;
    live.current = { index: at, typed: filled, wrong: 0 };
    setWrong(0);
    setTyped(filled);
    if (filled < current.letters.length) return;
    kit.feedback.correct({ at: slots.current ?? undefined });
    void kit.speak(spokenForItem(current));
    kit.scope.setTimeout(() => {
      if (at + 1 >= level.words.length) {
        kit.roundComplete();
        return;
      }
      live.current = { index: at + 1, typed: 0, wrong: 0 };
      setIndex(at + 1);
      setTyped(0);
      setWrong(0);
    }, NEXT_WORD_MS);
  }

  useTyping(kit, onStroke);

  const marks: Record<string, KeyMark> = {};
  const showKey = next !== undefined && (level.help === 'key' || wrong >= WRONG_BEFORE_HELP);
  const target = next === undefined ? undefined : keyCodeForChar(next, (value) => face.layout.placeOf(value));
  if (showKey && target !== undefined) marks[target] = 'target';
  if (pressed !== null) marks[pressed] = 'pressed';
  const rowHint = level.help === 'row' && target !== undefined && !showKey ? rowOf(target) : null;
  const say = () => void kit.speak(spoken);
  const label = () => void kit.speakLabel(spoken);

  return (
    <div
      className='ttw-stage'
      data-word={word.id}
      data-typed={typed}
      data-done={done}
      data-blind={level.blind}
      data-sentence={word.isSentence}
    >
      <div className='ttw-scene'>
        <button
          type='button'
          className='ttw-picture'
          aria-label={t(level.audioOnly ? controls.replay : spoken)}
          onClick={say}
          onPointerEnter={level.audioOnly ? undefined : label}
          onFocus={level.audioOnly ? undefined : label}
        >
          <Emoji id={word.picture ?? 'speaker'} decorative />
        </button>
        <ol className='ttw-slots' ref={slots} aria-label={t(strings.word)}>
          {word.letters.map((char, place) => {
            const state = place < typed ? 'typed' : place === typed ? 'next' : 'waiting';
            const reveal = state === 'typed' || !level.blind || (state === 'next' && wrong >= WRONG_BEFORE_HELP);
            const shownChar = char === ' ' ? '' : isLetter(char) ? t(letterNames[char]) : char;
            return (
              // The same character can appear twice in a word or sentence, so the place is the key.
              <li key={place} className='ttw-slot' data-state={state} data-space={char === ' '}>
                {reveal ? shownChar : ''}
              </li>
            );
          })}
        </ol>
      </div>
      <ActivityKeyboard
        className='ttw-keyboard'
        face={face}
        keys={word.isSentence ? 'typing' : 'letters'}
        label={t(emojiNames.keyboard)}
        kit={kit}
        onStroke={onStroke}
        marks={marks}
        rowHint={rowHint}
      />
    </div>
  );
}
