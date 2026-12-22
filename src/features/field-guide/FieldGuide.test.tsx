// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ParentGateProvider } from '../../app/parent-gate/ParentGate.tsx';
import { SessionProvider } from '../../app/session/SessionProvider.tsx';
import { createSessionStore } from '../../app/session/sessionStore.ts';
import { createFakeBridge } from '../../app/session/testing/fakeBridge.ts';
import { createAudioEngine } from '../../audio/audioEngine.ts';
import { AudioProvider } from '../../audio/AudioProvider.tsx';
import { CONTINUOUS } from '../../audio/sfx/continuous.ts';
import { ONE_SHOTS } from '../../audio/sfx/oneShots.ts';
import { modules } from '../../core/curriculum/catalog/index.ts';
import { appDocument, type Profile } from '../../core/storage/schemas.ts';
import { CatalogIcon } from './CatalogIcon.tsx';
import { FieldGuide } from './FieldGuide.tsx';
import { strings } from './strings.ts';
import { strings as controls } from '../../core/strings/shared/controls.ts';

afterEach(cleanup);

const PROFILE: Profile = { id: 'fox-kid', avatarId: 'fox', colorId: 'sky', band: 'band-3-5' };

async function openGuide(profile: Profile = PROFILE) {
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
  const view = render(
    <SessionProvider store={store}>
      <AudioProvider engine={engine}>
        <ParentGateProvider>
          <FieldGuide profile={profile} exit={() => undefined} />
        </ParentGateProvider>
      </AudioProvider>
    </SessionProvider>,
  );
  return { ...view, speak, speakLabel, engine };
}

describe('FieldGuide', () => {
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
    expect(lessonButton.querySelectorAll('svg.fg-icon')).toHaveLength(2);
    expect(lessonButton.querySelectorAll('circle[data-pip]')).toHaveLength(3);
    expect(container.textContent).not.toMatch(/\p{RGI_Emoji}/v);
  });

  it('shows demoIcon or topic.icon on the demo screen instead of spoiling the answer icon', async () => {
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

    // Also check a lesson without demoIcon falls back to topic.icon (never choices[answer].icon).
    cleanup();
    const midProfile: Profile = { ...PROFILE, id: 'fox-mid', band: 'band-6-8' };
    const mid = await openGuide(midProfile);
    const anatomy = modules.find((topic) => topic.id === 'anatomy');
    const skeleton = anatomy?.lessons.find((item) => item.id === 'skeleton-band-6-8');
    if (!anatomy || !skeleton || skeleton.demoIcon !== undefined) throw new Error('Missing skeleton fixture');
    fireEvent.click(await screen.findByRole('button', { name: anatomy.title.text }));
    fireEvent.click(await screen.findByRole('button', { name: skeleton.title.text }));
    const fallbackHtml = mid.container.querySelector('.fg-example')?.innerHTML;
    const topicRender = render(<CatalogIcon id={anatomy.icon} />);
    expect(fallbackHtml).toBe(topicRender.container.innerHTML);
    topicRender.unmount();
    const answerRender = render(<CatalogIcon id={skeleton.choices[skeleton.answer]?.icon ?? 'organ-brain'} />);
    expect(fallbackHtml).not.toBe(answerRender.container.innerHTML);
    answerRender.unmount();
  });

  it('speaks icon-only header buttons on focus', async () => {
    const { speakLabel } = await openGuide();
    speakLabel.mockClear();
    fireEvent.focus(await screen.findByRole('button', { name: controls.goBack.text }));
    expect(speakLabel).toHaveBeenLastCalledWith(controls.goBack);
    fireEvent.focus(screen.getByRole('button', { name: strings.parents.text }));
    expect(speakLabel).toHaveBeenLastCalledWith(strings.parents);
    fireEvent.focus(screen.getByRole('button', { name: controls.soundOff.text }));
    expect(speakLabel).toHaveBeenLastCalledWith(controls.soundOff);
    fireEvent.focus(screen.getByRole('button', { name: controls.replay.text }));
    expect(speakLabel).toHaveBeenLastCalledWith(controls.replay);
  });

  it('renders countable pips for digits 1 to 6 and cardinal ticks on clock glyphs', () => {
    for (const count of [1, 2, 3, 4, 5, 6] as const) {
      const rendered = render(<CatalogIcon id={`digit-${count}`} />);
      expect(rendered.container.querySelectorAll('circle[data-pip]')).toHaveLength(count);
      rendered.unmount();
    }
    const clock = render(<CatalogIcon id='clock-2-30' />);
    expect(clock.container.querySelectorAll('line[data-tick]')).toHaveLength(4);
    clock.unmount();
  });
});
