import { useLayoutEffect, useRef, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { useActiveProfile } from '../../../../app/session/sessionHooks.ts';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { emojiNames, letterNames, numberHandle } from '../../../../core/strings/shared/index.ts';
import { usePlatformOs } from '../../../toy-desktop/desktop/usePlatformOs.ts';
import { ActivityKeyboard, useKeyboardFace } from '../../shared/ActivityKeyboard.tsx';
import { useInstruction } from '../../shared/instruction.ts';
import { isLetter, rowOf } from '../../shared/keyboardLayout.ts';
import type { KeyMark } from '../../shared/KeyboardPicture.tsx';
import { screenKeysType } from '../../shared/ScreenKeyboard.tsx';
import { useStillHint } from '../../shared/stillHint.ts';
import { useTyping, type Stroke } from '../../shared/stroke.ts';
import {
  baseChar,
  DONE_PAUSE_MS,
  fitSignText,
  lookupNameChar,
  matchesNameChar,
  nameChars,
  normalizeNameChar,
  SHOWCASES,
  SIGN_BOUNDS,
  type NameLevel,
  type NameShowcase,
} from './level.ts';
import { strings } from './strings.ts';
import './typeYourName.css';

const WRONG_BEFORE_HELP = 2;
const PRESSED_MS = 300;
const LINE_HEIGHT_RATIO = 1.15;

function spokenForChar(char: string): SpokenHandle | null {
  const punct = normalizeNameChar(char);
  if (punct === ' ') return strings.spaceKey;
  if (punct === '-') return strings.dashKey;
  if (punct === "'") return strings.apostropheKey;
  const base = baseChar(char).toLowerCase();
  if (isLetter(base)) return letterNames[base];
  if (/^[0-9]$/.test(base)) return numberHandle(Number(base));
  return null;
}

function FittedSignText({ name, showcase, className }: { name: string; showcase: NameShowcase; className: string }) {
  const bounds = SIGN_BOUNDS[showcase];
  const initial = fitSignText(name, showcase);
  const textRef = useRef<SVGTextElement>(null);
  const key = `${showcase}:${name}`;
  const [measured, setMeasured] = useState<{ readonly key: string; readonly fontSize: number } | null>(null);
  const fontSize = measured?.key === key ? measured.fontSize : initial.fontSize;

  useLayoutEffect(() => {
    const node = textRef.current;
    if (node === null || typeof node.getComputedTextLength !== 'function') return;
    let widest = 0;
    for (const child of Array.from(node.querySelectorAll('tspan'))) {
      if (typeof child.getComputedTextLength === 'function') {
        widest = Math.max(widest, child.getComputedTextLength());
      }
    }
    if (widest === 0) widest = node.getComputedTextLength();
    if (widest > bounds.maxWidth && fontSize > 8) {
      const scaled = Math.max(8, Math.floor((fontSize * bounds.maxWidth) / widest));
      if (scaled < fontSize) setMeasured({ key, fontSize: scaled });
    }
  }, [bounds.maxWidth, fontSize, key]);

  const lineHeight = fontSize * LINE_HEIGHT_RATIO;
  const firstY = bounds.centerY - ((initial.lines.length - 1) * lineHeight) / 2;

  return (
    <text
      ref={textRef}
      x={bounds.centerX}
      y={firstY}
      textAnchor='middle'
      dominantBaseline='central'
      className={className}
      style={{ fontSize: `${String(fontSize)}px` }}
    >
      {initial.lines.map((line, index) => (
        <tspan key={index} x={bounds.centerX} y={firstY + index * lineHeight}>
          {line}
        </tspan>
      ))}
    </text>
  );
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
          <FittedSignText name={name} showcase='door-sign' className='tyn-showcase-text' />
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
          <FittedSignText name={name} showcase='flag' className='tyn-showcase-text tyn-showcase-flag-text' />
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
        <FittedSignText name={name} showcase='boat' className='tyn-showcase-text tyn-showcase-boat-text' />
      </svg>
      <figcaption className='wk-visually-hidden'>{t(strings.boat)}</figcaption>
    </figure>
  );
}

/**
 * Type your own name from the active profile (kept only on this device). If no name is set in the
 * parent corner, or if any slot cannot be typed on the offered keys, uses a friendly animal name
 * from the level without changing the saved profile. Finishes on a door sign, flag, or boat.
 */
export default function TypeYourNameActivity({ level, band, kit, round }: ActivityProps<NameLevel>) {
  const profile = useActiveProfile();
  const allowAnyCase = band === 'band-3-5';
  const savedChars = nameChars(profile?.name ?? '');
  const canPlaySaved =
    savedChars.length > 0 && savedChars.every((char) => screenKeysType('full', lookupNameChar(char, allowAnyCase)));
  const hasOwnName = canPlaySaved;
  const displayName = hasOwnName ? savedChars.join('') : level.sampleName;
  const chars = hasOwnName ? savedChars : nameChars(level.sampleName);
  const showcase = SHOWCASES[(round ?? 0) % SHOWCASES.length] ?? level.showcase;

  const [typed, setTyped] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [pressed, setPressed] = useState<string | null>(null);
  const slots = useRef<HTMLOListElement>(null);
  const live = useRef({ typed: 0, wrong: 0 });
  const done = typed >= chars.length;
  const rawNext = done ? undefined : chars[typed];
  const keyLookup = rawNext === undefined ? undefined : lookupNameChar(rawNext, allowAnyCase);
  const os = usePlatformOs();
  const face = useKeyboardFace(os === 'mac', keyLookup, wrong);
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
      const wantLookup = lookupNameChar(want, allowAnyCase);
      const wantPlace = face.layout.placeOf(wantLookup);
      const needsLetterShift =
        !allowAnyCase && want !== want.toLowerCase() && stroke.char.toLowerCase() === want.toLowerCase();
      const needsSymbolShift =
        wantPlace?.shift === true && !isLetter(wantLookup.toLowerCase()) && stroke.code === wantPlace.code;
      if ((needsLetterShift || needsSymbolShift) && count === 1) {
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
  const placeTarget = keyLookup === undefined ? null : face.layout.placeOf(keyLookup);
  if (showKey && placeTarget !== null) {
    marks[placeTarget.code] = 'target';
    const isSymbolShift = placeTarget.shift && keyLookup !== undefined && !isLetter(keyLookup.toLowerCase());
    if (isSymbolShift || (!allowAnyCase && (placeTarget.shift || rawNext !== rawNext?.toLowerCase()))) {
      marks.ShiftLeft = 'target';
    }
  }
  if (pressed !== null) marks[pressed] = 'pressed';
  const rowHint = level.help === 'row' && placeTarget !== null && !showKey ? rowOf(placeTarget.code) : null;
  const needsFull = chars.some((char) => !screenKeysType('typing', lookupNameChar(char, allowAnyCase)));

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
                data-space={normalizeNameChar(char) === ' '}
              >
                {normalizeNameChar(char) === ' ' ? '·' : char}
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
