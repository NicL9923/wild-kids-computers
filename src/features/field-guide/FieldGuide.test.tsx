// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ParentGateProvider } from '../../app/parent-gate/ParentGate.tsx';
import { SessionProvider } from '../../app/session/SessionProvider.tsx';
import { quitWork } from '../../app/kiosk/quitWork.ts';
import { systemScheduler } from '../../core/activityKit/scheduler.ts';
import { platformFor } from '../../platform/testing/appVisibility.ts';
import { createSessionStore } from '../../app/session/sessionStore.ts';
import { createFakeBridge } from '../../app/session/testing/fakeBridge.ts';
import { strings as studio } from '../paint-studio/strings.ts';
import { createAudioEngine } from '../../audio/audioEngine.ts';
import { AudioProvider } from '../../audio/AudioProvider.tsx';
import { CONTINUOUS } from '../../audio/sfx/continuous.ts';
import { ONE_SHOTS } from '../../audio/sfx/oneShots.ts';
import {
  buildTopic,
  lessonPreviewIcons,
  modules,
  topicStringSpecs,
  type ChoiceLesson,
  type Topic,
} from '../../core/curriculum/catalog/index.ts';
import { topicSchema, type PaintGuide, type ProjectTool } from '../../core/curriculum/catalog/schema.ts';
import { journalDocument, type Journal } from '../../core/curriculum/journal.ts';
import { defineStrings } from '../../core/strings/defineStrings.ts';
import type { OpenProjectOptions } from './ProjectStep.tsx';
import { choiceOrder } from '../../core/curriculum/checks.ts';
import { appDocument, type Profile, type Settings } from '../../core/storage/schemas.ts';
import { CatalogIcon } from './CatalogIcon.tsx';
import { encodeColoring } from './coloringPicture.ts';
import { FieldGuide } from './FieldGuide.tsx';
import { labs } from './labs/Lab.tsx';
import type { KeepColoring } from './useColoringKeeper.ts';
import { strings } from './strings.ts';
import { strings as controls } from '../../core/strings/shared/controls.ts';
import { strings as feedback } from '../../core/strings/shared/feedback.ts';
import { activityById, allActivityModules } from '../../registry/activities.ts';
import { settingsDocument } from '../../core/storage/schemas.ts';
import { documentNames } from '../../core/platform/names.ts';

// jsdom has no canvas to draw on. The browser tests read the real picture back.
vi.mock('./coloringPicture.ts', () => ({ encodeColoring: vi.fn<typeof encodeColoring>() }));
const PNG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
beforeEach(() => vi.mocked(encodeColoring).mockResolvedValue({ png: PNG, thumbnail: PNG }));
let platform: ReturnType<typeof platformFor> | undefined;

afterEach(() => {
  platform?.stop();
  platform = undefined;
  cleanup();
  vi.restoreAllMocks();
});

const PROFILE: Profile = { id: 'fox-kid', avatarId: 'fox', colorId: 'sky', band: 'band-3-5' };

async function openGuide(
  profile: Profile = PROFILE,
  options: {
    closeIfLimitReached?: () => boolean;
    openPaint?: (guide: PaintGuide) => void;
    openActivity?: (activityId: string) => void;
    openProjectTool?: (tool: ProjectTool, options?: OpenProjectOptions) => void;
    hiddenActivities?: string[];
    journal?: Partial<Journal>;
    catalog?: readonly Topic[];
    settings?: Partial<Settings>;
    now?: () => Date;
  } = {},
) {
  const {
    closeIfLimitReached,
    openPaint,
    openActivity,
    openProjectTool,
    hiddenActivities,
    journal,
    catalog,
    settings,
    now,
  } = options;
  const documents: Record<string, string> = {
    app: JSON.stringify({ ...appDocument.defaults(), firstLaunchDone: true, lastActiveProfileId: profile.id }),
    profiles: JSON.stringify({ version: 1, profiles: [profile] }),
  };
  if (hiddenActivities !== undefined || settings !== undefined) {
    documents[documentNames.settings(profile.id)] = JSON.stringify({
      ...settingsDocument.defaults(),
      hiddenActivities: hiddenActivities ?? [],
      ...settings,
    });
  }
  if (journal !== undefined) {
    documents[documentNames.activity(profile.id, 'field-guide')] = JSON.stringify({
      version: 2,
      state: { ...journalDocument.defaults().state, ...journal },
    });
  }
  const fake = createFakeBridge({ documents });
  const store = createSessionStore({ bridge: fake.bridge });
  await store.start();
  const engine = createAudioEngine({
    environment: {
      createContext: () => null,
      clipUrl: () => undefined,
      fetchClip: async () => new ArrayBuffer(0),
      now: () => 0,
    },
    sfx: { oneShots: ONE_SHOTS, continuous: CONTINUOUS },
    testLog: false,
  });
  const speak = vi.spyOn(engine, 'speak');
  const speakLabel = vi.spyOn(engine, 'speakLabel');
  const speakSequence = vi.spyOn(engine, 'speakSequence');
  const play = vi.spyOn(engine, 'play');
  const keepRef: { current: KeepColoring | null } = { current: null };
  const exit = vi.fn<() => void>();
  const view = render(
    <SessionProvider store={store}>
      <AudioProvider engine={engine}>
        <ParentGateProvider>
          <FieldGuide
            profile={profile}
            exit={exit}
            {...(openPaint !== undefined ? { openPaint } : {})}
            {...(openActivity !== undefined ? { openActivity } : {})}
            {...(openProjectTool !== undefined ? { openProjectTool } : {})}
            {...(catalog !== undefined ? { catalog } : {})}
            {...(now !== undefined ? { now } : {})}
            keepRef={keepRef}
            {...(closeIfLimitReached !== undefined ? { closeIfLimitReached } : {})}
          />
        </ParentGateProvider>
      </AudioProvider>
    </SessionProvider>,
  );
  return { ...view, speak, speakLabel, speakSequence, play, engine, store, fake, exit, keepRef };
}

