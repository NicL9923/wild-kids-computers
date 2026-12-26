import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('files-and-folders', {
  title: { text: 'Files and folders' },
  goal: {
    text: 'Opens folders, moves a file into the folder where it belongs, and makes and names a new folder.',
    silent: 'parent',
  },
  instruction: { text: 'Put a file in its folder, then make a new folder.' },
  goHome: { text: 'First go back home. Click Home.' },
  goHomeTouch: { text: 'First go back home. Tap Home.' },
  movePicture: { text: 'Put the picture in the Pictures folder. Click its dots, then click the folder.' },
  moveTune: { text: 'Put the tune in the Music folder. Click its dots, then click the folder.' },
  moveNote: { text: 'Put the note in the Notes folder. Click its dots, then click the folder.' },
  movePictureTouch: { text: 'Put the picture in the Pictures folder. Tap its dots, then tap the folder.' },
  moveTuneTouch: { text: 'Put the tune in the Music folder. Tap its dots, then tap the folder.' },
  moveNoteTouch: { text: 'Put the note in the Notes folder. Tap its dots, then tap the folder.' },
  dragPicture: { text: 'Drag the picture onto the Pictures folder.' },
  dragTune: { text: 'Drag the tune onto the Music folder.' },
  dragNote: { text: 'Drag the note onto the Notes folder.' },
  openPictures: { text: 'Now open the Pictures folder to see it there.' },
  openMusic: { text: 'Now open the Music folder to see it there.' },
  openNotes: { text: 'Now open the Notes folder to see it there.' },
  newFolder: { text: 'Make a new folder here. Click New folder.' },
  newFolderTouch: { text: 'Make a new folder here. Tap New folder.' },
  nameFolder: { text: 'Type a name for the new folder, then press Enter.' },
});
