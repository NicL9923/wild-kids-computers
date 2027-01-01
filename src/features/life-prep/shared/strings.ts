import { defineStrings } from '../../../core/strings/defineStrings.ts';

/**
 * Shared UI labels and gentle prompts used across all ten Life prep activities.
 * Plain, direct teen-respectful wording. No em dashes, no scolding, no rewards.
 */
export const strings = defineStrings('life-prep-shared', {
  pretendStamp: { text: 'CEDAR CREEK', silent: 'decorative' },
  townBanner: {
    text: 'Pretend numbers for practice. Real rules differ by place.',
    silent: 'decorative',
  },
  officialSourceLabel: { text: 'For real figures in the United States, check:', silent: 'decorative' },
  next: { text: 'Next' },
  done: { text: 'Continue' },
  check: { text: 'Check plan' },
  reset: { text: 'Reset' },
  clearShortlist: { text: 'Clear shortlist' },
  savedOnDevice: { text: 'Saved on this device', silent: 'decorative' },
  answersLabel: { text: 'Choices', silent: 'decorative' },
  documentRegion: { text: 'Practice document', silent: 'decorative' },
  taskRegion: { text: 'Your task', silent: 'decorative' },
  tryAnother: { text: 'Check the document again and try another choice.' },
  hereItIs: { text: 'Here is the matching answer.' },
  stepPrefix: { text: 'Step', silent: 'decorative' },
  ofSeparator: { text: 'of', silent: 'decorative' },
  fillBlank: { text: 'Fill in', silent: 'decorative' },
  assumptionsPrefix: {
    text: 'Assumptions: monthly rate is APR divided by 12, no fees, no new charges.',
    silent: 'decorative',
  },
});
