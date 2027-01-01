import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('apply-for-a-first-job', {
  title: { text: 'Apply for a first job' },
  goal: {
    text: 'Builds a clean one-page résumé from realistic lines for a sample applicant and weighs reasonable interview answers.',
    silent: 'parent',
  },
  instruction: { text: 'Build a clean one-page résumé and choose the strongest interview answer.' },
  finishLine: { text: 'You put together a clean one-page résumé and compared realistic interview answers.' },
  togetherLine: {
    text: 'Practice two common interview questions aloud together using real school, club, or volunteer examples.',
  },
  docTitle: { text: 'One-Page Résumé', silent: 'decorative' },
  finishedTag: { text: 'Ready to send', silent: 'decorative' },
  privacyNote: { text: 'Sample applicant only. Never enter your own private details.', silent: 'decorative' },
  applyingForLabel: { text: 'Applying for', silent: 'decorative' },
  contactLabel: { text: 'Contact', silent: 'decorative' },
  skillsLabel: { text: 'Experience and strengths', silent: 'decorative' },
  emptyResumeHint: {
    text: 'Pick three strong lines on the right to assemble this one-page résumé.',
    silent: 'decorative',
  },
  checkResume: { text: 'Check résumé' },
  tapWeakLineHint: { text: 'Tap the weak line directly on the résumé page to take it off.', silent: 'decorative' },

  qBuildResume: { text: 'Select the three strong lines that belong on this one-page résumé.' },
  'build-good-library': {
    text: 'Sorted 200+ book returns and shelf labels weekly as a school library volunteer (2025-2026).',
    speech:
      'Sorted more than two hundred book returns and shelf labels weekly as a school library volunteer, 2025 to 2026.',
  },
  'build-good-cashbox': {
    text: 'Tracked snack-stand inventory and made change during weekend youth soccer games.',
  },
  'build-good-tutor': {
    text: 'Tutored two 6th-grade math students twice a week after school, tracking weekly progress.',
  },
  'build-good-shop': {
    text: 'Completed shop safety training and helped tune and repair neighborhood bicycles.',
  },
  'build-good-avail': {
    text: 'Available 12 hours per week after school and Saturday mornings; reliable bus commute.',
  },
  'build-bad-vague': {
    text: 'Hard-working, motivated student who tries my best at everything I do.',
  },
  'build-bad-privacy': {
    text: 'Includes full date of birth and home apartment gate code under the contact header.',
  },
  'build-bad-old-award': {
    text: 'Placed third in a 5th-grade spelling bee and received a 6th-grade reading certificate.',
  },
  'build-bad-overstate': {
    text: 'Managed the entire school library and supervised all staff during study hall.',
  },

  'why-build-bad-vague': {
    text: 'Phrases like hard-working have no proof behind them. Replace vague claims with a concrete task or result.',
  },
  'why-build-bad-privacy': {
    text: 'Leave birth dates and door codes off a résumé. Name, plain email, and town are enough to apply.',
  },
  'why-build-bad-old-award': {
    text: 'Old elementary awards take up space without showing current skills for this job.',
  },
  'why-build-bad-overstate': {
    text: 'Exaggerating a volunteer helper role as manager can backfire as soon as an employer checks references.',
  },
  whyBuildCount: { text: 'Choose exactly three strong lines so the résumé stays focused and complete.' },
  nudgeBuildHint: {
    text: 'Select the three highlighted lines that show real volunteer tasks, training, or clear availability.',
  },

  qRemoveResume: {
    text: 'One line on this draft résumé should come off before sending. Tap that line on the résumé.',
  },
  'rem-keep-email': { text: 'Plain contact email using first and last name, plus town and state.' },
  'rem-keep-volunteer': { text: 'Summer park cleanup volunteer (12 Saturdays, worked on a 5-person crew).' },
  'rem-keep-avail': { text: 'Available 15 hours per week after school and on Saturdays.' },
  'rem-drop-privacy': { text: 'Date of birth and Social Security number printed under the name.' },
  'rem-drop-email': {
    text: 'Contact email: fast_skater_99@westbrook.example (casual nickname address).',
    speech: 'A contact email with a casual nickname, fast skater ninety-nine.',
  },
  'rem-drop-vague': { text: 'Hard worker who does whatever is asked and never makes any mistakes.' },
  'why-rem-keep-email': { text: 'A plain name email is clear and professional, so keep that line on the résumé.' },
  'why-rem-keep-volunteer': { text: 'Specific volunteer dates and crew work prove reliability, so keep that line.' },
  'why-rem-keep-avail': {
    text: 'Listing your weekly availability helps a manager schedule shifts, so keep that line.',
  },

  qInterviewShift: {
    text: 'Interview question: "What would you do if a school exam conflicts with a scheduled shift?"',
  },
  'int-shift-best': {
    text: 'Tell the manager as soon as I see the exam date and offer to trade shifts or cover another day.',
  },
  'int-shift-ok': {
    text: 'Let the manager know a few days before the exam and ask if I can have that shift off.',
  },
  'int-shift-trap': {
    text: 'Keep the shift anyway and stay up late after work to study, to avoid bothering the manager.',
  },
  'why-int-shift-ok': {
    text: 'Being honest ahead of time is reasonable and polite. Giving notice right away and offering a shift trade is even better because it helps solve the schedule.',
  },
  'why-int-shift-trap': {
    text: 'Hiding a school conflict risks burning out or calling out last minute. Communicating early is more reliable.',
  },

  qInterviewLearn: {
    text: 'Interview question: "This role uses a cash register you have not used yet. How do you handle that?"',
  },
  'int-learn-best': {
    text: 'Be honest that it is new to me, ask to shadow a coworker and take notes during training, and check before guessing.',
  },
  'int-learn-ok': {
    text: 'Be honest that I have not used it yet and wait for someone to show me when my first shift starts.',
  },
  'int-learn-trap': {
    text: 'Tell them you pick up registers fast and will figure it out during the rush, so training takes less time.',
  },
  'why-int-learn-ok': {
    text: 'Being honest is a good start. Offering to shadow and take notes shows initiative and helps you learn accurately.',
  },
  'why-int-learn-trap': {
    text: 'Guessing during a busy line leads to mistakes with customers and cash. Asking during training avoids errors.',
  },

  qInterviewTeam: { text: 'Interview question: "Tell me about a time you helped a team finish a busy task."' },
  'int-team-best': {
    text: 'Share one brief real example from a school club or volunteer shift, naming my task and how it helped the group finish.',
  },
  'int-team-ok': {
    text: 'Tell the interviewer you get along well with everyone and always pitch in when a team gets busy.',
  },
  'int-team-trap': {
    text: 'Explain how I usually take over the whole group project myself so every part goes my way.',
  },
  'why-int-team-ok': {
    text: 'A friendly attitude is reasonable to mention, yet a concrete example gives the interviewer proof of what you actually did.',
  },
  'why-int-team-trap': {
    text: 'Doing everything alone leaves teammates out. Employers look for people who communicate and share the workload.',
  },

  explainBuild: {
    text: 'A strong first résumé fits on one page and backs up strengths with concrete volunteer tasks, training, and clear availability, without private ID numbers.',
  },
  explainRemove: {
    text: 'Keep private numbers, casual nickname emails, and empty claims off a résumé so real experience stands out.',
  },
  explainInterview: {
    text: 'Between two polite answers, the stronger one adds concrete follow-through: early solutions, active learning, or a real example.',
  },
  officialSource: {
    text: 'U.S. Department of Labor YouthRules and your local public library or career center for youth work rules and résumé help.',
    silent: 'decorative',
  },
});
