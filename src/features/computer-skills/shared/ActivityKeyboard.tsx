import type { PointerEvent } from 'react';
import type { ActivityKit } from '../../../activityShell/kit.ts';
import { useBoardLayout } from './boardLayout.ts';
import { offerScreenKeys, useInputKind } from './inputKind.ts';
import { KeyboardPicture, type KeyMark } from './KeyboardPicture.tsx';
import { US_LAYOUT, type BoardLayout } from './layouts.ts';
import { ScreenKeyboard, type ScreenKeySet } from './ScreenKeyboard.tsx';
import type { Stroke } from './stroke.ts';

/** Which keyboard is in front of the child. */
export interface KeyboardFace {
  /** Keys to tap on screen, or a picture of the real keyboard. */
  readonly screen: boolean;
  /** The layout to light keys by: the child's own, or the US one the screen keys use. */
  readonly layout: BoardLayout;
  readonly mac: boolean;
}

/** Other keys for one character before keys to tap come out. */
const WRONG_BEFORE_SCREEN_KEYS = 5;

/**
 * The keyboard for the character the child should type now. Keys to tap come out with no real
 * keyboard, and also as a way through with one: when the child's layout cannot place the
 * character, or after many other keys. No round is left impossible.
 */
export function useKeyboardFace(mac: boolean, want?: string, wrong = 0): KeyboardFace {
  const { screenKeys } = useInputKind();
  const own = useBoardLayout(mac);
  const cannotType = want !== undefined && own.placeOf(want) === null;
  const screen = screenKeys || cannotType || wrong >= WRONG_BEFORE_SCREEN_KEYS;
  return { screen, layout: screen ? US_LAYOUT : own, mac };
}

/** A finger on something that stands for the keyboard asks for keys to tap. */
export function offerKeysOnTouch(event: PointerEvent): void {
  if (event.pointerType !== 'mouse') offerScreenKeys();
}

export interface ActivityKeyboardProps {
  readonly face: KeyboardFace;
  /** The keys the activity uses. */
  readonly keys: ScreenKeySet;
  /** The accessible name. Pass text from t(). */
  readonly label: string;
  readonly kit: Pick<ActivityKit<unknown>, 'scope'>;
  /** A tap on a screen key. Real keys reach the activity through `useTyping`. */
  readonly onStroke: (stroke: Stroke) => void;
  readonly marks?: Readonly<Record<string, KeyMark>>;
  readonly rowHint?: number | null;
  readonly className?: string;
}

export function ActivityKeyboard({
  face,
  keys,
  label,
  kit,
  onStroke,
  marks,
  rowHint,
  className,
}: ActivityKeyboardProps) {
  const shared = { label, ...(marks === undefined ? {} : { marks }), ...(rowHint === undefined ? {} : { rowHint }) };
  return (
    // A finger on the picture asks for keys to tap. It is a second way in, not a control: a real
    // keyboard user never needs it.
    <div
      className={['activity-keyboard', className].filter(Boolean).join(' ')}
      data-screen={face.screen}
      onPointerDown={face.screen ? undefined : offerKeysOnTouch}
    >
      {face.screen ? (
        <ScreenKeyboard {...shared} keys={keys} mac={face.mac} kit={kit} onStroke={onStroke} />
      ) : (
        <KeyboardPicture {...shared} layout={face.layout} arrowsOnly={keys === 'arrows'} />
      )}
    </div>
  );
}
