import { defineStrings } from '../../../core/strings/defineStrings.ts';

/** Spoken and shown text for Make a book. Kept short and warm for ages 3 to 12. */
export const strings = defineStrings('make-a-book', {
  title: { text: 'Make a book' },
  instruction: { text: 'Pick a painting for each page, write your words, then turn the pages.' },
  instructionYoung: { text: 'Pick a painting for each page, then turn the pages.' },

  // Top bar
  library: { text: 'My books' },
  newBook: { text: 'New' },
  readBook: { text: 'Read' },
  editBook: { text: 'Edit' },
  printBook: { text: 'Print book' },

  // Cover & writing
  coverPage: { text: 'Cover' },
  bookTitleLabel: { text: 'Book title' },
  bookTitlePlaceholder: { text: 'My story', silent: 'decorative' },
  authorLabel: { text: 'By' },
  authorPlaceholder: { text: 'Your name', silent: 'decorative' },
  pageWordsLabel: { text: 'Words for this page' },
  pageWordsPlaceholder: { text: 'Write what happens here.', silent: 'decorative' },
  fullTextToggle: { text: 'Full page of words' },
  pictureAndTextToggle: { text: 'Picture and words' },

  // Optional story planning prompts (ages 6-12+)
  storyPromptToggle: { text: 'Story idea' },
  storyPromptNext: { text: 'Another idea' },
  storyPromptHide: { text: 'Hide idea' },
  storyPromptWho: { text: 'Who is in your story on this page?' },
  storyPromptWhere: { text: 'Where does this part happen?' },
  storyPromptProblem: { text: 'What happened or changed here?' },
  storyPromptNextStep: { text: 'What did they try next?' },
  storyPromptEnding: { text: 'How did the story end?' },

  // Pictures
  pickPicture: { text: 'Pick a painting' },
  changePicture: { text: 'Change painting' },
  removePicture: { text: 'Clear painting' },
  noGalleryPictures: { text: 'Paint a picture in the paint studio first.' },

  // Page controls
  previousPage: { text: 'Turn back' },
  nextPage: { text: 'Turn page' },
  addPage: { text: 'Add page' },
  copyPage: { text: 'Copy page' },
  removePage: { text: 'Take this page away' },
  pagesLabel: { text: 'Pages' },
  pageNumber: { text: 'Page', silent: 'decorative' },
  pageLimitReached: { text: 'That is all the pages for this book.' },

  // Library & trash
  noBooks: { text: 'No books yet. Pick a painting to start one.' },
  openBook: { text: 'Open this book' },
  copyBook: { text: 'Make a copy' },
  deleteBook: { text: 'Put in the trash' },
  bookGone: { text: 'It is in the trash.' },
  bringBack: { text: 'Bring it back' },
  loadFailed: { text: 'This book could not be opened right now. Try again.' },
  saveFailed: { text: 'This book could not be saved yet. It is still here. Please get a grown-up.' },
  actionFailed: { text: 'That did not work. Try again.' },
  printFailed: { text: 'This book could not be printed right now. Please get a grown-up.' },
  printed: { text: 'Sent your book to the printer.' },
});
