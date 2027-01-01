import type { SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { colors, emojiNames, numberHandle } from '../../../core/strings/shared/index.ts';
import type { EmojiId } from '../../../core/strings/shared/emoji.ts';
import type { Hint, PuzzleIntro } from '../engine/puzzle.ts';
import type {
  BlockDraft,
  DefinitionName,
  IfCondition,
  PenColor,
  TurnAngle,
  UntilCondition,
} from '../engine/program.ts';
import { strings } from '../strings.ts';

/**
 * What the robot painter says: each block's spoken name, and the words for each hint. Pure, so
 * the tests check every case without a screen.
 */

const ANGLES: Readonly<Record<TurnAngle, SpokenHandle>> = {
  30: strings.angle30,
  45: strings.angle45,
  60: strings.angle60,
  72: strings.angle72,
  90: strings.angle90,
  120: strings.angle120,
  135: strings.angle135,
  144: strings.angle144,
  150: strings.angle150,
  180: strings.angle180,
};

/** The picture of each name a child can give a block. */
export const NAME_PICTURES: Readonly<Record<DefinitionName, EmojiId>> = {
  box: 'box',
  house: 'house',
  petal: 'cherry-blossom',
  flower: 'sunflower',
  tree: 'tree',
  leaf: 'leaf',
  sun: 'sun',
  moon: 'moon',
};

/** The spoken name of a block name. Most are emoji names; a petal has its own word. */
export function nameSpeech(name: DefinitionName): SpokenHandle {
  if (name === 'petal') return strings.petal;
  if (name === 'flower') return emojiNames.flower;
  return emojiNames[NAME_PICTURES[name]];
}

/** The shape drawn on each pen color, so a color is never told by its hue alone. */
export const COLOR_SHAPES: Readonly<
  Record<PenColor, 'circle' | 'square' | 'triangle' | 'diamond' | 'hexagon' | 'ring'>
> = {
  blue: 'circle',
  red: 'square',
  green: 'triangle',
  orange: 'diamond',
  purple: 'hexagon',
  black: 'ring',
};

function colorSpeech(color: PenColor): SpokenHandle {
  return colors[color];
}

function ifConditionSpeech(condition: IfCondition, withElse: boolean): SpokenHandle {
  switch (condition) {
    case 'rock-ahead':
      return withElse ? strings.ifElseRockAhead : strings.ifRockAhead;
    case 'tile-red':
      return withElse ? strings.ifElseTileRed : strings.ifTileRed;
    case 'edge-ahead':
      return withElse ? strings.ifElseEdgeAhead : strings.ifEdgeAhead;
  }
}

function untilConditionSpeech(condition: UntilCondition): SpokenHandle {
  switch (condition) {
    case 'at-flower':
      return strings.repeatUntilFlower;
    case 'edge-ahead':
      return strings.repeatUntilEdge;
    case 'rock-ahead':
      return strings.repeatUntilRock;
  }
}

/** What a block says when the pointer comes onto it or it gets focus, such as "forward, four". */
export function blockSpeech(block: BlockDraft): readonly SpokenHandle[] {
  switch (block.kind) {
    case 'move':
      return [strings[block.direction]];
    case 'forward':
      return [strings.forward, numberHandle(block.distance)];
    case 'forward-size':
      return [strings.forwardSize];
    case 'set-size':
      return [strings.setSize, numberHandle(block.value)];
    case 'change-size':
      return block.delta < 0
        ? [strings.changeSizeSmaller, numberHandle(Math.abs(block.delta))]
        : [strings.changeSizeBigger, numberHandle(block.delta)];
    case 'turn':
      return [block.direction === 'left' ? strings.turnLeft : strings.turnRight, ANGLES[block.angle]];
    case 'repeat':
      return [strings.repeat, numberHandle(block.count)];
    case 'repeat-until':
      return [untilConditionSpeech(block.condition)];
    case 'if':
      return [ifConditionSpeech(block.condition, false)];
    case 'if-else':
      return [ifConditionSpeech(block.condition, true)];
    case 'pen-up':
      return [strings.penUp];
    case 'pen-down':
      return [strings.penDown];
    case 'color':
      return [colorSpeech(block.color)];
    case 'call':
      return [nameSpeech(block.name)];
  }
}

/** The neutral words for a hint. */
export function hintSpeech(hint: Hint): SpokenHandle {
  switch (hint.kind) {
    case 'until-limit':
      return strings.hintUntilLimit;
    case 'step-limit':
      return strings.hintStepLimit;
    case 'bumped':
      return hint.hit === 'rock' ? strings.hintBumpedRock : strings.hintBumped;
    case 'not-there-yet':
      return strings.hintNotThereYet;
    case 'nothing-drawn':
      return strings.hintNothingDrawn;
    case 'pen-up':
      return strings.hintPenUp;
    case 'empty-definition':
      return strings.hintEmptyDefinition;
    case 'did-not-move':
      return strings.hintNoMove;
    case 'wrong-color':
      return strings.hintWrongColor;
    case 'missing-line':
      return strings.hintMissingLine;
    case 'extra-line':
      return strings.hintExtraLine;
    case 'wrong-end':
      return strings.hintWrongEnd;
  }
}

/** The first-time explanation for a puzzle that introduces a new block. */
export function introSpeech(intro: PuzzleIntro): SpokenHandle {
  switch (intro) {
    case 'repeat':
      return strings.introRepeat;
    case 'repeat-pair':
      return strings.introRepeatPair;
    case 'pen':
      return strings.introPen;
    case 'color':
      return strings.introColor;
    case 'turtle':
      return strings.introTurtle;
    case 'outside-corner':
      return strings.introOutsideCorner;
    case 'nested-repeat':
      return strings.introNestedRepeat;
    case 'one-step':
      return strings.introOneStep;
    case 'size':
      return strings.introSize;
    case 'fix-swapped':
      return strings.introFixSwapped;
  }
}
