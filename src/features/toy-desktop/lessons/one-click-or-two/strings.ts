import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('one-click-or-two', {
  title: { text: 'One click or two?' },
  goal: {
    text: 'Learns when a real computer selects a file with one click and opens it with two clicks.',
    silent: 'parent',
  },
  instruction: { text: 'One click picks a file. Click the fox to pick it.' },
  // Step 1 pick prompts per file.
  pickFox: { text: 'Click the fox to pick it.' },
  pickOwl: { text: 'Click the owl to pick it.' },
  pickBoat: { text: 'Click the boat to pick it.' },
  pickSunflower: { text: 'Click the sunflower to pick it.' },
  pickRainbow: { text: 'Click the rainbow to pick it.' },
  pickTractor: { text: 'Click the tractor to pick it.' },
  // Step 2 open prompts (mouse).
  openFox: { text: 'Now open the fox. Click two times, fast.' },
  openOwl: { text: 'Now open the owl. Click two times, fast.' },
  openBoat: { text: 'Now open the boat. Click two times, fast.' },
  openSunflower: { text: 'Now open the sunflower. Click two times, fast.' },
  openRainbow: { text: 'Now open the rainbow. Click two times, fast.' },
  openTractor: { text: 'Now open the tractor. Click two times, fast.' },
  // Touch prompts (one tap opens on a phone or tablet).
  tapFox: { text: 'Tap the fox once to open it.' },
  tapOwl: { text: 'Tap the owl once to open it.' },
  tapBoat: { text: 'Tap the boat once to open it.' },
  tapSunflower: { text: 'Tap the sunflower once to open it.' },
  tapRainbow: { text: 'Tap the rainbow once to open it.' },
  tapTractor: { text: 'Tap the tractor once to open it.' },
  wrongFile: { text: 'Try the other picture.' },
  hintTwoClicks: { text: 'Click the same picture two times, fast.' },
});
