import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('rent-a-place', {
  title: { text: 'Rent a place' },
  goal: {
    text: 'Adds up upfront move-in costs and marks risky clauses directly on a sample apartment lease.',
    silent: 'parent',
  },
  instruction: { text: 'Review the apartment lease carefully before signing.' },
  finishLine: { text: 'You added move-in costs and spotted risky lines on sample leases.' },
  togetherLine: {
    text: 'Look up your city or state tenant handbook together to see local rules on deposits and entry notice.',
  },
  docTitle: { text: 'Residential Rental Agreement', silent: 'decorative' },
  unitLabel: { text: 'Unit', silent: 'decorative' },
  unitElm: { text: 'Elm Street Studio', silent: 'decorative' },
  unitOak: { text: 'Oak Terrace 1-Bedroom', silent: 'decorative' },
  unitPine: { text: 'Pine Court Shared 2-Bedroom', silent: 'decorative' },
  rowRent: { text: 'First month rent', silent: 'decorative' },
  rowDeposit: { text: 'Security deposit', silent: 'decorative' },
  rowKeyFee: { text: 'Application and key check fee', silent: 'decorative' },
  rowUtilities: { text: 'Estimated monthly utilities (not included)', silent: 'decorative' },
  rowMoveInTotal: { text: 'Total upfront move-in cash', silent: 'decorative' },
  rowMonthlyTotal: { text: 'Total monthly housing cost', silent: 'decorative' },
  leaseHeading: { text: 'Lease Clauses', silent: 'decorative' },
  sigTenant: { text: 'Tenant Signature', silent: 'decorative' },
  sigDate: { text: 'Date', silent: 'decorative' },
  clauseChecklistTitle: { text: 'Watch for red flags', silent: 'decorative' },
  clauseCheck1: { text: 'Deposits should be refundable unless there is real damage.', silent: 'decorative' },
  clauseCheck2: {
    text: 'Landlords normally give advance notice and handle major building repairs.',
    silent: 'decorative',
  },
  clauseCheck3: { text: 'Never wire money before touring inside the apartment.', silent: 'decorative' },

  'safe-notice': {
    text: 'Landlord gives at least 24 hours written notice before entering for non-emergency repairs.',
  },
  'safe-deposit': {
    text: 'Unused security deposit is returned with an itemized list within 30 days after move-out.',
  },
  'safe-repairs': {
    text: 'Landlord keeps heating, plumbing, roof, and locks in safe working order.',
  },
  'safe-rent-date': {
    text: 'Rent is due on the 1st of each month with a written receipt on request.',
  },
  'safe-walkthrough': {
    text: 'Tenant and landlord sign a move-in checklist noting existing wear before keys change hands.',
  },

  'why-safe-notice': {
    text: 'Advance notice before entry is a normal protection. Look for a risky line on the lease.',
  },
  'why-safe-deposit': { text: 'Returning unused deposit with an itemized list is fair. Check the other clauses.' },
  'why-safe-repairs': {
    text: 'The landlord maintaining heating, plumbing, and locks is standard. Check another clause.',
  },
  'why-safe-rent-date': { text: 'A set due date with a written receipt is normal and helpful. Check another clause.' },
  'why-safe-walkthrough': { text: 'Signing a move-in checklist protects your deposit. Look for a risky clause.' },
  whyCostMoveIn: {
    text: 'Add first month rent, the security deposit, and any listed upfront fee. Leave out monthly utilities.',
  },
  whyCostMonthly: {
    text: 'Add one month of rent plus estimated monthly utilities. Do not include the one-time deposit.',
  },

  'risky-no-deposit': {
    text: 'No security deposit will be returned for any reason, even if the apartment is spotless.',
  },
  'risky-enter-anytime': {
    text: 'Landlord may enter the apartment at any time, day or night, without advance notice.',
  },
  'risky-all-repairs': {
    text: 'Tenant must pay for all roof, furnace, and main plumbing repairs during the lease.',
  },
  'risky-auto-renew': {
    text: 'Lease renews automatically for another full year with no reminder unless 90-day notice is mailed.',
  },
  'risky-wire-sight-unseen': {
    text: 'Send the full security deposit by wire transfer before touring inside the apartment.',
  },

  qMoveInCost: { text: 'Fill in the upfront move-in cash needed (first month rent, deposit, and listed fee).' },
  qMonthlyWithUtilities: { text: 'Fill in the total monthly housing cost (rent plus estimated utilities).' },
  qSpotRiskyLine: { text: 'Tap the risky clause directly on the lease before signing.' },
  explainMoveIn: {
    text: 'Move-in cash usually includes first month rent plus a security deposit and any listed upfront fees.',
  },
  explainMonthly: {
    text: 'Always check whether heat, water, or electricity are included in rent before comparing apartments.',
  },
  'explain-risky-no-deposit': {
    text: 'A security deposit protects against real damage beyond normal wear. Keeping it for any reason is a major red flag.',
  },
  'explain-risky-enter-anytime': {
    text: 'Most places require advance notice (often 24 to 48 hours) before landlord entry except in real emergencies.',
  },
  'explain-risky-all-repairs': {
    text: 'Landlords are generally responsible for major building systems like heat, plumbing, and the roof.',
  },
  'explain-risky-auto-renew': {
    text: 'Silent full-year auto-renewals with long notice windows can lock you into another year unexpectedly.',
  },
  'explain-risky-wire-sight-unseen': {
    text: 'Never wire money or pay a deposit before seeing the inside of the unit and verifying the landlord.',
  },
  officialSource: {
    text: 'The Federal Trade Commission (FTC) renting guides and your state or local tenant rights office. Lease laws differ by place.',
    silent: 'decorative',
  },
});
