import { defineStrings, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import type { HabitId } from '../../parts.ts';

export const strings = defineStrings('help-your-body', {
  title: { text: 'Help your body' },
  goal: { text: 'Picks a healthy habit that helps the body in a simple everyday situation.', silent: 'parent' },
  ready: { text: 'What helps your body?' },
  wash: { text: 'Your hands have mud on them. What helps?' },
  brush: { text: 'Your teeth need a clean. What helps?' },
  drink: { text: 'You are thirsty. What helps?' },
  sleep: { text: 'You are sleepy. What helps?' },
  move: { text: 'Your body wants to move. What helps?' },
  eat: { text: 'You are hungry. What helps?' },
  'name-wash': { text: 'Wash your hands.' },
  'name-brush': { text: 'Brush your teeth.' },
  'name-drink': { text: 'Drink some water.' },
  'name-sleep': { text: 'Rest and sleep.' },
  'name-move': { text: 'Move and play.' },
  'name-eat': { text: 'Eat some food.' },
  choices: { text: 'Ways to help your body', silent: 'decorative' },
});

export const prompts: Record<HabitId, SpokenHandle> = {
  wash: strings.wash,
  brush: strings.brush,
  drink: strings.drink,
  sleep: strings.sleep,
  move: strings.move,
  eat: strings.eat,
};

export const habitNames: Record<HabitId, SpokenHandle> = {
  wash: strings['name-wash'],
  brush: strings['name-brush'],
  drink: strings['name-drink'],
  sleep: strings['name-sleep'],
  move: strings['name-move'],
  eat: strings['name-eat'],
};
