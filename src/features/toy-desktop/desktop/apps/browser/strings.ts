import { defineStrings } from '../../../../../core/strings/defineStrings.ts';

/**
 * Words inside the toy web browser and all 36 bundled pages. Every page is original, offline,
 * and uses plain page names with no real web addresses.
 */
export const strings = defineStrings('toy-web-pages', {
  // Browser controls.
  tabs: { text: 'Tabs' },
  newTab: { text: 'New tab' },
  closeTab: { text: 'Close tab' },
  back: { text: 'Back' },
  forward: { text: 'Forward' },
  home: { text: 'Home' },
  addressLabel: { text: 'Page name' },
  go: { text: 'Go' },
  links: { text: 'Links' },
  download: { text: 'Save note to Downloads' },
  downloaded: { text: 'Saved to Downloads.' },
  savedTo: { text: 'Saved to' },
  adTag: { text: 'Ad' },
  searchHeading: { text: 'Search results for' },
  searchLabel: { text: 'Search' },
  missingTitle: { text: 'Page not found' },
  missingBody: { text: 'The toy web does not have that page. Try one of these.' },
  outsideBody: { text: 'This is a toy web. It only opens our own pages.' },
  backHome: { text: 'Go to Start' },

  // Start page.
  'page-start-title': { text: 'Start' },
  'page-start-body': { text: 'Pick a page below, or type a page name in the bar at the top.' },
  'page-start-more': { text: 'Every page here lives inside the app.' },

  // Frog cluster.
  'page-frogs-title': { text: 'Frogs' },
  'page-frogs-body': { text: 'Adult frogs eat insects, spiders, and worms. They catch food with sticky tongues.' },
  'page-frogs-more': { text: 'Most frogs have smooth, moist skin and live close to fresh water.' },
  'page-frogs-snippet': { text: 'Adult frogs eat insects and worms caught with sticky tongues.' },

  'page-ponds-title': { text: 'Ponds' },
  'page-ponds-body': { text: 'A pond is a shallow pool of still fresh water. Sunlight can often reach the bottom.' },
  'page-ponds-more': { text: 'Frogs, bugs, and water plants share ponds as a home.' },
  'page-ponds-snippet': { text: 'Ponds are shallow pools of still fresh water full of life.' },

  'page-tadpoles-title': { text: 'Tadpoles' },
  'page-tadpoles-body': {
    text: 'A baby frog starts as a tadpole. Tadpoles swim with tails and breathe with gills like fish.',
  },
  'page-tadpoles-more': { text: 'As a tadpole grows legs, it also grows lungs to breathe air.' },
  'page-tadpoles-snippet': { text: 'Tadpoles live in water and breathe with gills like fish.' },

  'page-toads-title': { text: 'Toads' },
  'page-toads-body': {
    text: 'Toads are a kind of frog with dry, bumpy skin. They spend more time on land than most frogs.',
  },
  'page-toads-more': { text: 'Many toads hide in cool gardens during the day and hunt bugs at night.' },

  'page-frog-hats-title': { text: 'Frog hats' },
  'page-frog-hats-body': { text: 'Pretend green hats shaped like frogs for dress-up play.' },
  'page-frog-hats-more': { text: 'This is a pretend ad, not a science page about real frogs.' },
  'page-frog-hats-snippet': { text: 'Bright green frog hats made for dress-up games and parties.' },

  'page-frog-toys-title': { text: 'Frog toys' },
  'page-frog-toys-body': { text: 'Plastic toy frogs jump across a table when you press their backs.' },
  'page-frog-toys-more': { text: 'This page is about toys, not what real frogs eat.' },
  'page-frog-toys-snippet': { text: 'Green plastic frogs that jump when you press on their backs.' },

  'page-frog-songs-title': { text: 'Frog songs' },
  'page-frog-songs-body': { text: 'Frogs call with croaks and chirps near ponds on warm evenings.' },
  'page-frog-songs-more': { text: 'Each kind of frog makes its own sound.' },
  'page-frog-songs-snippet': { text: 'Frogs call with croaks and chirps near ponds after sunset.' },

  'page-dragonflies-title': { text: 'Dragonflies' },
  'page-dragonflies-body': {
    text: 'Dragonflies are fast insects with four clear wings. They hold their wings out flat when resting.',
  },
  'page-dragonflies-more': { text: 'They live near ponds and streams, where young dragonflies grow underwater.' },

  'page-water-lilies-title': { text: 'Water lilies' },
  'page-water-lilies-body': { text: 'Water lilies are plants with round green leaves that float on calm pond water.' },
  'page-water-lilies-more': { text: 'Their wide pads give shade to tiny fish and frogs below.' },
  'page-water-lilies-snippet': { text: 'Water lilies rest wide green pads on top of calm pond water.' },

  // Sky and weather cluster.
  'page-kites-title': { text: 'Kites' },
  'page-kites-body': {
    text: 'A kite climbs into the sky when moving air pushes against it and a string holds it steady.',
  },
  'page-kites-more': { text: 'Pick an open field away from trees and power lines.' },

  'page-wind-title': { text: 'Wind' },
  'page-wind-body': {
    text: 'Wind is moving air. It moves from places with high air pressure to places with low pressure.',
  },
  'page-wind-more': { text: 'The Sun warms Earth unevenly, which keeps the air moving.' },

  'page-clouds-title': { text: 'Clouds' },
  'page-clouds-body': { text: 'Clouds form when warm water vapor rises and cools into tiny drops of water or ice.' },
  'page-clouds-more': { text: 'Those drops cling to tiny bits of dust floating high in the sky.' },
  'page-clouds-snippet': { text: 'Clouds form when cool air turns vapor into tiny water drops.' },

  'page-rain-title': { text: 'Rain' },
  'page-rain-body': {
    text: 'Tiny drops inside a cloud bump together and grow larger. When they get heavy, gravity pulls them down as rain.',
  },
  'page-rain-more': { text: 'Rain fills ponds, rivers, and soil for plants to drink.' },
  'page-rain-snippet': { text: 'Rain falls when cloud drops join up and grow too heavy.' },

  'page-rainbow-title': { text: 'Rainbows' },
  'page-rainbow-body': { text: 'Rainbows form when sunlight bends inside falling raindrops and splits into colors.' },
  'page-rainbow-more': { text: 'Stand with the Sun behind you and rain in front to spot one.' },
  'page-rainbow-snippet': { text: 'Rainbows form when sunlight bends inside falling raindrops.' },

  'page-rainbow-socks-title': { text: 'Rainbow socks' },
  'page-rainbow-socks-body': { text: 'Bright pretend socks with colorful stripes for your feet.' },
  'page-rainbow-socks-more': { text: 'This is a pretend ad, not a page about how rainbows form.' },
  'page-rainbow-socks-snippet': { text: 'Bright striped socks in cheerful colors for everyday play.' },

  'page-sailboats-title': { text: 'Sailboats' },
  'page-sailboats-body': { text: 'Sailboats move across water by catching the wind in wide cloth sails.' },
  'page-sailboats-more': { text: 'A rudder helps steer the boat left or right.' },
  'page-sailboats-snippet': { text: 'Sailboats catch moving wind in wide cloth sails on the water.' },

  // Night sky and night animals cluster.
  'page-owls-title': { text: 'Owls' },
  'page-owls-body': {
    text: 'Owls cannot move their eyes sideways, so they turn their heads up to three quarters of a circle.',
  },
  'page-owls-more': { text: 'Soft, fringed wing feathers help many owls fly almost silently.' },

  'page-bats-title': { text: 'Bats' },
  'page-bats-body': {
    text: 'Bats are the only mammals that can truly fly. Their wings are skin stretched over long fingers.',
  },
  'page-bats-more': { text: 'Many bats make high sounds and listen to the echoes to find food in the dark.' },

  'page-stars-title': { text: 'Stars', allow: ['star'] },
  'page-stars-body': {
    text: 'Stars are giant balls of hot glowing gas. The Sun is the closest star to Earth.',
    allow: ['star'],
  },
  'page-stars-more': { text: 'Other stars look tiny only because they are much farther away.', allow: ['star'] },

  'page-moon-title': { text: 'The Moon' },
  'page-moon-body': {
    text: 'The Moon does not make its own light. It glows because sunlight bounces off its surface.',
  },
  'page-moon-more': { text: 'The Moon travels around Earth, so we see different lit shapes each night.' },

  'page-planets-title': { text: 'Planets' },
  'page-planets-body': { text: 'Eight planets travel around our Sun. Earth is the third planet from the Sun.' },
  'page-planets-more': { text: 'Mercury, Venus, Earth, and Mars are rocky. The outer four are giant planets.' },

  // Bees and garden cluster.
  'page-bees-title': { text: 'Honeybees' },
  'page-bees-body': { text: 'Honeybees collect sweet nectar and powdery pollen from flowers.' },
  'page-bees-more': { text: 'They turn nectar into honey and carry pollen between flowers as they visit.' },
  'page-bees-snippet': { text: 'Honeybees collect sweet nectar and pollen from open flowers.' },

  'page-bee-slippers-title': { text: 'Bee slippers' },
  'page-bee-slippers-body': { text: 'Fuzzy pretend slippers with black and yellow stripes.' },
  'page-bee-slippers-more': { text: 'This is a pretend ad, not a page about real honeybees.' },
  'page-bee-slippers-snippet': { text: 'Warm yellow slippers with soft black stripes for cozy feet.' },

  'page-flowers-title': { text: 'Flowers' },
  'page-flowers-body': { text: 'Flowers make seeds so new plants can grow. Bright petals help insects spot them.' },
  'page-flowers-more': { text: 'Many flowers also have sweet scents that draw bees and butterflies.' },
  'page-flowers-snippet': { text: 'Bright petals help insects spot blooming plants from far away.' },

  'page-gardens-title': { text: 'Gardens' },
  'page-gardens-body': { text: 'A garden holds soil, sunlight, water, and many kinds of plants.' },
  'page-gardens-more': { text: 'Worms, bees, and toads often live in gardens and help plants stay healthy.' },
  'page-gardens-snippet': { text: 'Gardens hold warm soil, leafy plants, and many small animals.' },

  // Ocean and ice cluster.
  'page-penguins-title': { text: 'Penguins' },
  'page-penguins-body': {
    text: 'Thick, tightly packed feathers trap warm air, and fat called blubber keeps penguins warm in cold water.',
  },
  'page-penguins-more': { text: 'Penguins do not fly in the air. They use stiff wings like flippers to swim.' },
  'page-penguins-snippet': { text: 'Thick feathers and fat under the skin keep penguins warm.' },

  'page-penguin-mugs-title': { text: 'Penguin mugs' },
  'page-penguin-mugs-body': { text: 'Pretend mugs painted with cute penguins for warm drinks.' },
  'page-penguin-mugs-more': { text: 'This is a pretend ad, not a page about real penguins.' },
  'page-penguin-mugs-snippet': { text: 'Cute painted cups with smiling penguins for warm cocoa.' },

  'page-whales-title': { text: 'Blue whales' },
  'page-whales-body': {
    text: 'Blue whales are the biggest animals known to have lived on Earth. They eat tiny shrimp-like animals called krill.',
  },
  'page-whales-more': { text: 'They gulp ocean water and push it out through baleen plates to trap the krill.' },
  'page-whales-snippet': { text: 'Blue whales eat tiny shrimp-like sea animals called krill.' },

  'page-whale-pillows-title': { text: 'Whale pillows' },
  'page-whale-pillows-body': { text: 'Soft pretend pillows shaped like smiling blue whales.' },
  'page-whale-pillows-more': { text: 'This is a pretend ad, not a page about real whales.' },
  'page-whale-pillows-snippet': { text: 'Soft blue whale pillows sized just right for a cozy bed.' },

  'page-icebergs-title': { text: 'Icebergs' },
  'page-icebergs-body': {
    text: 'An iceberg is a big piece of freshwater ice floating in the ocean. About nine parts in ten stay underwater.',
  },
  'page-icebergs-more': { text: 'Only the top part peeks above the waves.' },
  'page-icebergs-snippet': { text: 'Most of a floating iceberg sits hidden beneath the cold sea.' },

  'page-pond-stickers-title': { text: 'Pond stickers' },
  'page-pond-stickers-body': { text: 'Shiny pretend stickers of frogs and water lilies for notebooks.' },
  'page-pond-stickers-more': { text: 'This is a pretend ad. It is not a page about tadpoles.' },
  'page-pond-stickers-snippet': { text: 'Shiny frog and lily stickers made for plain paper notebooks.' },

  // Earth and rock cluster.
  'page-volcanoes-title': { text: 'Volcanoes' },
  'page-volcanoes-body': { text: 'A volcano is an opening in Earth where hot melted rock, ash, and gas can come out.' },
  'page-volcanoes-more': { text: 'Melted rock is called magma underground and lava once it reaches the surface.' },

  'page-rocks-title': { text: 'Rocks' },
  'page-rocks-body': {
    text: 'Scientists group rocks into three kinds: igneous from cooled melted rock, sedimentary from pressed layers, and metamorphic changed by heat and pressure.',
  },
  'page-rocks-more': { text: 'Many rocks take millions of years to form.' },

  'page-islands-title': { text: 'Islands' },
  'page-islands-body': { text: 'An island is a piece of land with water all around it.' },
  'page-islands-more': { text: 'Some islands form when underwater volcanoes grow tall enough to rise above the sea.' },

  'page-sand-title': { text: 'Sand' },
  'page-sand-body': { text: 'Sand is made of tiny grains of worn-down rocks, minerals, and shells.' },
  'page-sand-more': {
    text: 'Wind and ocean waves break larger rocks into smaller pieces over long stretches of time.',
  },

  // Search topic headings.
  'topic-frogs': { text: 'frogs' },
  'topic-bees': { text: 'bees' },
  'topic-whales': { text: 'whales' },
  'topic-penguins': { text: 'penguins' },
  'topic-tadpoles': { text: 'tadpoles' },
  'topic-rainbows': { text: 'rainbows' },

  // Toy Videos recommendation feed page.
  'page-videos-title': { text: 'Toy videos' },
  'page-videos-body': {
    text: 'Tap toy video cards to see how a suggestion list changes from what you tap.',
  },
  feedUpNext: { text: 'Up next for you' },
  feedAllTopics: { text: 'Browse all topics' },
  feedWhyHeading: { text: 'Why am I seeing this?' },
  feedWhyEmpty: { text: 'Mixed topics, because you have not tapped a video yet.' },
  feedWhyBecause: { text: 'Picked from what you tapped:' },
  feedShowAll: { text: 'Show all topics' },
  feedTopicAnimals: { text: 'Animals' },
  feedTopicSpace: { text: 'Space' },
  feedTopicCrafts: { text: 'Crafts' },
  feedTopicMusic: { text: 'Music' },
  'video-vid-otters': { text: 'Baby otters swim' },
  'video-vid-owls': { text: 'Quiet owl flight' },
  'video-vid-frogs': { text: 'Frog pond jumps' },
  'video-vid-moon': { text: 'Moon craters' },
  'video-vid-planets': { text: 'Rings of Saturn' },
  'video-vid-rocket': { text: 'Model rocket lift' },
  'video-vid-origami': { text: 'Paper kite fold' },
  'video-vid-clay': { text: 'Pinch clay bowl' },
  'video-vid-paint': { text: 'Mix leaf paint' },
  'video-vid-drums': { text: 'Steady drum beat' },
  'video-vid-guitar': { text: 'Three guitar chords' },
  'video-vid-flute': { text: 'Woodland flute tune' },
});
