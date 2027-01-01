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
      steps: [
        {
          kind: 'show',
          text: 'Different workers learn different skills. Vets treat animals, bakers bake bread, and farmers grow crops.',
          visuals: [
            { icon: 'icon-stethoscope', label: 'Vet' },
            { icon: 'cook', label: 'Baker' },
            { icon: 'farmer', label: 'Farmer' },
          ],
        },
        {
          kind: 'match',
          prompt: 'Match each job to what that worker does.',
          pairs: [
            {
              id: 'vet-cat',
              leftIcon: 'icon-stethoscope',
              leftLabel: 'Vet',
              rightIcon: 'cat',
              rightLabel: 'Checks sick animals',
              whyWrong: 'A veterinarian is a doctor trained to care for animal health.',
            },
            {
              id: 'baker-bread',
              leftIcon: 'cook',
              leftLabel: 'Baker',
              rightIcon: 'bread',
              rightLabel: 'Bakes loaves',
              whyWrong: 'A baker mixes dough and bakes bread and pastries.',
            },
            {
              id: 'farmer-crops',
              leftIcon: 'farmer',
              leftLabel: 'Farmer',
              rightIcon: 'corn',
              rightLabel: 'Grows crops',
              whyWrong: 'A farmer tends soil and grows food crops.',
            },
          ],
          because: 'Each career uses specialized knowledge and daily tools.',
        },
        {
          kind: 'choose',
          prompt: 'Who checks a sick cat?',
          choices: [
            { icon: 'icon-stethoscope', label: 'A vet' },
            {
              icon: 'cook',
              label: 'A baker',
              whyWrong: 'A baker makes food, while a vet is trained to treat sick animals.',
            },
            {
              icon: 'farmer',
              label: 'A farmer',
              whyWrong: 'Farmers grow food and raise livestock, while a vet diagnoses illnesses.',
            },
          ],
          answer: 0,
          because: 'A vet is a doctor who takes care of animals.',
        },
        {
          kind: 'try',
          icon: 'icon-stethoscope',
          text: 'Set up a pretend clinic with toy animals. Ask a partner what clues they notice about a patient.',
        },
      ],
      because: 'A vet is a doctor who takes care of animals.',
    },
    {
      id: 'farm-vet-band-9-12',
      band: 'band-9-12',
      title: 'Large animal vets',
      demoIcon: 'icon-stethoscope',
      steps: [
        {
          kind: 'show',
          text: 'Vets specialize. Small animal vets work in clinics with pets, while large animal vets travel to barns for farm animals.',
          visuals: [
            { icon: 'cat', label: 'Small animal clinic' },
            { icon: 'horse', label: 'Large animal barn' },
          ],
        },
        {
          kind: 'sort',
          prompt: 'Sort each animal into small-pet clinic or large-animal visit.',
          groups: [
            { id: 'small', icon: 'house', label: 'Small-pet clinic' },
            { id: 'large', icon: 'truck', label: 'Barn visit' },
          ],
          items: [
            {
              id: 'horse',
              icon: 'horse',
              label: 'Horse',
              group: 'large',
              whyWrong: 'Horses are large farm animals treated at stables by large animal vets.',
            },
            {
              id: 'cow',
              icon: 'cow',
              label: 'Dairy cow',
              group: 'large',
              whyWrong: 'Cows live on farms and need a large animal vet who travels to the barn.',
            },
            {
              id: 'hamster',
              icon: 'hamster',
              label: 'Pet hamster',
              group: 'small',
              whyWrong: 'Small pets like hamsters visit a regular pet clinic.',
            },
            {
              id: 'cat',
              icon: 'cat',
              label: 'House cat',
              group: 'small',
              whyWrong: 'House cats are cared for by small animal clinic vets.',
            },
          ],
          because: 'Different specialties match the size, tools, and setting of the work.',
        },
        {
          kind: 'say',
          role: 'why',
          icon: 'truck',
          text: 'Moving a sick horse into a clinic is hard. Large animal vets bring portable gear to the farm.',
        },
        {
          kind: 'choose',
          situation: 'apply',
          prompt: 'A ranch horse develops a limp in its pasture. Who visits?',
          choices: [
            { icon: 'icon-stethoscope', label: 'A large animal vet' },
            {
              icon: 'hamster',
              label: 'A small-pet groomer',
              whyWrong: 'Groomers bathe and brush pets, while large animal vets treat farm injuries.',
            },
            {
              icon: 'cook',
              label: 'A neighborhood baker',
              whyWrong: 'Treating a limp takes veterinary training, not baking skills.',
            },
          ],
          answer: 0,
          because: 'Large animal vets travel to farms to examine and treat horses and livestock.',
        },
        {
          kind: 'try',
          icon: 'icon-stethoscope',
          text: 'Sketch a path from animal helper to vet to large animal vet. Name one skill at each step.',
        },
      ],
      because: 'Large animal vets care for big farm animals, such as horses.',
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
      steps: [
        {
          kind: 'say',
          icon: 'cook',
          text: 'An apprentice learns a trade by working beside a skilled mentor. Together they shape rolls and check ovens.',
        },
        {
          kind: 'match',
          prompt: 'Match each person in the bakery to their role.',
          pairs: [
            {
              id: 'apprentice-learn',
              leftIcon: 'icon-raised-hand',
              leftLabel: 'Apprentice',
              rightIcon: 'book',
              rightLabel: 'Learns by practicing',
              whyWrong: 'An apprentice practices tasks alongside an experienced worker.',
            },
            {
              id: 'baker-teach',
              leftIcon: 'cook',
              leftLabel: 'Skilled baker',
              rightIcon: 'bread',
              rightLabel: 'Guides and bakes',
              whyWrong: 'The skilled baker leads the baking and teaches the apprentice.',
            },
            {
              id: 'customer-buy',
              leftIcon: 'icon-shopping-bag',
              leftLabel: 'Customer',
              rightIcon: 'icon-wallet',
              rightLabel: 'Buys fresh bread',
              whyWrong: 'Customers visit the bakery to buy bread, not train on the job.',
            },
          ],
          because: 'Apprenticeships pair learners with experienced mentors doing real work.',
        },
        {
          kind: 'choose',
          prompt: 'Who is learning the job from a mentor?',
          choices: [
            { icon: 'icon-raised-hand', label: 'The apprentice' },
            {
              icon: 'icon-shopping-bag',
              label: 'The customer',
              whyWrong: 'A customer buys bread rather than training to become a baker.',
            },
            {
              icon: 'cook',
              label: 'The head baker',
              whyWrong: 'The head baker already mastered the trade and teaches others.',
            },
          ],
          answer: 0,
          because: 'An apprentice is someone who is learning a skilled trade on the job.',
        },
        {
          kind: 'try',
          icon: 'bread',
          text: 'Teach someone how to shape pretend dough. Trade roles and learn a new shape from them.',
        },
      ],
      because: 'An apprentice is someone who is learning a job.',
    },
    {
      id: 'career-ladder-band-9-12',
      band: 'band-9-12',
      title: 'A career ladder',
      demoIcon: 'cook',
      steps: [
        {
          kind: 'say',
          icon: 'cook',
          text: 'Careers grow step by step. An apprentice learns basics, a baker works solo, and a head baker leads.',
        },
        {
          kind: 'order',
          prompt: 'Order these bakery roles from beginner to team leader.',
          items: [
            { id: 'apprentice', icon: 'icon-raised-hand', label: 'Apprentice' },
            { id: 'baker', icon: 'bread', label: 'Independent baker' },
            { id: 'head-baker', icon: 'clipboard', label: 'Head baker' },
          ],
          because: 'Workers build foundational skills first before managing schedules and mentoring others.',
        },
        {
          kind: 'say',
          role: 'why',
          icon: 'clipboard',
          text: 'Leading a team adds planning, training, and dividing tasks cleanly so everyone knows what to finish and when.',
        },
        {
          kind: 'choose',
          situation: 'apply',
          prompt: 'Which task helps a head baker divide morning work across four bakers?',
          choices: [
            { icon: 'clipboard', label: 'Assigning clear jobs' },
            {
              icon: 'bread',
              label: 'Shaping every loaf alone',
              whyWrong: 'Doing every loaf alone leaves the rest of the team without clear direction.',
            },
            {
              icon: 'soap',
              label: 'Hiding the recipes',
              whyWrong: 'Teams work well when plans and recipes are shared clearly.',
            },
          ],
          answer: 0,
          because: 'Assigning jobs gives each teammate a clear share of the work.',
        },
        {
          kind: 'try',
          icon: 'clipboard',
          text: 'Pick a job that interests you. Sketch three steps from learning it to teaching others.',
        },
      ],
      because: 'Assigning jobs gives each person a share of the work.',
      paint: 'blank',
    },
    {
      id: 'workplace-communication-band-13-17',
      band: 'band-13-17',
      title: 'Communicating at work',
      demoIcon: 'envelope',
      steps: [
        {
          kind: 'say',
          icon: 'envelope',
          text: 'Clear, timely messages make you reliable in any workplace. That holds in cafes, shops, offices, or workshops.',
        },
        {
          kind: 'sort',
          prompt: 'Sort each work message into clear and professional or unhelpful.',
          groups: [
            { id: 'pro', icon: 'envelope', label: 'Clear and professional' },
            { id: 'weak', icon: 'icon-ban', label: 'Unclear or unhelpful' },
          ],
          items: [
            {
              id: 'early-notice',
              icon: 'alarm-clock',
              label: 'Bus delayed, arriving at 3:15',
              group: 'pro',
              whyWrong: 'Giving early notice with a realistic arrival time helps your manager adjust.',
            },
            {
              id: 'ask-early',
              icon: 'clipboard',
              label: 'Quick check on step two?',
              group: 'pro',
              whyWrong: 'Asking a specific question early prevents wasted work later.',
            },
            {
              id: 'no-show',
              icon: 'icon-eye-off',
              label: 'Stay silent when running late',
              group: 'weak',
              whyWrong: 'Disappearing without notice leaves coworkers guessing whether you are coming.',
            },
            {
              id: 'vague-text',
              icon: 'phone',
              label: 'Might be late, not sure',
              group: 'weak',
              whyWrong: 'Share a time or next step so coworkers can plan. You never owe private health details.',
            },
          ],
          because: 'Specific times, polite tone, and early updates build trust with coworkers and managers.',
        },
        {
          kind: 'say',
          role: 'why',
          icon: 'ear',
          text: 'Supervisors prefer hearing about a delay or question early. That leaves time to solve it without surprises.',
        },
        {
          kind: 'choose',
          situation: 'apply',
          prompt: 'You wake up sick before a pretend shift. What next?',
          choices: [
            { icon: 'telephone', label: 'Call manager promptly as trained' },
            {
              icon: 'bed',
              label: 'Go back to sleep without calling',
              whyWrong: 'Not calling leaves the team short-handed with no chance to find coverage.',
            },
            {
              icon: 'envelope',
              label: 'Message a coworker days later',
              whyWrong: 'Follow the workplace call-out process right away so your supervisor knows.',
            },
          ],
          answer: 0,
          because: 'Contacting your supervisor promptly through the workplace procedure shows professionalism.',
        },
        {
          kind: 'try',
          icon: 'notebook',
          text: 'Draft a two-sentence practice note asking a supervisor to clarify a task deadline.',
        },
      ],
      because: 'Early notice, specific questions, and polite clarity make you a dependable teammate.',
    },
    {
      id: 'learning-on-the-job-band-13-17',
      band: 'band-13-17',
      title: 'Growing skills on the job',
      demoIcon: 'notebook',
      steps: [
        {
          kind: 'say',
          icon: 'notebook',
          text: 'Nobody starts a first job knowing every routine. Taking notes, observing closely, and tracking what you learn speed up confidence.',
        },
        {
          kind: 'match',
          prompt: 'Match each early-job habit to why it pays off.',
          pairs: [
            {
              id: 'take-notes',
              leftIcon: 'pencil',
              leftLabel: 'Write down steps',
              rightIcon: 'notebook',
              rightLabel: 'Fewer repeated questions',
              whyWrong: 'Jotting down closing checklists or codes helps you remember them next shift.',
            },
            {
              id: 'ask-feedback',
              leftIcon: 'ear',
              leftLabel: 'Ask for feedback',
              rightIcon: 'trend-up',
              rightLabel: 'Spot improvements early',
              whyWrong: 'Checking in early lets you refine habits before they settle in.',
            },
            {
              id: 'log-projects',
              leftIcon: 'clipboard',
              leftLabel: 'Keep a skills log',
              rightIcon: 'book',
              rightLabel: 'Ready for future roles',
              whyWrong: 'Recording tools and projects makes future applications concrete and accurate.',
            },
          ],
          because: 'Active learning turns everyday shifts into transferable skills you carry forward.',
        },
        {
          kind: 'say',
          role: 'why',
          icon: 'icon-handshake',
          text: 'Experienced coworkers respect learners who listen, write things down, and verify before guessing on unfamiliar equipment.',
        },
        {
          kind: 'choose',
          situation: 'apply',
          prompt: 'A trainer shows a five-step closing routine. What helps remember it?',
          choices: [
            { icon: 'notebook', label: 'Write brief steps, repeat back' },
            {
              icon: 'icon-eye-off',
              label: 'Nod and hope you remember',
              whyWrong: 'Five new steps are easy to mix up later without brief written notes.',
            },
            {
              icon: 'running',
              label: 'Skip asking about unclear steps',
              whyWrong: 'Clarifying while the trainer is right there prevents errors at closing time.',
            },
          ],
          answer: 0,
          because: 'Taking brief notes and summarizing steps back confirms you understood the routine.',
        },
        {
          kind: 'try',
          icon: 'notebook',
          text: 'Start a personal skills notebook. List three skills you already use and two you want to learn.',
        },
      ],
      because: 'Taking notes, welcoming feedback, and logging skills help you grow in any job.',
    },
    {
      id: 'workplace-rights-and-safety-band-13-17',
      band: 'band-13-17',
      title: 'Safety and fairness at work',
      demoIcon: 'stop-sign',
      steps: [
        {
          kind: 'say',
          icon: 'stop-sign',
          text: 'Young workers have safety protections and rules on hours, pay, and equipment. Exact labor laws vary by place; check official labor agencies.',
        },
        {
          kind: 'sort',
          prompt: 'Sort each workplace practice into safe and fair or speak up.',
          groups: [
            { id: 'safe', icon: 'thumbs-up', label: 'Safe and fair' },
            { id: 'flag', icon: 'stop-sign', label: 'Red flag: speak up' },
          ],
          items: [
            {
              id: 'trained-first',
              icon: 'book',
              label: 'Training before using machines',
              group: 'safe',
              whyWrong: 'Good employers train workers before assigning any new machine or chemical.',
            },
            {
              id: 'track-hours',
              icon: 'clipboard',
              label: 'Keeping your own hours log',
              group: 'safe',
              whyWrong: 'Tracking your shifts lets you confirm your pay matches the hours worked.',
            },
            {
              id: 'off-clock',
              icon: 'alarm-clock',
              label: 'Working unpaid off the clock',
              group: 'flag',
              whyWrong: 'Required work time should be recorded and paid under local labor rules.',
            },
            {
              id: 'no-gear',
              icon: 'wrench',
              label: 'Using sharp gear without training',
              group: 'flag',
              whyWrong: 'Never operate hazardous equipment without proper training and age-appropriate permission.',
            },
          ],
          because: 'Safe workplaces provide training, protective gear, and accurate records of hours worked.',
        },
        {
          kind: 'say',
          role: 'why',
          icon: 'icon-scale',
          text: 'This lesson shares general principles, not legal advice. Official labor departments publish exact youth hour limits and banned tasks where you live.',
        },
        {
          kind: 'choose',
          situation: 'apply',
          prompt: 'A lead asks you to run an unfamiliar slicer. What next?',
          choices: [
            { icon: 'stop-sign', label: 'Say no, check age rules' },
            {
              icon: 'wrench',
              label: 'Guess how the switches work',
              whyWrong: 'Guessing with powered blades risks severe injury. Training and age rules come first.',
            },
            {
              icon: 'icon-eye-off',
              label: 'Use it quietly without guard',
              whyWrong: 'Never bypass safety guards or run equipment you are not trained or permitted to use.',
            },
          ],
          answer: 0,
          because: 'Some machines are off limits under 18, even with training. In the United States, slicers are one.',
        },
        {
          kind: 'try',
          icon: 'book',
          text: 'Look up your local labor agency youth guide with a parent or caregiver before starting a real job.',
        },
      ],
      because:
        'Expect proper safety training, track your hours, and verify local youth work rules with official agencies.',
    },
  ],
} satisfies RawTopicInput);

export const strings = defineStrings('curriculum-careers', topicStringSpecs(topic));
