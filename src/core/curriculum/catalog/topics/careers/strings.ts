import { defineStrings } from '../../../../strings/defineStrings.ts';
import { topicStringSpecs } from '../../buildTopic.ts';
import { topicSchema, type RawTopicInput } from '../../schema.ts';

// IDs belong to saved progress. Keep them stable when editing a lesson or changing its order.
export const topic = topicSchema.parse({
  id: 'careers',
  title: 'Careers',
  icon: 'cook',
  lessons: [
    {
      id: 'animal-helper-band-3-5',
      band: 'band-3-5',
      title: 'Helping animals',
      demoIcon: 'dog',
      demo: 'An animal helper cares for a dog. They give water, food and a leash.',
      question: 'The dog is hungry. What helps?',
      choices: [
        ['dog-food-bowl', 'Dog food'],
        ['water-drop', 'Water'],
        ['dog-leash', 'A leash'],
      ],
      answer: 0,
      because: 'Food helps a hungry dog. Water helps a thirsty dog.',
      practice: 'Show a grown-up how you would care for a toy dog.',
    },
    {
      id: 'animal-care-band-6-8',
      band: 'band-6-8',
      title: 'Animal doctors',
      demoIcon: 'cat',
      demo: 'A vet is an animal doctor. A baker makes bread. A farmer grows crops.',
      question: 'Who checks a sick cat?',
      choices: [
        ['cook', 'A baker'],
        ['icon-stethoscope', 'A vet'],
        ['farmer', 'A farmer'],
      ],
      answer: 1,
      because: 'A vet is a doctor who takes care of animals.',
      practice: 'Set up a pretend clinic with toy animals. Ask a partner what they noticed about a patient.',
    },
    {
      id: 'farm-vet-band-9-12',
      band: 'band-9-12',
      title: 'Large animal vets',
      demoIcon: 'icon-stethoscope',
      demo: 'A large animal vet visits barns to treat big farm animals. A regular vet sees small house pets.',
      question: 'Which animal needs a large animal vet?',
      choices: [
        ['horse', 'A horse'],
        ['hamster', 'A hamster'],
        ['cat', 'A house cat'],
      ],
      answer: 0,
      because: 'Large animal vets care for big farm animals, such as horses.',
      practice: 'Draw a path from helping animals to becoming a vet to caring for horses. Name a skill for each job.',
      paint: 'blank',
    },
    {
      id: 'helping-hands-band-3-5',
      band: 'band-3-5',
      title: 'Who makes bread?',
      demoIcon: 'bread',
      demo: 'A baker mixes dough and bakes it into bread. A farmer grows food.',
      question: 'Who bakes bread?',
      choices: [
        ['cook', 'A baker'],
        ['farmer', 'A farmer'],
        ['doctor', 'A doctor'],
      ],
      answer: 0,
      because: 'A baker makes dough and bakes bread.',
      practice: 'Pretend to be a baker. Show someone how you mix dough.',
    },
    {
      id: 'bakery-team-band-6-8',
      band: 'band-6-8',
      title: 'A bakery team',
      demoIcon: 'bread',
      demo: 'An apprentice learns from a skilled baker. Today they practice shaping rolls together.',
      question: 'Who is learning the job?',
      choices: [
        ['icon-raised-hand', 'The apprentice'],
        ['icon-shopping-bag', 'The customer'],
        ['cook', 'The skilled baker'],
      ],
      answer: 0,
      because: 'An apprentice is someone who is learning a job.',
      practice: 'Teach someone to shape pretend dough. Trade jobs and learn a new shape.',
    },
    {
      id: 'career-ladder-band-9-12',
      band: 'band-9-12',
      title: 'A career ladder',
      demoIcon: 'cook',
      demo: 'An apprentice can become a baker, then a head baker. Leading the bakery means planning work for a team.',
      question: 'Which task helps the team divide the work?',
      choices: [
        ['bread', 'Shaping a loaf'],
        ['clipboard', 'Assigning jobs'],
        ['soap', 'Washing a pan'],
      ],
      answer: 1,
      because: 'Assigning jobs gives each person a share of the work.',
      practice: 'Pick a job. Sketch a path from learning it to teaching others. Name a skill for each step.',
      paint: 'blank',
    },
  ],
} satisfies RawTopicInput);

export const strings = defineStrings('curriculum-careers', topicStringSpecs(topic));
