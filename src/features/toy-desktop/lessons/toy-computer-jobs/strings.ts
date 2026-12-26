import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('toy-computer-jobs', {
  title: { text: 'Jobs on the toy computer' },
  goal: {
    text: 'Chooses the right toy app and steps to finish a job by any route.',
    silent: 'parent',
  },
  instruction: { text: 'Finish the job on this toy computer.' },
  // Job instructions.
  add14And27: { text: 'Add up 14 and 27, and put the answer in a note called Total.' },
  add18And25: { text: 'Add up 18 and 25, and put the answer in a note called Total.' },
  add16And29: { text: 'Add up 16 and 29, and put the answer in a note called Total.' },
  findFrogSong: { text: 'Find the frog song and play it.' },
  folderForPaintings: { text: 'Make a folder for your paintings and move one in.' },
  myPictureGo68: { text: 'You painted a picture. Find it on this computer, open it, and give it a new name.' },
  myPictureGo912: {
    text: 'You painted a picture. Open it, give it a new name, and put it in a new folder.',
  },
  saveAnimalList: { text: 'Write fox and owl in a note and save it as Animals.' },
  copyNoteToNote: { text: 'Copy the word inside the Clue note into the Answer note.' },
  restoreMissingPic: { text: 'A sunflower picture is in the trash. Bring it back and open it.' },
  trashOldNote: { text: 'Put the Old note in the trash, and open the New note.' },
  quietAndPond: { text: 'Turn the sound off, and change the background to Pond.' },
  writeAndPlay: { text: 'Open the Music box, add a note, and press Play.' },
  multiply6And7: { text: 'Find what 6 times 7 is, add it to the Seeds note, and save.' },
  multiply8And4: { text: 'Find what 8 times 4 is, add it to the Seeds note, and save.' },
  multiply9And3: { text: 'Find what 9 times 3 is, add it to the Seeds note, and save.' },
  moveAndRenameBoat: { text: 'Find the Boat picture, move it into Pictures, and rename it Harbor.' },
  // Gentle hints shown only if stuck.
  hintAddToNote: { text: 'Open Calculator to add them, then open Notepad and use Save as to name it Total.' },
  hintFindFrogSong: { text: 'Open Files, look in Music or search for frog, open Frog song, and press Play.' },
  hintFolderForPaintings: { text: 'Open Files, make a New folder, then move a picture into it.' },
  hintMyPictureGo: { text: 'Open Files and look in Paintings for My painting. Open it, then rename it.' },
  hintSaveAnimalList: { text: 'Open Notepad, type fox and owl, then save it with the name Animals.' },
  hintCopyNoteToNote: { text: 'Open Clue, copy the word lantern, then paste it into Answer and save.' },
  hintRestoreMissingPic: { text: 'Open the Trash, pick Sunflower, press Restore, then open it.' },
  hintTrashOldNote: { text: 'Open Files, delete Old note, then open New note.' },
  hintQuietAndPond: { text: 'Tap the sound button to mute it, then open Settings and choose Pond.' },
  hintWriteAndPlay: { text: 'Open Music box, tap any square to add a note, then press Play.' },
  hintMultiplyToScores: {
    text: 'Open Calculator to multiply, then open Seeds in Notepad, type the answer, and save.',
  },
  hintMoveAndRenameBoat: { text: 'Open Files, move Boat into Pictures, pick it, and rename it Harbor.' },
});
