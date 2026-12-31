import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('apply-for-a-first-job', {
  title: { text: 'Apply for a first job' },
  goal: {
    text: 'Helps a pretend applicant choose what belongs on a one-page résumé and which honest interview answer fits.',
    silent: 'parent',
  },
  instruction: { text: 'Help the pretend Cedar Creek applicant prepare a one-page résumé and interview answers.' },
  finishLine: { text: 'You prepared a clean one-page résumé and honest interview answers for a pretend applicant.' },
  togetherLine: {
    text: 'Practice two common interview questions aloud together using real school, club, or volunteer examples.',
  },
  docTitle: { text: 'Pretend One-Page Résumé Draft', silent: 'decorative' },
  privacyNote: { text: 'Pretend applicant only. Never enter your own private details.', silent: 'decorative' },
  applyingForLabel: { text: 'Applying for', silent: 'decorative' },
  contactLabel: { text: 'Contact', silent: 'decorative' },
  skillsLabel: { text: 'Experience and strengths', silent: 'decorative' },
  draftBullet1: {
    text: 'Organized book returns and shelf labels as a school library volunteer (2025 - 2026).',
    silent: 'decorative',
  },
  draftBullet2: {
    text: 'Helped track snack stand inventory and change for weekend youth soccer games.',
    silent: 'decorative',
  },
  draftBullet3: {
    text: 'Available after school weekdays and Saturday mornings; reliable transit.',
    silent: 'decorative',
  },

  qAddResume: { text: 'Which item strengthens this one-page résumé for a first job?' },
  'add-good-action': { text: 'Volunteer tutoring younger students twice a week, showing patience and reliability.' },
  'add-good-tools': { text: 'Completed shop safety workshop and helped maintain neighborhood bicycles.' },
  'add-bad-ssn': { text: 'Full Social Security number and bank account number at the top of the page.' },
  'add-bad-exaggerate': { text: 'Claim five years of manager experience even though this is a first job.' },
  'add-bad-hobby': { text: 'A three-page list of every video game finished since fifth grade.' },

  qRemoveResume: {
    text: 'One line on this draft résumé should be removed before sending it. Which line should come off?',
  },
  'rem-keep-email': { text: 'Clear contact email using first and last name (pretend Cedar Creek address).' },
  'rem-keep-volunteer': { text: 'Summer park cleanup volunteer (12 Saturdays, worked on a 5-person crew).' },
  'rem-keep-avail': { text: 'Available 15 hours per week after school and on Saturdays.' },
  'rem-drop-ssn': { text: 'Private Social Security number and home door code printed under the name.' },
  'rem-drop-email': { text: 'Joke email address and a note saying references can wait until next month.' },
  'rem-drop-boss': { text: 'A paragraph complaining about an old coach who gave too many drills.' },

  qInterviewShift: {
    text: 'Interview question: "What would you do if a school exam conflicts with a scheduled shift?"',
  },
  'int-shift-good': {
    text: 'Tell the manager as soon as I see the exam date and offer to trade shifts or cover another day.',
  },
  'int-shift-a': { text: 'Stay quiet and text five minutes before the shift starts.' },
  'int-shift-b': { text: 'Skip the exam and never mention scheduling needs.' },
  'int-shift-c': { text: 'Ask a friend to show up in my uniform instead.' },

  qInterviewLearn: {
    text: 'Interview question: "This role uses a cash register you have not used yet. How do you handle that?"',
  },
  'int-learn-good': {
    text: 'Be honest that it is new to me, take careful notes during training, and ask before guessing.',
  },
  'int-learn-a': { text: 'Say I already know every register so they hire me faster.' },
  'int-learn-b': { text: 'Wait until a customer is in line and press buttons until something opens.' },
  'int-learn-c': { text: 'Say I only want shifts where I never have to learn new tools.' },

  qInterviewTeam: { text: 'Interview question: "Tell me about a time you helped a team finish a busy task."' },
  'int-team-good': {
    text: 'Give a short real example from a school club or volunteer shift, naming what I did and the result.',
  },
  'int-team-a': { text: 'Say I prefer working alone and never ask teammates for help.' },
  'int-team-b': { text: 'List every teammate who moved too slowly on my last project.' },
  'int-team-c': { text: 'Give a one-word answer and wait silently.' },

  explainAdd: {
    text: 'A strong first résumé fits on one page and highlights real volunteer work, school projects, and honest skills, without private ID numbers.',
  },
  explainRemove: {
    text: 'Keep private numbers like a Social Security number off a résumé, use a plain email, and stay professional about past teams.',
  },
  explainInterview: {
    text: 'Hiring managers look for honesty, early communication, willingness to learn, and concrete examples from school or volunteering.',
  },
  officialSource: {
    text: 'U.S. Department of Labor YouthRules and your local public library or career center for youth work rules and résumé help.',
    silent: 'decorative',
  },
});
