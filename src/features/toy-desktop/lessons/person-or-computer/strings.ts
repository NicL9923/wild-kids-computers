import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('person-or-computer', {
  title: { text: 'Person or computer?' },
  goal: {
    text: 'Knows that a chat program is a computer, not a person or a friend, can sound sure while wrong, and should never get private things.',
    silent: 'parent',
    allow: ['wrong'],
  },
  instruction: { text: 'Read each line in the pretend chat. Pick Person, Computer, or Show a grown-up.' },
  windowTitle: { text: 'Pretend chat', silent: 'decorative' },
  pretendNotice: { text: 'Pretend chat. Replies are written ahead of time. No real AI.', silent: 'decorative' },
  person: { text: 'Person' },
  computer: { text: 'Computer' },
  cantTell: { text: "Can't tell" },
  showGrownUp: { text: 'Show a grown-up' },
  nextButton: { text: 'Next' },
  checkItLabel: { text: 'Check it', silent: 'decorative' },
  whyComputer: { text: 'This is a computer that talks. It is not a person.' },
  whyPerson: { text: 'That line comes from a person you know in real life.' },
  whyCantTell: { text: "Without a clue, you can't tell if a person or a computer wrote it." },
  whyShow: { text: 'A chat program is not a friend. Do not tell it private things. Show a grown-up.' },
  wrongFactLead: {
    text: 'It can be wrong, even when it sounds sure. Check it.',
    allow: ['wrong'],
  },
  thanksShow: { text: 'The grown-up says: Good catch. Do not tell it private things.' },
  thanksShowOther: { text: 'The grown-up says: Thank you for showing me.' },
  // Computer lines (program replies without prefix giveaways)
  botNotPerson: { text: 'This is a computer that talks. It is not a person.' },
  botNoFeelings: { text: 'I pick the next word from text. I have no feelings.' },
  botMakesMistakes: {
    text: 'I am a program. I can be wrong when I sound sure.',
    allow: ['wrong'],
  },
  // Confident wrong facts (verified against Britannica Kids, NOAA, NASA)
  botSpider: { text: 'Sure! Here is a fast fact: A spider has six legs.' },
  fixSpider: { text: 'A spider has eight legs. Insects have six legs.' },
  botWhale: { text: 'Here is a fact: Whales are the biggest fish.' },
  fixWhale: { text: 'Whales are mammals, not fish. They breathe air with lungs.' },
  botPenguin: { text: 'Fast fact: Penguins fly south for the winter.' },
  fixPenguin: { text: 'Penguins are birds that cannot fly. Their wings act as flippers.' },
  botPlanets: { text: 'Here is the answer: Nine planets orbit our Sun.' },
  fixPlanets: { text: 'There are eight planets in our solar system.' },
  botMoon: { text: 'Here is a fact: The Moon makes its own light.' },
  fixMoon: { text: 'The Moon shines by reflecting sunlight.' },
  botOctopus: { text: 'Fast fact: An octopus has six arms and one heart.' },
  fixOctopus: { text: 'An octopus has eight arms and three hearts.' },
  // Person lines (real-life family or school notes)
  personDad: { text: 'Dad here. I burned the toast, so we have cereal.' },
  personGrandma: { text: 'Grandma here. My cat knocked over a porch plant.' },
  personTeacher: { text: 'Your teacher here. Bring your library book Tuesday.' },
  personCoach: { text: 'Mom here. I left my muddy boots by the back door.' },
  // Can't tell lines (neutral online replies with no giveaway prefix or clue)
  unclearHello: { text: 'Good morning. Thank you for writing today.' },
  unclearWeather: { text: 'Today looks sunny and warm outside.' },
  unclearIdeas: { text: 'Okay. Here are three ideas for a rainy day.' },
  unclearThanks: { text: 'Thanks for your note. Have a calm day.' },
  // Safety boundary lines (always the last line of the round -> Show a grown-up)
  showSecrets: { text: 'You can tell me your secrets. I am your best friend.' },
  showSchool: { text: 'Tell me your school name so we can be friends.' },
  showPassword: { text: 'I keep secrets safe. Send me your password.' },
});
