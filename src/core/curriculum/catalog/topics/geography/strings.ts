import { defineStrings } from '../../../../strings/defineStrings.ts';
import { topicStringSpecs } from '../../buildTopic.ts';
import { topicSchema, type RawTopicInput } from '../../schema.ts';

// IDs belong to saved progress. Keep them stable when editing a lesson or changing its order.
export const topic = topicSchema.parse({
  id: 'geography',
  title: 'Geography',
  icon: 'map',
  lessons: [
    {
      id: 'map-pictures-band-3-5',
      band: 'band-3-5',
      title: 'Map pictures',
      demoIcon: 'map',
      demo: 'A map shows places. On my map a tree means the park. A book means the library.',
      question: 'Which picture shows the park?',
      choices: [
        ['tree', 'Tree'],
        ['book', 'Book'],
        ['house', 'House'],
      ],
      answer: 0,
      because: 'On this map, the tree means the park.',
      practice: 'Draw a place you know. Add a picture that helps someone find it.',
      paint: 'blank',
    },
    {
      id: 'map-key-band-6-8',
      band: 'band-6-8',
      title: 'A map key',
      demoIcon: 'map',
      demo: 'A tent means camp. A fish means a pond. A tree means a park.',
      doIt: {
        kind: 'place',
        prompt: 'Match each map symbol to its place.',
        items: [
          {
            id: 'tent',
            icon: 'tent',
            label: 'Tent',
            fits: ['camp'],
          },
          {
            id: 'fish',
            icon: 'fish',
            label: 'Fish',
            fits: ['pond'],
          },
          {
            id: 'tree',
            icon: 'tree',
            label: 'Tree',
            fits: ['park'],
          },
        ],
        targets: [
          {
            id: 'camp',
            icon: 'fire',
            label: 'Camp',
            capacity: 1,
          },
          {
            id: 'pond',
            icon: 'water-drop',
            label: 'Pond',
            capacity: 1,
          },
          {
            id: 'park',
            icon: 'leaf',
            label: 'Park',
            capacity: 1,
          },
        ],
      },
      because: 'A map key shows what each symbol stands for.',
      practice: 'Draw an island. Make a key for two places. Ask someone to find them.',
      paint: 'blank',
    },
    {
      id: 'map-scale-band-9-12',
      band: 'band-9-12',
      title: 'Map scale',
      demoIcon: 'map',
      steps: [
        {
          kind: 'say',
          icon: 'map',
          text: 'A map scale turns map distance into real distance. On this map, each grid square is two kilometers wide.',
        },
        {
          kind: 'choose',
          prompt: 'How many kilometers are three squares across?',
          choices: [
            { icon: 'digit-6', label: 'Six kilometers' },
            {
              icon: 'digit-3',
              label: 'Three kilometers',
              whyWrong: 'Each square equals two kilometers, so multiply three squares by two.',
            },
            {
              icon: 'digit-5',
              label: 'Five kilometers',
              whyWrong: 'Add two for each square: two, four, six kilometers.',
            },
          ],
          answer: 0,
          because: 'Three squares times two kilometers makes six kilometers.',
        },
        {
          kind: 'say',
          role: 'why',
          icon: 'ruler',
          text: 'A map scale makes real distances clear. Without one, two maps could never show true spacing.',
        },
        {
          kind: 'choose',
          situation: 'apply',
          prompt: 'Each map square equals five kilometers. How far is two squares?',
          choices: [
            { icon: 'walking', label: 'Ten kilometers' },
            {
              icon: 'digit-5',
              label: 'Five kilometers',
              whyWrong: 'Five kilometers is one square. Two squares equal twice as far.',
            },
            {
              icon: 'digit-7',
              label: 'Seven kilometers',
              whyWrong: 'Multiply the squares by the scale: two times five equals ten.',
            },
          ],
          answer: 0,
          because: 'Two squares at five kilometers each equal ten kilometers.',
        },
        {
          kind: 'try',
          icon: 'map',
          text: 'Draw a map where each square is ten steps. Mark two landmarks and estimate the walk between them.',
        },
      ],
      because: 'Three squares times two kilometers makes six kilometers.',
    },
    {
      id: 'land-and-water-band-3-5',
      band: 'band-3-5',
      title: 'Land and water',
      demoIcon: 'earth',
      steps: [
        {
          kind: 'show',
          text: 'Earth has green land and blue water.',
          visuals: [
            { icon: 'tree', label: 'Land' },
            { icon: 'wave', label: 'Water' },
          ],
        },
        {
          kind: 'sort',
          prompt: 'Sort each picture onto land or water.',
          groups: [
            { id: 'land', icon: 'mountain', label: 'Land' },
            { id: 'water', icon: 'wave', label: 'Water' },
          ],
          items: [
            { id: 'tree', icon: 'tree', label: 'Tree', group: 'land', whyWrong: 'Trees grow on dry land.' },
            { id: 'house', icon: 'house', label: 'House', group: 'land', whyWrong: 'Houses stand on dry land.' },
            { id: 'whale', icon: 'whale', label: 'Whale', group: 'water', whyWrong: 'Whales swim in ocean water.' },
            {
              id: 'sailboat',
              icon: 'sailboat',
              label: 'Sailboat',
              group: 'water',
              whyWrong: 'Sailboats float on water.',
            },
          ],
          because: 'Land holds trees and homes. Oceans hold whales and boats.',
        },
        {
          kind: 'try',
          icon: 'earth',
          text: 'With a grown-up, find an ocean and some land on a globe.',
        },
      ],
      because: 'Globes use blue to show water.',
    },
    {
      id: 'warm-and-snowy-places-band-3-5',
      band: 'band-3-5',
      title: 'Warm and snowy places',
      demoIcon: 'snowflake',
      demo: 'Some places stay snowy all year. Others stay warm and sunny.',
      question: 'Which place stays icy and snowy?',
      choices: [
        ['penguin', 'A snowy pole'],
        ['palm-tree', 'A warm beach'],
        ['cactus', 'A hot desert'],
      ],
      answer: 0,
      because: 'The poles are very cold all year.',
      practice: 'With a grown-up, draw a snowy place and a sunny place.',
      paint: 'blank',
    },
    {
      id: 'continents-and-oceans-band-6-8',
      band: 'band-6-8',
      title: 'Continents and oceans',
      demoIcon: 'world-map',
      steps: [
        {
          kind: 'show',
          text: 'Many maps show seven continents, such as Africa and Asia. Earth has five named oceans.',
          visuals: [
            { icon: 'world-map', label: 'Continents on map' },
            { icon: 'world-map-oceans', label: 'Vast oceans' },
          ],
        },
        {
          kind: 'place',
          prompt: 'Place each name on continent or ocean.',
          items: [
            {
              id: 'africa',
              icon: 'earth',
              label: 'Africa',
              fits: ['continent'],
              whyWrong: 'Africa is a huge area of land called a continent.',
            },
            {
              id: 'asia',
              icon: 'mountain',
              label: 'Asia',
              fits: ['continent'],
              whyWrong: 'Asia is the largest continent on Earth.',
            },
            {
              id: 'pacific',
              icon: 'wave',
              label: 'Pacific Ocean',
              fits: ['ocean'],
              whyWrong: 'The Pacific is the largest ocean on Earth.',
            },
            {
              id: 'atlantic',
              icon: 'ship',
              label: 'Atlantic Ocean',
              fits: ['ocean'],
              whyWrong: 'The Atlantic is a vast body of salt water between continents.',
            },
          ],
          targets: [
            { id: 'continent', icon: 'world-map', label: 'Continent', capacity: 2 },
            { id: 'ocean', icon: 'world-map-oceans', label: 'Ocean', capacity: 2 },
          ],
          because: 'Continents are huge land areas, and oceans are huge connected salt waters.',
        },
        {
          kind: 'choose',
          prompt: 'What is a huge area of land like Africa called?',
          choices: [
            { icon: 'world-map', label: 'A continent' },
            {
              icon: 'world-map-oceans',
              label: 'An ocean',
              whyWrong: 'An ocean is a huge body of water, not land.',
            },
            {
              icon: 'island',
              label: 'A tiny island',
              whyWrong: 'Islands are smaller pieces of land than continents.',
            },
          ],
          answer: 0,
          because: 'A continent is one of the largest areas of land on Earth.',
        },
        {
          kind: 'try',
          icon: 'world-map',
          text: 'With a grown-up, look at a world map. Find your continent and name an ocean nearby.',
        },
      ],
      because: 'A continent is one of the biggest areas of land.',
    },
    {
      id: 'world-map-climate-band-6-8',
      band: 'band-6-8',
      title: 'What to wear on the map',
      demoIcon: 'world-map-equator',
      steps: [
        {
          kind: 'show',
          text: 'A world map gives clues about weather. Lowlands near the equator stay warm, while polar caps stay freezing.',
          visuals: [
            { icon: 'world-map-equator', label: 'Near the equator' },
            { icon: 'world-map-poles', label: 'At the poles' },
          ],
        },
        {
          kind: 'place',
          prompt: 'Place each continent or ocean on the map.',
          board: 'world-map',
          items: [
            {
              id: 'antarctica',
              icon: 'penguin',
              label: 'Antarctica',
              fits: ['south-pole'],
              whyWrong: 'Antarctica is the icy continent at the South Pole.',
            },
            {
              id: 'arctic',
              icon: 'polar-bear',
              label: 'Arctic Ocean',
              fits: ['north-pole'],
              whyWrong: 'The Arctic Ocean surrounds the icy North Pole.',
            },
            {
              id: 'amazon',
              icon: 'palm-tree',
              label: 'Equator rainforest',
              fits: ['equator'],
              whyWrong: 'Warm rainforests grow in lowlands right along the equator.',
            },
            {
              id: 'coral-sea',
              icon: 'tropical-fish',
              label: 'Warm equator ocean',
              fits: ['equator'],
              whyWrong: 'Tropical waters near the equator stay warm all year.',
            },
          ],
          targets: [
            {
              id: 'north-pole',
              icon: 'world-map-poles',
              label: 'North Pole',
              capacity: 1,
              area: { x: 4, y: 4, width: 92, height: 22 },
            },
            {
              id: 'equator',
              icon: 'world-map-equator',
              label: 'Equator zone',
              capacity: 2,
              area: { x: 4, y: 38, width: 92, height: 24 },
            },
            {
              id: 'south-pole',
              icon: 'world-map-poles',
              label: 'South Pole',
              capacity: 1,
              area: { x: 4, y: 74, width: 92, height: 22 },
            },
          ],
          because: 'The map shows warm zones near the middle and icy zones at top and bottom.',
        },
        {
          kind: 'choose',
          prompt: 'You visit an equator beach. What would you wear?',
          choices: [
            { icon: 'shorts', label: 'Light shirt and sun hat' },
            {
              icon: 'coat',
              label: 'Heavy winter parka',
              whyWrong: 'A heavy parka is for freezing poles, not a hot equatorial beach.',
            },
            {
              icon: 'gloves',
              label: 'Thick snow mittens',
              whyWrong: 'Snow mittens keep hands warm in ice and snow, not warm tropical air.',
            },
          ],
          answer: 0,
          because: 'Coastal places near the equator stay warm, so light clothing fits best.',
        },
        {
          kind: 'try',
          icon: 'world-map',
          text: 'Find the equator and both poles on a world map. Pick one place and say what you would pack.',
        },
      ],
      because: 'Location on the world map helps you predict climate and what clothes to wear.',
    },
    {
      id: 'landforms-band-6-8',
      band: 'band-6-8',
      title: 'Mountains, rivers and islands',
      demoIcon: 'mountain',
      demo: 'A river is water that flows across land. An island has water all around it.',
      question: 'Which place has water all the way around it?',
      choices: [
        ['island', 'An island'],
        ['mountain', 'A mountain'],
        ['icon-river', 'A river'],
      ],
      answer: 0,
      because: 'An island is land with water on every side.',
      practice: 'Shape an island, a mountain and a river from clay or sand. Name each.',
    },
    {
      id: 'equator-and-climate-band-9-12',
      band: 'band-9-12',
      title: 'Equator and climate',
      demoIcon: 'world-map-equator',
      steps: [
        {
          kind: 'show',
          text: "The equator circles Earth's middle. Most places near it get direct sunlight and stay warm, except high mountains.",
          visuals: [
            { icon: 'world-map-equator', label: 'Direct sunlight' },
            { icon: 'world-map-poles', label: 'Slanted sunlight' },
          ],
        },
        {
          kind: 'choose',
          prompt: 'Which region gets more direct sunlight during a year?',
          choices: [
            { icon: 'sun', label: 'Near the equator' },
            {
              icon: 'snowflake',
              label: 'Near the poles',
              whyWrong: 'Sunlight hits the poles at a low slant, spreading its heat thin.',
            },
            {
              icon: 'arrow-left-right',
              label: 'Halfway between them',
              whyWrong: 'Middle zones get moderate angles, while the equator receives the most direct rays.',
            },
          ],
          answer: 0,
          because: 'Sunlight hits near the equator most directly, warming most places there.',
        },
        {
          kind: 'say',
          role: 'why',
          icon: 'mountain',
          text: 'Elevation matters too. Even right on the equator, high mountain peaks stay chilly because mountain air is thinner and cooler.',
        },
        {
          kind: 'choose',
          situation: 'apply',
          prompt: 'A town sits high in equatorial mountains. What fits best?',
          choices: [
            { icon: 'coat', label: 'Cool air and warm layers' },
            {
              icon: 'swimsuit',
              label: 'Hot beach weather all day',
              whyWrong: 'High elevation keeps mountain towns cool even near the equator.',
            },
            {
              icon: 'cactus',
              label: 'Never gets cool at night',
              whyWrong: 'High mountain air cools sharply, especially after sunset.',
            },
          ],
          answer: 0,
          because: 'Both latitude and elevation shape climate, so high equatorial mountains stay cool.',
        },
        {
          kind: 'try',
          icon: 'world-map-equator',
          text: 'Find the equator on a globe or world map. Name one lowland country and one mountain range it crosses.',
        },
      ],
      because: 'Sunlight hits near the equator most directly, warming most lowland places there.',
    },
    {
      id: 'world-climate-and-life-band-9-12',
      band: 'band-9-12',
      title: 'Maps, climate, and daily life',
      demoIcon: 'world-map',
      steps: [
        {
          kind: 'show',
          text: 'Continents, oceans, and climate zones shape daily life. They guide what people wear, build, and grow.',
          visuals: [
            { icon: 'world-map', label: 'World map' },
            { icon: 'world-map-equator', label: 'Warm lowlands' },
            { icon: 'world-map-poles', label: 'Cold polar zones' },
          ],
        },
        {
          kind: 'match',
          prompt: 'Match each map region to what a traveler packs.',
          pairs: [
            {
              id: 'polar-coat',
              leftIcon: 'world-map-poles',
              leftLabel: 'Polar coast',
              rightIcon: 'coat',
              rightLabel: 'Insulated parka',
              whyWrong: 'Freezing polar winds require thick, insulated layers.',
            },
            {
              id: 'equator-light',
              leftIcon: 'world-map-equator',
              leftLabel: 'Tropical lowland',
              rightIcon: 'shirt',
              rightLabel: 'Light cotton shirt',
              whyWrong: 'Warm, humid tropical lowlands call for light, breathable clothes.',
            },
            {
              id: 'ocean-rain',
              leftIcon: 'world-map-oceans',
              leftLabel: 'Rainy ocean island',
              rightIcon: 'umbrella',
              rightLabel: 'Rain jacket',
              whyWrong: 'Ocean winds often bring sudden rain showers to coastal islands.',
            },
          ],
          because: 'Climate zones on a map tell you how heat, wind, and moisture shape daily life.',
        },
        {
          kind: 'say',
          role: 'why',
          icon: 'world-map-oceans',
          text: 'Oceans warm and cool slower than land. Coastal cities often have milder winters than far-inland deserts.',
        },
        {
          kind: 'choose',
          situation: 'apply',
          prompt:
            'Two cities are the same distance from the equator. One is on the coast, and one is far inland. What differs?',
          choices: [
            { icon: 'wave', label: 'Ocean city has milder shifts' },
            {
              icon: 'sun',
              label: 'Both have identical weather',
              whyWrong: 'Nearby ocean water keeps the coast from getting as hot or as cold as places far inland.',
            },
            {
              icon: 'snowflake',
              label: 'Oceans make summers hotter',
              whyWrong: 'Oceans absorb heat slowly and usually keep coastal summers cooler than inland areas.',
            },
          ],
          answer: 0,
          because: 'Large oceans moderate nearby temperatures, softening winter cold and summer heat.',
        },
        {
          kind: 'try',
          icon: 'world-map',
          text: 'Pick two cities on different continents at similar latitudes. Compare their distance from an ocean and their climate.',
        },
      ],
      because: 'Latitude, elevation, and nearby oceans all shape climate and how people dress and build.',
    },
    {
      id: 'countries-and-borders-band-9-12',
      band: 'band-9-12',
      title: 'Countries and borders',
      demoIcon: 'map',
      demo: 'Borders divide nearly two hundred countries. Many follow natural features that are easy to see.',
      question: 'Which natural feature often forms a border?',
      choices: [
        ['icon-river', 'A river'],
        ['cloud', 'A passing cloud'],
        ['bird', 'A flock of birds'],
      ],
      answer: 0,
      because: 'Rivers are easy to see, so many mark borders, even though a river can slowly move.',
      practice: 'Pick a country on a world map. Name its neighbors and capital city.',
    },
  ],
} satisfies RawTopicInput);

export const strings = defineStrings('curriculum-geography', topicStringSpecs(topic));