describe('FieldGuide', () => {
  it('goes back on a swipe from the edge, and keeps that swipe from also being a tap', async () => {
    const { exit } = await openGuide();
    const firstModule = modules[0];
    if (firstModule === undefined) throw new Error('Expected at least one module');
    const tile = await screen.findByRole('button', { name: firstModule.title.text });
    const [down, up] = [{ clientX: 10 }, { clientX: 160 }];
    fireEvent.touchStart(tile, { touches: [down], changedTouches: [down] });
    // False when the end was cancelled, which stops the browser's click and the app's forgiving tap.
    expect(fireEvent.touchEnd(tile, { changedTouches: [up] })).toBe(false);
    await waitFor(() => expect(exit).toHaveBeenCalledOnce());
  });

  it('renders bundled emoji images and local glyphs without raw Unicode emoji, and speaks demo/practice buttons', async () => {
    const { speakLabel, container } = await openGuide();
    const anatomy = modules.find((topic) => topic.id === 'anatomy');
    const lesson = anatomy?.lessons.find(
      (item): item is ChoiceLesson => item.band === PROFILE.band && item.doIt === undefined,
    );
    if (!anatomy || !lesson) throw new Error('Missing anatomy lesson fixture');

    const topicButton = await screen.findByRole('button', { name: anatomy.title.text });
    fireEvent.click(topicButton);

    const lessonButton = await screen.findByRole('button', { name: lesson.title.text });
    // Topic preview renders bundled Fluent Emoji <img> tags for ear and nose.
    expect(lessonButton.querySelectorAll('img.fg-icon')).toHaveLength(lesson.choices.length);
    expect(container.textContent).not.toMatch(/\p{RGI_Emoji}/v);

    fireEvent.click(lessonButton);
    expect(container.textContent).not.toMatch(/\p{RGI_Emoji}/v);

    const yourTurn = await screen.findByRole('button', { name: strings.check.text });
    speakLabel.mockClear();
    fireEvent.pointerMove(yourTurn, { pointerType: 'mouse' });
    fireEvent.focus(yourTurn);
    expect(speakLabel).toHaveBeenCalledTimes(1);
    expect(speakLabel).toHaveBeenLastCalledWith(strings.check);

    fireEvent.click(yourTurn);
    const answer = lesson.choices[lesson.answer];
    if (!answer) throw new Error('Missing lesson answer');
    fireEvent.click(await screen.findByRole('button', { name: answer.label.text }));

    const backToTopic = await screen.findByRole('button', { name: anatomy.title.text });
    const grownUps = screen.getByRole('button', { name: strings.parents.text });
    speakLabel.mockClear();
    fireEvent.pointerMove(backToTopic, { pointerType: 'mouse' });
    fireEvent.focus(backToTopic);
    expect(speakLabel).toHaveBeenCalledTimes(1);
    expect(speakLabel).toHaveBeenLastCalledWith(anatomy.title);

    fireEvent.focus(grownUps);
    expect(speakLabel).toHaveBeenLastCalledWith(strings.parents);
  });

  it('renders local vector glyphs for digit choices instead of raw Unicode emoji', async () => {
    const { container } = await openGuide();
    const money = modules.find((topic) => topic.id === 'money');
    const lesson = money?.lessons.find((item) => item.band === PROFILE.band);
    if (!money || !lesson) throw new Error('Missing money lesson fixture');

    fireEvent.click(await screen.findByRole('button', { name: money.title.text }));
    const lessonButton = await screen.findByRole('button', { name: lesson.title.text });
    expect(lessonButton.querySelectorAll('svg.fg-icon')).toHaveLength(lessonPreviewIcons(lesson).length);
    expect(lessonButton.querySelectorAll('circle[data-pip]')).toHaveLength(6);
    expect(container.textContent).not.toMatch(/\p{RGI_Emoji}/v);
  });

  it('shows each lesson demoIcon on the demo screen instead of spoiling the answer icon', async () => {
    const olderProfile: Profile = { ...PROFILE, id: 'fox-older', band: 'band-9-12' };
    const { container } = await openGuide(olderProfile);
    const music = modules.find((topic) => topic.id === 'music');
    const melody = music?.lessons.find((item) => item.id === 'melody-band-9-12');
    if (!music || !melody) throw new Error('Missing melody lesson fixture');

    fireEvent.click(await screen.findByRole('button', { name: music.title.text }));
    fireEvent.click(await screen.findByRole('button', { name: melody.title.text }));
    const demoIconHtml = container.querySelector('.fg-example')?.innerHTML;
    const expected = render(<CatalogIcon id='trend-up' />);
    expect(demoIconHtml).toBe(expected.container.innerHTML);
    expected.unmount();

    const answer = render(<CatalogIcon id='trend-down' />);
    expect(demoIconHtml).not.toBe(answer.container.innerHTML);
    answer.unmount();

    // Every lesson declares its own demoIcon (never falling back to topic.icon).
    cleanup();
    const midProfile: Profile = { ...PROFILE, id: 'fox-mid', band: 'band-6-8' };
    const mid = await openGuide(midProfile);
    const milestones = modules.find((topic) => topic.id === 'milestones');
    const birdhouse = milestones?.lessons.find((item) => item.id === 'birdhouse-band-6-8');
    if (!milestones || !birdhouse) throw new Error('Missing birdhouse fixture');
    fireEvent.click(await screen.findByRole('button', { name: milestones.title.text }));
    fireEvent.click(await screen.findByRole('button', { name: birdhouse.title.text }));
    const birdhouseHtml = mid.container.querySelector('.fg-example')?.innerHTML;
    const expectedBird = render(<CatalogIcon id='bird' />);
    expect(birdhouseHtml).toBe(expectedBird.container.innerHTML);
    expectedBird.unmount();
    const topicRender = render(<CatalogIcon id={milestones.icon} />);
    expect(birdhouseHtml).not.toBe(topicRender.container.innerHTML);
    topicRender.unmount();
  });

  it('hides the duplicate demo heading visually for older bands while keeping it for ages 3 to 5', async () => {
    const young = await openGuide({ ...PROFILE, band: 'band-3-5' });
    const topic = modules[0];
    const youngLesson = topic?.lessons.find((item) => item.band === 'band-3-5');
    if (!topic || !youngLesson) throw new Error('Missing young fixture');
    fireEvent.click(await screen.findByRole('button', { name: topic.title.text }));
    fireEvent.click(await screen.findByRole('button', { name: youngLesson.title.text }));
    expect(young.container.querySelector('h1')?.className).toBe('fg-title');

    cleanup();
    const mid = await openGuide({ ...PROFILE, id: 'fox-mid', band: 'band-6-8' });
    const midLesson = topic.lessons.find((item) => item.band === 'band-6-8');
    if (!midLesson) throw new Error('Missing mid fixture');
    fireEvent.click(await screen.findByRole('button', { name: topic.title.text }));
    fireEvent.click(await screen.findByRole('button', { name: midLesson.title.text }));
    expect(mid.container.querySelector('h1')?.className).toContain('wk-visually-hidden');
  });

  it('uses the same exit, replay, and mute controls as every activity', async () => {
    const { speakLabel, speakSequence, container, exit } = await openGuide();
    const control = (name: string) => container.querySelector(`[data-control="${name}"]`);
    expect((await screen.findByRole('button', { name: controls.backToMeadow.text })).dataset.control).toBe('exit');
    expect(screen.getByRole('button', { name: controls.soundOff.text }).dataset.control).toBe('mute');
    speakSequence.mockClear();
    fireEvent.click(screen.getByRole('button', { name: controls.replay.text }));
    expect(speakSequence).toHaveBeenLastCalledWith([strings.welcome]);
    speakLabel.mockClear();
    fireEvent.focus(screen.getByRole('button', { name: strings.parents.text }));
    expect(speakLabel).toHaveBeenLastCalledWith(strings.parents);
    control('exit')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await waitFor(() => expect(exit).toHaveBeenCalledTimes(1));
  });

  it('renders countable pips for digits 1 to 6, ticks, and numerals on clock glyphs', () => {
    for (const count of [1, 2, 3, 4, 5, 6] as const) {
      const rendered = render(<CatalogIcon id={`digit-${count}`} />);
      expect(rendered.container.querySelectorAll('circle[data-pip]')).toHaveLength(count);
      rendered.unmount();
    }
    const clock = render(<CatalogIcon id='clock-2-30' />);
    expect(clock.container.querySelectorAll('line[data-tick]')).toHaveLength(4);
    expect(clock.container.querySelectorAll('text')).toHaveLength(12);
    expect(clock.container.textContent).toContain('12');
    expect(clock.container.textContent).toContain('6');
    clock.unmount();
  });
});

