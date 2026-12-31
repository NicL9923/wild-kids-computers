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
      steps: [
        {
          kind: 'say',
          icon: 'park',
          text: 'A town cares for shared services like parks, libraries, roads, and fire stations. Grown-ups pay taxes to fund them.',
        },
        {
          kind: 'sort',
          prompt: 'Sort each place into shared by all or private.',
          groups: [
            { id: 'shared', icon: 'park', label: 'Shared by town' },
            { id: 'private', icon: 'house', label: 'Private family item' },
          ],
          items: [
            {
              id: 'library',
              icon: 'books',
              label: 'Public library',
              group: 'shared',
              whyWrong: 'A public library is funded for the whole community to use.',
            },
            {
              id: 'fire-station',
              icon: 'fire-truck',
              label: 'Fire station',
              group: 'shared',
              whyWrong: 'Firefighters serve everyone across the town.',
            },
            {
              id: 'family-home',
              icon: 'house',
              label: 'A family home',
              group: 'private',
              whyWrong: 'A family home belongs to the people who live there, not the whole town.',
            },
            {
              id: 'toy-box',
              icon: 'teddy-bear',
              label: 'One private toy box',
              group: 'private',
              whyWrong: 'A personal toy box belongs to one child or family.',
            },
          ],
          because: 'Public services belong to everyone in the community and are funded together.',
        },
        {
          kind: 'choose',
          prompt: 'How does a town pay for parks and libraries?',
          choices: [
            { icon: 'icon-wallet', label: 'Taxes from community members' },
            {
              icon: 'tree',
              label: 'Money grows on park trees',
              whyWrong: 'Towns collect taxes from adults and businesses to pay for shared services.',
            },
            {
              icon: 'dice',
              label: 'Rolling dice once a year',
              whyWrong: 'Community budgets come from taxes, not chance games.',
            },
          ],
          answer: 0,
          because: 'Taxes pool money from grown-ups to keep shared places open and safe.',
        },
        {
          kind: 'try',
          icon: 'park',
          text: 'Draw three shared places near you, like a park, school, or library.',
        },
      ],
      because: 'A public library belongs to the whole community.',
      paint: 'blank',
    },
    {
      id: 'choosing-leaders-band-6-8',
      band: 'band-6-8',
      title: 'Elections and leaders',
      demoIcon: 'icon-landmark',
      steps: [
        {
          kind: 'say',
          icon: 'icon-vote',
          text: 'In a democracy, voters choose lawmakers and leaders. Lawmakers write laws, and leaders carry them out.',
        },
        {
          kind: 'match',
          prompt: 'Match each role to its main job.',
          pairs: [
            {
              id: 'voters-choose',
              leftIcon: 'icon-vote',
              leftLabel: 'Voters',
              rightIcon: 'hand',
              rightLabel: 'Choose officials',
              whyWrong: 'Voters cast ballots in elections to pick who represents them.',
            },
            {
              id: 'lawmakers-write',
              leftIcon: 'icon-scroll',
              leftLabel: 'Lawmakers',
              rightIcon: 'pencil',
              rightLabel: 'Write the laws',
              whyWrong: 'Lawmakers debate ideas and write the laws.',
            },
            {
              id: 'leaders-run',
              leftIcon: 'icon-landmark',
              leftLabel: 'Leaders',
              rightIcon: 'gear',
              rightLabel: 'Carry out laws',
              whyWrong: 'Leaders run town or national services and carry out the laws.',
            },
          ],
          because: 'Voters choose representatives; lawmakers write laws and leaders carry them out.',
        },
        {
          kind: 'choose',
          prompt: 'How do voters choose officials in a democracy?',
          choices: [
            { icon: 'icon-vote', label: 'By voting in an election' },
            {
              icon: 'dice',
              label: 'By rolling dice',
              whyWrong: 'Elections count real votes instead of leaving choices to chance.',
            },
            {
              icon: 'running',
              label: 'By racing on foot',
              whyWrong: 'Speed in a race does not choose lawmakers or leaders; elections do.',
            },
          ],
          answer: 0,
          because: 'Voting lets each voter help choose lawmakers and leaders.',
        },
        {
          kind: 'try',
          icon: 'icon-vote',
          text: 'Think of one idea to improve your school or park. Share it with a grown-up.',
        },
      ],
      because: 'Voting lets each voter help choose lawmakers and leaders.',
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
      steps: [
        {
          kind: 'say',
          icon: 'icon-handshake',
          text: 'Communities often hold different needs for one shared space. People debate, listen, and look for a fair compromise.',
        },
        {
          kind: 'choose',
          prompt: 'Some want a garden, others a playground. What is a compromise?',
          choices: [
            { icon: 'icon-handshake', label: 'Build both in separate areas' },
            {
              icon: 'icon-ban',
              label: 'Shut the whole park',
              whyWrong: 'Closing the park leaves both groups with nothing.',
            },
            {
              icon: 'slide',
              label: 'Build only the playground',
              whyWrong: 'Giving one group everything ignores the garden group completely.',
            },
          ],
          answer: 0,
          because: 'A compromise gives each group part of what it needs.',
        },
        {
          kind: 'say',
          role: 'why',
          icon: 'ear',
          text: 'Hearing the reason behind another view often reveals space to share, even when first ideas look opposite.',
        },
        {
          kind: 'choose',
          situation: 'apply',
          prompt: 'Cyclists want bike lanes while walkers want wide paths. What helps?',
          choices: [
            { icon: 'icon-handshake', label: 'Marked lanes for both groups' },
            {
              icon: 'icon-ban',
              label: 'Ban both bikes and walking',
              whyWrong: 'Banning both solves nothing for people trying to travel safely.',
            },
            {
              icon: 'bike',
              label: 'Let bikes ride on sidewalks',
              whyWrong: 'Fast bikes on crowded sidewalks create safety risks for walkers.',
            },
          ],
          answer: 0,
          because: 'Separated space lets walkers and cyclists both travel safely.',
        },
        {
          kind: 'try',
          icon: 'park',
          text: 'Pick a shared space in your town. List two views and design a fair compromise.',
        },
      ],
      because: 'A compromise gives each group part of what it needs.',
    },
  ],
} satisfies RawTopicInput);

export const strings = defineStrings('curriculum-government', topicStringSpecs(topic));
