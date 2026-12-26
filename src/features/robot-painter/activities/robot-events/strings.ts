import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('robot-events', {
  title: { text: 'When this happens' },
  goal: { text: 'Makes programs start when something happens, such as a press on the robot.', silent: 'parent' },
  instruction: { text: 'Pick a trigger and add blocks. Then press the robot and the flower to run them.' },
  instructionTouch: { text: 'Pick a trigger and add blocks. Then tap the robot and the flower to run them.' },
  instructionSpace: { text: 'Pick a trigger and add blocks. Then press the robot and press Space to run them.' },
  instructionSpaceTouch: {
    text: 'Pick a trigger and add blocks. Then tap the robot and the Space button to run them.',
  },
  instructionColor: { text: 'Change the pen color with the second trigger first, then run the robot.' },
  whenRobot: { text: 'When you press the robot' },
  whenRobotTouch: { text: 'When you tap the robot' },
  whenFlower: { text: 'When you press the flower' },
  whenFlowerTouch: { text: 'When you tap the flower' },
  whenSpace: { text: 'When you press Space' },
  runRobot: { text: 'Press the robot' },
  runRobotTouch: { text: 'Tap the robot' },
  runFlower: { text: 'Press the flower' },
  runFlowerTouch: { text: 'Tap the flower' },
  runSpace: { text: 'Press Space' },
  hintFireBoth: { text: 'Try pressing both triggers to draw the whole picture.' },
  hintFireBothTouch: { text: 'Try tapping both triggers to draw the whole picture.' },
  hintEmptyTrigger: { text: 'This trigger has no blocks yet. Add a block first.' },
  hintOrderColor: { text: 'Press the color trigger first, then the robot.' },
  slotFull: { text: 'This trigger is full. Take a block out to add another.' },
  editBlocks: { text: 'Blocks for this trigger', silent: 'decorative' },
});