function lessonOf(topicId: string, band: Profile['band']): { topic: Topic; lesson: ChoiceLesson } {
  const topic = modules.find((item) => item.id === topicId);
  const lesson = topic?.lessons.find(
    (item): item is ChoiceLesson => item.band === band && item.doIt === undefined && item.steps === undefined,
  );
  if (!topic || !lesson) throw new Error(`No ${topicId} lesson`);
  return { topic, lesson };
}

const press = async (name: string) => fireEvent.click(await screen.findByRole('button', { name }));

async function openCheck() {
  const guide = await openGuide();
  const { topic, lesson } = lessonOf('anatomy', PROFILE.band);
  await press(topic.title.text);
  await press(lesson.title.text);
  await press(strings.check.text);
  const answer = lesson.choices[lesson.answer];
  const other = lesson.choices[(lesson.answer + 1) % 3];
  if (!answer || !other) throw new Error('Missing choices');
  return { ...guide, lesson, answer, other };
}

const shownChoices = (lesson: ChoiceLesson) => {
  const labels = lesson.choices.map((choice) => choice.label.text);
  return screen
    .getAllByRole('button')
    .map((button) => button.textContent)
    .filter((text) => labels.includes(text));
};

describe('a Field Guide check', () => {
  it('shows three choices in an order that changes from visit to visit', async () => {
    const orders = new Set<string>();
    for (let seed = 1; seed <= 12; seed += 1) {
      vi.spyOn(crypto, 'getRandomValues').mockImplementationOnce((array) => {
        if (array instanceof Uint32Array) array[0] = seed;
        return array;
      });
      const { lesson } = await openCheck();
      const expected = choiceOrder(lesson.id, seed, 3).map((index) => lesson.choices[index]?.label.text);
      expect(shownChoices(lesson)).toEqual(expected);
      orders.add(expected.join());
      cleanup();
    }
    expect(orders.size).toBeGreaterThan(2);
  });

  it('gives a clue before the explanation and keeps the order for another try', async () => {
    const { lesson, answer, other, speakSequence, store } = await openCheck();
    const before = shownChoices(lesson);
    await press(other.label.text);
    expect(screen.getByRole('status').textContent).toContain(strings.retry.text);
    expect(screen.getByRole('status').textContent).toContain(lesson.demo.text);
    expect(screen.getByRole('status').textContent).not.toContain(lesson.because.text);
    expect(speakSequence).toHaveBeenLastCalledWith([strings.retry, lesson.demo]);
    expect(shownChoices(lesson)).toEqual(before);
    await press(other.label.text);
    expect(screen.getByRole('status').textContent).toContain(lesson.because.text);
    expect(speakSequence).toHaveBeenLastCalledWith([strings.retry, lesson.demo, lesson.because]);
    // After the second miss, the right answer lights up.
    const answerBtn = screen.getByRole('button', { name: answer.label.text });
    expect(answerBtn.dataset.hint).toBe('true');
    expect(store.getSnapshot().activityStates['field-guide']?.state).toMatchObject({ completed: [] });
  });

  it('plays a chime, speaks yes, shows the answer picture on the task screen, and records the day', async () => {
    const { lesson, answer, speakSequence, play, store, container } = await openCheck();
    await press(answer.label.text);
    expect(play).toHaveBeenCalledWith('chime');
    expect(screen.getByText(lesson.because.text)).toBeTruthy();
    expect(speakSequence).toHaveBeenLastCalledWith([feedback.yes, lesson.because, strings.practice, lesson.practice], {
      locale: 'en',
    });
    const example = container.querySelector('.fg-example');
    expect(example).not.toBeNull();
    const expectedIcon = render(<CatalogIcon id={answer.icon} />);
    expect(example?.innerHTML).toContain(expectedIcon.container.innerHTML);
    expectedIcon.unmount();
    expect(example?.querySelector('.fg-practice-check')).not.toBeNull();
    const savedState = store.getSnapshot().activityStates['field-guide']?.state;
    expect(savedState).toMatchObject({ completed: [lesson.id] });
    const days: unknown =
      typeof savedState === 'object' && savedState !== null ? Reflect.get(savedState, 'days') : undefined;
    const completedDay: unknown = typeof days === 'object' && days !== null ? Reflect.get(days, lesson.id) : undefined;
    expect(completedDay).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('shows the real coloring page outline and saved fills on the Color this picture tile', async () => {
    const guide = await openGuide();
    await press(lessonOf('anatomy', PROFILE.band).topic.title.text);
    const paintTile = await screen.findByRole('button', { name: strings.paint.text });
    expect(paintTile.querySelector('svg[viewBox="0 0 800 500"]')).not.toBeNull();
    fireEvent.click(paintTile);
    fireEvent.keyDown(await screen.findByRole('button', { name: `${strings.region.text} 1` }), { key: 'Enter' });
    await press(controls.goBack.text);
    const updatedTile = await screen.findByRole('button', { name: strings.paint.text });
    const firstPath = updatedTile.querySelector('svg[viewBox="0 0 800 500"] path');
    expect(firstPath?.getAttribute('fill')).toBe('var(--wk-profile-sky)');
    guide.unmount();
  });

  it('offers equal Paint it and On paper choices on drawing tasks', async () => {
    const openPaint = vi.fn<(guide: PaintGuide) => void>();
    const storyProfile: Profile = { ...PROFILE, id: 'fox-story', band: 'band-9-12' };
    const { speak } = await openGuide(storyProfile, { openPaint });
    const capstones = modules.find((item) => item.id === 'capstones');
    const story = capstones?.lessons.find((item) => item.id === 'big-creative-project-band-9-12');
    if (!capstones || !story || story.doIt?.kind !== 'order') throw new Error('Missing storyboard lesson');
    await press(capstones.title.text);
    await press(story.title.text);
    await press(strings.check.text);
    for (const [index, step] of story.doIt.items.entries()) {
      const slot = screen.getByRole('group', { name: `${strings.step.text} ${index + 1}` });
      Object.defineProperty(slot, 'getBoundingClientRect', {
        configurable: true,
        value: () => new DOMRect(index * 160, 0, 140, 140),
      });
      const item = await screen.findByRole('button', { name: step.label.text });
      Object.defineProperty(item, 'getBoundingClientRect', {
        configurable: true,
        value: () => new DOMRect(0, 240, 80, 80),
      });
      fireEvent.pointerDown(item, { button: 0, clientX: 40, clientY: 280, pointerId: 1 });
      fireEvent.pointerUp(window, { button: 0, clientX: 40, clientY: 280, pointerId: 1 });
      fireEvent.pointerDown(slot, { button: 0, clientX: index * 160 + 70, clientY: 70, pointerId: 1 });
      fireEvent.pointerUp(window, { button: 0, clientX: index * 160 + 70, clientY: 70, pointerId: 1 });
    }
    const paintButton = await screen.findByRole('button', { name: strings.paintIt.text });
    const paperButton = screen.getByRole('button', { name: strings.onPaper.text });
    expect(paintButton.dataset.variant).toBe(paperButton.dataset.variant);
    expect(paintButton.dataset.variant).not.toBe('primary');
    fireEvent.click(paperButton);
    expect(paperButton.getAttribute('aria-pressed')).toBe('true');
    expect(speak).toHaveBeenCalledWith(strings.onPaperSay);
    fireEvent.click(paintButton);
    expect(openPaint).toHaveBeenCalledWith('storyboard');
  });

  it('links only to activities that exist for the lesson band and hides them when a parent turns them off', async () => {
    for (const topic of modules) {
      for (const lesson of topic.lessons) {
        if (!lesson.activityId) continue;
        const target = activityById(lesson.activityId);
        expect(target, `${topic.id}/${lesson.id} -> ${lesson.activityId}`).toBeDefined();
        expect(target?.bands, `${topic.id}/${lesson.id} band ${lesson.band}`).toContain(lesson.band);
      }
    }

    const openActivity = vi.fn<(activityId: string) => void>();
    await openGuide(PROFILE, { openActivity });
    const { topic, lesson } = lessonOf('coding', PROFILE.band);
    await press(topic.title.text);
    await press(lesson.title.text);
    await press(strings.check.text);
    const answer = lesson.choices[lesson.answer];
    if (!answer) throw new Error('Missing coding answer');
    await press(answer.label.text);
    const link = await screen.findByRole('button', { name: new RegExp(strings.tryInApp.text) });
    fireEvent.click(link);
    expect(openActivity).toHaveBeenCalledWith('robot-first-steps');

    cleanup();
    const hiddenOpen = vi.fn<(activityId: string) => void>();
    await openGuide(PROFILE, { openActivity: hiddenOpen, hiddenActivities: ['robot-first-steps'] });
    await press(topic.title.text);
    await press(lesson.title.text);
    await press(strings.check.text);
    await press(answer.label.text);
    expect(screen.queryByRole('button', { name: new RegExp(strings.tryInApp.text) })).toBeNull();

    // Hidden wins even when every game in the area is hidden: nothing reopens one behind a parent's back.
    cleanup();
    const robotGames = allActivityModules
      .map((module) => module.definition)
      .filter((definition) => definition.area === 'robot-painter')
      .map((definition) => definition.id);
    await openGuide(PROFILE, { openActivity: hiddenOpen, hiddenActivities: robotGames });
    await press(topic.title.text);
    await press(lesson.title.text);
    await press(strings.check.text);
    await press(answer.label.text);
    expect(screen.queryByRole('button', { name: new RegExp(strings.tryInApp.text) })).toBeNull();
  });

  it('offers the new Thick and thin lines and Near and far drawing lessons with Paint it', async () => {
    const openPaint = vi.fn<(guide: PaintGuide) => void>();
    await openGuide(PROFILE, { openPaint });
    const drawing = modules.find((item) => item.id === 'drawing');
    const thick = drawing?.lessons.find(
      (item): item is ChoiceLesson =>
        item.id === 'thick-and-thin-band-3-5' && item.doIt === undefined && item.steps === undefined,
    );
    if (!drawing || !thick) throw new Error('Missing thick-and-thin lesson');
    await press(drawing.title.text);
    await press(thick.title.text);
    await press(strings.check.text);
    const thickAnswer = thick.choices[thick.answer];
    if (!thickAnswer) throw new Error('Missing thick answer');
    await press(thickAnswer.label.text);
    fireEvent.click(await screen.findByRole('button', { name: strings.paintIt.text }));
    expect(openPaint).toHaveBeenCalledWith('blank');

    cleanup();
    const midOpenPaint = vi.fn<(guide: PaintGuide) => void>();
    await openGuide({ ...PROFILE, id: 'fox-mid', band: 'band-6-8' }, { openPaint: midOpenPaint });
    const near = drawing.lessons.find(
      (item): item is ChoiceLesson =>
        item.id === 'near-and-far-band-6-8' && item.doIt === undefined && item.steps === undefined,
    );
    if (!near) throw new Error('Missing near-and-far lesson');
    await press(drawing.title.text);
    await press(near.title.text);
    await press(strings.check.text);
    const nearAnswer = near.choices[near.answer];
    if (!nearAnswer) throw new Error('Missing near answer');
    await press(nearAnswer.label.text);
    fireEvent.click(await screen.findByRole('button', { name: strings.paintIt.text }));
    expect(midOpenPaint).toHaveBeenCalledWith('blank');
  });
});

describe('Field Guide labs', () => {
  it.each(Object.keys(labs))('opens the %s lab, with its instruction on the shared replay control', async (id) => {
    const { speakSequence, container } = await openGuide();
    await press(lessonOf(id, PROFILE.band).topic.title.text);
    await press(strings.lab.text);
    await waitFor(() => expect(container.querySelector('.wk-lab')).not.toBeNull());
    const shown = container.querySelector('.wk-instruction-text')?.textContent ?? '';
    speakSequence.mockClear();
    await press(controls.replay.text);
    expect(speakSequence.mock.lastCall?.[0].map((handle) => handle.text)).toEqual([shown]);
    expect(shown).not.toBe('');
  });
});

async function color() {
  const guide = await openGuide();
  await press(lessonOf('anatomy', PROFILE.band).topic.title.text);
  await press(strings.paint.text);
  fireEvent.keyDown(await screen.findByRole('button', { name: `${strings.region.text} 1` }), { key: 'Enter' });
  const gallery = () => guide.fake.bridge.pictures.list(PROFILE.id, 'gallery');
  return { ...guide, gallery };
}

describe('a finished coloring', () => {
  it('is in the gallery by the time the child has left the page', async () => {
    const { gallery } = await color();
    expect(await gallery()).toEqual([]);
    await press(controls.goBack.text);
    await screen.findByRole('button', { name: strings.paint.text });
    expect(await gallery()).toHaveLength(1);
    expect(vi.mocked(encodeColoring)).toHaveBeenLastCalledWith('anatomy', expect.objectContaining({ fills: ['blue'] }));
  });

  it('adds no picture for a page the child only looked at', async () => {
    const guide = await openGuide();
    await press(lessonOf('anatomy', PROFILE.band).topic.title.text);
    await press(strings.paint.text);
    await press(controls.goBack.text);
    await screen.findByRole('button', { name: strings.paint.text });
    expect(guide.fake.calls).not.toContain(`pictures.save ${PROFILE.id}`);
  });

  it('keeps the child on the page, and says so, until the gallery can take it', async () => {
    const { fake, speak, gallery, keepRef } = await color();
    const save = vi.spyOn(fake.bridge.pictures, 'save').mockRejectedValueOnce(new Error('disk full'));
    await press(controls.goBack.text);
    await waitFor(() =>
      expect(screen.getAllByRole('alert').map((alert) => alert.textContent)).toEqual([studio.pictureNotSaved.text]),
    );
    expect(speak).toHaveBeenCalledWith(studio.pictureNotSaved);
    expect(screen.queryByRole('button', { name: strings.paint.text })).toBeNull();
    expect(await gallery()).toEqual([]);

    await press(controls.goBack.text);
    await screen.findByRole('button', { name: strings.paint.text });
    expect(await gallery()).toHaveLength(1);
    // The retry is the same save, under the same id, so it cannot leave two pictures behind.
    expect(save.mock.calls.map(([, input]) => input.id)).toEqual([
      save.mock.calls[0]?.[1].id,
      save.mock.calls[0]?.[1].id,
    ]);
    expect(keepRef.current).toBeNull();
  });
});

const mouseAt = (clientX: number) => ({ pointerId: 1, pointerType: 'mouse', button: 0, clientX, clientY: 100 });
/** The point count of every line on the page last drawn for the gallery. */
const savedLines = () => vi.mocked(encodeColoring).mock.lastCall?.[1].lines.map((line) => line.points.length);

/** Clicks once with the brush and moves the mouse away, leaving a line that follows the pointer. */
async function startLine(closeIfLimitReached?: () => boolean) {
  const guide = await openGuide(PROFILE, closeIfLimitReached !== undefined ? { closeIfLimitReached } : undefined);
  await press(lessonOf('anatomy', PROFILE.band).topic.title.text);
  await press(strings.paint.text);
  await press(strings.brush.text);
  const svg = guide.container.querySelector('.fg-sheet svg');
  if (!(svg instanceof SVGSVGElement)) throw new Error('Missing coloring page');
  vi.spyOn(svg, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 800, 500));
  fireEvent.pointerDown(svg, mouseAt(100));
  fireEvent.pointerUp(svg, mouseAt(100));
  fireEvent.pointerMove(svg, mouseAt(300));
  const gallery = () => guide.fake.bridge.pictures.list(PROFILE.id, 'gallery');
  return { ...guide, gallery };
}

describe('a line still following the pointer', () => {
  it('is put down and saved when the child leaves the page', async () => {
    const { gallery } = await startLine();
    await press(controls.goBack.text);
    await screen.findByRole('button', { name: strings.paint.text });
    expect(await gallery()).toHaveLength(1);
    expect(savedLines()).toEqual([2]);
  });

  it('is put down and saved before the app quits', async () => {
    const { gallery } = await startLine();
    expect(quitWork.pending()).toBe(true);
    await act(async () => expect(await quitWork.finish()).toBe(true));
    expect(await gallery()).toHaveLength(1);
    expect(savedLines()).toEqual([2]);
  });

  it('is put down and saved at once when the app goes to the background', async () => {
    const { gallery, store, fake } = await startLine();
    platform = platformFor(store, fake.bridge.documents);
    platform.hide();
    // Well inside the pause that autosave waits for.
    await waitFor(async () => expect(await gallery()).toHaveLength(1), { timeout: 500 });
    expect(savedLines()).toEqual([2]);
  });

  it('is saved in one try when hiding the app fails to save it', async () => {
    const { store, fake, speak } = await startLine();
    const save = vi.spyOn(fake.bridge.pictures, 'save').mockRejectedValue(new Error('disk full'));
    platform = platformFor(store, fake.bridge.documents);
    platform.hide();
    platform.pageHide();
    await screen.findByRole('alert');
    // Real time for a second try to start, which is what must not happen.
    await act(() => new Promise<void>((resolve) => systemScheduler().setTimeout(resolve, 50)));
    expect(save).toHaveBeenCalledOnce();
    expect(speak.mock.calls.filter(([handle]) => handle === studio.pictureNotSaved)).toHaveLength(1);
  });

  it('does not turn to the closing screen in the middle of saving it, hidden or quitting', async () => {
    const closeIfLimitReached = vi.fn<() => boolean>(() => false);
    const { store, fake, gallery } = await startLine(closeIfLimitReached);
    closeIfLimitReached.mockReturnValue(true);
    closeIfLimitReached.mockClear();
    platform = platformFor(store, fake.bridge.documents);
    platform.hide();
    await waitFor(async () => expect(await gallery()).toHaveLength(1));
    expect(closeIfLimitReached).not.toHaveBeenCalled();
  });

  it('is saved before the closing screen when the child leaves with the time used up', async () => {
    let savedAtCheck: number | undefined;
    let timeUp = false;
    const guide = await startLine(() => {
      if (timeUp) savedAtCheck ??= guide.fake.pictureIds(PROFILE.id, 'gallery').length;
      return timeUp;
    });
    timeUp = true;
    await press(controls.goBack.text);
    await waitFor(() => expect(savedAtCheck).toBeDefined());
    expect(savedAtCheck).toBe(1);
  });
});

describe('growing lessons, topic growth, warm-up, and projects', () => {
  it('runs a band-6-8 stepped lesson with predict, whyWrong on first miss, and lit answer on second miss', async () => {
    const mid: Profile = { ...PROFILE, id: 'fox-mid', band: 'band-6-8' };
    const { speakSequence, store } = await openGuide(mid);
    await press('Anatomy');
    await press('Muscles that pull');

    // Step 0: say
    expect(screen.getByText(/muscles attach/i)).toBeTruthy();
    await press(strings.next.text);

    // Step 1: predict (accepts any choice and reveals)
    await press('It gets longer');
    expect(screen.getByText(/shorter and firmer/i)).toBeTruthy();
    await press(strings.next.text);

    // Step 2: choose (first miss speaks whyWrong, second miss lights up the right answer)
    await press('By pushing it');
    expect(screen.getByRole('status').textContent).toContain('Muscles only pull.');
    expect(speakSequence.mock.lastCall?.[0].map((h) => h.text)).toContain(
      'Muscles only pull. Another muscle pulls the bone back.',
    );

    await press('Bones move alone');
    const rightBtn = screen.getByRole('button', { name: 'By pulling it' });
    expect(rightBtn.dataset.hint).toBe('true');

    await press('By pulling it');
    // Step 3: try (recorded as completed and marked hard because 2 misses occurred)
    expect(screen.getByText(/rest a hand on your upper arm/i)).toBeTruthy();
    expect(store.getSnapshot().activityStates['field-guide']?.state).toMatchObject({
      completed: ['muscles-band-6-8'],
      hard: ['muscles-band-6-8'],
    });
  });

  it('grows a finished topic by offering one next-band lesson at a time', async () => {
    await openGuide(PROFILE, {
      journal: {
        completed: ['five-senses-band-3-5'],
        days: { 'five-senses-band-3-5': '2026-11-20' },
      },
    });
    await press('Anatomy');
    // Own-band lesson + FIRST band-6-8 lesson (Your skeleton), NOT Muscles that pull yet.
    expect(await screen.findByRole('button', { name: 'Five senses' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Your skeleton' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Muscles that pull' })).toBeNull();
  });

  it('opens a skippable warm-up once per visit for age 6+ when a lesson is at least a week old', async () => {
    const mid: Profile = { ...PROFILE, id: 'fox-warm', band: 'band-6-8' };
    const { store, container } = await openGuide(mid, {
      journal: {
        completed: ['skeleton-band-6-8'],
        days: { 'skeleton-band-6-8': '2026-11-01' },
      },
      now: () => new Date(2026, 10, 15),
    });

    // Opens on warm-up (no "due", no counts).
    await waitFor(() => expect(container.querySelector('[data-warmup="active"]')).not.toBeNull());
    expect(container.textContent?.toLowerCase()).not.toContain('due');
    expect(screen.getByRole('button', { name: strings.skipWarmup.text })).toBeTruthy();

    // Solve warm-up cleanly -> records reviewed date and moves to shelf.
    await press('Ribs');
    await waitFor(() => expect(container.querySelector('[data-warmup="solved"]')).not.toBeNull());
    expect(store.getSnapshot().activityStates['field-guide']?.state).toMatchObject({
      reviewed: { 'skeleton-band-6-8': '2026-11-15' },
    });

    await press(strings.toTopics.text);
    await waitFor(() => expect(container.querySelector('[data-view="shelf"]')).not.toBeNull());

    // Going into a topic and back to shelf does NOT show a second warm-up.
    await press('Anatomy');
    await press(controls.goBack.text);
    await waitFor(() => expect(container.querySelector('[data-view="shelf"]')).not.toBeNull());
  });

  it('supports multi-sitting project lessons, linking saved work, and coming back to improve it', async () => {
    const raw = topicSchema.parse({
      id: 'capstones',
      title: 'Capstone projects',
      icon: 'star',
      lessons: [
        {
          id: 'big-creative-project-band-3-5',
          band: 'band-3-5',
          title: 'My picture book',
          demoIcon: 'book',
          demo: 'Make a short picture book.',
          question: 'What tells a story with pictures?',
          choices: [
            ['book', 'A book'],
            ['rock', 'A rock'],
            ['spoon', 'A spoon'],
          ],
          answer: 0,
          because: 'A book holds your pictures in order.',
          practice: 'Make a picture book.',
          project: {
            tool: 'book',
            sittings: [
              { id: 'start', title: 'Sitting one', prompt: 'Paint two pages for your book.' },
              { id: 'polish', title: 'Sitting two', prompt: 'Read your book and add a title.' },
            ],
            improve: 'Look back at your pages and improve one picture.',
          },
        },
        {
          id: 'big-creative-project-band-6-8',
          band: 'band-6-8',
          title: 'Field book',
          demoIcon: 'book',
          demo: 'Make a field book.',
          question: 'What holds pages?',
          choices: [
            ['book', 'A book'],
            ['rock', 'A rock'],
            ['spoon', 'A spoon'],
          ],
          answer: 0,
          because: 'Books hold pages.',
          practice: 'Make a book.',
        },
        {
          id: 'big-creative-project-band-9-12',
          band: 'band-9-12',
          title: 'Story book',
          demoIcon: 'book',
          demo: 'Make a story book.',
          question: 'What holds chapters?',
          choices: [
            ['book', 'A book'],
            ['rock', 'A rock'],
            ['spoon', 'A spoon'],
          ],
          answer: 0,
          because: 'Books hold chapters.',
          practice: 'Write a book.',
        },
      ],
    });
    const str = defineStrings('test-project-capstones', topicStringSpecs(raw));
    const projectCatalog = [buildTopic(raw, str)];
    const openProjectTool = vi.fn<(tool: ProjectTool, options?: OpenProjectOptions) => void>();

    const { fake } = await openGuide(PROFILE, {
      catalog: projectCatalog,
      openProjectTool,
      now: () => new Date(2026, 11, 5),
    });

    // Save a book in the profile so the child can link and return to it.
    await fake.bridge.works.save(PROFILE.id, 'book', {
      id: 'my-first-book',
      data: JSON.stringify({
        version: 1,
        kind: 'book',
        title: 'Fox Story',
        author: 'Kid',
        pages: [{ id: 'p1', pictureAsset: null, text: '' }],
      }),
      thumbnail: PNG,
      putAssets: {},
    });

    await press('Capstone projects');
    await press('My picture book');
    await press(strings.check.text);
    await press('A book');

    // On the project screen: open tool, pick saved work, and mark sittings done.
    await press(strings['tool-book'].text);
    expect(openProjectTool).toHaveBeenCalledWith('book', {});

    await press(strings.projectPickWork.text);
    await press(`${strings.projectReturn.text} 1`);
    expect(openProjectTool).toHaveBeenLastCalledWith('book', { workId: 'my-first-book' });

    // Improve prompt appears once work is linked; coming back reopens straight into the project sittings!
    expect(screen.getByText('Look back at your pages and improve one picture.')).toBeTruthy();
    await press(controls.goBack.text);
    await press('My picture book');
    expect(await screen.findByRole('button', { name: strings.projectReturn.text })).toBeTruthy();

    // A linked book that was deleted since is not offered, and the tool starts a new one.
    await fake.bridge.works.trash(PROFILE.id, 'book', 'my-first-book');
    await press(controls.goBack.text);
    await press('My picture book');
    await waitFor(() => expect(screen.queryByRole('button', { name: strings.projectReturn.text })).toBeNull());
    await press(strings['tool-book'].text);
    expect(openProjectTool).toHaveBeenLastCalledWith('book', {});
    await press(strings.projectSittingDone.text);
    await press(strings.projectSittingDone.text);
    expect(screen.queryByRole('button', { name: strings.projectSittingDone.text })).toBeNull();
  });
});
