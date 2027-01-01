// @vitest-environment jsdom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { documentNames } from '../../core/platform/names.ts';
import type { ActivityProgress } from '../../core/storage/schemas.ts';
import { activityById } from '../../registry/activities.ts';
import { strings as homeStrings } from '../home/strings.ts';
import { json, savedProfiles } from '../testing/shellHarness.tsx';
import { strings } from './strings.ts';
import { TOGETHER_LINES } from './togetherLines.ts';
import { FOX, lookAt, openCorner, openTab, OWL, OWL_CHOICE, region } from './testing/openCorner.tsx';

afterEach(cleanup);

const round = (mistakes: number, hintsUsed: number) => ({ mistakes, hintsUsed, at: 0 });

function played(rounds: ActivityProgress['recentRounds'], day: string): ActivityProgress {
  return { recentRounds: rounds, daysPracticed: [day], furthestStep: 0, difficulty: 1 };
}

const struggled = played([round(4, 1), round(3, 0), round(1, 1)], '2026-11-10');
const alone = played([round(0, 0), round(0, 0), round(0, 0)], '2026-11-12');

const documents = {
  ...savedProfiles([FOX, OWL], FOX.id),
  [documentNames.progress(FOX.id)]: json({
    version: 1,
    activities: { 'find-the-key': struggled, 'count-the-flowers': alone },
  }),
  [documentNames.activity(FOX.id, 'field-guide')]: json({
    version: 1,
    state: {
      completed: ['five-senses-band-3-5', 'skeleton-band-6-8', 'muscles-band-6-8'],
      confirmed: [],
      days: { 'skeleton-band-6-8': '2026-11-08', 'muscles-band-6-8': '2026-11-11' },
      pages: {},
    },
  }),
};

const activity = (id: string) => {
  const found = activityById(id);
  if (found === undefined) throw new Error(`No activity ${id}.`);
  return found;
};

describe('the overview of one child', () => {
  it('names games as children see them, says what was practiced, and how it goes, with no scores', async () => {
    await openCorner({ documents });
    const games = region(strings.gamesLately);
    const rows = games.getAllByRole('listitem').map((row) => row.textContent);
    // Newest first.
    expect(rows[0]).toContain(activity('count-the-flowers').title.text);
    expect(rows[0]).toContain(homeStrings['place-early-learning'].text);
    expect(rows[0]).toContain(`${strings.practicing.text} ${activity('count-the-flowers').goal.text}`);
    expect(rows[0]).toContain(strings['often-alone'].text);
    expect(rows[1]).toContain(activity('find-the-key').title.text);
    expect(rows[1]).toContain(homeStrings['place-computer-skills'].text);
    expect(rows[1]).toContain(strings['still-helped'].text);
    expect(rows.join()).not.toMatch(/\d|score|point|star|level/i);
  });

  it('opens with plain sentences covering worked on, came easily, still hard, and no scores or comparisons', async () => {
    await openCorner({ documents });
    const text = screen.getByRole('region', { name: strings.overviewSummary.text }).textContent ?? '';
    expect(text).toContain(`${strings.overviewWorkedOn.text} Count the flowers and Find the key.`);
    expect(text).toContain(`${strings.overviewCameEasily.text} Count the flowers.`);
    expect(text).toContain(`${strings.overviewStillHard.text} Find the key.`);
    expect(text).not.toMatch(/\d|%|score|point|star|gifted|behind|compare|better than/i);
  });

  it('suggests one thing to do together, from the game the child still gets help with', async () => {
    await openCorner({ documents });
    const together = region(strings.tryTogether);
    const line = TOGETHER_LINES.get('find-the-key');
    expect(await together.findByText(line?.text ?? '')).toBeTruthy();
    expect(together.getByText(`${strings.fromStillHelped.text} ${activity('find-the-key').title.text}.`)).toBeTruthy();
  });

  it('lists the two newest Field guide lessons, and all of them when asked', async () => {
    await openCorner({ documents });
    const lessons = region(strings.lessons);
    await lessons.findByText('Muscles that pull', { exact: false });
    expect(lessons.getAllByRole('listitem')).toHaveLength(2);
    fireEvent.click(lessons.getByRole('button', { name: strings.lessonsAll.text }));
    expect(lessons.getAllByRole('listitem')).toHaveLength(3);
    fireEvent.click(lessons.getByRole('button', { name: strings.lessonsFewer.text }));
    expect(lessons.getAllByRole('listitem')).toHaveLength(2);
  });

  it('says plainly when a child has not played yet, and still offers something to do', async () => {
    await openCorner({ documents });
    lookAt(OWL_CHOICE);
    expect(await screen.findByText(strings.gamesEmpty.text)).toBeTruthy();
    expect(await region(strings.picturesLately).findByText(strings.picturesEmpty.text)).toBeTruthy();
    expect(await region(strings.lessons).findByText(strings.lessonsEmpty.text)).toBeTruthy();
    expect(await region(strings.tryTogether).findByText(strings.togetherFirst.text)).toBeTruthy();
  });

  it('shows the same games on the skills page with Try together lines and a closed Not tried yet section', async () => {
    await openCorner({ documents });
    openTab('skills');
    const skills = region(strings.skills);
    expect(await skills.findByText(activity('find-the-key').title.text)).toBeTruthy();
    expect(skills.getAllByRole('heading', { name: homeStrings['place-early-learning'].text }).length).toBe(2);
    expect(skills.getAllByRole('heading', { name: homeStrings['place-computer-skills'].text }).length).toBe(2);
    expect(skills.getByText(strings['still-helped'].text)).toBeTruthy();
    const findLine = TOGETHER_LINES.get('find-the-key');
    expect(skills.getByText(`${strings.tryTogether.text}: ${findLine?.text ?? ''}`)).toBeTruthy();
    const countLine = TOGETHER_LINES.get('count-the-flowers');
    expect(skills.getByText(`${strings.tryTogether.text}: ${countLine?.text ?? ''}`)).toBeTruthy();

    const notTried = skills.getByText(strings.notTriedYet.text).closest('details');
    if (notTried === null) throw new Error('Missing Not tried yet details.');
    expect(notTried.open).toBe(false);
    // No counts like "3 of 25".
    expect(notTried.textContent).not.toMatch(/\d+ of \d+/i);
    notTried.open = true;
    expect(notTried.textContent).toContain(activity('wake-the-meadow').goal.text);
    expect(notTried.textContent).not.toContain(activity('find-the-key').goal.text);
  });
});
