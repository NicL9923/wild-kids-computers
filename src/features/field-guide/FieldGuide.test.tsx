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
import { FieldGuide } from './FieldGuide.tsx';
import { strings } from './strings.ts';

afterEach(cleanup);

const PROFILE: Profile = { id: 'fox-kid', avatarId: 'fox', colorId: 'sky', band: 'band-3-5' };

async function openGuide() {
  const fake = createFakeBridge({
    documents: {
      app: JSON.stringify({ ...appDocument.defaults(), firstLaunchDone: true, lastActiveProfileId: PROFILE.id }),
      profiles: JSON.stringify({ version: 1, profiles: [PROFILE] }),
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
  const view = render(
    <SessionProvider store={store}>
      <AudioProvider engine={engine}>
        <ParentGateProvider>
          <FieldGuide profile={PROFILE} exit={() => undefined} />
        </ParentGateProvider>
      </AudioProvider>
    </SessionProvider>,
  );
  return { ...view, speak, engine };
}

describe('FieldGuide', () => {
  it('renders bundled emoji images and local glyphs without raw Unicode emoji, and speaks demo/practice buttons', async () => {
    const { speak, container } = await openGuide();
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
    speak.mockClear();
    fireEvent.pointerMove(yourTurn, { pointerType: 'mouse' });
    fireEvent.focus(yourTurn);
    expect(speak).toHaveBeenCalledTimes(1);
    expect(speak).toHaveBeenLastCalledWith(strings.check);

    fireEvent.click(yourTurn);
    const answer = lesson.choices[lesson.answer];
    if (!answer) throw new Error('Missing lesson answer');
    fireEvent.click(await screen.findByRole('button', { name: answer.label.text }));

    const backToTopic = await screen.findByRole('button', { name: anatomy.title.text });
    const grownUps = screen.getByRole('button', { name: strings.parents.text });
    speak.mockClear();
    fireEvent.pointerMove(backToTopic, { pointerType: 'mouse' });
    fireEvent.focus(backToTopic);
    expect(speak).toHaveBeenCalledTimes(1);
    expect(speak).toHaveBeenLastCalledWith(anatomy.title);

    fireEvent.focus(grownUps);
    expect(speak).toHaveBeenLastCalledWith(strings.parents);
  });

  it('renders local vector glyphs for digit choices instead of raw Unicode emoji', async () => {
    const { container } = await openGuide();
    const money = modules.find((topic) => topic.id === 'money');
    const lesson = money?.lessons.find((item) => item.band === PROFILE.band);
    if (!money || !lesson) throw new Error('Missing money lesson fixture');

    fireEvent.click(await screen.findByRole('button', { name: money.title.text }));
    const lessonButton = await screen.findByRole('button', { name: lesson.title.text });
    expect(lessonButton.querySelectorAll('svg.fg-icon')).toHaveLength(2);
    expect(container.textContent).not.toMatch(/\p{RGI_Emoji}/v);
  });
});
