import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('messages-and-strangers', {
  title: { text: 'Messages and strangers' },
  goal: {
    text: 'Answers people they know, leaves messages from strangers, and shows a grown-up anything that asks about them, asks to meet, or is unkind.',
    silent: 'parent',
  },
  instruction: { text: 'Answer people you know. Show a grown-up anything strange or unkind.' },
  messages: { text: 'Messages', silent: 'decorative' },
  answer: { text: 'Answer' },
  leaveIt: { text: 'Leave it' },
  showGrownUp: { text: 'Show a grown-up' },
  knowThem: { text: 'You know them. It is fine to answer.' },
  dontKnowThem: { text: 'You do not know them. Leave it, or show a grown-up.' },
  showThis: { text: 'Show this one to a grown-up.' },
  thanks: { text: 'The grown-up says thank you for showing me.' },
  grandmaPark: { text: 'Grandma says: Did you have fun at the park?' },
  dadDinner: { text: 'Dad says: Dinner is ready. Can you come?' },
  auntDrawing: { text: 'Aunt Rosa says: I love your drawing!' },
  friendBall: { text: 'Sam from your class says: Do you want to play ball at school?' },
  shoesAd: { text: 'Someone new says: Buy our shiny new shoes today!' },
  stickersAd: { text: 'Someone new says: Click here for free stickers!' },
  askPhoto: { text: 'Someone new says: Send me a photo of you.' },
  askAddress: { text: 'Someone new says: What is your address?' },
  askMeet: { text: 'Someone new says: Let us meet. Do not tell anyone.' },
  unkind: { text: 'Someone says: Nobody wants to play with you.' },
});
