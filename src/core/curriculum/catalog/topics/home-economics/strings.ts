import { defineStrings } from '../../../../strings/defineStrings.ts';
import { topicStringSpecs } from '../../buildTopic.ts';
import { topicSchema, type RawTopicInput } from '../../schema.ts';

// IDs belong to saved progress. Keep them stable when editing a lesson or changing its order.
export const topic = topicSchema.parse({
  id: 'home-economics',
  title: 'Home economics',
  icon: 'icon-spool',
  lessons: [
    {
      id: 'match-socks-band-3-5',
      band: 'band-3-5',
      title: 'Sock pairs',
      demoIcon: 'sock-pair',
      demo: 'I put a striped sock with another striped sock. They make a pair.',
      doIt: {
        kind: 'place',
        prompt: 'Match each sock with its pair.',
        items: [
          {
            id: 'stripe',
            icon: 'sock-stripe',
            label: 'Striped sock',
            fits: ['pair-stripe'],
          },
          {
            id: 'dot',
            icon: 'sock-dot',
            label: 'Dotted sock',
            fits: ['pair-dot'],
          },
          {
            id: 'heart',
            icon: 'sock-heart',
            label: 'Heart sock',
            fits: ['pair-heart'],
          },
        ],
        targets: [
          {
            id: 'pair-stripe',
            icon: 'sock-stripe',
            label: 'Striped pair',
            capacity: 1,
          },
          {
            id: 'pair-dot',
            icon: 'sock-dot',
            label: 'Dotted pair',
            capacity: 1,
          },
          {
            id: 'pair-heart',
            icon: 'sock-heart',
            label: 'Heart pair',
            capacity: 1,
          },
        ],
      },
      because: 'A pair means two that go together.',
      practice: 'Find two socks that match. Fold them together.',
    },
    {
      id: 'sewing-band-6-8',
      band: 'band-6-8',
      title: 'A running stitch',
      demoIcon: 'icon-spool',
      steps: [
        {
          kind: 'say',
          icon: 'icon-spool',
          text: 'A running stitch weaves up and down through holes. It makes a steady row of neat dashes.',
        },
        {
          kind: 'predict',
          prompt: 'You stitch up. Where does the next stitch go?',
          choices: [
            ['arrow-down', 'Down through the next hole'],
            ['arrow-up', 'Up from same side'],
          ],
          revealIcon: 'arrow-down',
          reveal: 'It goes down through the next hole. Switching up, down, up, down locks the fabric pieces together.',
        },
        {
          kind: 'choose',
          prompt: 'The thread just came up. Which way next?',
          choices: [
            { icon: 'arrow-down', label: 'Down' },
            {
              icon: 'arrow-up',
              label: 'Up',
              whyWrong: 'The thread is already on top, so it must go down to weave through.',
            },
            {
              icon: 'arrow-left-right',
              label: 'Skip sewing entirely',
              whyWrong: 'A running stitch alternates up and down through each hole.',
            },
          ],
          answer: 0,
          because: 'A running stitch goes up, then down, again and again.',
        },
        {
          kind: 'try',
          icon: 'icon-spool',
          text: 'Ask a grown-up for a lacing card. Weave a shoelace up and down through the holes together.',
        },
      ],
      because: 'A running stitch goes up, then down, again and again.',
    },
    {
      id: 'sorting-laundry-band-6-8',
      band: 'band-6-8',
      title: 'Sorting the laundry',
      demoIcon: 'shirt',
      steps: [
        {
          kind: 'say',
          icon: 'shirt',
          text: 'Empty pockets before washing clothes. Sort light clothes from dark ones so dyes do not bleed.',
        },
        {
          kind: 'sort',
          prompt: 'Sort each item into light load or dark load.',
          groups: [
            { id: 'lights', icon: 'sun', label: 'Light clothes' },
            { id: 'darks', icon: 'moon', label: 'Dark clothes' },
          ],
          items: [
            {
              id: 'white-socks',
              icon: 'socks',
              label: 'White gym socks',
              group: 'lights',
              whyWrong: 'White socks stay bright when washed with other light clothes.',
            },
            {
              id: 'light-towel',
              icon: 'towel-hand',
              label: 'Light pastel towel',
              group: 'lights',
              whyWrong: 'Light colors can pick up dye if washed with new dark jeans.',
            },
            {
              id: 'dark-jeans',
              icon: 'jeans',
              label: 'Dark blue jeans',
              group: 'darks',
              whyWrong: 'Dark denim can release dye in the wash, so keep it with dark clothes.',
            },
            {
              id: 'dark-coat',
              icon: 'coat',
              label: 'Dark hoodie',
              group: 'darks',
              whyWrong: 'Dark hoodies wash safely together in a dark load.',
            },
          ],
          because: 'Separating lights and darks keeps colors clean and prevents dye stains.',
        },
        {
          kind: 'choose',
          prompt: 'What should you check in jeans pockets before washing?',
          choices: [
            { icon: 'crayon', label: 'Remove crayons and tissues' },
            {
              icon: 'soap',
              label: 'Stuff pockets with soap',
              whyWrong: 'Detergent goes in the washer dispenser, and pockets should be empty.',
            },
            {
              icon: 'key',
              label: 'Leave keys inside to jingle',
              whyWrong: 'Hard objects like keys or crayons can damage the washer or stain clothes.',
            },
          ],
          answer: 0,
          because: 'Empty pockets keep crayons, paper, and metal from ruining clothes or machines.',
        },
        {
          kind: 'try',
          icon: 'shirt',
          text: 'Help a grown-up check pockets and sort one basket of laundry into lights and darks.',
        },
      ],
      because: 'Checking pockets and sorting lights from darks keeps clothes clean and undamaged.',
    },
    {
      id: 'household-budget-band-9-12',
      band: 'band-9-12',
      title: 'Household budget',
      demoIcon: 'icon-wallet',
      steps: [
        {
          kind: 'say',
          icon: 'icon-wallet',
          text: 'A pretend household sets aside twenty dollars for supplies. Soap and towels cost twelve dollars, leaving eight dollars.',
        },
        {
          kind: 'choose',
          prompt: 'What is the most we could set aside for repairs?',
          choices: [
            { icon: 'digit-8', label: 'Eight dollars' },
            {
              icon: 'digit-9',
              label: 'Nine dollars',
              whyWrong: 'Twelve plus nine equals twenty-one, which is over the twenty-dollar budget.',
            },
            {
              icon: 'digit-7',
              label: 'Seven dollars',
              whyWrong: 'Seven leaves one dollar unspent, while eight is the most left over.',
            },
          ],
          answer: 0,
          because: 'Twenty minus twelve leaves eight dollars as the maximum left for repairs.',
        },
        {
          kind: 'say',
          role: 'why',
          icon: 'clipboard',
          text: 'Pricing recurring essentials first shows how much room stays open for small repairs or unexpected needs.',
        },
        {
          kind: 'choose',
          situation: 'apply',
          prompt: 'Pretend supplies total eighteen dollars from a twenty-five-dollar list. How much remains?',
          choices: [
            { icon: 'digit-7', label: 'Seven dollars' },
            {
              icon: 'digit-8',
              label: 'Eight dollars',
              whyWrong: 'Eighteen plus eight equals twenty-six, one dollar over twenty-five.',
            },
            {
              icon: 'digit-9',
              label: 'Nine dollars',
              whyWrong: 'Subtract eighteen from twenty-five to find seven dollars remaining.',
            },
          ],
          answer: 0,
          because: 'Twenty-five minus eighteen leaves seven dollars in the pretend supply budget.',
        },
        {
          kind: 'try',
          icon: 'notebook',
          text: 'Plan a pretend supply list. Price essential items first, then divide what the budget leaves.',
        },
      ],
      because: 'Twenty minus twelve leaves eight dollars.',
    },
    {
      id: 'repair-plan-band-9-12',
      band: 'band-9-12',
      title: 'Plan a repair',
      demoIcon: 'hammer',
      steps: [
        {
          kind: 'say',
          icon: 'hammer',
          text: 'Inspect how a broken drawer handle attaches first. Measure between screw holes so the replacement fits.',
        },
        {
          kind: 'order',
          prompt: 'Put replacing a drawer handle in sensible order.',
          items: [
            { id: 'remove', icon: 'screwdriver', label: 'Take off the loose handle' },
            { id: 'measure', icon: 'ruler', label: 'Measure between the holes' },
            { id: 'match', icon: 'icon-shopping-bag', label: 'Pick a matching handle' },
            { id: 'attach', icon: 'wrench', label: 'Fasten tightly' },
          ],
          because: 'Measuring the existing holes first avoids buying hardware that cannot fit.',
        },
        {
          kind: 'say',
          role: 'why',
          icon: 'ruler',
          text: 'Guessing a part size by eye often means extra trips or drilling new holes. One careful measurement saves both.',
        },
        {
          kind: 'choose',
          situation: 'apply',
          prompt: 'Which tool measures the distance between two screw holes?',
          choices: [
            { icon: 'ruler', label: 'A ruler or tape measure' },
            {
              icon: 'paintbrush',
              label: 'A paintbrush',
              whyWrong: 'A brush spreads paint, while a ruler has marked units to measure length.',
            },
            {
              icon: 'hammer',
              label: 'A hammer',
              whyWrong: 'A hammer drives nails and cannot measure millimeter or inch spacing.',
            },
          ],
          answer: 0,
          because: 'A ruler gives exact spacing so replacement hardware lines up cleanly.',
        },
        {
          kind: 'try',
          icon: 'ruler',
          text: 'Draw two screw holes on paper. Measure between their centers and sketch a paper handle that fits.',
        },
      ],
      because: 'A ruler has marks that show how long a gap is.',
      paint: 'blank',
    },
    {
      id: 'laundry-basics-band-13-17',
      band: 'band-13-17',
      title: 'Doing laundry well',
      demoIcon: 'shirt',
      steps: [
        {
          kind: 'say',
          icon: 'shirt',
          text: 'Good laundry habits make clothes last longer and keep machines safe. Read care tags, use measured detergent, and clean the lint trap.',
        },
        {
          kind: 'match',
          prompt: 'Match each laundry step to why it matters.',
          pairs: [
            {
              id: 'cold-water',
              leftIcon: 'water-drop',
              leftLabel: 'Cold water wash',
              rightIcon: 'shirt',
              rightLabel: 'Prevents shrinking and fading',
              whyWrong: 'Cold water cleans everyday loads well while saving energy and protecting colors.',
            },
            {
              id: 'measured-soap',
              leftIcon: 'soap',
              leftLabel: 'Measured detergent',
              rightIcon: 'bubbles',
              rightLabel: 'Rinses clean without residue',
              whyWrong: 'Extra detergent leaves sticky film that traps odor instead of cleaning better.',
            },
            {
              id: 'lint-trap',
              leftIcon: 'fire',
              leftLabel: 'Clear dryer lint trap',
              rightIcon: 'stop-sign',
              rightLabel: 'Prevents dryer fires',
              whyWrong: 'Dry lint ignites easily. Empty the lint screen before every single dryer load.',
            },
          ],
          because: 'Proper water temperature, measured detergent, and a clean lint screen protect clothes and home.',
        },
        {
          kind: 'say',
          role: 'why',
          icon: 'fire',
          text: 'Lint buildup blocks hot air and is a leading cause of home dryer fires. Checking care tags also stops wool sweaters from shrinking.',
        },
        {
          kind: 'choose',
          situation: 'apply',
          prompt: 'A sweater tag says "Wash cold, dry flat." What next?',
          choices: [
            { icon: 'towel-hand', label: 'Lay flat on a clean towel' },
            {
              icon: 'fire',
              label: 'Tumble dry on high heat',
              whyWrong: 'High heat shrinks and warps delicate fabrics marked dry flat.',
            },
            {
              icon: 'soap',
              label: 'Wash again with triple soap',
              whyWrong: 'Extra detergent leaves residue and does not dry the sweater.',
            },
          ],
          answer: 0,
          because: 'Reshaping and drying flat on a towel keeps delicate knits from shrinking or stretching.',
        },
        {
          kind: 'try',
          icon: 'shirt',
          text: 'Read care labels on three items in your closet. Run one full load from sorting to folding.',
        },
      ],
      because:
        'Reading care tags, using cold water, measuring detergent, and clearing lint keep laundry safe and durable.',
    },
    {
      id: 'cooking-a-week-of-meals-band-13-17',
      band: 'band-13-17',
      title: 'Cooking a week of meals',
      demoIcon: 'icon-cooking-pot',
      steps: [
        {
          kind: 'say',
          icon: 'icon-cooking-pot',
          text: 'Cook versatile base ingredients once to speed up weeknights. Mix sauces and sides so meals stay varied.',
        },
        {
          kind: 'match',
          prompt: 'Match each batch-prepped staple to how it stretches across meals.',
          pairs: [
            {
              id: 'cooked-rice',
              leftIcon: 'rice',
              leftLabel: 'Pot of cooked rice',
              rightIcon: 'bowl',
              rightLabel: 'Bowls, stir-fry, or soup',
              whyWrong: 'One pot of plain grains pairs with many sauces, vegetables, and proteins.',
            },
            {
              id: 'roasted-veg',
              leftIcon: 'carrot',
              leftLabel: 'Tray of roasted veggies',
              rightIcon: 'taco',
              rightLabel: 'Tacos, wraps, or pasta',
              whyWrong: 'Roasting a tray of vegetables once gives ready-to-eat sides for several dinners.',
            },
            {
              id: 'cool-fast',
              leftIcon: 'snowflake',
              leftLabel: 'Refrigerate within 2 hours',
              rightIcon: 'lock',
              rightLabel: 'Keeps leftovers food-safe',
              whyWrong: 'Prompt refrigeration slows bacteria growth so leftovers stay safe to eat.',
            },
          ],
          because: 'Flexible staples save time, and quick refrigeration keeps prepped food safe.',
        },
        {
          kind: 'say',
          role: 'why',
          icon: 'calendar',
          text: 'Labeling containers with the cook date and eating older items first prevents food spoilage and cuts kitchen waste.',
        },
        {
          kind: 'choose',
          situation: 'apply',
          prompt: 'You cook chili Sunday night. How should you store leftovers?',
          choices: [
            { icon: 'snowflake', label: 'Shallow dishes, fridge within 2 hours' },
            {
              icon: 'icon-cooking-pot',
              label: 'Leave on stove until Monday',
              whyWrong: 'Cooked food left at room temperature overnight allows harmful bacteria to multiply.',
            },
            {
              icon: 'sun',
              label: 'Set by a sunny window',
              whyWrong: 'Warmth speeds spoilage. Refrigerate cooked food promptly in clean containers.',
            },
          ],
          answer: 0,
          because: 'Shallow containers cool quickly so the fridge brings leftovers into a safe cold zone.',
        },
        {
          kind: 'try',
          icon: 'salad',
          text: 'Plan three different meals that reuse one base grain and one roasted vegetable, checking local food-safety storage times.',
        },
      ],
      because:
        'Prepping flexible bases and refrigerating leftovers promptly make weeknight cooking manageable and safe.',
    },
    {
      id: 'basic-home-upkeep-band-13-17',
      band: 'band-13-17',
      title: 'Basic home upkeep',
      demoIcon: 'wrench',
      steps: [
        {
          kind: 'say',
          icon: 'wrench',
          text: 'Small preventive habits stop expensive damage. Knowing basic home controls also matters before an emergency happens.',
        },
        {
          kind: 'sort',
          prompt: 'Sort each task into simple safe upkeep or call a licensed pro.',
          groups: [
            { id: 'diy', icon: 'wrench', label: 'Simple upkeep' },
            { id: 'pro', icon: 'telephone', label: 'Licensed pro or landlord' },
          ],
          items: [
            {
              id: 'test-alarms',
              icon: 'bell',
              label: 'Test smoke alarms monthly',
              group: 'diy',
              whyWrong: 'Pressing the test button monthly confirms batteries and horns still work.',
            },
            {
              id: 'clean-filter',
              icon: 'wind',
              label: 'Clean the vent filters',
              group: 'diy',
              whyWrong: 'Keeping vents clear and filters clean keeps airflow steady and safe.',
            },
            {
              id: 'gas-smell',
              icon: 'fire',
              label: 'The smell of gas',
              group: 'pro',
              whyWrong: 'Leave the building immediately and call emergency or utility services from outside.',
            },
            {
              id: 'wire-panel',
              icon: 'lightning',
              label: 'Open wiring inside wall',
              group: 'pro',
              whyWrong: 'Electrical wiring hazards need a licensed electrician, never a DIY guess.',
            },
          ],
          because:
            'If you smell gas, leave right away and call from outside. Pros handle gas, wiring, and structural repairs.',
        },
        {
          kind: 'say',
          role: 'why',
          icon: 'water-drop',
          text: 'When a pipe leaks or toilet overflows, seconds count. Knowing the water shutoff valve saves floors and walls.',
        },
        {
          kind: 'choose',
          situation: 'apply',
          prompt: 'A pipe under the bathroom sink sprays water. What do you do first?',
          choices: [
            { icon: 'wrench', label: 'Turn off the valve under the sink' },
            {
              icon: 'sponge',
              label: 'Wipe floor while spray runs',
              whyWrong: 'Mopping alone cannot keep up until you shut off the water supply.',
            },
            {
              icon: 'icon-eye-off',
              label: 'Close cabinet door and wait',
              whyWrong: 'Hidden leaks quickly ruin cabinets, floors, and ceilings below.',
            },
          ],
          answer: 0,
          because:
            'Turning the shutoff valve clockwise stops the water flow immediately so an adult or plumber can fix it.',
        },
        {
          kind: 'try',
          icon: 'house',
          text: 'With a parent or guardian, locate your home main water shutoff, breaker panel, and smoke alarm test buttons.',
        },
      ],
      because: 'Monthly alarm checks, knowing shutoffs, and calling licensed pros for hazards keep a home safe.',
    },
  ],
} satisfies RawTopicInput);

export const strings = defineStrings('curriculum-home-economics', topicStringSpecs(topic));
