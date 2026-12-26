import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('open-and-close', {
  title: { text: 'Open and close', speech: '/ˈOpən ænd klˈOz/' },
  goal: { text: 'Opens an app with one click and closes its window with the close button.', silent: 'parent' },
  instruction: { text: 'Open an app, then close its window.' },
  openNotepad: { text: 'Click the notepad to open it.' },
  openPictureViewer: { text: 'Click the picture to open it.' },
  openFileExplorer: { text: 'Click the Files folder to open it.' },
  openMusicBox: { text: 'Click the music box to open it.' },
  openCalculator: { text: 'Click the calculator to open it.' },
  close: { text: 'Now close the window. Click the X.' },
  openNotepadTouch: { text: 'Tap the notepad to open it.' },
  openPictureViewerTouch: { text: 'Tap the picture to open it.' },
  openFileExplorerTouch: { text: 'Tap the Files folder to open it.' },
  openMusicBoxTouch: { text: 'Tap the music box to open it.' },
  openCalculatorTouch: { text: 'Tap the calculator to open it.' },
  closeTouch: { text: 'Now close the window. Tap the X.' },
});
