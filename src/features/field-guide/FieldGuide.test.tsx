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
import { modules, type Lesson, type Topic } from '../../core/curriculum/catalog/index.ts';
import { choiceOrder } from '../../core/curriculum/checks.ts';
import { appDocument, type Profile } from '../../core/storage/schemas.ts';
import { CatalogIcon } from './CatalogIcon.tsx';
import { encodeColoring } from './coloringPicture.ts';
import { FieldGuide } from './FieldGuide.tsx';
import { labs } from './labs/Lab.tsx';
import type { KeepColoring } from './useColoringKeeper.ts';
import { strings } from './strings.ts';
import { strings as controls } from '../../core/strings/shared/controls.ts';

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

async function openGuide(profile: Profile = PROFILE, closeIfLimitReached?: () => boolean) {
  const fake = createFakeBridge({
    documents: {
      app: JSON.stringify({ ...appDocument.defaults(), firstLaunchDone: true, lastActiveProfileId: profile.id }),
      profiles: JSON.stringify({ version: 1, profiles: [profile] }),
    },
  });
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
  const keepRef: { current: KeepColoring | null } = { current: null };
  const exit = vi.fn<() => void>();
  const view = render(
    <SessionProvider store={store}>
      <AudioProvider engine={engine}>
        <ParentGateProvider>
          <FieldGuide profile={profile} exit={exit} keepRef={keepRef} closeIfLimitReached={closeIfLimitReached} />
        </ParentGateProvider>
      </AudioProvider>
    </SessionProvider>,
  );
  return { ...view, speak, speakLabel, speakSequence, engine, store, fake, exit, keepRef };
}

describe('FieldGuide', () => {
  it('goes back on a swipe from the edge, and keeps that swipe from also being a tap', async () => {
    const { exit } = await openGuide();
    const tile = await screen.findByRole('button', { name: modules[0]?.title.text });
    const [down, up] = [{ clientX: 10 }, { clientX: 160 }];
    fireEvent.touchStart(tile, { touches: [down], changedTouches: [down] });
    // False when the end was cancelled, which stops the browser's click and the app's forgiving tap.
    expect(fireEvent.touchEnd(tile, { changedTouches: [up] })).toBe(false);
    await waitFor(() => expect(exit).toHaveBeenCalledOnce());
  });

  it('renders bundled emoji images and local glyphs without raw Unicode emoji, and speaks demo/practice buttons', async () => {
    const { speakLabel, container } = await openGuide();
    const anatomy = modules.find((topic) => topic.id === 'anatomy');
    const lesson = anatomy?.lessons.find((item) => item.band === PROFILE.band);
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
    expect(lessonButton.querySelectorAll('svg.fg-icon')).toHaveLength(3);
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

function lessonOf(topicId: string, band: Profile['band']): { topic: Topic; lesson: Lesson } {
  const topic = modules.find((item) => item.id === topicId);
  const lesson = topic?.lessons.find((item) => item.band === band);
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

const shownChoices = (lesson: Lesson) => {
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

  it('explains the answer after a miss and keeps the order for another try', async () => {
    const { lesson, other, speakSequence, store } = await openCheck();
    const before = shownChoices(lesson);
    await press(other.label.text);
    expect(screen.getByRole('status').textContent).toContain(lesson.because.text);
    expect(speakSequence).toHaveBeenLastCalledWith([strings.retry, lesson.demo, lesson.because]);
    expect(shownChoices(lesson)).toEqual(before);
    expect(store.getSnapshot().activityStates['field-guide']?.state).toMatchObject({ completed: [] });
  });

  it('explains the answer after the right pick and records the day', async () => {
    const { lesson, answer, speakSequence, store } = await openCheck();
    await press(answer.label.text);
    expect(screen.getByText(lesson.because.text)).toBeTruthy();
    expect(speakSequence).toHaveBeenLastCalledWith([lesson.because, strings.practice, lesson.practice]);
    expect(store.getSnapshot().activityStates['field-guide']?.state).toMatchObject({
      completed: [lesson.id],
      days: { [lesson.id]: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) },
    });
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
  const guide = await openGuide(PROFILE, closeIfLimitReached);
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
