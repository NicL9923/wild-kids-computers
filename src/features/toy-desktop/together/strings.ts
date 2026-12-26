import { defineStrings } from '../../../core/strings/defineStrings.ts';

/**
 * One thing a grown-up can do with a child after each of these activities, by activity id. The
 * parent corner offers it on the overview. Adults read them, so they are silent.
 */
export const strings = defineStrings('together-toy-desktop', {
  'open-and-close': {
    text: 'Let them open an app you choose, and close it again when you are done.',
    silent: 'parent',
  },
  'wake-charge-sleep': {
    text: 'Let them wake a real laptop or tablet, check the battery together, and put it to sleep when you finish.',
    silent: 'parent',
  },
  'move-and-resize': { text: 'Ask them to put two windows side by side on a computer.', silent: 'parent' },
  'switch-windows': { text: 'Open two things on a computer and ask them to bring one to the front.', silent: 'parent' },
  menus: { text: 'Open a menu in a real app and read the commands together.', silent: 'parent' },
  controls: { text: 'Change one setting on a phone together, then change it back.', silent: 'parent' },
  'files-and-folders': { text: 'Make a folder for their pictures and let them name it.', silent: 'parent' },
  'one-click-or-two': {
    text: 'Try clicking a file once on a real computer to pick it, then twice fast to open it.',
    silent: 'parent',
  },
  'find-it': { text: 'Think of a photo or file and search for it together.', silent: 'parent' },
  'save-and-open': { text: 'Write a note together, save it with a name, and open it again.', silent: 'parent' },
  'copy-and-paste': { text: 'Copy a name from one note into another together.', silent: 'parent' },
  trash: { text: 'Delete a test note together, then get it back from the trash.', silent: 'parent' },
  'undo-and-redo': { text: 'Type something together, undo it, and bring it back with redo.', silent: 'parent' },
  'fix-it': { text: 'Next time something is not working, ask what they would check first.', silent: 'parent' },
  'parts-of-a-computer': { text: 'Touch each part of a real computer and ask what it does.', silent: 'parent' },
  'in-and-out': {
    text: 'Pick a part of a computer or TV and guess together whether things go in or come out.',
    silent: 'parent',
  },
  'secrets-stay-secret': { text: 'Talk about which family facts are private, and why.', silent: 'parent' },
  'messages-and-strangers': { text: 'Agree on who they can answer, and when to come and get you.', silent: 'parent' },
  'person-or-computer': {
    text: 'Talk about how a chat program sounds sure even when it is wrong, and is never a friend.',
    silent: 'parent',
    allow: ['wrong'],
  },
  'pop-ups-and-tricks': {
    text: 'The next time a pop-up shows, stop and look at it together before tapping anything on it.',
    silent: 'parent',
  },
  'mine-yours-ask-first': {
    text: 'Before sharing a family photo, ask each person in it together.',
    silent: 'parent',
  },
  'teach-the-sorter': {
    text: 'Sort spoons and forks together, then show one odd spoon and talk about how examples change a guess.',
    silent: 'parent',
  },
  'count-it-and-chart-it': {
    text: 'Count three kinds of fruit or socks together and jot them into a small table.',
    silent: 'parent',
  },
  'the-toy-web': {
    text: 'Look up one topic together, read past any ad, and press Back if a page does not help.',
    silent: 'parent',
  },
  'is-it-real': {
    text: 'When you see a surprising picture together, check who shared it and look for another trusted source.',
    silent: 'parent',
  },
  'toy-computer-jobs': {
    text: 'Give them one small real job, like finding a picture and putting it in a folder.',
    silent: 'parent',
  },
  'toy-desktop-free-play': { text: 'Ask them to show you a file they made and where they keep it.', silent: 'parent' },
});
