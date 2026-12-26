import { defineStrings, type SpokenHandle, type StringHandle } from '../../../../core/strings/defineStrings.ts';

/**
 * Affixes and word-part clues for ages 9 to 12. Each affix has a phonetic speech override so the
 * voice reads the word part cleanly instead of spelling it letter by letter.
 */
export const strings = defineStrings('word-parts', {
  title: { text: 'Word parts' },
  goal: { text: 'Uses a prefix or suffix to build a word that matches its meaning.', silent: 'parent' },
  instruction: { text: 'Pick the word part that makes this meaning.' },
  slot: { text: 'Word part box' },
  tiles: { text: 'Word parts to choose from', silent: 'decorative' },
  meaningHint: { text: 'Check the meaning and try another part.' },
  // Affix tile clips.
  'affix-re': { text: 're', speech: '/ɹˈiː/' },
  'affix-un': { text: 'un', speech: '/ˈʌnn/' },
  'affix-pre': { text: 'pre', speech: '/pɹˈiː/' },
  'affix-dis': { text: 'dis', speech: '/dˈɪs/' },
  'affix-mis': { text: 'mis', speech: '/mˈɪs/' },
  'affix-up': { text: 'up', speech: 'up' },
  'affix-down': { text: 'down', speech: 'down' },
  'affix-er': { text: 'er' },
  'affix-ful': { text: 'ful', speech: '/fˈʊl/' },
  'affix-less': { text: 'less', speech: '/lˈɛs/' },
  'affix-ness': { text: 'ness', speech: '/nˈɛs/' },
  'affix-ly': { text: 'ly', speech: '/lˈiː/' },
  'affix-able': { text: 'able', speech: '/ˈAbəl/' },
  // Word clues and completed words (computer words first, then everyday words).
  'clue-undo': { text: 'Take back what you did' },
  'word-undo': { text: 'undo' },
  'clue-redo': { text: 'Do it again' },
  'word-redo': { text: 'redo' },
  'clue-reopen': { text: 'Open it again' },
  'word-reopen': { text: 'reopen' },
  'clue-rename': { text: 'Give it a new name' },
  'word-rename': { text: 'rename' },
  'clue-resize': { text: 'Change how big it is' },
  'word-resize': { text: 'resize' },
  'clue-unlock': { text: 'Open something closed with a key' },
  'word-unlock': { text: 'unlock', allow: ['unlock'] },
  'clue-preview': { text: 'Look at it before you use it' },
  'word-preview': { text: 'preview' },
  'clue-upload': { text: 'Send a file from your device to a website' },
  'word-upload': { text: 'upload' },
  'clue-download': { text: 'Save a file from a website onto your device' },
  'word-download': { text: 'download' },
  'clue-reload': { text: 'Load the page again' },
  'word-reload': { text: 'reload' },
  'clue-restart': { text: 'Start it over from the beginning' },
  'word-restart': { text: 'restart' },
  'clue-rebuild': { text: 'Build it again' },
  'word-rebuild': { text: 'rebuild' },
  'clue-printer': { text: 'A machine that puts words on paper' },
  'word-printer': { text: 'printer' },
  'clue-folder': { text: 'A container that holds files' },
  'word-folder': { text: 'folder' },
  'clue-painter': { text: 'A person who makes art with paint' },
  'word-painter': { text: 'painter' },
  'clue-helper': { text: 'A person who lends a hand' },
  'word-helper': { text: 'helper' },
  'clue-player': { text: 'A person who plays a game' },
  'word-player': { text: 'player' },
  'clue-viewer': { text: 'An app that shows your pictures' },
  'word-viewer': { text: 'viewer' },
  'clue-speaker': { text: 'A part that makes sound' },
  'word-speaker': { text: 'speaker' },
  'clue-checker': { text: 'A tool that looks for mistakes' },
  'word-checker': { text: 'checker' },
  'clue-unhappy': { text: 'Not happy' },
  'word-unhappy': { text: 'unhappy' },
  'clue-preheat': { text: 'Warm the oven before you bake' },
  'word-preheat': { text: 'preheat', speech: '/pɹˌihˈit/' },
  'clue-rewrite': { text: 'Write it again' },
  'word-rewrite': { text: 'rewrite' },
  'clue-unpack': { text: 'Take things out of a bag' },
  'word-unpack': { text: 'unpack' },
  'clue-untie': { text: 'Loosen a knot' },
  'word-untie': { text: 'untie' },
  'clue-unkind': { text: 'Not kind' },
  'word-unkind': { text: 'unkind' },
  'clue-disagree': { text: 'Do not agree' },
  'word-disagree': { text: 'disagree' },
  'clue-misread': { text: 'Read a word wrong', allow: ['wrong'] },
  'word-misread': { text: 'misread' },
  'clue-misspell': { text: 'Spell a word wrong', allow: ['wrong'] },
  'word-misspell': { text: 'misspell' },
  'clue-careful': { text: 'Full of care' },
  'word-careful': { text: 'careful' },
  'clue-careless': { text: 'Without care' },
  'word-careless': { text: 'careless' },
  'clue-painless': { text: 'Without pain' },
  'word-painless': { text: 'painless' },
  'clue-helpful': { text: 'Ready to give help' },
  'word-helpful': { text: 'helpful' },
  'clue-fearless': { text: 'Without fear' },
  'word-fearless': { text: 'fearless' },
  'clue-kindness': { text: 'Being gentle to others' },
  'word-kindness': { text: 'kindness' },
  'clue-slowly': { text: 'Done at a slow speed' },
  'word-slowly': { text: 'slowly' },
  'clue-readable': { text: 'Easy to read' },
  'word-readable': { text: 'readable' },
  'clue-washable': { text: 'Safe to wash' },
  'word-washable': { text: 'washable' },
});

const BY_KEY: Readonly<Record<string, StringHandle>> = strings;

function lookup(key: string): SpokenHandle {
  const handle = BY_KEY[key];
  if (handle === undefined || handle.kind !== 'spoken') {
    throw new RangeError(`Missing spoken word-parts string "${key}".`);
  }
  return handle;
}

export const affixHandle = (affix: string): SpokenHandle => lookup(`affix-${affix}`);
export const clueHandle = (word: string): SpokenHandle => lookup(`clue-${word}`);
export const wordHandle = (word: string): SpokenHandle => lookup(`word-${word}`);
