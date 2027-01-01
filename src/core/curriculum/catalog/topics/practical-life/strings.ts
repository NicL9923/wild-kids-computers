import { defineStrings } from '../../../../strings/defineStrings.ts';
import { topicStringSpecs } from '../../buildTopic.ts';
import { topicSchema, type RawTopicInput } from '../../schema.ts';

// IDs belong to saved progress. Keep them stable when editing a lesson or changing its order.
export const topic = topicSchema.parse({
  id: 'practical-life',
  title: 'Practical life',
  icon: 'bowl',
  lessons: [
    {
      id: 'wipe-spill-band-3-5',
      band: 'band-3-5',
      title: 'A little spill',
      demoIcon: 'water-drop',
      demo: 'Water spilled on my table. I soak it up with a cloth.',
      question: 'What soaks up water?',
      choices: [
        ['spoon', 'A spoon'],
        ['sponge', 'A sponge'],
        ['balloon', 'A balloon'],
      ],
      answer: 1,
      because: 'A sponge has little holes that soak up water.',
      practice: 'With a grown-up, wipe a few drops of water off the table.',
    },
    {
      id: 'laptop-care-band-3-5',
      band: 'band-3-5',
      title: 'Take care of a laptop',
      demoIcon: 'laptop',
      demo: 'I wash my hands first. I keep my drink on another table. I close the lid gently.',
      doIt: {
        kind: 'place',
        prompt: 'Put each thing on the right table.',
        items: [
          {
            id: 'laptop',
            icon: 'laptop',
            label: 'Laptop',
            fits: ['laptop-table'],
          },
          {
            id: 'cup',
            icon: 'cup-picnic',
            label: 'Drink',
            fits: ['snack-table'],
          },
          {
            id: 'apple',
            icon: 'apple',
            label: 'Snack',
            fits: ['snack-table'],
          },
        ],
        targets: [
          {
            id: 'laptop-table',
            icon: 'desk-laptop',
            label: 'Laptop table',
            capacity: 1,
          },
          {
            id: 'snack-table',
            icon: 'table-snack',
            label: 'Snack table',
            capacity: 2,
          },
        ],
      },
      because: 'Drinks can spill. Keep them on another table.',
      practice: 'With a grown-up, pick a safe spot for drinks. Keep them away.',
    },
    {
      id: 'stove-safety-band-6-8',
      band: 'band-6-8',
      title: 'Room to cook',
      demoIcon: 'icon-cooking-pot',
      steps: [
        {
          kind: 'say',
          icon: 'icon-cooking-pot',
          text: 'Hot stoves and pans can splash or burn. Keep a kid-free zone of one meter, about three feet, around a hot stove.',
        },
        {
          kind: 'sort',
          prompt: 'Sort each job into table or stove.',
          groups: [
            { id: 'table', icon: 'bowl', label: 'Safe table job' },
            { id: 'stove', icon: 'fire', label: 'Grown-up at stove' },
          ],
          items: [
            {
              id: 'mix-salad',
              icon: 'salad',
              label: 'Tossing a salad',
              group: 'table',
              whyWrong: 'Mixing salad at the table is safe and away from heat.',
            },
            {
              id: 'rinse-fruit',
              icon: 'strawberry',
              label: 'Rinsing berries',
              group: 'table',
              whyWrong: 'Rinsing cool fruit in a bowl keeps you away from hot burners.',
            },
            {
              id: 'boil-pot',
              icon: 'icon-cooking-pot',
              label: 'Lifting a boiling pot',
              group: 'stove',
              whyWrong: 'Boiling pots are heavy and can scald. Only grown-ups handle them.',
            },
            {
              id: 'hot-pan',
              icon: 'fire',
              label: 'Flipping food in hot oil',
              group: 'stove',
              whyWrong: 'Hot oil splatters easily. Stay one meter away while grown-ups cook.',
            },
          ],
          because: 'Preparing cool ingredients at a table lets you help safely away from heat.',
        },
        {
          kind: 'choose',
          prompt: 'Where should you mix a salad while soup boils?',
          choices: [
            { icon: 'chair', label: 'At the table' },
            {
              icon: 'icon-cooking-pot',
              label: 'Right beside the hot pan',
              whyWrong: 'Stay at least one meter, about three feet, from hot pans and burners.',
            },
            {
              icon: 'fire',
              label: 'Reaching over the stove',
              whyWrong: 'Reaching over burners risks burns from steam and flames.',
            },
          ],
          answer: 0,
          because: 'The table is clear of steam, splatters, and hot pans.',
        },
        {
          kind: 'try',
          icon: 'bowl',
          text: 'With the stove off, find your one-meter safe zone and helper table with a grown-up.',
        },
      ],
      because: 'The table is far from the heat and hot pans.',
    },
    {
      id: 'packing-for-the-day-band-6-8',
      band: 'band-6-8',
      title: 'Pack before you leave',
      demoIcon: 'backpack',
      steps: [
        {
          kind: 'say',
          icon: 'backpack',
          text: 'Pack your backpack the night before. That keeps mornings calm and helps you bring everything.',
        },
        {
          kind: 'order',
          prompt: 'Put getting ready for a rainy school day in order.',
          items: [
            { id: 'check', icon: 'cloud', label: 'Check the weather' },
            { id: 'pack', icon: 'backpack', label: 'Pack bag and umbrella' },
            { id: 'door', icon: 'door', label: 'Set bag by door' },
          ],
          because: 'Checking weather first tells you what to pack before setting your bag ready.',
        },
        {
          kind: 'choose',
          prompt: 'Cold rain is forecast. What belongs in your gear?',
          choices: [
            { icon: 'umbrella', label: 'Raincoat and umbrella' },
            {
              icon: 'swimsuit',
              label: 'Only a swimsuit',
              whyWrong: 'Cold rain calls for dry, warm layers, not swim gear.',
            },
            {
              icon: 'sunglasses',
              label: 'Only beach flip-flops',
              whyWrong: 'Wet cold feet need closed shoes or rain boots, not flip-flops.',
            },
          ],
          answer: 0,
          because: 'Matching your packed gear to the forecast keeps you dry and comfortable.',
        },
        {
          kind: 'try',
          icon: 'backpack',
          text: "Tonight, check tomorrow's weather with a grown-up and set out your shoes and bag.",
        },
      ],
      because: 'Checking the weather and packing ahead makes mornings calmer.',
    },
    {
      id: 'laptop-care-band-6-8',
      band: 'band-6-8',
      title: 'Take care of a laptop',
      demoIcon: 'laptop',
      demo: 'Use clean hands, a flat desk, and close the lid gently. Liquids can spill inside and break a laptop.',
      question: 'Your friend offers you juice at the laptop. What helps?',
      choices: [
        ['table-snack', 'Put drinks far away'],
        ['chair', 'Balance on the desk edge'],
        ['keyboard', 'Put drinks on the keys'],
      ],
      answer: 0,
      because: 'Spills can damage the inside of a laptop.',
      practice: 'With a grown-up, check your laptop spot for drinks and cords before you play.',
    },
    {
      id: 'double-recipe-band-9-12',
      band: 'band-9-12',
      title: 'Double a recipe',
      demoIcon: 'bowl',
      steps: [
        {
          kind: 'say',
          icon: 'bowl',
          text: 'For one snack bowl I mix two scoops of yogurt with half a scoop of berries. For two bowls I double every ingredient.',
        },
        {
          kind: 'choose',
          prompt: 'How many scoops of berries go in two bowls?',
          choices: [
            { icon: 'digit-1', label: 'One scoop of berries' },
            {
              icon: 'digit-2',
              label: 'Two scoops of berries',
              whyWrong: 'Two halves equal one whole scoop, not two whole scoops.',
            },
            {
              icon: 'digit-4',
              label: 'Four scoops of berries',
              whyWrong: 'Four scoops is for yogurt doubled, not half a scoop of berries doubled.',
            },
          ],
          answer: 0,
          because: 'Half a scoop plus half a scoop makes one full scoop.',
        },
        {
          kind: 'say',
          role: 'why',
          icon: 'spoon',
          text: 'If you double one ingredient and forget another, the taste or texture turns off balance. Scaling every line keeps the ratio right.',
        },
        {
          kind: 'choose',
          situation: 'apply',
          prompt: 'One batch uses 3 scoops of oats and 1 scoop of raisins. What do 3 batches need?',
          choices: [
            { icon: 'bowl', label: 'Nine oats, three raisins' },
            {
              icon: 'digit-4',
              label: 'Four oats, one raisin',
              whyWrong: 'Multiply every ingredient by three: three times three is nine, and one times three is three.',
            },
            {
              icon: 'digit-6',
              label: 'Six oats, three raisins',
              whyWrong: 'Three times three oats equals nine handfuls, not six.',
            },
          ],
          answer: 0,
          because: 'Multiplying both ingredients by three keeps the exact same mix ratio.',
        },
        {
          kind: 'try',
          icon: 'bowl',
          text: 'With a grown-up, pick a no-cook snack recipe and double every ingredient together.',
        },
      ],
      because: 'Half a scoop and half a scoop make one scoop.',
    },
    {
      id: 'checking-a-plan-band-9-12',
      band: 'band-9-12',
      title: 'Check a plan before you start',
      demoIcon: 'clipboard',
      steps: [
        {
          kind: 'say',
          icon: 'clipboard',
          text: 'Read every step before starting a build or recipe. Gather every tool first so you stay unstuck.',
        },
        {
          kind: 'order',
          prompt: 'Put project preparation steps in order.',
          items: [
            { id: 'read', icon: 'book', label: 'Read all steps first' },
            { id: 'gather', icon: 'toolbox', label: 'Gather tools and parts' },
            { id: 'clear', icon: 'broom', label: 'Clear a workspace' },
            { id: 'start', icon: 'hammer', label: 'Begin step one' },
          ],
          because: 'Reading ahead and laying out supplies prevents surprises mid-project.',
        },
        {
          kind: 'say',
          role: 'why',
          icon: 'toolbox',
          text: 'Discovering a missing ingredient or tool halfway through stops work, wastes materials, or forces rushed shortcuts.',
        },
        {
          kind: 'choose',
          situation: 'apply',
          prompt: 'Lanterns need glue, scissors, and string. What comes before cutting?',
          choices: [
            { icon: 'clipboard', label: 'Confirm all supplies are ready' },
            {
              icon: 'scissors',
              label: 'Cut first, search for glue later',
              whyWrong: 'Checking for glue and string first ensures you can actually finish.',
            },
            {
              icon: 'trash-can',
              label: 'Throw out the instructions',
              whyWrong: 'Keep the instructions nearby to verify measurements and fold order.',
            },
          ],
          answer: 0,
          because: 'Checking supplies before starting saves time and keeps work smooth.',
        },
        {
          kind: 'try',
          icon: 'clipboard',
          text: 'Before your next craft or homework task, set out every supply you need before beginning.',
        },
      ],
      because: 'Reading ahead and gathering supplies first prevents getting stuck midway.',
    },
    {
      id: 'managing-time-and-deadlines-band-13-17',
      band: 'band-13-17',
      title: 'Planning a busy week',
      demoIcon: 'calendar',
      steps: [
        {
          kind: 'say',
          icon: 'calendar',
          text: 'Large assignments, shift schedules, and sports overlap fast. Working backward from each deadline with buffer time prevents last-minute crunches.',
        },
        {
          kind: 'order',
          prompt: 'Order the steps for planning a two-week research paper.',
          items: [
            { id: 'deadline', icon: 'calendar', label: 'Mark final deadline' },
            { id: 'milestones', icon: 'clipboard', label: 'Set draft milestones' },
            { id: 'buffer', icon: 'alarm-clock', label: 'Leave two buffer days' },
            { id: 'review', icon: 'pencil', label: 'Edit before turning in' },
          ],
          because: 'Working backward with built-in buffer absorbs unexpected delays cleanly.',
        },
        {
          kind: 'say',
          role: 'why',
          icon: 'alarm-clock',
          text: 'People routinely underestimate how long complex tasks take. Building a two-day buffer handles printer glitches, illness, or extra edits calmly.',
        },
        {
          kind: 'choose',
          situation: 'apply',
          prompt: 'Your report is due Friday, and you work Wednesday night. When should you finish the draft?',
          choices: [
            { icon: 'calendar', label: 'Tuesday, leaving Thursday to edit' },
            {
              icon: 'alarm-clock',
              label: 'Friday morning before class',
              whyWrong: 'Writing right before class leaves zero time if data or files go sideways.',
            },
            {
              icon: 'bed',
              label: 'Late Wednesday after work',
              whyWrong: 'Drafting tired after a shift cuts sleep and leaves little buffer.',
            },
          ],
          answer: 0,
          because: 'Finishing the draft Tuesday works around your shift and leaves Thursday for calm revision.',
        },
        {
          kind: 'try',
          icon: 'calendar',
          text: "Map next week's plans on a calendar. Mark one buffer slot before your biggest deadline.",
        },
      ],
      because: 'Working backward from deadlines with real buffer time keeps busy weeks manageable.',
    },
    {
      id: 'handling-appointments-and-records-band-13-17',
      band: 'band-13-17',
      title: 'Keeping important records',
      demoIcon: 'folder',
      steps: [
        {
          kind: 'say',
          icon: 'folder',
          text: 'Applications, jobs, and clinics require accurate dates. Keeping key records organized saves hours of scrambling.',
        },
        {
          kind: 'sort',
          prompt: 'Sort each item into keep safely at home or safe to discard.',
          groups: [
            { id: 'keep', icon: 'folder', label: 'Keep in safe folder' },
            { id: 'toss', icon: 'trash-can', label: 'Okay to recycle' },
          ],
          items: [
            {
              id: 'vaccine-record',
              icon: 'icon-stethoscope',
              label: 'Immunization record',
              group: 'keep',
              whyWrong: 'Schools, sports, and jobs often ask for immunization dates years later.',
            },
            {
              id: 'work-cert',
              icon: 'clipboard',
              label: 'Training certificate',
              group: 'keep',
              whyWrong: 'Certificates prove skills like CPR or food handling for future employers.',
            },
            {
              id: 'store-flyer',
              icon: 'page',
              label: 'Expired grocery flyer',
              group: 'toss',
              whyWrong: 'Old weekly ads hold no long-term value and just clutter files.',
            },
            {
              id: 'blank-wrapper',
              icon: 'box',
              label: 'Empty shipping box',
              group: 'toss',
              whyWrong: 'Once an item works and return windows pass, recycle extra packaging.',
            },
          ],
          because: 'Storing vital records in one labeled spot makes future applications and visits smooth.',
        },
        {
          kind: 'say',
          role: 'why',
          icon: 'lock',
          text: 'Identity cards and official records are hard to replace and can expose personal data if lost. Keep them locked or filed securely.',
        },
        {
          kind: 'choose',
          situation: 'apply',
          prompt: 'Before a doctor or advisor appointment, what makes the visit most productive?',
          choices: [
            { icon: 'notebook', label: 'Bring ID and written questions' },
            {
              icon: 'icon-eye-off',
              label: 'Arrive late without notes',
              whyWrong: 'Arriving late shortens your visit, and unwritten questions are easy to forget.',
            },
            {
              icon: 'trash-can',
              label: 'Toss forms before reading',
              whyWrong: 'Appointment forms carry arrival times and prep instructions you need.',
            },
          ],
          answer: 0,
          because: 'Arriving slightly early with required documents and written questions uses appointment time well.',
        },
        {
          kind: 'try',
          icon: 'folder',
          text: 'Ask a parent where family school and health records stay. Learn how your household organizes them.',
        },
      ],
      because: 'Keeping important records in one safe folder and preparing notes make adult logistics smoother.',
    },
    {
      id: 'everyday-consumer-choices-band-13-17',
      band: 'band-13-17',
      title: 'Reading terms and warranties',
      demoIcon: 'magnifying-glass',
      steps: [
        {
          kind: 'say',
          icon: 'magnifying-glass',
          text: 'Before clicking accept on a free trial or buying gear, check return windows, auto-renewal dates, and warranty coverage. Consumer laws vary by place.',
        },
        {
          kind: 'match',
          prompt: 'Match each shopping term to what to check.',
          pairs: [
            {
              id: 'free-trial',
              leftIcon: 'calendar',
              leftLabel: 'Free trial offer',
              rightIcon: 'alarm-clock',
              rightLabel: 'Auto-renew date and cancel steps',
              whyWrong: 'Many trials charge automatically unless you cancel before the deadline.',
            },
            {
              id: 'return-policy',
              leftIcon: 'icon-shopping-bag',
              leftLabel: 'Return policy',
              rightIcon: 'page',
              rightLabel: 'Time limit and restocking fees',
              whyWrong: 'Check whether returns give cash back or store credit and how many days you have.',
            },
            {
              id: 'warranty',
              leftIcon: 'wrench',
              leftLabel: 'Product warranty',
              rightIcon: 'clipboard',
              rightLabel: 'Defects covered versus drops',
              whyWrong: 'Standard warranties usually cover factory defects, not accidental drops or water.',
            },
          ],
          because: 'Reading key terms upfront avoids surprise charges and disappointment later.',
        },
        {
          kind: 'say',
          role: 'why',
          icon: 'icon-wallet',
          text: 'This is general consumer education, not legal advice. Saving receipts and cancellation confirmations gives proof if a billing dispute occurs.',
        },
        {
          kind: 'choose',
          situation: 'apply',
          prompt: 'A free trial lasts 14 days, then costs $10 a month. What is the smart move?',
          choices: [
            { icon: 'calendar', label: 'Check cancel steps, set reminder' },
            {
              icon: 'icon-eye-off',
              label: 'Sign up and forget the date',
              whyWrong: 'Forgetting the end date triggers automatic monthly billing.',
            },
            {
              icon: 'trash-can',
              label: 'Delete app icon to cancel',
              whyWrong: 'Deleting an app from a screen usually does not cancel an active subscription.',
            },
          ],
          answer: 0,
          because: 'Checking how to cancel and setting a calendar reminder prevents unwanted recurring bills.',
        },
        {
          kind: 'try',
          icon: 'page',
          text: 'Read one real receipt or product warranty at home. Find its return window and what it excludes.',
        },
      ],
      because: 'Checking auto-renew terms, return policies, and warranty limits protects your money.',
    },
  ],
} satisfies RawTopicInput);

export const strings = defineStrings('curriculum-practical-life', topicStringSpecs(topic));
