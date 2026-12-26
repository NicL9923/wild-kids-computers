import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('menus', {
  title: { text: 'Menus' },
  goal: { text: 'Opens a menu in the menu bar and chooses the command it names.', silent: 'parent' },
  instruction: { text: 'Find the command you hear in a menu, and click it.' },
  instructionTouch: { text: 'Find the command you hear in a menu, and tap it.' },
  inFileMenu: { text: 'Open the File menu and choose' },
  inEditMenu: { text: 'Open the Edit menu and choose' },
  nowInFileMenu: { text: 'Now open the File menu and choose' },
  nowInEditMenu: { text: 'Now open the Edit menu and choose' },
  findCommand: { text: 'Find this in a menu and click it:' },
  findCommandTouch: { text: 'Find this in a menu and tap it:' },
  nowFind: { text: 'Now find this in a menu:' },
  otherCommand: { text: 'That did something else. Look for the name you heard.' },
  useMenu: { text: 'Find that command in the menu at the top.' },
});
