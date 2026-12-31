import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('run-a-home-for-a-week', {
  title: { text: 'Run a home for a week' },
  goal: {
    text: 'Compares unit prices and plans meals, laundry, cleaning, and a small home repair within a weekly budget.',
    silent: 'parent',
  },
  instruction: { text: 'Use unit prices and the weekly budget to plan a week in Cedar Creek.' },
  instructionUnit: { text: 'Compare the unit prices on the shelf and choose the best value per unit.' },
  instructionPlan: {
    text: 'Choose one option in each category so meals, chores, and any repair stay inside the weekly budget.',
  },
  finishLine: { text: 'You used unit prices to plan meals, chores, and a small repair within a weekly budget.' },
  togetherLine: {
    text: 'Check shelf tags on your next grocery trip and compare the unit price on two sizes of one item.',
  },
  docTitle: { text: 'Cedar Creek Weekly Home Plan', silent: 'decorative' },
  shelfTitle: { text: 'Maple Grove Market Shelf Comparison', silent: 'decorative' },
  budgetLabel: { text: 'Weekly budget', silent: 'decorative' },
  spentLabel: { text: 'Selected total', silent: 'decorative' },
  leftLabel: { text: 'Remaining', silent: 'decorative' },
  catMeals: { text: 'Meals for the week', silent: 'decorative' },
  catLaundry: { text: 'Laundry supplies', silent: 'decorative' },
  catCleaning: { text: 'Cleaning basics', silent: 'decorative' },
  repairHeading: { text: 'Required small home repair', silent: 'decorative' },
  repairWasher: { text: 'Leaky faucet washer kit', silent: 'decorative' },
  repairFilter: { text: 'Furnace air filter replacement', silent: 'decorative' },
  repairBulbs: { text: 'LED light bulb pack', silent: 'decorative' },
  repairDraft: { text: 'Door weatherstrip tape', silent: 'decorative' },

  'meal-bulk': { text: 'Oats, rice, beans, eggs, and vegetables (cook at home)', silent: 'decorative' },
  'meal-mid': { text: 'Home staples plus two frozen dinners', silent: 'decorative' },
  'meal-takeout': { text: 'Mostly takeout meals and single-serve snacks', silent: 'decorative' },
  'meal-spoil': { text: 'Giant bulk crate (lowest per lb, but too much for one week)', silent: 'decorative' },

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

  qUnitPrice: { text: 'Which package has the lowest unit price (least cost per ounce or per load)?' },
  nudgeOverBudget: {
    text: 'Your weekly total is over budget. Switch to a lower-cost option in one of the categories.',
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
