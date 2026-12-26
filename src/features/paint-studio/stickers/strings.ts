import { defineStrings } from '../../../core/strings/defineStrings.ts';

/** Spoken and shown text for Sticker scenes. Kept short and warm for ages 3 to 12. */
export const strings = defineStrings('sticker-scenes', {
  title: { text: 'Sticker scenes' },
  instruction: { text: 'Pick a sticker, then drag it or tap to move it.' },
  instructionYoung: { text: 'Tap a sticker to add it. Move it around your picture.' },

  // Top bar
  library: { text: 'My scenes' },
  newScene: { text: 'New' },
  stickers: { text: 'Stickers' },
  backgrounds: { text: 'Background' },
  paintIt: { text: 'Paint it' },

  // Backgrounds
  'bg-meadow': { text: 'Meadow' },
  'bg-pond': { text: 'Pond' },
  'bg-picture': { text: 'My painting' },
  noGalleryPictures: { text: 'Paint a picture in the paint studio first.' },

  // Sticker actions
  copySticker: { text: 'Copy' },
  turnSticker: { text: 'Turn' },
  biggerSticker: { text: 'Bigger' },
  smallerSticker: { text: 'Smaller' },
  bringToFront: { text: 'Bring to front' },
  removeSticker: { text: 'Take away' },
  stickerLimitReached: { text: 'That is all the stickers for this picture.' },
  stickerHint: { text: 'Tap a sticker to pick it up, then tap where it goes.' },

  // Library & trash
  noScenes: { text: 'No scenes yet. Pick a sticker to start one.' },
  openScene: { text: 'Open this scene' },
  copyScene: { text: 'Make a copy' },
  deleteScene: { text: 'Put in the trash' },
  sceneGone: { text: 'It is in the trash.' },
  bringBack: { text: 'Bring it back' },
  loadFailed: { text: 'This scene could not be opened right now. Try again.' },
  saveFailed: { text: 'This scene could not be saved yet. It is still here. Please get a grown-up.' },
  actionFailed: { text: 'That did not work. Try again.' },
  paintItFailed: { text: 'That could not open in the paint studio right now. Try again.' },
});
