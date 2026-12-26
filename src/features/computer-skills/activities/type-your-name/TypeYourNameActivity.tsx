import { useRef, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { useActiveProfile } from '../../../../app/session/sessionHooks.ts';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { emojiNames, letterNames, numberHandle } from '../../../../core/strings/shared/index.ts';
import { usePlatformOs } from '../../../toy-desktop/desktop/usePlatformOs.ts';
import { ActivityKeyboard, useKeyboardFace } from '../../shared/ActivityKeyboard.tsx';
import { useInstruction } from '../../shared/instruction.ts';
import { isLetter, rowOf } from '../../shared/keyboardLayout.ts';
import type { KeyMark } from '../../shared/KeyboardPicture.tsx';
import { useStillHint } from '../../shared/stillHint.ts';
import { useTyping, type Stroke } from '../../shared/stroke.ts';
import { baseChar, DONE_PAUSE_MS, matchesNameChar, SHOWCASES, type NameLevel, type NameShowcase } from './level.ts';
import { strings } from './strings.ts';
import './typeYourName.css';

const WRONG_BEFORE_HELP = 2;
const PRESSED_MS = 300;

function spokenForChar(char: string): SpokenHandle | null {
  if (char === ' ') return strings.spaceKey;
  if (char === '-') return strings.dashKey;
  if (char === "'") return strings.apostropheKey;
  const base = baseChar(char).toLowerCase();
  if (isLetter(base)) return letterNames[base];
  if (/^[0-9]$/.test(base)) return numberHandle(Number(base));
  return null;
}

function NameShowcaseArt({ name, showcase }: { name: string; showcase: NameShowcase }) {
  if (showcase === 'door-sign') {
    return (
      <figure className='tyn-showcase' data-showcase='door-sign'>
        <svg viewBox='0 0 420 200' aria-hidden='true'>
          <path d='M130 56 L210 16 L290 56' fill='none' stroke='#2d3b45' strokeWidth='8' strokeLinecap='round' />
          <circle cx='210' cy='16' r='10' fill='#f5c542' stroke='#2d3b45' strokeWidth='6' />
          <rect x='30' y='56' width='360' height='124' rx='22' fill='#b57a4a' stroke='#2d3b45' strokeWidth='7' />
          <rect x='46' y='72' width='328' height='92' rx='14' fill='#f7e2be' stroke='#2d3b45' strokeWidth='5' />
          <text x='210' y='128' textAnchor='middle' className='tyn-showcase-text'>
            {name}
          </text>
        </svg>
        <figcaption className='wk-visually-hidden'>{t(strings.doorSign)}</figcaption>
      </figure>
    );
  }
  if (showcase === 'flag') {
    return (
      <figure className='tyn-showcase' data-showcase='flag'>
        <svg viewBox='0 0 420 200' aria-hidden='true'>
          <line x1='52' y1='18' x2='52' y2='188' stroke='#2d3b45' strokeWidth='12' strokeLinecap='round' />
          <circle cx='52' cy='18' r='11' fill='#f5c542' stroke='#2d3b45' strokeWidth='5' />
          <path
            d='M58 34 H376 L342 86 L376 138 H58 Z'
            fill='#6fb6dc'
            stroke='#2d3b45'
            strokeWidth='7'
            strokeLinejoin='round'
          />
          <text x='204' y='98' textAnchor='middle' className='tyn-showcase-text tyn-showcase-flag-text'>
            {name}
          </text>
        </svg>
        <figcaption className='wk-visually-hidden'>{t(strings.flag)}</figcaption>
      </figure>
    );
  }
  return (
    <figure className='tyn-showcase' data-showcase='boat'>
      <svg viewBox='0 0 420 200' aria-hidden='true'>
        <rect x='0' y='140' width='420' height='60' rx='18' fill='#6fb6dc' />
        <line x1='210' y1='22' x2='210' y2='112' stroke='#2d3b45' strokeWidth='8' strokeLinecap='round' />
        <path d='M214 26 L300 96 H214 Z' fill='#fdfbf3' stroke='#2d3b45' strokeWidth='6' strokeLinejoin='round' />
        <path d='M54 106 H366 L326 164 H94 Z' fill='#e07a3d' stroke='#2d3b45' strokeWidth='7' strokeLinejoin='round' />
        <text x='210' y='146' textAnchor='middle' className='tyn-showcase-text tyn-showcase-boat-text'>
          {name}
        </text>
      </svg>
      <figcaption className='wk-visually-hidden'>{t(strings.boat)}</figcaption>
    </figure>
  );
}

/**
 * Type your own name from the active profile (kept only on this device). If no name is set in the
 * parent corner, uses a friendly animal name from the level. Finishes on a door sign, flag, or boat.
 */
export default function TypeYourNameActivity({ level, band, kit, round }: ActivityProps<NameLevel>) {
  const profile = useActiveProfile();
  const savedName = profile?.name?.trim() ?? '';
  const hasOwnName = savedName.length > 0;
  const displayName = hasOwnName ? savedName : level.sampleName;
  const chars = Array.from(displayName);
  const showcase = SHOWCASES[(round ?? 0) % SHOWCASES.length] ?? level.showcase;
  const allowAnyCase = band === 'band-3-5';

  const [typed, setTyped] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [pressed, setPressed] = useState<string | null>(null);
  const slots = useRef<HTMLOListElement>(null);
  const live = useRef({ typed: 0, wrong: 0 });
  const done = typed >= chars.length;
  const rawNext = done ? undefined : chars[typed];
  const keyLookup = rawNext === undefined ? undefined : baseChar(rawNext);
  const os = usePlatformOs();
  const face = useKeyboardFace(
    os === 'mac',
    keyLookup === undefined ? undefined : allowAnyCase ? keyLookup.toLowerCase() : keyLookup,
    wrong,
  );
  const prompt = hasOwnName ? strings.instruction : strings.sampleInstruction;

  useInstruction(kit, hasOwnName ? 'own' : `sample-${displayName}`, [prompt]);
  const still = useStillHint(kit, band, [prompt]);

  function light(code: string): void {
    setPressed(code);
    kit.scope.setTimeout(() => setPressed((current) => (current === code ? null : current)), PRESSED_MS);
  }

  function onStroke(stroke: Stroke): void {
    const { typed: filledSoFar, wrong: wrongSoFar } = live.current;
    const want = chars[filledSoFar];
    if (want === undefined || stroke.repeat || stroke.char === null) return;
    stroke.preventDefault();
    light(stroke.code);
    if (!matchesNameChar(stroke.char, want, allowAnyCase)) {
      const count = wrongSoFar + 1;
      live.current = { ...live.current, wrong: count };
      setWrong(count);
      const needsShift =
        !allowAnyCase && want !== want.toLowerCase() && stroke.char.toLowerCase() === want.toLowerCase();
      if (needsShift && count === 1) {
        kit.feedback.wrong({ at: slots.current?.children[filledSoFar] ?? undefined });
        kit.hint(face.screen ? strings.tapShift : strings.holdShift);
        return;
      }
      kit.feedback.wrong({ at: slots.current?.children[filledSoFar] ?? undefined });
      if (count === WRONG_BEFORE_HELP) {
        const nameHint = spokenForChar(want);
        kit.hint(nameHint ?? undefined);
      }
      return;
    }
    kit.play('key-tap');
    const filled = filledSoFar + 1;
    live.current = { typed: filled, wrong: 0 };
    setWrong(0);
    setTyped(filled);
    if (filled < chars.length) return;
    kit.feedback.correct({ at: slots.current ?? undefined });
    kit.scope.setTimeout(() => kit.roundComplete(), DONE_PAUSE_MS);
  }

  useTyping(kit, onStroke);

  const marks: Record<string, KeyMark> = {};
  const showKey = rawNext !== undefined && (level.help === 'key' || wrong >= WRONG_BEFORE_HELP || still);
  const placeTarget =
    keyLookup === undefined ? null : face.layout.placeOf(allowAnyCase ? keyLookup.toLowerCase() : keyLookup);
  if (showKey && placeTarget !== null) {
    marks[placeTarget.code] = 'target';
    if (!allowAnyCase && (placeTarget.shift || rawNext !== rawNext?.toLowerCase())) {
      marks.ShiftLeft = 'target';
    }
  }
  if (pressed !== null) marks[pressed] = 'pressed';
  const rowHint = level.help === 'row' && placeTarget !== null && !showKey ? rowOf(placeTarget.code) : null;
  const needsFull = /[-0-9]/.test(displayName);

  return (
    <div className='tyn-stage' data-name={displayName} data-typed={typed} data-done={done} data-showcase={showcase}>
      <div className='tyn-scene'>
        {done ? (
          <NameShowcaseArt name={displayName} showcase={showcase} />
        ) : (
          <ol className='tyn-slots' ref={slots} aria-label={t(strings.nameCard)}>
            {chars.map((char, place) => (
              <li
                key={place}
                className='tyn-slot'
                data-state={place < typed ? 'typed' : place === typed ? 'next' : 'waiting'}
                data-space={char === ' '}
              >
                {char === ' ' ? '·' : char}
              </li>
            ))}
          </ol>
        )}
      </div>
      <ActivityKeyboard
        className='tyn-keyboard'
        face={face}
        keys={needsFull ? 'full' : 'typing'}
        label={t(emojiNames.keyboard)}
        kit={kit}
        onStroke={onStroke}
        marks={marks}
        rowHint={rowHint}
      />
    </div>
  );
}
