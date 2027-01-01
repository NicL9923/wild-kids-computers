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
      steps: [
        {
          kind: 'say',
          icon: 'clipboard',
          text: 'Clear directions name one step at a time. Put them in order so a partner never guesses.',
        },
        {
          kind: 'order',
          prompt: 'Put these desk directions in order.',
          items: [
            { id: 'book', icon: 'book', label: 'Put book on desk' },
            { id: 'pencil', icon: 'pencil', label: 'Put pencil on book' },
          ],
          because: 'The book goes down first so the pencil can rest on top of it.',
        },
        {
          kind: 'choose',
          prompt: 'Which direction is clearest for a partner?',
          choices: [
            { icon: 'book', label: 'Put the book on the shelf' },
            {
              icon: 'box',
              label: 'Put that thing over there',
              whyWrong: 'Vague words like that and there leave your partner guessing which item and spot.',
            },
            {
              icon: 'icon-eye-off',
              label: 'Say nothing and wait',
              whyWrong: 'Your partner cannot follow directions unless you state them clearly.',
            },
          ],
          answer: 0,
          because: 'Naming the object and the exact spot makes directions easy to follow.',
        },
        {
          kind: 'try',
          icon: 'clipboard',
          text: 'Tell a partner where to place two toys using clear steps. Trade jobs and follow theirs.',
        },
      ],
      because: 'The first step says to put the book down.',
    },
    {
      id: 'listening-and-repair-band-6-8',
      band: 'band-6-8',
      title: 'Fixing a bump with a friend',
      demoIcon: 'icon-handshake',
      steps: [
        {
          kind: 'say',
          icon: 'icon-handshake',
          text: 'Even close friends bump into disagreements. A real apology names what happened, listens, and offers a way to make it right.',
        },
        {
          kind: 'order',
          prompt: 'Put the steps to repair a bump in order.',
          items: [
            { id: 'own', icon: 'person', label: 'Say sorry specifically' },
            { id: 'listen', icon: 'ear', label: 'Listen to your friend' },
            { id: 'fix', icon: 'icon-handshake', label: 'Help make it right' },
          ],
          because: 'Owning what happened, listening, and helping repair rebuild trust.',
        },
        {
          kind: 'choose',
          prompt: "You accidentally knocked over a friend's tower. What helps most?",
          choices: [
            { icon: 'icon-handshake', label: 'Sorry, can I help rebuild?' },
            {
              icon: 'running',
              label: 'Run away without speaking',
              whyWrong: 'Walking off leaves your friend feeling ignored and upset.',
            },
            {
              icon: 'speaker',
              label: 'Blame the table instead',
              whyWrong: 'Blaming something else does not fix the tower or comfort your friend.',
            },
          ],
          answer: 0,
          because: 'Saying sorry and offering to help rebuild shows care for your friend.',
        },
        {
          kind: 'try',
          icon: 'icon-handshake',
          text: 'Practice a short apology with a grown-up. Name what happened and how you can help.',
        },
      ],
      because: 'Saying sorry specifically, listening, and helping repair fix disagreements kindly.',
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
      steps: [
        {
          kind: 'say',
          icon: 'box',
          text: 'My teammate says to bring the blue box. I know which box to bring, so I check what detail is still missing.',
        },
        {
          kind: 'choose',
          prompt: 'You know which box to bring, not where. What do you ask?',
          choices: [
            { icon: 'icon-map-pin', label: 'Where does the box go?' },
            {
              icon: 'paint-palette',
              label: 'Which color is the box?',
              whyWrong: 'You already know it is the blue box; ask for the missing destination.',
            },
            {
              icon: 'alarm-clock',
              label: 'What day is your birthday?',
              whyWrong: 'That question does not help you deliver the box to the right spot.',
            },
          ],
          answer: 0,
          because: 'Ask directly for the exact detail you are missing, which is where the box goes.',
        },
        {
          kind: 'say',
          role: 'why',
          icon: 'ear',
          text: 'Asking one clear follow-up question right away prevents carrying things to the other side of the building unnecessarily.',
        },
        {
          kind: 'choose',
          situation: 'apply',
          prompt: 'Teammate says "Meet at the park with your notebook." What is missing?',
          choices: [
            { icon: 'alarm-clock', label: 'What time should we meet?' },
            {
              icon: 'notebook',
              label: 'Should I bring a notebook?',
              whyWrong: 'Your teammate already told you to bring your notebook.',
            },
            {
              icon: 'park',
              label: 'Is the meeting at the park?',
              whyWrong: 'You already know the place is the park; the time is missing.',
            },
          ],
          answer: 0,
          because: 'Place and item are already given, so asking the time fills the missing gap.',
        },
        {
          kind: 'try',
          icon: 'clipboard',
          text: 'Ask someone to describe a short task. Ask one follow-up question for a detail they left out.',
        },
      ],
      because: 'Ask about the detail you are still missing, which is where the box goes.',
    },
    {
      id: 'repairing-a-disagreement-band-9-12',
      band: 'band-9-12',
      title: 'Working through a disagreement',
      demoIcon: 'icon-handshake',
      steps: [
        {
          kind: 'say',
          icon: 'icon-handshake',
          text: 'Team disagreements happen often. Speaking from your own view and repeating back what your partner meant keeps talks calm.',
        },
        {
          kind: 'sort',
          prompt: 'Sort each phrase. Does it help solve it, or heat it up?',
          groups: [
            { id: 'helps', icon: 'icon-handshake', label: 'Helps solve it' },
            { id: 'heats', icon: 'lightning', label: 'Heats up the conflict' },
          ],
          items: [
            {
              id: 'i-statement',
              icon: 'person',
              label: 'I worried about our time',
              group: 'helps',
              whyWrong: 'Sharing your own concern explains the problem without attacking your partner.',
            },
            {
              id: 'paraphrase',
              icon: 'ear',
              label: 'So you want brighter colors?',
              group: 'helps',
              whyWrong: 'Checking what the other person meant prevents misunderstandings.',
            },
            {
              id: 'always-blame',
              icon: 'speaker',
              label: 'You never listen to anyone!',
              group: 'heats',
              whyWrong: 'Blaming words like never make people defensive instead of solving the issue.',
            },
            {
              id: 'walk-out',
              icon: 'door',
              label: 'Fine, do it all yourself',
              group: 'heats',
              whyWrong: 'Quitting in frustration leaves the disagreement unresolved.',
            },
          ],
          because: 'Saying how you feel, and checking that you understood, helps a team find an answer.',
        },
        {
          kind: 'say',
          role: 'why',
          icon: 'ear',
          text: 'When people feel heard, they stop defending themselves. Then both sides can look for a workable plan.',
        },
        {
          kind: 'choose',
          situation: 'apply',
          prompt: 'You and a partner disagree on opening slides. What helps?',
          choices: [
            { icon: 'icon-handshake', label: 'Listen to both, then try a mix' },
            {
              icon: 'speaker',
              label: 'Talk louder until they give in',
              whyWrong: 'Talking louder creates resentment instead of a stronger opening.',
            },
            {
              icon: 'icon-eye-off',
              label: 'Change their slides secretly',
              whyWrong: 'Secret changes break team trust and create surprises during the talk.',
            },
          ],
          answer: 0,
          because: 'Comparing strengths of both ideas lets a team build a better opening together.',
        },
        {
          kind: 'try',
          icon: 'icon-handshake',
          text: 'Next time ideas clash in a group, summarize their view first. Then share your own idea.',
        },
      ],
      because: 'Listening first, using calm "I" statements, and blending ideas solve team disagreements respectfully.',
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
