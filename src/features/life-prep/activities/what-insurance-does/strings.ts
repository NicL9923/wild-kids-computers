import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('what-insurance-does', {
  title: { text: 'What insurance does' },
  goal: {
    text: 'Matches risks to coverage types, works out a deductible on a covered claim, and spots policy exclusions.',
    silent: 'parent',
  },
  instruction: { text: 'Read the pretend Cedar Creek insurance policy and answer the question.' },
  finishLine: { text: 'You checked premiums, deductibles, and exclusions on pretend insurance policies.' },
  togetherLine: {
    text: 'Look at a sample declarations page together and find the premium, deductible, and exclusions.',
  },
  docTitle: { text: 'Cedar Creek Policy Declarations', silent: 'decorative' },
  rowPolicyType: { text: 'Policy type', silent: 'decorative' },
  rowPremium: { text: 'Monthly premium', silent: 'decorative' },
  rowDeductible: { text: 'Deductible (you pay first)', silent: 'decorative' },
  rowLimit: { text: 'Coverage limit', silent: 'decorative' },
  rowCovered: { text: 'Covered events', silent: 'decorative' },
  rowExcluded: { text: 'Exclusions (left out)', silent: 'decorative' },
  eventHeading: { text: 'What happened', silent: 'decorative' },
  planALabel: { text: 'Plan A (Lower Deductible)', silent: 'decorative' },
  planBLabel: { text: 'Plan B (Higher Deductible)', silent: 'decorative' },

  'type-renters': { text: 'Renters insurance' },
  'type-auto': { text: 'Auto insurance' },
  'type-health': { text: 'Health insurance' },
  'covered-renters': {
    text: 'Fire, smoke, and theft of personal belongings inside your apartment.',
    silent: 'decorative',
  },
  'excluded-renters': { text: 'Flooding from rising water, earthquakes, and pest damage.', silent: 'decorative' },
  'covered-auto': { text: 'Crash damage and liability to others after a covered collision.', silent: 'decorative' },
  'excluded-auto': { text: 'Normal wear and tear (worn brakes, bald tires, engine age).', silent: 'decorative' },
  'covered-health': { text: 'In-network clinic visits, urgent care, and hospital treatment.', silent: 'decorative' },
  'excluded-health': { text: 'Cosmetic procedures and non-emergency out-of-network care.', silent: 'decorative' },

  'risk-renters': {
    text: 'A laptop and bike are stolen from a rented apartment. Which type of insurance covers personal belongings?',
  },
  'risk-auto': {
    text: 'A driver hits another parked car and damages its bumper. Which type of insurance covers liability and crash repair?',
  },
  'risk-health': {
    text: 'Someone sprains an ankle and needs an urgent care X-ray. Which type of insurance helps pay medical bills?',
  },

  'claim-renters-theft': {
    text: 'A thief breaks into the apartment and steals a laptop and gear.',
    silent: 'decorative',
  },
  'claim-renters-flood': {
    text: 'A river floods the ground-floor apartment and ruins furniture.',
    silent: 'decorative',
  },
  'claim-auto-crash': { text: 'A covered collision dents the car door and headlight.', silent: 'decorative' },
  'claim-auto-wear': { text: 'The car brake pads wear down after five years of driving.', silent: 'decorative' },
  'claim-health-er': { text: 'An in-network urgent care visit and X-ray after a fall.', silent: 'decorative' },
  'claim-health-cosmetic': { text: 'An elective cosmetic procedure listed under exclusions.', silent: 'decorative' },

  qInsurerPays: { text: 'How much does the insurance company pay on this claim?' },
  qAnnualCompare: {
    text: 'Over 12 months with one covered claim, which plan costs less in total (12 monthly premiums plus your deductible)?',
  },
  choicePlanA: { text: 'Plan A costs less for the year' },
  choicePlanB: { text: 'Plan B costs less for the year' },
  choiceSameYear: { text: 'Both plans cost the exact same' },

  explainMatch: {
    text: 'Each policy transfers a specific kind of financial risk: renters for belongings, auto for vehicles and liability, health for medical care.',
  },
  explainDeductible: {
    text: 'On a covered claim, you pay your deductible first. The insurer pays the remaining covered loss up to the policy limit.',
  },
  explainBelowDeductible: {
    text: 'When a covered loss is smaller than the deductible, you pay the full repair and the insurer pays $0.',
  },
  explainExcluded: {
    text: 'Always read the exclusions section. If an event is left out of the policy, the insurer pays $0 even when you paid every premium.',
  },
  explainAnnual: {
    text: 'Compare the whole year: 12 monthly premiums plus any deductible you pay if a claim happens.',
  },
  officialSource: {
    text: 'Your state insurance department and the National Association of Insurance Commissioners (NAIC). Policies and laws differ by place.',
    silent: 'decorative',
  },
});
