import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('run-a-home-for-a-week', {
  title: { text: 'Run a home for a week' },
  goal: {
    text: 'Compares unit prices and builds a weekly plan for meals, laundry, cleaning, and a small home repair within budget.',
    silent: 'parent',
  },
  instruction: { text: 'Use unit prices and the weekly budget to plan a week at home.' },
  instructionUnit: { text: 'Tap the shelf tag with the lowest cost per ounce or per load.' },
  instructionPlan: {
    text: 'Build the week plan from scratch by picking one option in each category so everything fits the budget.',
  },
  finishLine: { text: 'You used unit prices to plan meals, chores, and a small repair within a weekly budget.' },
  togetherLine: {
    text: 'Check shelf tags on your next grocery trip and compare the unit price on two sizes of one item.',
  },
  docTitle: { text: 'Weekly Home Planner', silent: 'decorative' },
  shelfTitle: { text: 'Market Shelf Price Tags', silent: 'decorative' },
  budgetLabel: { text: 'Weekly budget', silent: 'decorative' },
  spentLabel: { text: 'Planned total', silent: 'decorative' },
  leftLabel: { text: 'Remaining', silent: 'decorative' },
  catMeals: { text: 'Meals for the week', silent: 'decorative' },
  catLaundry: { text: 'Laundry supplies', silent: 'decorative' },
  catCleaning: { text: 'Cleaning basics', silent: 'decorative' },
  slotEmpty: { text: 'Not chosen yet', silent: 'decorative' },
  repairWasher: { text: 'Leaky faucet washer kit', silent: 'decorative' },
  repairFilter: { text: 'Furnace air filter replacement', silent: 'decorative' },
  repairBulbs: { text: 'LED light bulb pack', silent: 'decorative' },
  repairDraft: { text: 'Door weatherstrip tape', silent: 'decorative' },

  'meal-bulk': { text: 'Oats, rice, beans, eggs, and vegetables (cook at home)', silent: 'decorative' },
  'meal-mid': { text: 'Home staples plus two frozen dinners', silent: 'decorative' },
  'meal-takeout': { text: 'Mostly takeout meals and single-serve snacks', silent: 'decorative' },
  'meal-spoil': { text: 'Giant bulk crate (lowest per lb, too much for one week)', silent: 'decorative' },

  'laundry-conc': { text: 'Liquid detergent bottle (40 loads)', silent: 'decorative' },
  'laundry-pods': { text: 'Single-use pods tub (20 loads)', silent: 'decorative' },
  'laundry-dropoff': { text: 'Drop-off wash and fold service (1 week)', silent: 'decorative' },

  'clean-basic': { text: 'Concentrated all-purpose bottle plus reusable cloths', silent: 'decorative' },
  'clean-wipes': { text: 'Disposable scented wipe canisters', silent: 'decorative' },
  'clean-kit': { text: 'Specialty single-surface spray bundle', silent: 'decorative' },

  'item-oats': { text: 'Rolled oats', silent: 'decorative' },
  'item-rice': { text: 'Brown rice', silent: 'decorative' },
  'item-soap': { text: 'Laundry detergent', silent: 'decorative' },
  'item-beans': { text: 'Dried black beans', silent: 'decorative' },
  packSmall: { text: 'Small pack', silent: 'decorative' },
  packMedium: { text: 'Medium pack', silent: 'decorative' },
  packFamily: { text: 'Large pantry pack', silent: 'decorative' },

  qUnitPrice: { text: 'Which shelf tag gives the lowest unit price (least cost per ounce or per load)?' },
  tapTagHint: { text: 'Tap one of the three shelf tags above.', silent: 'decorative' },
  whyUnitPriceHigher: { text: 'Divide price by ounces or loads. Another shelf tag costs less per unit.' },
  nudgeIncomplete: { text: 'Pick one option for meals, laundry, and cleaning before checking the plan.' },
  nudgeSpoilTrap: {
    text: 'That giant bulk crate has a low price per pound, yet its total breaks the weekly budget and spoils before one person can use it.',
  },
  nudgeOverBudget: {
    text: 'Your weekly total is over budget. Switch to a lower unit-price option in one of the categories.',
  },
  nudgeHint: { text: 'Pick the lower unit-price home options so the remaining budget is at least zero.' },
  explainUnitPrice: {
    text: 'Divide the shelf price by the number of ounces or loads to find the unit price. Larger pantry packs often cost less per unit.',
  },
  explainWeekBalanced: {
    text: 'Comparing unit prices on meals and supplies leaves room in the weekly budget for chores and small home repairs.',
  },
  explainWeekSpoil: {
    text: 'A low unit price only saves money if you can afford the upfront total and use the food before it spoils.',
  },
  officialSource: {
    text: 'USDA food plans and local consumer unit-pricing guides for grocery budgeting.',
    silent: 'decorative',
  },
});
