import { defineStrings } from '../../../core/strings/defineStrings.ts';

/** Spoken and shown text for Moving pictures. Kept short and warm for ages 3 to 12. */
export const strings = defineStrings('moving-pictures', {
  title: { text: 'Moving pictures' },
  instruction: { text: 'Paint a picture, add the next one, then press Play.' },
  instructionReduced: { text: 'Paint a picture, add the next one, then step through them.' },

  // Top bar
  library: { text: 'My moving pictures' },
  newMovie: { text: 'New' },
  fromGallery: { text: 'From my pictures' },

  // Playback and speed
  play: { text: 'Play' },
  stop: { text: 'Stop' },
  previousPicture: { text: 'Last picture' },
  nextPictureStep: { text: 'Next picture' },
  stepHint: { text: 'Step through one picture at a time.' },
  speed: { text: 'Speed' },
  'speed-slow': { text: 'Slow' },
  'speed-medium': { text: 'Steady' },
  'speed-fast': { text: 'Quick' },

  // Frame strip and actions
  framesLabel: { text: 'Picture order' },
  addBlank: { text: 'Add blank picture' },
  copyFrame: { text: 'Copy this picture' },
  removeFrame: { text: 'Take this picture away' },
  moveLeft: { text: 'Move left' },
  moveRight: { text: 'Move right' },
  showLast: { text: 'Show last picture' },
  frameNumber: { text: 'Picture', silent: 'decorative' },
  frameLimitReached: { text: 'That is all the pictures for this one.' },

  // Library & trash
  noMovies: { text: 'No moving pictures yet. Paint one and press Play.' },
  openMovie: { text: 'Open this moving picture' },
  copyMovie: { text: 'Make a copy' },
  deleteMovie: { text: 'Put in the trash' },
  movieGone: { text: 'It is in the trash.' },
  bringBack: { text: 'Bring it back' },
  loadFailed: { text: 'Your moving pictures could not be opened right now. Try again.' },
  saveFailed: { text: 'This moving picture could not be saved yet. It is still here. Please get a grown-up.' },
  actionFailed: { text: 'That did not work. Try again.' },

  // Gallery import
  pickGalleryTitle: { text: 'Pick pictures to play in a row' },
  pickGalleryHint: { text: 'Tap the pictures in the order you want.' },
  noGalleryPictures: { text: 'Paint some pictures in the paint studio first.' },
  makeFromPicked: { text: 'Make moving picture' },
  pickMoreFailed: { text: 'One of those pictures could not be read.' },
});
