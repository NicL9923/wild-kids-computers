import { describe, expect, it } from 'vitest';
import { LEARNED_EXCEPTIONS, untaughtWordsInText } from '../../reading/phonics.ts';
import { ANSWER, generateLevel, MAX_DIFFICULTY, storiesForDifficulty } from './level.ts';
import { STORIES, storyById } from './stories.ts';
import { storyHandle } from './strings.ts';

const SEEDS = Array.from({ length: 200 }, (_, index) => index * 1_823 + 29);

describe('short-stories catalog', () => {
  it('has 18 unique stories (3 per difficulty) with 4 to 6 pages each', () => {
    expect(STORIES).toHaveLength(18);
    expect(new Set(STORIES.map((story) => story.id)).size).toBe(18);
    for (let difficulty = 1; difficulty <= MAX_DIFFICULTY; difficulty += 1) {
      expect(storiesForDifficulty(difficulty).length, `level ${String(difficulty)}`).toBe(3);
    }
    for (const story of STORIES) {
      expect(story.pages.length, story.id).toBeGreaterThanOrEqual(4);
      expect(story.pages.length, story.id).toBeLessThanOrEqual(6);
      expect(storyHandle(`${story.id}-title`).text).toBe(story.title);
      expect(storyHandle(`${story.id}-q`).text).toBe(story.question.prompt);
      expect(new Set([story.question.answer, story.question.wrong1, story.question.wrong2]).size, story.id).toBe(3);
    }
  });

  it('uses only decodable words taught by each story phonics step on every story page', () => {
    const violations: string[] = [];
    for (const story of STORIES) {
      for (const [index, page] of story.pages.entries()) {
        const bad = untaughtWordsInText(page.text, story.phonicsStep, LEARNED_EXCEPTIONS);
        for (const entry of bad) {
          violations.push(
            `${story.id} p${String(index + 1)} (step ${String(story.phonicsStep)}): "${entry.word}" untaught [${entry.untaught.join(', ')}]`,
          );
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it('includes 3 story-order cards and a why question on levels 5 and 6', () => {
    for (const story of STORIES.filter((entry) => entry.difficulty >= 5)) {
      expect(
        story.orderCards?.map((card) => card.id),
        story.id,
      ).toEqual(['first', 'next', 'last']);
      expect(story.question.prompt, story.id).toMatch(/^Why /);
    }
  });
});

describe('short-stories generateLevel', () => {
  it.each([1, 2, 3, 4, 5, 6])('at difficulty %i reaches every story and shuffles answer slots', (difficulty) => {
    const seenStories = new Set<string>();
    const answerSlots = new Set<number>();
    for (const seed of SEEDS) {
      const level = generateLevel(seed, difficulty, 'band-6-8');
      const story = storyById(level.storyId);
      expect(story.difficulty).toBe(difficulty);
      seenStories.add(level.storyId);
      answerSlots.add(level.answerOrder.indexOf(ANSWER));
      expect(level.cardOrder !== undefined).toBe(difficulty >= 5);
      expect(level.cardOrder?.join(',')).not.toBe('first,next,last');
    }
    expect(seenStories.size).toBe(3);
    expect([...answerSlots].toSorted((a, b) => a - b)).toEqual([0, 1, 2]);
  });

  it('repeats a round for the same seed', () => {
    expect(generateLevel(7, 5, 'band-6-8')).toEqual(generateLevel(7, 5, 'band-6-8'));
  });

  it.each([0, MAX_DIFFICULTY + 1, 2.5])('rejects difficulty %s', (difficulty) => {
    expect(() => generateLevel(1, difficulty, 'band-6-8')).toThrow(/difficulty 1 to 6, not/);
  });
});
