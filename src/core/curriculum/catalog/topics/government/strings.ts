import { defineStrings } from '../../../../strings/defineStrings.ts';
import { topicStringSpecs } from '../../buildTopic.ts';
import { topicSchema, type RawTopicInput } from '../../schema.ts';

// IDs belong to saved progress. Keep them stable when editing a lesson or changing its order.
export const topic = topicSchema.parse({
  id: 'government',
  title: 'Government',
  icon: 'icon-landmark',
  lessons: [
    {
      id: 'shared-rules-band-3-5',
      band: 'band-3-5',
      title: 'Rules keep us safe',
      demoIcon: 'traffic-light',
      demo: 'Rules guide us. A traffic light uses colors to tell cars what to do.',
      question: 'Why do cars stop at a red light?',
      choices: [
        ['walking', 'So people can cross safely'],
        ['car', 'To rest their wheels'],
        ['flower', 'To look pretty'],
      ],
      answer: 0,
      because: "Red tells cars to stop. Hold a grown-up's hand and look too.",
      practice: "Hold a grown-up's hand. Look both ways together before you cross a street.",
    },
    {
      id: 'voting-together-band-3-5',
      band: 'band-3-5',
      title: 'Voting together',
      demoIcon: 'book',
      demo: 'We want one story. Everyone votes quietly so we can count each person.',
      question: 'How does each person vote?',
      choices: [
        ['icon-eye-off', 'By hiding'],
        ['hand', 'By raising a hand'],
        ['speaker', 'By shouting'],
      ],
      answer: 1,
      because: 'Each raised hand is one vote to count.',
      practice: 'Vote on two snacks with your family. Count the hands.',
    },
    {
      id: 'community-services-band-6-8',
      band: 'band-6-8',
      title: 'Places we all share',
      demoIcon: 'park',
      demo: 'A town cares for shared places, like parks and libraries. Grown-ups pay taxes to help.',
      question: 'Which place is there for everyone to share?',
      choices: [
        ['books', 'A public library'],
        ['teddy-bear', 'One private toy box'],
        ['house', 'A family home'],
      ],
      answer: 0,
      because: 'A public library belongs to the whole community.',
      practice: 'Draw three shared places near you, like a park or library.',
      paint: 'blank',
    },
    {
      id: 'choosing-leaders-band-6-8',
      band: 'band-6-8',
      title: 'Elections and leaders',
      demoIcon: 'icon-landmark',
      demo: 'In a democracy, people vote to choose leaders. Leaders listen and help make laws.',
      question: 'How do people choose leaders in a democracy?',
      choices: [
        ['dice', 'By rolling dice'],
        ['icon-vote', 'By voting in an election'],
        ['running', 'By winning a race'],
      ],
      answer: 1,
      because: 'Voting lets each person help decide who leads.',
      practice: 'Think of one idea to help your school. Tell a grown-up.',
    },
    {
      id: 'branches-of-government-band-9-12',
      band: 'band-9-12',
      title: 'Branches of government',
      demoIcon: 'icon-landmark',
      steps: [
        {
          kind: 'say',
          icon: 'icon-landmark',
          text: 'Many governments split power into three branches: lawmakers, leaders, and courts.',
        },
        {
          kind: 'match',
          prompt: 'Match each branch to its job.',
          pairs: [
            {
              id: 'lawmakers',
              leftIcon: 'icon-scroll',
              leftLabel: 'Lawmakers',
              rightIcon: 'pencil',
              rightLabel: 'Write laws',
              whyWrong: 'Lawmakers write the rules for the community.',
            },
            {
              id: 'leaders',
              leftIcon: 'icon-landmark',
              leftLabel: 'Leaders',
              rightIcon: 'gear',
              rightLabel: 'Carry out laws',
              whyWrong: 'Leaders run services and carry out the laws.',
            },
            {
              id: 'courts',
              leftIcon: 'icon-scale',
              leftLabel: 'Courts',
              rightIcon: 'magnifying-glass',
              rightLabel: 'Judge disputes',
              whyWrong: 'Courts hear disputes and decide what a law means.',
            },
          ],
          because: 'Each branch handles a different part of how laws work.',
        },
        {
          kind: 'say',
          role: 'why',
          icon: 'icon-scale',
          text: 'Sharing power stops one person or group from making and judging every rule alone.',
        },
        {
          kind: 'choose',
          situation: 'apply',
          prompt: 'Two neighbors disagree about what a town rule means. Who decides?',
          choices: [
            { icon: 'icon-scale', label: 'The courts' },
            {
              icon: 'icon-scroll',
              label: 'The lawmakers',
              whyWrong: 'Lawmakers write new rules, but courts settle disputes over what they mean.',
            },
            {
              icon: 'police-officer',
              label: 'The police',
              whyWrong: 'Police help keep people safe, while courts judge what a law means.',
            },
          ],
          answer: 0,
          because: 'Courts hear disputes and decide what the law means.',
        },
        {
          kind: 'try',
          icon: 'icon-landmark',
          text: 'Draw three columns for lawmakers, leaders and courts. Give each one job.',
        },
      ],
      because: 'Courts hear disputes and decide what the law means.',
      paint: 'columns',
    },
    {
      id: 'debate-and-compromise-band-9-12',
      band: 'band-9-12',
      title: 'Politics and compromise',
      demoIcon: 'park',
      demo: 'People often disagree about what to do. They talk, listen and look for a compromise.',
      question: 'Some want a garden, others a playground. What is a compromise?',
      choices: [
        ['icon-ban', 'Shut the whole park'],
        ['icon-handshake', 'Build both in separate areas'],
        ['slide', 'Build only the playground'],
      ],
      answer: 1,
      because: 'A compromise gives each group part of what it needs.',
      practice: 'Pick a shared space. List two views. Design a fair compromise.',
    },
  ],
} satisfies RawTopicInput);

export const strings = defineStrings('curriculum-government', topicStringSpecs(topic));
