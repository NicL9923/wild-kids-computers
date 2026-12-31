import { defineStrings } from '../../../../strings/defineStrings.ts';
import { topicStringSpecs } from '../../buildTopic.ts';
import { topicSchema, type RawTopicInput } from '../../schema.ts';

// IDs belong to saved progress. Keep them stable when editing a lesson or changing its order.
export const topic = topicSchema.parse({
  id: 'soft-skills',
  title: 'Working together',
  icon: 'icon-handshake',
  lessons: [
    {
      id: 'take-turns-band-3-5',
      band: 'band-3-5',
      title: 'Take turns',
      demoIcon: 'crayon',
      demo: 'Fern and Bear share a green crayon. Fern draws a leaf. Then Fern passes the crayon to Bear.',
      question: 'Whose turn is next?',
      choices: [
        ['bear', 'Bear'],
        ['fox', 'Fern'],
        ['owl', 'Owl'],
      ],
      answer: 0,
      because: 'Fern passed the crayon to Bear.',
      practice: 'Draw with a friend. Take turns adding one line each.',
      paint: 'blank',
    },
    {
      id: 'directions-band-6-8',
      band: 'band-6-8',
      title: 'Clear directions',
      demoIcon: 'clipboard',
      demo: 'I give two steps in order. First put the book on the desk. Then put the pencil on the book.',
      question: 'What goes on the desk first?',
      choices: [
        ['book', 'The book'],
        ['pencil', 'The pencil'],
        ['chair', 'The chair'],
      ],
      answer: 0,
      because: 'The first step says to put the book down.',
      practice: 'Tell a partner where to put two toys. Swap jobs and follow their directions.',
    },
    {
      id: 'kind-message-band-6-8',
      band: 'band-6-8',
      title: 'A message with kind words',
      demoIcon: 'envelope',
      demo: 'Messages have no voice or face. Kind words tell a friend what you noticed and liked.',
      question: 'A friend sent a cat drawing. What reply helps?',
      choices: [
        ['note', 'Nice cat whiskers!'],
        ['page', 'Whatever'],
        ['clipboard', 'Draw something else instead'],
      ],
      answer: 0,
      because: 'Specific kind words let your friend know you looked closely.',
      practice: 'Send a pretend note with a grown-up. Tell someone one thing you liked about their work.',
    },
    {
      id: 'ask-questions-band-9-12',
      band: 'band-9-12',
      title: 'Ask for details',
      demoIcon: 'box',
      demo: 'My teammate says to bring the box. I see two boxes, so I ask which color they need.',
      question: 'You know the color, not the place. What do you ask?',
      choices: [
        ['icon-map-pin', 'Where should we meet?'],
        ['paint-palette', 'Which color?'],
        ['alarm-clock', 'What day is it?'],
      ],
      answer: 0,
      because: 'Ask about the detail you are still missing, which is the place.',
      practice: 'Ask someone to describe a project. Ask a follow-up question about one missing detail.',
    },
    {
      id: 'kind-message-band-9-12',
      band: 'band-9-12',
      title: 'A message with kind words',
      demoIcon: 'envelope',
      demo: 'Online readers cannot see your smile. Clear, helpful replies name one good part and one kind tip.',
      question: 'A friend asks about their sketch. Which reply helps most?',
      choices: [
        ['notebook', 'Great sky. Brighter grass?'],
        ['pencil', 'Looks unfinished to me honestly'],
        ['books', 'Fine I guess'],
      ],
      answer: 0,
      because: 'Helpful notes say what worked and give one gentle idea.',
      practice: 'Practice writing one helpful reply to a drawing on paper. Read it aloud to check the tone.',
    },
  ],
} satisfies RawTopicInput);

export const strings = defineStrings('curriculum-soft-skills', topicStringSpecs(topic));
